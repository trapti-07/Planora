/**
 * Role-based authorization middleware.
 * Ensures only users whose verified DB role is in allowedRoles can proceed.
 */
const authorizeRoles = (...allowedRoles) => {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        message: 'Authentication required.',
      });
    }

    if (!allowedRoles.includes(req.user.role)) {
      return res.status(403).json({
        success: false,
        message: `Access denied. Required role: ${allowedRoles.join(' or ')}.`,
      });
    }

    next();
  };
};

/**
 * Ensures Faculty and HOD users have an assigned department.
 */
const requireAssignedDepartment = (req, res, next) => {
  if (['Faculty', 'HOD', 'Student'].includes(req.user.role) && !req.user.department) {
    return res.status(403).json({
      success: false,
      message: 'No department is assigned to your account. Please contact Admin.',
    });
  }
  next();
};

module.exports = {
  authorizeRoles,
  requireAssignedDepartment,
};
