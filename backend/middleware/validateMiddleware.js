const mongoose = require('mongoose');

const isValidObjectId = (id) => mongoose.Types.ObjectId.isValid(id);

const isNonEmptyString = (val) => typeof val === 'string' && val.trim().length > 0;

const isValidEmail = (email) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test((email || '').trim());

const isValidTimeHHMM = (t) => /^\d{2}:\d{2}$/.test(t || '') && (() => {
  const [h, m] = t.split(':').map(Number);
  return h >= 0 && h <= 23 && m >= 0 && m <= 59;
})();

const isValidPhone = (phone) => {
  if (!phone || !phone.trim()) return true; // optional
  return /^[0-9+\-\s()]{7,18}$/.test(phone.trim());
};

const isRegistrationDeadlinePassed = (registrationDeadline) => {
  if (!registrationDeadline) return false;
  const d = new Date(registrationDeadline);
  if (Number.isNaN(d.getTime())) return false;
  const endOfDay = new Date(
    Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate(), 23, 59, 59, 999)
  );
  return new Date() > endOfDay;
};

module.exports = {
  isValidObjectId,
  isNonEmptyString,
  isValidEmail,
  isValidTimeHHMM,
  isValidPhone,
  isRegistrationDeadlinePassed,
};
