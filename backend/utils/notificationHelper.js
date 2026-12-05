const Notification = require('../models/Notification');
const User = require('../models/User');

function formatDateLabel(dateValue) {
  if (!dateValue) return '';
  const d = new Date(dateValue);
  if (Number.isNaN(d.getTime())) return '';
  return d.toISOString().split('T')[0];
}

function buildEventScheduleNotification({
  event,
  participationCategory = '',
  isScheduleUpdate = false,
}) {
  const deptLabel = event.department?.name
    ? `${event.department.name}${event.department.code ? ` (${event.department.code})` : ''}`
    : '';
  const dateLabel = formatDateLabel(event.eventDate);

  const eventDetails = {
    eventTitle: event.title,
    eventDate: event.eventDate,
    startTime: event.startTime,
    endTime: event.endTime,
    venue: event.venue,
    organisingDepartment: deptLabel,
    participationCategory: participationCategory || '',
  };

  const title = isScheduleUpdate
    ? `Event Schedule Updated: ${event.title}`
    : `Event Schedule Confirmed: ${event.title}`;

  const parts = [
    `${event.title}`,
    `Date: ${dateLabel}`,
    `Time: ${event.startTime} - ${event.endTime}`,
    `Venue: ${event.venue}`,
  ];
  if (deptLabel) parts.push(`Organising Dept: ${deptLabel}`);
  if (participationCategory) parts.push(`Participation: ${participationCategory}`);

  return {
    title,
    message: parts.join(' | '),
    eventDetails,
  };
}

async function sendNotification({
  recipient,
  title,
  message,
  type = 'System',
  link = '',
  relatedModel = '',
  relatedId = null,
  eventDetails = undefined,
  dedupeKey = undefined,
}) {
  if (!recipient) return null;
  try {
    const payload = {
      recipient,
      title,
      message,
      type,
      link,
      relatedModel,
      relatedId,
    };
    if (eventDetails) payload.eventDetails = eventDetails;
    if (dedupeKey) payload.dedupeKey = dedupeKey;

    return await Notification.create(payload);
  } catch (err) {
    if (err.code === 11000) {
      return null;
    }
    console.error('Notification error:', err.message);
    return null;
  }
}

async function notifyRoleUsers({
  role,
  department = null,
  title,
  message,
  type = 'System',
  link = '',
  relatedModel = '',
  relatedId = null,
  eventDetails = undefined,
  dedupeKeyPrefix = '',
}) {
  try {
    const query = { role, isActive: true };
    if (department) {
      query.department = department;
    }
    const users = await User.find(query).select('_id');
    if (!users.length) return [];

    const docs = users.map((u) => ({
      recipient: u._id,
      title,
      message,
      type,
      link,
      relatedModel,
      relatedId,
      ...(eventDetails ? { eventDetails } : {}),
      ...(dedupeKeyPrefix ? { dedupeKey: `${dedupeKeyPrefix}:${u._id}` } : {}),
    }));

    return await Notification.insertMany(docs, { ordered: false });
  } catch (err) {
    if (err.code === 11000 || err.writeErrors) {
      return [];
    }
    console.error('Bulk notification error:', err.message);
    return [];
  }
}

async function notifyRegisteredStudentsScheduleUpdate({ event, registrations }) {
  if (!registrations || !registrations.length) return [];

  const dateLabel = formatDateLabel(event.eventDate);
  const docs = registrations.map((reg) => {
    const { title, message, eventDetails } = buildEventScheduleNotification({
      event,
      participationCategory: reg.participationCategory,
      isScheduleUpdate: true,
    });
    return {
      recipient: reg.student,
      title,
      message,
      type: 'Event',
      link: `/events/${event._id}`,
      relatedModel: 'Event',
      relatedId: event._id,
      eventDetails,
      dedupeKey: `EVENT_RESCHEDULE:${event._id}:${reg.student}:${dateLabel}:${event.startTime}-${event.endTime}`,
    };
  });

  try {
    return await Notification.insertMany(docs, { ordered: false });
  } catch (err) {
    if (err.code === 11000 || err.writeErrors) {
      return [];
    }
    console.error('Registered students notification error:', err.message);
    return [];
  }
}

module.exports = {
  formatDateLabel,
  buildEventScheduleNotification,
  sendNotification,
  notifyRoleUsers,
  notifyRegisteredStudentsScheduleUpdate,
};
