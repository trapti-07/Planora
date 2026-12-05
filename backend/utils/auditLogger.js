const AuditLog = require('../models/AuditLog');

async function createAuditLog({
  actor = null,
  action,
  targetType = '',
  targetId = '',
  details = '',
  req = null,
}) {
  try {
    const ipAddress = req
      ? req.headers['x-forwarded-for'] || req.socket?.remoteAddress || ''
      : '';
    await AuditLog.create({
      actor: actor?._id || null,
      actorEmail: actor?.email || 'System',
      actorRole: actor?.role || 'System',
      action,
      targetType,
      targetId: targetId ? String(targetId) : '',
      details,
      ipAddress,
    });
  } catch (err) {
    console.error('Failed to write audit log:', err.message);
  }
}

module.exports = { createAuditLog };
