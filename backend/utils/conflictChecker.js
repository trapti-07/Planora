const Event = require('../models/Event');

function timeToMinutes(hhmm) {
  const [hours, minutes] = hhmm.split(':').map(Number);
  return hours * 60 + minutes;
}

/**
 * Checks if a proposed event's venue and date/time conflict with any existing Published event.
 * Returns { hasConflict: boolean, conflictingEvent?: object }
 */
async function checkVenueTimeConflict({ eventDate, startTime, endTime, venue, excludeEventId = null }) {
  const targetDate = new Date(eventDate);
  const startOfDay = new Date(Date.UTC(targetDate.getUTCFullYear(), targetDate.getUTCMonth(), targetDate.getUTCDate(), 0, 0, 0, 0));
  const endOfDay = new Date(Date.UTC(targetDate.getUTCFullYear(), targetDate.getUTCMonth(), targetDate.getUTCDate(), 23, 59, 59, 999));

  const query = {
    status: 'Published',
    eventDate: { $gte: startOfDay, $lte: endOfDay },
    venue: { $regex: new RegExp(`^${escapeRegex(venue.trim())}$`, 'i') },
  };

  if (excludeEventId) {
    query._id = { $ne: excludeEventId };
  }

  const sameDayVenueEvents = await Event.find(query).select('title eventDate startTime endTime venue');

  const reqStart = timeToMinutes(startTime);
  const reqEnd = timeToMinutes(endTime);

  for (const ev of sameDayVenueEvents) {
    const evStart = timeToMinutes(ev.startTime);
    const evEnd = timeToMinutes(ev.endTime);

    // Overlap occurs when intervals [reqStart, reqEnd) and [evStart, evEnd) intersect
    if (reqStart < evEnd && reqEnd > evStart) {
      return {
        hasConflict: true,
        conflictingEvent: ev,
      };
    }
  }

  return { hasConflict: false };
}

function escapeRegex(str) {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

module.exports = {
  checkVenueTimeConflict,
  timeToMinutes,
};
