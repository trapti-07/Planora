const mongoose = require('mongoose');

const approvalHistorySchema = new mongoose.Schema(
  {
    proposal: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'EventProposal',
      required: true,
    },
    event: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Event',
      default: null,
    },
    action: {
      type: String,
      enum: ['Submitted', 'ForwardedToDirector', 'Approved', 'Rejected'],
      required: true,
    },
    actor: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    actorName: {
      type: String,
      required: true,
    },
    actorRole: {
      type: String,
      required: true,
    },
    comment: {
      type: String,
      trim: true,
      default: '',
    },
    timestamp: {
      type: Date,
      default: Date.now,
    },
  },
  { timestamps: true }
);

approvalHistorySchema.index({ proposal: 1, timestamp: 1 });

module.exports = mongoose.model('ApprovalHistory', approvalHistorySchema);
