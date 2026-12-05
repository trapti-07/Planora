const Event = require('../models/Event');
const EventProposal = require('../models/EventProposal');
const EventRegistration = require('../models/EventRegistration');
const Department = require('../models/Department');
const Notification = require('../models/Notification');

// GET /api/dashboard/student
exports.getStudentDashboard = async (req, res, next) => {
  try {
    const now = new Date();
    const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());

    const [
      totalEvents,
      registeredEvents,
      myProposalsCount,
      pendingProposalsCount,
      upcomingEvents,
      unreadNotifications,
    ] = await Promise.all([
      Event.countDocuments({ status: 'Published' }),
      EventRegistration.countDocuments({ student: req.user._id }),
      EventProposal.countDocuments({ proposedBy: req.user._id }),
      EventProposal.countDocuments({
        proposedBy: req.user._id,
        status: { $in: ['Pending', 'ForwardedToDirector'] },
      }),
      Event.find({ status: 'Published', eventDate: { $gte: todayStart } })
        .populate('department', 'name code')
        .sort({ eventDate: 1, startTime: 1 })
        .limit(6)
        .lean(),
      Notification.countDocuments({ recipient: req.user._id, isRead: false }),
    ]);

    res.json({
      success: true,
      stats: {
        totalEvents,
        registeredEvents,
        myProposals: myProposalsCount,
        pendingProposals: pendingProposalsCount,
        unreadNotifications,
      },
      upcomingEvents,
    });
  } catch (err) {
    next(err);
  }
};

// GET /api/dashboard/faculty (strictly assigned department)
exports.getFacultyDashboard = async (req, res, next) => {
  try {
    const deptId = req.user.department._id;
    const now = new Date();
    const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());

    const [
      departmentEventsCount,
      upcomingDepartmentEventsCount,
      departmentRegistrationsCount,
      departmentEvents,
      recentRegistrations,
      unreadNotifications,
    ] = await Promise.all([
      Event.countDocuments({ department: deptId, status: 'Published' }),
      Event.countDocuments({
        department: deptId,
        status: 'Published',
        eventDate: { $gte: todayStart },
      }),
      EventRegistration.countDocuments({ department: deptId }),
      Event.find({ department: deptId, status: 'Published' })
        .populate('department', 'name code')
        .sort({ eventDate: 1 })
        .limit(10)
        .lean(),
      EventRegistration.find({ department: deptId })
        .populate('event', 'title eventDate venue')
        .sort({ registrationDate: -1 })
        .limit(8)
        .lean(),
      Notification.countDocuments({ recipient: req.user._id, isRead: false }),
    ]);

    res.json({
      success: true,
      department: req.user.department,
      stats: {
        departmentEvents: departmentEventsCount,
        upcomingEvents: upcomingDepartmentEventsCount,
        departmentRegistrations: departmentRegistrationsCount,
        unreadNotifications,
      },
      departmentEvents,
      recentRegistrations,
    });
  } catch (err) {
    next(err);
  }
};

// GET /api/dashboard/hod (strictly assigned department)
exports.getHodDashboard = async (req, res, next) => {
  try {
    const deptId = req.user.department._id;

    const [
      departmentEventsCount,
      pendingProposalsCount,
      forwardedProposalsCount,
      approvedProposalsCount,
      rejectedProposalsCount,
      departmentRegistrationsCount,
      departmentEvents,
      categoryBreakdown,
      semesterBreakdown,
      unreadNotifications,
    ] = await Promise.all([
      Event.countDocuments({ department: deptId, status: 'Published' }),
      EventProposal.countDocuments({ department: deptId, status: 'Pending' }),
      EventProposal.countDocuments({ department: deptId, status: 'ForwardedToDirector' }),
      EventProposal.countDocuments({ department: deptId, status: 'Approved' }),
      EventProposal.countDocuments({ department: deptId, status: 'Rejected' }),
      EventRegistration.countDocuments({ department: deptId }),
      Event.find({ department: deptId, status: 'Published' })
        .populate('department', 'name code')
        .sort({ eventDate: 1, startTime: 1 })
        .limit(10)
        .lean(),
      EventRegistration.aggregate([
        { $match: { department: deptId } },
        { $group: { _id: '$participationCategory', count: { $sum: 1 } } },
        { $sort: { count: -1 } },
      ]),
      EventRegistration.aggregate([
        { $match: { department: deptId } },
        { $group: { _id: '$semester', count: { $sum: 1 } } },
        { $sort: { _id: 1 } },
      ]),
      Notification.countDocuments({ recipient: req.user._id, isRead: false }),
    ]);

    res.json({
      success: true,
      department: req.user.department,
      stats: {
        departmentEvents: departmentEventsCount,
        pendingProposals: pendingProposalsCount,
        forwardedProposals: forwardedProposalsCount,
        approvedProposals: approvedProposalsCount,
        rejectedProposals: rejectedProposalsCount,
        departmentRegistrations: departmentRegistrationsCount,
        unreadNotifications,
      },
      departmentEvents,
      reports: {
        categoryBreakdown,
        semesterBreakdown,
      },
    });
  } catch (err) {
    next(err);
  }
};

// GET /api/dashboard/director (institute-wide)
exports.getDirectorDashboard = async (req, res, next) => {
  try {
    const [
      totalEvents,
      totalRegistrations,
      pendingApprovals,
      totalProposals,
      departments,
      eventCountsByDept,
      regCountsByDept,
      eventsByCategory,
      registrationsByCategory,
      unreadNotifications,
    ] = await Promise.all([
      Event.countDocuments({ status: 'Published' }),
      EventRegistration.countDocuments(),
      EventProposal.countDocuments({ status: 'ForwardedToDirector' }),
      EventProposal.countDocuments(),
      Department.find({ isActive: true }).sort({ name: 1 }).lean(),
      Event.aggregate([
        { $match: { status: 'Published' } },
        { $group: { _id: '$department', count: { $sum: 1 } } },
      ]),
      EventRegistration.aggregate([
        { $group: { _id: '$department', count: { $sum: 1 } } },
      ]),
      Event.aggregate([
        { $match: { status: 'Published' } },
        { $group: { _id: '$category', count: { $sum: 1 } } },
        { $sort: { count: -1 } },
      ]),
      EventRegistration.aggregate([
        { $group: { _id: '$participationCategory', count: { $sum: 1 } } },
        { $sort: { count: -1 } },
      ]),
      Notification.countDocuments({ recipient: req.user._id, isRead: false }),
    ]);

    const eventDeptMap = new Map(eventCountsByDept.map((d) => [String(d._id), d.count]));
    const regDeptMap = new Map(regCountsByDept.map((d) => [String(d._id), d.count]));

    const departmentSummaries = departments.map((dept) => ({
      _id: dept._id,
      name: dept.name,
      code: dept.code,
      eventsCount: eventDeptMap.get(String(dept._id)) || 0,
      registrationsCount: regDeptMap.get(String(dept._id)) || 0,
    }));

    res.json({
      success: true,
      stats: {
        totalEvents,
        totalRegistrations,
        pendingInstituteApprovals: pendingApprovals,
        totalProposals,
        totalDepartments: departments.length,
        unreadNotifications,
      },
      departmentSummaries,
      analytics: {
        eventsByCategory,
        registrationsByCategory,
      },
    });
  } catch (err) {
    next(err);
  }
};
