const mongoose = require('mongoose');

const eventSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: true,
      trim: true,
    },
    description: {
      type: String,
      required: true,
      trim: true,
    },
    category: {
      type: String,
      required: true,
    },
    eventDate: {
      type: Date,
      required: true,
    },
    registrationDeadline: {
      type: Date,
      default: null,
    },
    startTime: {
      type: String,
      required: true,
    },
    endTime: {
      type: String,
      required: true,
    },
    venue: {
      type: String,
      required: true,
      trim: true,
    },
    department: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Department',
      required: true,
    },
    expectedParticipants: {
      type: Number,
      required: true,
    },
    requiredFacilities: {
      type: String,
      default: '',
    },
    posterUrl: {
      type: String,
      default: '',
    },
    organiserContact: {
      name: { type: String, required: true },
      email: { type: String, required: true },
      phone: { type: String, default: '' },
    },
    proposal: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'EventProposal',
      required: true,
      unique: true,
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    approvedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    approvalLevel: {
      type: String,
      enum: ['Department', 'Institute'],
      default: 'Department',
    },
    status: {
      type: String,
      enum: ['Published', 'Cancelled', 'Completed'],
      default: 'Published',
    },
  },
  { timestamps: true }
);

eventSchema.index({ department: 1, eventDate: 1 });
eventSchema.index({ eventDate: 1, venue: 1 });

module.exports = mongoose.model('Event', eventSchema);
