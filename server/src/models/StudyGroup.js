const mongoose = require('mongoose')

const groupMemberSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    role: { type: String, enum: ['owner', 'member'], required: true },
    joinedAt: { type: Date, default: Date.now },
  },
  { _id: false },
)

const focusTimerSchema = new mongoose.Schema(
  {
    status: {
      type: String,
      enum: ['idle', 'running', 'paused', 'ended'],
      default: 'idle',
      required: true,
    },
    durationSeconds: {
      type: Number,
      min: 60,
      max: 10_800,
      default: 1_500,
      required: true,
    },
    pausedRemainingSeconds: { type: Number, min: 0, max: 10_800, default: 0 },
    startedAt: { type: Date, default: null },
    endsAt: { type: Date, default: null },
    endedAt: { type: Date, default: null },
    updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  },
  { _id: false },
)

const studyGroupSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 80 },
    description: { type: String, trim: true, maxlength: 500, default: '' },
    owner: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    members: { type: [groupMemberSchema], default: [] },
    focusTimer: { type: focusTimerSchema, default: () => ({}) },
    inviteCodeHash: { type: String, required: true, unique: true, select: false },
    inviteCodeExpiresAt: { type: Date, required: true },
    inviteCodeUsedAt: { type: Date, default: null },
  },
  { timestamps: true },
)

studyGroupSchema.index({ 'members.user': 1 })

module.exports = mongoose.model('StudyGroup', studyGroupSchema)
