const Event = require('../models/Event');
const EventRegistration = require('../models/EventRegistration');
const { isValidObjectId, isRegistrationDeadlinePassed } = require('../middleware/validateMiddleware');
const {
  sendNotification,
  notifyRoleUsers,
  buildEventScheduleNotification,
} = require('../utils/notificationHelper');
const { createAuditLog } = require('../utils/auditLogger');

// POST /api/events/:id/register (Student only)
exports.registerForEvent = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { participationCategory } = req.body;

    if (!isValidObjectId(id)) {
      return res.status(400).json({ success: false, message: 'Invalid event ID.' });
    }

    if (!EventRegistration.PARTICIPATION_CATEGORIES.includes(participationCategory)) {
      return res.status(400).json({
        success: false,
        message: 'Please select a valid participation category.',
      });
    }

    if (!req.user.department || !req.user.enrollmentNumber || !req.user.semester) {
      return res.status(400).json({
        success: false,
        message: 'Your student profile is incomplete (department, enrollment number, or semester missing).',
      });
    }

    const event = await Event.findById(id).populate('department', 'name code');
    if (!event || event.status !== 'Published') {
      return res.status(404).json({
        success: false,
        message: 'Published event not found or registration is closed.',
      });
    }

    if (isRegistrationDeadlinePassed(event.registrationDeadline)) {
      return res.status(400).json({
        success: false,
        message: 'The registration last date for this event has passed.',
      });
    }

    const existing = await EventRegistration.findOne({
      event: event._id,
      student: req.user._id,
    });

    if (existing) {
      return res.status(409).json({
        success: false,
        message: 'You are already registered for this event.',
        registration: existing,
      });
    }

    // Automatically link registration to the STUDENT'S actual assigned department
    const registration = await EventRegistration.create({
      event: event._id,
      eventName: event.title,
      student: req.user._id,
      studentName: req.user.fullName,
      enrollmentNumber: req.user.enrollmentNumber,
      department: req.user.department._id,
      departmentName: req.user.department.name,
      semester: req.user.semester,
      participationCategory,
      registrationDate: new Date(),
      registeredVia: 'Portal',
    });

    const scheduleNotice = buildEventScheduleNotification({
      event,
      participationCategory,
      isScheduleUpdate: false,
    });

    await sendNotification({
      recipient: req.user._id,
      title: scheduleNotice.title,
      message: scheduleNotice.message,
      type: 'Event',
      link: `/events/${event._id}`,
      relatedModel: 'Event',
      relatedId: event._id,
      eventDetails: scheduleNotice.eventDetails,
      dedupeKey: `EVENT_SCHEDULE:${event._id}:${req.user._id}`,
    });

    // Notify student's own department Faculty and HOD automatically
    const deptNotice = {
      department: req.user.department._id,
      title: 'New Department Student Registration',
      message: `${req.user.fullName} (${req.user.enrollmentNumber}) registered for "${event.title}" as ${participationCategory}.`,
      type: 'Registration',
      relatedModel: 'EventRegistration',
      relatedId: registration._id,
    };
    await Promise.all([
      notifyRoleUsers({ ...deptNotice, role: 'Faculty', link: '/faculty' }),
      notifyRoleUsers({ ...deptNotice, role: 'HOD', link: '/hod' }),
    ]);

    await createAuditLog({
      actor: req.user,
      action: 'EVENT_REGISTERED',
      targetType: 'EventRegistration',
      targetId: registration._id,
      details: `${req.user.enrollmentNumber} (${req.user.department.code}) registered for "${event.title}" as ${participationCategory}`,
      req,
    });

    res.status(201).json({
      success: true,
      message: 'Registration confirmed successfully!',
      registration,
    });
  } catch (err) {
    next(err);
  }
};

// GET /api/registrations/my (Student only)
exports.getMyRegistrations = async (req, res, next) => {
  try {
    const registrations = await EventRegistration.find({ student: req.user._id })
      .populate({
        path: 'event',
        select: 'title category eventDate startTime endTime venue status department',
        populate: { path: 'department', select: 'name code' },
      })
      .populate('department', 'name code')
      .sort({ registrationDate: -1 });

    res.json({
      success: true,
      registrations,
    });
  } catch (err) {
    next(err);
  }
};

// GET /api/registrations/department (Faculty & HOD only - strict assigned department filter)
exports.getDepartmentRegistrations = async (req, res, next) => {
  try {
    const deptId = req.user.department._id;
    const { search, eventId, category, semester, page = 1, limit = 15 } = req.query;

    const filter = { department: deptId };

    if (eventId && isValidObjectId(eventId)) {
      filter.event = eventId;
    }
    if (category && category !== 'All') {
      filter.participationCategory = category;
    }
    if (semester && semester !== 'All') {
      const semNum = Number(semester);
      if (Number.isInteger(semNum)) filter.semester = semNum;
    }
    if (search && search.trim()) {
      const regex = new RegExp(search.trim(), 'i');
      filter.$or = [
        { studentName: regex },
        { enrollmentNumber: regex },
        { eventName: regex },
      ];
    }

    const pageNum = Math.max(1, parseInt(page, 10) || 1);
    const limitNum = Math.min(100, Math.max(1, parseInt(limit, 10) || 15));
    const skip = (pageNum - 1) * limitNum;

    const [registrations, total] = await Promise.all([
      EventRegistration.find(filter)
        .populate('event', 'title eventDate startTime endTime venue category')
        .populate('department', 'name code')
        .sort({ registrationDate: -1 })
        .skip(skip)
        .limit(limitNum),
      EventRegistration.countDocuments(filter),
    ]);

    res.json({
      success: true,
      registrations,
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

// GET /api/registrations (Director & Admin only - institute-wide)
exports.getAllRegistrations = async (req, res, next) => {
  try {
    const { departmentId, eventId, category, semester, search, page = 1, limit = 15 } = req.query;
    const filter = {};

    if (departmentId && departmentId !== 'All' && isValidObjectId(departmentId)) {
      filter.department = departmentId;
    }
    if (eventId && isValidObjectId(eventId)) {
      filter.event = eventId;
    }
    if (category && category !== 'All') {
      filter.participationCategory = category;
    }
    if (semester && semester !== 'All') {
      const semNum = Number(semester);
      if (Number.isInteger(semNum)) filter.semester = semNum;
    }
    if (search && search.trim()) {
      const regex = new RegExp(search.trim(), 'i');
      filter.$or = [
        { studentName: regex },
        { enrollmentNumber: regex },
        { eventName: regex },
        { departmentName: regex },
      ];
    }

    const pageNum = Math.max(1, parseInt(page, 10) || 1);
    const limitNum = Math.min(100, Math.max(1, parseInt(limit, 10) || 15));
    const skip = (pageNum - 1) * limitNum;

    const [registrations, total] = await Promise.all([
      EventRegistration.find(filter)
        .populate('event', 'title eventDate startTime endTime venue category')
        .populate('department', 'name code')
        .sort({ registrationDate: -1 })
        .skip(skip)
        .limit(limitNum),
      EventRegistration.countDocuments(filter),
    ]);

    res.json({
      success: true,
      registrations,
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
