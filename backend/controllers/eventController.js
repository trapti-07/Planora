const Event = require('../models/Event');
const EventProposal = require('../models/EventProposal');
const EventRegistration = require('../models/EventRegistration');
const {
  isValidObjectId,
  isNonEmptyString,
  isValidTimeHHMM,
  isRegistrationDeadlinePassed,
} = require('../middleware/validateMiddleware');

const { checkVenueTimeConflict, timeToMinutes } = require('../utils/conflictChecker');
const {
  buildEventScheduleNotification,
  notifyRoleUsers,
  notifyRegisteredStudentsScheduleUpdate,
  formatDateLabel,
} = require('../utils/notificationHelper');
const { createAuditLog } = require('../utils/auditLogger');

// GET /api/events
exports.getEvents = async (req, res, next) => {
  try {
    const { search, category, department, timeframe, scope, page = 1, limit = 20 } = req.query;
    const filter = { status: 'Published' };

    if (scope === 'department' && ['Faculty', 'HOD', 'Student'].includes(req.user.role)) {
      if (!req.user.department?._id) {
        return res.status(403).json({ success: false, message: 'No assigned department found.' });
      }
      filter.department = req.user.department._id;
    } else if (department && isValidObjectId(department)) {
      filter.department = department;
    }

    if (category && category !== 'All') {
      filter.category = category;
    }

    const now = new Date();
    const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    if (timeframe === 'upcoming') {
      filter.eventDate = { $gte: todayStart };
    } else if (timeframe === 'past') {
      filter.eventDate = { $lt: todayStart };
    }

    if (search && search.trim()) {
      const regex = new RegExp(search.trim(), 'i');
      filter.$or = [{ title: regex }, { description: regex }, { venue: regex }];
    }

    const pageNum = Math.max(1, parseInt(page, 10) || 1);
    const limitNum = Math.min(50, Math.max(1, parseInt(limit, 10) || 20));
    const skip = (pageNum - 1) * limitNum;

    const [events, total] = await Promise.all([
      Event.find(filter)
        .populate('department', 'name code')
        .populate('createdBy', 'fullName email')
        .populate('approvedBy', 'fullName role')
        .sort({ eventDate: 1, startTime: 1 })
        .skip(skip)
        .limit(limitNum)
        .lean(),
      Event.countDocuments(filter),
    ]);

    // Attach registration counts and whether current student is registered
    const eventIds = events.map((e) => e._id);
    const regCounts = await EventRegistration.aggregate([
      { $match: { event: { $in: eventIds } } },
      { $group: { _id: '$event', count: { $sum: 1 } } },
    ]);
    const countMap = new Map(regCounts.map((r) => [String(r._id), r.count]));

    let myRegSet = new Set();
    if (req.user.role === 'Student') {
      const myRegs = await EventRegistration.find({
        student: req.user._id,
        event: { $in: eventIds },
      }).select('event');
      myRegSet = new Set(myRegs.map((r) => String(r.event)));
    }

    const enrichedEvents = events.map((ev) => ({
      ...ev,
      registrationCount: countMap.get(String(ev._id)) || 0,
      isRegistered: myRegSet.has(String(ev._id)),
      isRegistrationClosed: isRegistrationDeadlinePassed(ev.registrationDeadline),
    }));

    res.json({
      success: true,
      events: enrichedEvents,
      pagination: {
        total,
        page: pageNum,
        limit: limitNum,
        totalPages: Math.ceil(total / limitNum) || 1,
      },
    });
  } catch (err) {
    next(err);
  }
};

// GET /api/events/:id
exports.getEventById = async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!isValidObjectId(id)) {
      return res.status(400).json({ success: false, message: 'Invalid event ID.' });
    }

    const event = await Event.findById(id)
      .populate('department', 'name code')
      .populate('createdBy', 'fullName email enrollmentNumber')
      .populate('approvedBy', 'fullName role')
      .lean();

    if (!event) {
      return res.status(404).json({ success: false, message: 'Event not found.' });
    }

    const registrationCount = await EventRegistration.countDocuments({ event: event._id });
    let myRegistration = null;
    if (req.user.role === 'Student') {
      myRegistration = await EventRegistration.findOne({
        event: event._id,
        student: req.user._id,
      }).lean();
    }

    res.json({
      success: true,
      event: {
        ...event,
        registrationCount,
        isRegistered: Boolean(myRegistration),
        isRegistrationClosed: isRegistrationDeadlinePassed(event.registrationDeadline),
        myRegistration,
      },
    });
  } catch (err) {
    next(err);
  }
};

// GET /api/events/:id/public-preview
exports.getPublicEventPreview = async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!isValidObjectId(id)) {
      return res.status(400).json({ success: false, message: 'Invalid event ID.' });
    }

    const event = await Event.findOne({ _id: id, status: 'Published' })
      .select('title category eventDate startTime endTime venue department')
      .populate('department', 'name code')
      .lean();

    if (!event) {
      return res.status(404).json({ success: false, message: 'Published event not found.' });
    }

    res.json({ success: true, event });
  } catch (err) {
    next(err);
  }
};

// PATCH /api/events/:id/schedule (HOD of organising dept, Director, Admin)
exports.updateEventSchedule = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { eventDate, startTime, endTime, venue } = req.body;

    if (!isValidObjectId(id)) {
      return res.status(400).json({ success: false, message: 'Invalid event ID.' });
    }

    const event = await Event.findById(id).populate('department', 'name code');
    if (!event) {
      return res.status(404).json({ success: false, message: 'Event not found.' });
    }

    if (event.status !== 'Published') {
      return res.status(400).json({
        success: false,
        message: 'Only approved and published events can be rescheduled.',
      });
    }

    if (
      req.user.role === 'HOD' &&
      String(event.department._id) !== String(req.user.department?._id)
    ) {
      return res.status(403).json({
        success: false,
        message: 'HOD can only update event schedules for their assigned department.',
      });
    }

    const nextDate = eventDate !== undefined ? new Date(eventDate) : new Date(event.eventDate);
    if (Number.isNaN(nextDate.getTime())) {
      return res.status(400).json({ success: false, message: 'Please provide a valid event date.' });
    }
    const todayStart = new Date();
    todayStart.setHours(0, 0, 0, 0);
    if (nextDate < todayStart) {
      return res.status(400).json({ success: false, message: 'Event date cannot be in the past.' });
    }

    const nextStart = startTime !== undefined ? startTime : event.startTime;
    const nextEnd = endTime !== undefined ? endTime : event.endTime;
    const nextVenue = venue !== undefined && isNonEmptyString(venue) ? venue.trim() : event.venue;

    if (!isValidTimeHHMM(nextStart) || !isValidTimeHHMM(nextEnd)) {
      return res.status(400).json({
        success: false,
        message: 'Start time and end time must be in HH:MM format.',
      });
    }
    if (timeToMinutes(nextStart) >= timeToMinutes(nextEnd)) {
      return res.status(400).json({ success: false, message: 'End time must be after start time.' });
    }

    const dateChanged = formatDateLabel(event.eventDate) !== formatDateLabel(nextDate);
    const timeChanged = event.startTime !== nextStart || event.endTime !== nextEnd;
    const venueChanged = event.venue !== nextVenue;

    if (!dateChanged && !timeChanged && !venueChanged) {
      return res.json({
        success: true,
        message: 'No schedule changes detected.',
        event,
      });
    }

    const conflict = await checkVenueTimeConflict({
      eventDate: nextDate,
      startTime: nextStart,
      endTime: nextEnd,
      venue: nextVenue,
      excludeEventId: event._id,
    });
    if (conflict.hasConflict) {
      return res.status(409).json({
        success: false,
        message: `Venue & time conflict detected with "${conflict.conflictingEvent.title}" at ${conflict.conflictingEvent.venue} (${conflict.conflictingEvent.startTime} - ${conflict.conflictingEvent.endTime}).`,
        conflictingEvent: conflict.conflictingEvent,
      });
    }

    event.eventDate = nextDate;
    event.startTime = nextStart;
    event.endTime = nextEnd;
    event.venue = nextVenue;
    await event.save();

    if (event.proposal) {
      await EventProposal.findByIdAndUpdate(event.proposal, {
        eventDate: nextDate,
        startTime: nextStart,
        endTime: nextEnd,
        venue: nextVenue,
      });
    }

    // Notify all registered students (across all departments) & organising dept Faculty/HOD
    if (dateChanged || timeChanged) {
      const registrations = await EventRegistration.find({ event: event._id })
        .select('student participationCategory')
        .lean();

      const staffNotice = buildEventScheduleNotification({
        event,
        isScheduleUpdate: true,
      });
      const dateStr = formatDateLabel(event.eventDate);
      const staffKeyPrefix = `EVENT_STAFF_RESCHEDULE:${event._id}:${dateStr}:${event.startTime}-${event.endTime}`;

      await Promise.all([
        notifyRegisteredStudentsScheduleUpdate({ event, registrations }),
        notifyRoleUsers({
          role: 'Faculty',
          department: event.department._id,
          title: staffNotice.title,
          message: staffNotice.message,
          type: 'Event',
          link: `/events/${event._id}`,
          relatedModel: 'Event',
          relatedId: event._id,
          eventDetails: staffNotice.eventDetails,
          dedupeKeyPrefix: `${staffKeyPrefix}:FAC`,
        }),
        notifyRoleUsers({
          role: 'HOD',
          department: event.department._id,
          title: staffNotice.title,
          message: staffNotice.message,
          type: 'Event',
          link: `/events/${event._id}`,
          relatedModel: 'Event',
          relatedId: event._id,
          eventDetails: staffNotice.eventDetails,
          dedupeKeyPrefix: `${staffKeyPrefix}:HOD`,
        }),
      ]);
    }

    await createAuditLog({
      actor: req.user,
      action: 'EVENT_SCHEDULE_UPDATED',
      targetType: 'Event',
      targetId: event._id,
      details: `Updated schedule for "${event.title}" to ${formatDateLabel(nextDate)} ${nextStart}-${nextEnd} at ${nextVenue}`,
      req,
    });

    res.json({
      success: true,
      message: 'Event schedule updated and notifications sent.',
      event,
    });
  } catch (err) {
    next(err);
  }
};
