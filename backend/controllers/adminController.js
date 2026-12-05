const User = require('../models/User');
const Department = require('../models/Department');
const Event = require('../models/Event');
const EventProposal = require('../models/EventProposal');
const EventRegistration = require('../models/EventRegistration');
const AuditLog = require('../models/AuditLog');
const { createAuditLog } = require('../utils/auditLogger');
const {
  isValidObjectId,
  isNonEmptyString,
  isValidEmail,
  isValidPhone,
} = require('../middleware/validateMiddleware');

// GET /api/admin/overview
exports.getAdminOverview = async (req, res, next) => {
  try {
    const [
      totalUsers,
      activeUsers,
      usersByRole,
      totalDepartments,
      totalEvents,
      totalProposals,
      totalRegistrations,
      recentLogs,
    ] = await Promise.all([
      User.countDocuments(),
      User.countDocuments({ isActive: true }),
      User.aggregate([{ $group: { _id: '$role', count: { $sum: 1 } } }]),
      Department.countDocuments(),
      Event.countDocuments({ status: 'Published' }),
      EventProposal.countDocuments(),
      EventRegistration.countDocuments(),
      AuditLog.find().sort({ createdAt: -1 }).limit(10),
    ]);

    res.json({
      success: true,
      stats: {
        totalUsers,
        activeUsers,
        totalDepartments,
        totalEvents,
        totalProposals,
        totalRegistrations,
      },
      usersByRole,
      recentLogs,
    });
  } catch (err) {
    next(err);
  }
};

// GET /api/admin/users
exports.getUsers = async (req, res, next) => {
  try {
    const { role, departmentId, status, search, page = 1, limit = 15 } = req.query;
    const filter = {};

    if (role && role !== 'All') filter.role = role;
    if (departmentId && departmentId !== 'All' && isValidObjectId(departmentId)) {
      filter.department = departmentId;
    }
    if (status === 'active') filter.isActive = true;
    if (status === 'inactive') filter.isActive = false;

    if (search && search.trim()) {
      const regex = new RegExp(search.trim(), 'i');
      filter.$or = [
        { fullName: regex },
        { email: regex },
        { enrollmentNumber: regex },
        { employeeId: regex },
      ];
    }

    const pageNum = Math.max(1, parseInt(page, 10) || 1);
    const limitNum = Math.min(100, Math.max(1, parseInt(limit, 10) || 15));
    const skip = (pageNum - 1) * limitNum;

    const [users, total] = await Promise.all([
      User.find(filter)
        .populate('department', 'name code')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limitNum),
      User.countDocuments(filter),
    ]);

    res.json({
      success: true,
      users,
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

// POST /api/admin/users (Admin creates Faculty, HOD, Director, or Student account)
exports.createUserByAdmin = async (req, res, next) => {
  try {
    const {
      fullName,
      email,
      password,
      role,
      department,
      employeeId,
      designation,
      enrollmentNumber,
      semester,
      mobileNumber,
    } = req.body;

    const ALLOWED_ADMIN_CREATE_ROLES = ['Student', 'Faculty', 'HOD', 'Director'];
    if (!ALLOWED_ADMIN_CREATE_ROLES.includes(role)) {
      return res.status(400).json({
        success: false,
        message: 'Admin can create Student, Faculty, HOD, or Director accounts.',
      });
    }
    if (!isNonEmptyString(fullName) || !isValidEmail(email) || !password || password.length < 6) {
      return res.status(400).json({
        success: false,
        message: 'Valid full name, email, and password (min 6 chars) are required.',
      });
    }
    if (!isValidPhone(mobileNumber)) {
      return res.status(400).json({ success: false, message: 'Invalid mobile number.' });
    }

    let deptDoc = null;
    if (['Student', 'Faculty', 'HOD'].includes(role)) {
      if (!department || !isValidObjectId(department)) {
        return res.status(400).json({ success: false, message: 'Department is required for this role.' });
      }
      deptDoc = await Department.findById(department);
      if (!deptDoc) {
        return res.status(400).json({ success: false, message: 'Department not found.' });
      }
    }

    const payload = {
      fullName: fullName.trim(),
      email: email.trim().toLowerCase(),
      password,
      role,
      department: deptDoc ? deptDoc._id : null,
      mobileNumber: mobileNumber ? mobileNumber.trim() : '',
      isActive: true,
    };

    if (role === 'Student') {
      if (!isNonEmptyString(enrollmentNumber)) {
        return res.status(400).json({ success: false, message: 'Enrollment number is required.' });
      }
      payload.enrollmentNumber = enrollmentNumber.trim().toUpperCase();
      payload.semester = Number(semester) || 1;
    } else {
      if (!isNonEmptyString(employeeId) || !isNonEmptyString(designation)) {
        return res.status(400).json({ success: false, message: 'Employee ID and designation are required.' });
      }
      payload.employeeId = employeeId.trim().toUpperCase();
      payload.designation = designation.trim();
    }

    const created = await User.create(payload);
    const populated = await User.findById(created._id).populate('department', 'name code');

    await createAuditLog({
      actor: req.user,
      action: 'ADMIN_CREATED_USER',
      targetType: 'User',
      targetId: created._id,
      details: `Admin created ${role} account (${created.email})`,
      req,
    });

    res.status(201).json({
      success: true,
      message: `${role} account created successfully.`,
      user: populated,
    });
  } catch (err) {
    next(err);
  }
};

// PATCH /api/admin/users/:id
exports.updateUserByAdmin = async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!isValidObjectId(id)) {
      return res.status(400).json({ success: false, message: 'Invalid user ID.' });
    }

    const target = await User.findById(id);
    if (!target) {
      return res.status(404).json({ success: false, message: 'User not found.' });
    }

    const { role, department, isActive, designation, semester, newPassword } = req.body;

    if (String(target._id) === String(req.user._id)) {
      if (typeof isActive === 'boolean' && !isActive) {
        return res.status(400).json({ success: false, message: 'Admin cannot deactivate their own account.' });
      }
      if (role && role !== 'Admin') {
        return res.status(400).json({ success: false, message: 'Admin cannot demote their own role.' });
      }
    }

    const changes = [];

    if (role && User.ROLES.includes(role) && role !== 'Admin') {
      if (target.role === 'Admin') {
        return res.status(400).json({ success: false, message: 'Cannot change role of an Admin account.' });
      }
      target.role = role;
      changes.push(`role=${role}`);
    }

    if (department !== undefined) {
      if (department === null || department === '') {
        if (['Student', 'Faculty', 'HOD'].includes(target.role)) {
          return res.status(400).json({ success: false, message: `${target.role} requires an assigned department.` });
        }
        target.department = null;
        changes.push('department=none');
      } else if (isValidObjectId(department)) {
        const deptDoc = await Department.findById(department);
        if (!deptDoc) {
          return res.status(400).json({ success: false, message: 'Department not found.' });
        }
        target.department = deptDoc._id;
        changes.push(`department=${deptDoc.code}`);
      }
    }

    if (typeof isActive === 'boolean') {
      target.isActive = isActive;
      changes.push(`isActive=${isActive}`);
    }

    if (designation !== undefined && isNonEmptyString(designation)) {
      target.designation = designation.trim();
    }

    if (semester !== undefined && target.role === 'Student') {
      const semNum = Number(semester);
      if (Number.isInteger(semNum) && semNum >= 1 && semNum <= 10) {
        target.semester = semNum;
      }
    }

    if (newPassword !== undefined && newPassword !== '') {
      if (target.role === 'Admin') {
        return res.status(400).json({ success: false, message: 'Cannot reset an Admin password from here.' });
      }
      if (typeof newPassword !== 'string' || newPassword.length < 6) {
        return res.status(400).json({ success: false, message: 'New password must be at least 6 characters.' });
      }
      target.password = newPassword;
      changes.push('passwordReset=true');
    }

    await target.save();
    const updated = await User.findById(target._id).populate('department', 'name code');

    await createAuditLog({
      actor: req.user,
      action: 'ADMIN_UPDATED_USER',
      targetType: 'User',
      targetId: target._id,
      details: `Updated ${target.email}: ${changes.join(', ') || 'profile details'}`,
      req,
    });

    res.json({
      success: true,
      message: 'User account updated successfully.',
      user: updated,
    });
  } catch (err) {
    next(err);
  }
};

// GET /api/admin/audit-logs
exports.getAuditLogs = async (req, res, next) => {
  try {
    const { action, search, page = 1, limit = 20 } = req.query;
    const filter = {};

    if (action && action !== 'All') filter.action = action;
    if (search && search.trim()) {
      const regex = new RegExp(search.trim(), 'i');
      filter.$or = [{ actorEmail: regex }, { action: regex }, { details: regex }];
    }

    const pageNum = Math.max(1, parseInt(page, 10) || 1);
    const limitNum = Math.min(100, Math.max(1, parseInt(limit, 10) || 20));
    const skip = (pageNum - 1) * limitNum;

    const [logs, total] = await Promise.all([
      AuditLog.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limitNum),
      AuditLog.countDocuments(filter),
    ]);

    res.json({
      success: true,
      logs,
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
