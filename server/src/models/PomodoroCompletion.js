const mongoose = require('mongoose')

const pomodoroCompletionSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    task: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'StudyTask',
      default: null,
    },
    sessionId: { type: String, required: true },
    studyDate: {
      type: String,
      required: true,
      match: /^\d{4}-\d{2}-\d{2}$/,
    },
    durationMinutes: {
      type: Number,
      min: 1,
      max: 120,
      required: true,
    },
    startedAt: { type: Date, required: true },
    completedAt: { type: Date, required: true },
  },
  { timestamps: true },
)

pomodoroCompletionSchema.index(
  { user: 1, sessionId: 1 },
  { unique: true },
)
pomodoroCompletionSchema.index({ user: 1, studyDate: 1 })
pomodoroCompletionSchema.index({ user: 1, task: 1 })

module.exports = mongoose.model('PomodoroCompletion', pomodoroCompletionSchema)
