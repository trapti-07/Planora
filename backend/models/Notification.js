const mongoose = require('mongoose');

const notificationSchema = new mongoose.Schema(
  {
    recipient: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    title: {
      type: String,
      required: true,
      trim: true,
    },
    message: {
      type: String,
      required: true,
      trim: true,
    },
    type: {
      type: String,
      enum: ['Proposal', 'Approval', 'Rejection', 'Event', 'Registration', 'System'],
      default: 'System',
    },
    link: {
      type: String,
      default: '',
    },
    isRead: {
      type: Boolean,
      default: false,
    },
    relatedModel: {
      type: String,
      default: '',
    },
    relatedId: {
      type: mongoose.Schema.Types.ObjectId,
      default: null,
    },
    eventDetails: {
      eventTitle: { type: String, default: '' },
      eventDate: { type: Date, default: null },
      startTime: { type: String, default: '' },
      endTime: { type: String, default: '' },
      venue: { type: String, default: '' },
      organisingDepartment: { type: String, default: '' },
      participationCategory: { type: String, default: '' },
    },
    dedupeKey: {
      type: String,
      unique: true,
      sparse: true,
    },
  },
  { timestamps: true }
);

notificationSchema.index({ recipient: 1, createdAt: -1 });
notificationSchema.index({ recipient: 1, isRead: 1 });

module.exports = mongoose.model('Notification', notificationSchema);
