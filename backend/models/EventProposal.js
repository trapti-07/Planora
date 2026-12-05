const mongoose = require('mongoose');

const EVENT_CATEGORIES = [
  'Technical',
  'Cultural',
  'Sports',
  'Workshop',
  'Seminar',
  'Hackathon',
  'Social',
  'Other',
];

const PROPOSAL_STATUSES = [
  'Pending',
  'ForwardedToDirector',
  'Approved',
  'Rejected',
];

const eventProposalSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: [true, 'Event title is required'],
      trim: true,
      maxlength: [150, 'Title cannot exceed 150 characters'],
    },
    description: {
      type: String,
      required: [true, 'Event description is required'],
      trim: true,
      maxlength: [3000, 'Description cannot exceed 3000 characters'],
    },
    category: {
      type: String,
      enum: EVENT_CATEGORIES,
      required: [true, 'Category is required'],
    },
    eventDate: {
      type: Date,
      required: [true, 'Event date is required'],
    },
    registrationDeadline: {
      type: Date,
      default: null,
    },
    startTime: {
      type: String,
      required: [true, 'Start time is required'],
      match: [/^\d{2}:\d{2}$/, 'Start time must be in HH:MM format'],
    },
    endTime: {
      type: String,
      required: [true, 'End time is required'],
      match: [/^\d{2}:\d{2}$/, 'End time must be in HH:MM format'],
    },
    venue: {
      type: String,
      required: [true, 'Venue is required'],
      trim: true,
      maxlength: [150, 'Venue cannot exceed 150 characters'],
    },
    department: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Department',
      required: [true, 'Department is required'],
    },
    expectedParticipants: {
      type: Number,
      required: [true, 'Expected participants count is required'],
      min: [1, 'Expected participants must be at least 1'],
    },
    requiredFacilities: {
      type: String,
      trim: true,
      default: '',
    },
    posterUrl: {
      type: String,
      trim: true,
      default: '',
    },
    organiserContact: {
      name: { type: String, required: true, trim: true },
      email: { type: String, required: true, trim: true },
      phone: { type: String, trim: true, default: '' },
    },
    requiresInstituteApproval: {
      type: Boolean,
      default: false,
    },
    proposedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    status: {
      type: String,
      enum: PROPOSAL_STATUSES,
      default: 'Pending',
    },
    rejectionReason: {
      type: String,
      trim: true,
      default: '',
    },
    reviewedByHod: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    hodReviewedAt: {
      type: Date,
      default: null,
    },
    reviewedByDirector: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    directorReviewedAt: {
      type: Date,
      default: null,
    },
    publishedEvent: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Event',
      default: null,
    },
  },
  { timestamps: true }
);

eventProposalSchema.index({ department: 1, status: 1 });
eventProposalSchema.index({ proposedBy: 1, createdAt: -1 });
eventProposalSchema.index({ eventDate: 1, venue: 1 });

eventProposalSchema.statics.CATEGORIES = EVENT_CATEGORIES;
eventProposalSchema.statics.STATUSES = PROPOSAL_STATUSES;

module.exports = mongoose.model('EventProposal', eventProposalSchema);
