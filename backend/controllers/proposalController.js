const mongoose = require('mongoose');
const EventProposal = require('../models/EventProposal');
const Event = require('../models/Event');
const ApprovalHistory = require('../models/ApprovalHistory');
const Department = require('../models/Department');
const { checkVenueTimeConflict, timeToMinutes } = require('../utils/conflictChecker');
const {
  sendNotification,
  notifyRoleUsers,
  buildEventScheduleNotification,
} = require('../utils/notificationHelper');
const { createAuditLog } = require('../utils/auditLogger');
const {
  isValidObjectId,
  isNonEmptyString,
  isValidEmail,
  isValidTimeHHMM,
} = require('../middleware/validateMiddleware');

async function publishEventFromProposal({ proposal, approver, approvalLevel }) {
  const event = await Event.create({
    title: proposal.title,
    description: proposal.description,
    category: proposal.category,
    eventDate: proposal.eventDate,
    registrationDeadline: proposal.registrationDeadline || null,
    startTime: proposal.startTime,
    endTime: proposal.endTime,
    venue: proposal.venue,
    department: proposal.department,
    expectedParticipants: proposal.expectedParticipants,
    requiredFacilities: proposal.requiredFacilities,
    posterUrl: proposal.posterUrl,
    organiserContact: proposal.organiserContact,
    proposal: proposal._id,
    createdBy: proposal.proposedBy,
    approvedBy: approver._id,
    approvalLevel,
    status: 'Published',
  });

  return event;
}

// POST /api/proposals (Student only)
exports.createProposal = async (req, res, next) => {
  try {
    const {
      title,
      description,
      category,
      eventDate,
      registrationDeadline,
      startTime,
      endTime,
      venue,
      department,
      expectedParticipants,
      requiredFacilities,
      posterUrl,
      organiserContact,
      requiresInstituteApproval,
    } = req.body;

    if (!isNonEmptyString(title)) {
      return res.status(400).json({ success: false, message: 'Event title is required.' });
    }
    if (!isNonEmptyString(description)) {
      return res.status(400).json({ success: false, message: 'Event description is required.' });
    }
    if (!EventProposal.CATEGORIES.includes(category)) {
      return res.status(400).json({ success: false, message: 'Please select a valid event category.' });
    }
    if (!eventDate || Number.isNaN(Date.parse(eventDate))) {
      return res.status(400).json({ success: false, message: 'Please provide a valid event date.' });
    }

    const parsedDate = new Date(eventDate);
    const todayStart = new Date();
    todayStart.setHours(0, 0, 0, 0);
    if (parsedDate < todayStart) {
      return res.status(400).json({ success: false, message: 'Event date cannot be in the past.' });
    }

    let parsedDeadline = null;
    if (registrationDeadline !== undefined && registrationDeadline !== null && String(registrationDeadline).trim() !== '') {
      if (Number.isNaN(Date.parse(registrationDeadline))) {
        return res.status(400).json({
          success: false,
          message: 'Please provide a valid registration last date.',
        });
      }
      parsedDeadline = new Date(registrationDeadline);
      if (parsedDeadline < todayStart) {
        return res.status(400).json({
          success: false,
          message: 'Registration last date cannot be in the past.',
        });
      }
      if (parsedDeadline > parsedDate) {
        return res.status(400).json({
          success: false,
          message: 'Registration last date cannot be after the event date.',
        });
      }
    }

    if (!isValidTimeHHMM(startTime) || !isValidTimeHHMM(endTime)) {
      return res.status(400).json({ success: false, message: 'Start time and end time must be in HH:MM format.' });
    }
    if (timeToMinutes(startTime) >= timeToMinutes(endTime)) {
      return res.status(400).json({ success: false, message: 'End time must be after start time.' });
    }
    if (!isNonEmptyString(venue)) {
      return res.status(400).json({ success: false, message: 'Venue is required.' });
    }

    const deptId = department || req.user.department?._id;
    if (!deptId || !isValidObjectId(deptId)) {
      return res.status(400).json({ success: false, message: 'Please select a valid department.' });
    }
    const deptDoc = await Department.findOne({ _id: deptId, isActive: true });
    if (!deptDoc) {
      return res.status(400).json({ success: false, message: 'Selected department does not exist.' });
    }

    const participantsNum = Number(expectedParticipants);
    if (!Number.isFinite(participantsNum) || participantsNum < 1) {
      return res.status(400).json({ success: false, message: 'Expected participants must be at least 1.' });
    }

    const contactName = organiserContact?.name || req.user.fullName;
    const contactEmail = organiserContact?.email || req.user.email;
    const contactPhone = organiserContact?.phone || req.user.mobileNumber || '';

    if (!isNonEmptyString(contactName) || !isValidEmail(contactEmail)) {
      return res.status(400).json({
        success: false,
        message: 'Valid organiser contact name and email are required.',
      });
    }

    const proposal = await EventProposal.create({
      title: title.trim(),
      description: description.trim(),
      category,
      eventDate: parsedDate,
      registrationDeadline: parsedDeadline,
      startTime,
      endTime,
      venue: venue.trim(),
      department: deptDoc._id,
      expectedParticipants: participantsNum,
      requiredFacilities: requiredFacilities ? String(requiredFacilities).trim() : '',
      posterUrl: posterUrl ? String(posterUrl).trim() : '',
      organiserContact: {
        name: contactName.trim(),
        email: contactEmail.trim().toLowerCase(),
        phone: String(contactPhone).trim(),
      },
      requiresInstituteApproval: Boolean(requiresInstituteApproval),
      proposedBy: req.user._id,
      status: 'Pending',
    });

    await ApprovalHistory.create({
      proposal: proposal._id,
      action: 'Submitted',
      actor: req.user._id,
      actorName: req.user.fullName,
      actorRole: req.user.role,
      comment: requiresInstituteApproval
        ? 'Submitted event proposal (Institute-level approval requested).'
        : 'Submitted event proposal for department HOD review.',
    });

    await notifyRoleUsers({
      role: 'HOD',
      department: deptDoc._id,
      title: 'New Event Proposal Submitted',
      message: `${req.user.fullName} submitted "${proposal.title}" for ${deptDoc.code} review.`,
      type: 'Proposal',
      link: '/hod',
      relatedModel: 'EventProposal',
      relatedId: proposal._id,
    });

    await createAuditLog({
      actor: req.user,
      action: 'PROPOSAL_SUBMITTED',
      targetType: 'EventProposal',
      targetId: proposal._id,
      details: `Submitted proposal "${proposal.title}"`,
      req,
    });

    const populated = await EventProposal.findById(proposal._id)
      .populate('department', 'name code')
      .populate('proposedBy', 'fullName email enrollmentNumber');

    res.status(201).json({
      success: true,
      message: 'Event proposal submitted successfully and sent for HOD review.',
      proposal: populated,
    });
  } catch (err) {
    next(err);
  }
};

// GET /api/proposals/my (Student)
exports.getMyProposals = async (req, res, next) => {
  try {
    const proposals = await EventProposal.find({ proposedBy: req.user._id })
      .populate('department', 'name code')
      .populate('reviewedByHod', 'fullName email')
      .populate('reviewedByDirector', 'fullName email')
      .populate('publishedEvent', 'title status')
      .sort({ createdAt: -1 });

    res.json({
      success: true,
      proposals,
    });
  } catch (err) {
    next(err);
  }
};

// GET /api/proposals (HOD: own dept, Director: institute/all, Admin: all)
exports.getProposals = async (req, res, next) => {
  try {
    const { status, search } = req.query;
    const filter = {};

    if (req.user.role === 'HOD') {
      filter.department = req.user.department._id;
    } else if (req.user.role === 'Director') {
      if (status) {
        filter.status = status;
      } else {
        // By default, Director sees forwarded & institute-level proposals unless filter=all
        if (req.query.scope !== 'all') {
          filter.$or = [{ status: 'ForwardedToDirector' }, { requiresInstituteApproval: true }];
        }
      }
    }

    if (status && !(req.user.role === 'Director' && !req.query.scope)) {
      filter.status = status;
    } else if (status && req.user.role === 'Director') {
      filter.status = status;
    }

    if (search && search.trim()) {
      const regex = new RegExp(search.trim(), 'i');
      filter.$and = [...(filter.$and || []), { $or: [{ title: regex }, { venue: regex }] }];
    }

    const proposals = await EventProposal.find(filter)
      .populate('department', 'name code')
      .populate('proposedBy', 'fullName email enrollmentNumber semester')
      .populate('reviewedByHod', 'fullName')
      .populate('reviewedByDirector', 'fullName')
      .populate('publishedEvent', 'title status')
      .sort({ createdAt: -1 });

    res.json({
      success: true,
      proposals,
    });
  } catch (err) {
    next(err);
  }
};

// GET /api/proposals/:id
exports.getProposalById = async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!isValidObjectId(id)) {
      return res.status(400).json({ success: false, message: 'Invalid proposal ID.' });
    }

    const proposal = await EventProposal.findById(id)
      .populate('department', 'name code')
      .populate('proposedBy', 'fullName email enrollmentNumber semester department')
      .populate('reviewedByHod', 'fullName email')
      .populate('reviewedByDirector', 'fullName email')
      .populate('publishedEvent', 'title status');

    if (!proposal) {
      return res.status(404).json({ success: false, message: 'Proposal not found.' });
    }

    // Strict backend access control
    if (req.user.role === 'Student' && String(proposal.proposedBy._id) !== String(req.user._id)) {
      return res.status(403).json({ success: false, message: 'Access denied to this proposal.' });
    }
    if (req.user.role === 'HOD' && String(proposal.department._id) !== String(req.user.department._id)) {
      return res.status(403).json({ success: false, message: 'HOD can only view proposals from their assigned department.' });
    }
    if (req.user.role === 'Faculty') {
      return res.status(403).json({ success: false, message: 'Faculty cannot access event proposal reviews.' });
    }

    const history = await ApprovalHistory.find({ proposal: proposal._id }).sort({ timestamp: 1 });

    // Also include live conflict check if still pending review
    let conflictCheck = { hasConflict: false };
    if (['Pending', 'ForwardedToDirector'].includes(proposal.status)) {
      conflictCheck = await checkVenueTimeConflict({
        eventDate: proposal.eventDate,
        startTime: proposal.startTime,
        endTime: proposal.endTime,
        venue: proposal.venue,
      });
    }

    res.json({
      success: true,
      proposal,
      history,
      conflictCheck,
    });
  } catch (err) {
    next(err);
  }
};

// POST /api/proposals/:id/hod-review (HOD only, own department)
exports.hodReviewProposal = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { decision, reason, forwardToDirector } = req.body;

    if (!isValidObjectId(id)) {
      return res.status(400).json({ success: false, message: 'Invalid proposal ID.' });
    }
    if (!['approve', 'reject', 'forward'].includes(decision)) {
      return res.status(400).json({ success: false, message: 'Decision must be approve, forward, or reject.' });
    }

    const proposal = await EventProposal.findById(id).populate('department', 'name code');
    if (!proposal) {
      return res.status(404).json({ success: false, message: 'Proposal not found.' });
    }

    if (String(proposal.department._id) !== String(req.user.department._id)) {
      return res.status(403).json({
        success: false,
        message: 'Access denied. HOD can only review proposals for their own department.',
      });
    }

    if (proposal.status !== 'Pending') {
      return res.status(400).json({
        success: false,
        message: `Proposal has already been processed (current status: ${proposal.status}).`,
      });
    }

    if (decision === 'reject') {
      if (!isNonEmptyString(reason)) {
        return res.status(400).json({
          success: false,
          message: 'A rejection reason is required when rejecting a proposal.',
        });
      }

      proposal.status = 'Rejected';
      proposal.rejectionReason = reason.trim();
      proposal.reviewedByHod = req.user._id;
      proposal.hodReviewedAt = new Date();
      await proposal.save();

      await ApprovalHistory.create({
        proposal: proposal._id,
        action: 'Rejected',
        actor: req.user._id,
        actorName: req.user.fullName,
        actorRole: req.user.role,
        comment: reason.trim(),
      });

      await sendNotification({
        recipient: proposal.proposedBy,
        title: 'Event Proposal Rejected',
        message: `Your proposal "${proposal.title}" was rejected by HOD (${req.user.department.code}). Reason: ${reason.trim()}`,
        type: 'Rejection',
        link: '/student',
        relatedModel: 'EventProposal',
        relatedId: proposal._id,
      });

      await createAuditLog({
        actor: req.user,
        action: 'PROPOSAL_REJECTED_HOD',
        targetType: 'EventProposal',
        targetId: proposal._id,
        details: `HOD rejected "${proposal.title}": ${reason.trim()}`,
        req,
      });

      return res.json({
        success: true,
        message: 'Proposal rejected.',
        proposal,
      });
    }

    // Check venue and time conflicts before approving or forwarding
    const conflict = await checkVenueTimeConflict({
      eventDate: proposal.eventDate,
      startTime: proposal.startTime,
      endTime: proposal.endTime,
      venue: proposal.venue,
    });

    if (conflict.hasConflict) {
      return res.status(409).json({
        success: false,
        message: `Venue & time conflict detected with "${conflict.conflictingEvent.title}" at ${conflict.conflictingEvent.venue} (${conflict.conflictingEvent.startTime} - ${conflict.conflictingEvent.endTime}).`,
        conflictingEvent: conflict.conflictingEvent,
      });
    }

    const needsDirector = decision === 'forward' || Boolean(forwardToDirector) || proposal.requiresInstituteApproval;

    if (needsDirector) {
      proposal.status = 'ForwardedToDirector';
      proposal.requiresInstituteApproval = true;
      proposal.reviewedByHod = req.user._id;
      proposal.hodReviewedAt = new Date();
      await proposal.save();

      await ApprovalHistory.create({
        proposal: proposal._id,
        action: 'ForwardedToDirector',
        actor: req.user._id,
        actorName: req.user.fullName,
        actorRole: req.user.role,
        comment: reason ? reason.trim() : 'Approved at department level and forwarded to Director.',
      });

      await notifyRoleUsers({
        role: 'Director',
        title: 'Institute-Level Event Approval Needed',
        message: `HOD (${req.user.department.code}) forwarded "${proposal.title}" for Director approval.`,
        type: 'Proposal',
        link: '/director',
        relatedModel: 'EventProposal',
        relatedId: proposal._id,
      });

      await sendNotification({
        recipient: proposal.proposedBy,
        title: 'Proposal Forwarded to Director',
        message: `Your proposal "${proposal.title}" passed HOD review and was forwarded to the Director for institute-level approval.`,
        type: 'Approval',
        link: '/student',
        relatedModel: 'EventProposal',
        relatedId: proposal._id,
      });

      await createAuditLog({
        actor: req.user,
        action: 'PROPOSAL_FORWARDED_DIRECTOR',
        targetType: 'EventProposal',
        targetId: proposal._id,
        details: `HOD forwarded "${proposal.title}" to Director`,
        req,
      });

      return res.json({
        success: true,
        message: 'Proposal endorsed and forwarded to the Director for institute-level approval.',
        proposal,
      });
    }

    // Department-level final approval -> publish Event
    const event = await publishEventFromProposal({
      proposal,
      approver: req.user,
      approvalLevel: 'Department',
    });

    proposal.status = 'Approved';
    proposal.reviewedByHod = req.user._id;
    proposal.hodReviewedAt = new Date();
    proposal.publishedEvent = event._id;
    await proposal.save();

    await ApprovalHistory.create({
      proposal: proposal._id,
      event: event._id,
      action: 'Approved',
      actor: req.user._id,
      actorName: req.user.fullName,
      actorRole: req.user.role,
      comment: reason ? reason.trim() : 'Approved by HOD and published as an official event.',
    });

    await sendNotification({
      recipient: proposal.proposedBy,
      title: 'Event Proposal Approved & Published!',
      message: `Your proposal "${proposal.title}" was approved by HOD and published for student registrations.`,
      type: 'Approval',
      link: `/events/${event._id}`,
      relatedModel: 'Event',
      relatedId: event._id,
    });

    const populatedEvent = { ...event.toObject(), department: proposal.department };
    const deptScheduleNotice = buildEventScheduleNotification({ event: populatedEvent });

    await notifyRoleUsers({
      role: 'Faculty',
      department: proposal.department._id,
      title: 'New Department Event Published',
      message: deptScheduleNotice.message,
      type: 'Event',
      link: `/events/${event._id}`,
      relatedModel: 'Event',
      relatedId: event._id,
      eventDetails: deptScheduleNotice.eventDetails,
    });

    await createAuditLog({
      actor: req.user,
      action: 'PROPOSAL_APPROVED_PUBLISHED',
      targetType: 'Event',
      targetId: event._id,
      details: `HOD approved and published "${event.title}"`,
      req,
    });

    res.json({
      success: true,
      message: 'Proposal approved and event published!',
      proposal,
      event,
    });
  } catch (err) {
    next(err);
  }
};

// POST /api/proposals/:id/director-review (Director only)
exports.directorReviewProposal = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { decision, reason } = req.body;

    if (!isValidObjectId(id)) {
      return res.status(400).json({ success: false, message: 'Invalid proposal ID.' });
    }
    if (!['approve', 'reject'].includes(decision)) {
      return res.status(400).json({ success: false, message: 'Decision must be approve or reject.' });
    }

    const proposal = await EventProposal.findById(id).populate('department', 'name code');
    if (!proposal) {
      return res.status(404).json({ success: false, message: 'Proposal not found.' });
    }

    if (proposal.status !== 'ForwardedToDirector') {
      return res.status(400).json({
        success: false,
        message: 'Only proposals forwarded by HOD to Director can be reviewed here.',
      });
    }

    if (decision === 'reject') {
      if (!isNonEmptyString(reason)) {
        return res.status(400).json({
          success: false,
          message: 'A rejection reason is required when rejecting a proposal.',
        });
      }

      proposal.status = 'Rejected';
      proposal.rejectionReason = reason.trim();
      proposal.reviewedByDirector = req.user._id;
      proposal.directorReviewedAt = new Date();
      await proposal.save();

      await ApprovalHistory.create({
        proposal: proposal._id,
        action: 'Rejected',
        actor: req.user._id,
        actorName: req.user.fullName,
        actorRole: req.user.role,
        comment: reason.trim(),
      });

      await sendNotification({
        recipient: proposal.proposedBy,
        title: 'Event Proposal Rejected by Director',
        message: `Your proposal "${proposal.title}" was rejected by the Director. Reason: ${reason.trim()}`,
        type: 'Rejection',
        link: '/student',
        relatedModel: 'EventProposal',
        relatedId: proposal._id,
      });

      if (proposal.reviewedByHod) {
        await sendNotification({
          recipient: proposal.reviewedByHod,
          title: 'Forwarded Proposal Rejected by Director',
          message: `Proposal "${proposal.title}" was rejected by Director. Reason: ${reason.trim()}`,
          type: 'Rejection',
          link: '/hod',
          relatedModel: 'EventProposal',
          relatedId: proposal._id,
        });
      }

      await createAuditLog({
        actor: req.user,
        action: 'PROPOSAL_REJECTED_DIRECTOR',
        targetType: 'EventProposal',
        targetId: proposal._id,
        details: `Director rejected "${proposal.title}": ${reason.trim()}`,
        req,
      });

      return res.json({
        success: true,
        message: 'Proposal rejected by Director.',
        proposal,
      });
    }

    // Check venue and time conflict before Director approval
    const conflict = await checkVenueTimeConflict({
      eventDate: proposal.eventDate,
      startTime: proposal.startTime,
      endTime: proposal.endTime,
      venue: proposal.venue,
    });

    if (conflict.hasConflict) {
      return res.status(409).json({
        success: false,
        message: `Venue & time conflict detected with "${conflict.conflictingEvent.title}" at ${conflict.conflictingEvent.venue} (${conflict.conflictingEvent.startTime} - ${conflict.conflictingEvent.endTime}).`,
        conflictingEvent: conflict.conflictingEvent,
      });
    }

    const event = await publishEventFromProposal({
      proposal,
      approver: req.user,
      approvalLevel: 'Institute',
    });

    proposal.status = 'Approved';
    proposal.reviewedByDirector = req.user._id;
    proposal.directorReviewedAt = new Date();
    proposal.publishedEvent = event._id;
    await proposal.save();

    await ApprovalHistory.create({
      proposal: proposal._id,
      event: event._id,
      action: 'Approved',
      actor: req.user._id,
      actorName: req.user.fullName,
      actorRole: req.user.role,
      comment: reason ? reason.trim() : 'Approved by Director (Institute-level) and published.',
    });

    await sendNotification({
      recipient: proposal.proposedBy,
      title: 'Event Approved by Director & Published!',
      message: `Your institute-level event "${proposal.title}" has been approved by the Director and published.`,
      type: 'Approval',
      link: `/events/${event._id}`,
      relatedModel: 'Event',
      relatedId: event._id,
    });

    const populatedEvent = { ...event.toObject(), department: proposal.department };
    const instScheduleNotice = buildEventScheduleNotification({ event: populatedEvent });

    if (proposal.reviewedByHod) {
      await sendNotification({
        recipient: proposal.reviewedByHod,
        title: 'Institute Event Published',
        message: instScheduleNotice.message,
        type: 'Event',
        link: `/events/${event._id}`,
        relatedModel: 'Event',
        relatedId: event._id,
        eventDetails: instScheduleNotice.eventDetails,
      });
    }

    await notifyRoleUsers({
      role: 'Faculty',
      department: proposal.department._id,
      title: 'Department Institute Event Published',
      message: instScheduleNotice.message,
      type: 'Event',
      link: `/events/${event._id}`,
      relatedModel: 'Event',
      relatedId: event._id,
      eventDetails: instScheduleNotice.eventDetails,
    });

    await createAuditLog({
      actor: req.user,
      action: 'PROPOSAL_APPROVED_DIRECTOR',
      targetType: 'Event',
      targetId: event._id,
      details: `Director approved and published "${event.title}"`,
      req,
    });

    res.json({
      success: true,
      message: 'Institute-level proposal approved and event published!',
      proposal,
      event,
    });
  } catch (err) {
    next(err);
  }
};
