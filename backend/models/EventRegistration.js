const mongoose = require('mongoose');

const PARTICIPATION_CATEGORIES = [
  'Participant',
  'Volunteer',
  'Photographer',
  'Technical Support',
  'Event Management Team',
  'Other',
];

const eventRegistrationSchema = new mongoose.Schema(
  {
    event: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Event',
      required: true,
    },
    eventName: {
      type: String,
      required: true,
      trim: true,
    },
    student: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    studentName: {
      type: String,
      required: true,
      trim: true,
    },
    enrollmentNumber: {
      type: String,
      required: true,
      trim: true,
      uppercase: true,
    },
    department: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Department',
      required: true,
    },
    departmentName: {
      type: String,
      required: true,
      trim: true,
    },
    semester: {
      type: Number,
      required: true,
    },
    participationCategory: {
      type: String,
      enum: {
        values: PARTICIPATION_CATEGORIES,
        message: 'Invalid participation category',
      },
      required: true,
    },
    registrationDate: {
      type: Date,
      default: Date.now,
    },
    registeredVia: {
      type: String,
      enum: ['Portal'],
      default: 'Portal',
    },
  },
  { timestamps: true }
);

// Prevent duplicate registration for same student and event
eventRegistrationSchema.index({ event: 1, student: 1 }, { unique: true });
eventRegistrationSchema.index({ department: 1, registrationDate: -1 });
eventRegistrationSchema.index({ student: 1, registrationDate: -1 });

eventRegistrationSchema.statics.PARTICIPATION_CATEGORIES = PARTICIPATION_CATEGORIES;

module.exports = mongoose.model('EventRegistration', eventRegistrationSchema);
