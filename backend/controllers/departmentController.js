const Department = require('../models/Department');
const { isNonEmptyString, isValidObjectId } = require('../middleware/validateMiddleware');
const { createAuditLog } = require('../utils/auditLogger');

// GET /api/departments (public for active departments; Admin can request all)
exports.getDepartments = async (req, res, next) => {
  try {
    const includeInactive = req.query.includeInactive === 'true' && req.user?.role === 'Admin';
    const filter = includeInactive ? {} : { isActive: true };
    const departments = await Department.find(filter).sort({ name: 1 });
    res.json({
      success: true,
      departments,
    });
  } catch (err) {
    next(err);
  }
};

// POST /api/departments (Admin only)
exports.createDepartment = async (req, res, next) => {
  try {
    const { name, code, description } = req.body;
    if (!isNonEmptyString(name) || !isNonEmptyString(code)) {
      return res.status(400).json({
        success: false,
        message: 'Department name and code are required.',
      });
    }

    const department = await Department.create({
      name: name.trim(),
      code: code.trim().toUpperCase(),
      description: description ? description.trim() : '',
    });

    await createAuditLog({
      actor: req.user,
      action: 'DEPARTMENT_CREATED',
      targetType: 'Department',
      targetId: department._id,
      details: `Created department ${department.name} (${department.code})`,
      req,
    });

    res.status(201).json({
      success: true,
      message: 'Department created successfully.',
      department,
    });
  } catch (err) {
    next(err);
  }
};

// PUT /api/departments/:id (Admin only)
exports.updateDepartment = async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!isValidObjectId(id)) {
      return res.status(400).json({ success: false, message: 'Invalid department ID.' });
    }

    const { name, code, description, isActive } = req.body;
    const dept = await Department.findById(id);
    if (!dept) {
      return res.status(404).json({ success: false, message: 'Department not found.' });
    }

    if (isNonEmptyString(name)) dept.name = name.trim();
    if (isNonEmptyString(code)) dept.code = code.trim().toUpperCase();
    if (description !== undefined) dept.description = description.trim();
    if (typeof isActive === 'boolean') dept.isActive = isActive;

    await dept.save();

    await createAuditLog({
      actor: req.user,
      action: 'DEPARTMENT_UPDATED',
      targetType: 'Department',
      targetId: dept._id,
      details: `Updated department ${dept.name} (${dept.code})`,
      req,
    });

    res.json({
      success: true,
      message: 'Department updated successfully.',
      department: dept,
    });
  } catch (err) {
    next(err);
  }
};
