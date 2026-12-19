const mongoose = require('mongoose')

const sprintSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    name: { type: String, required: true, trim: true, maxlength: 100 },
    objective: { type: String, trim: true, maxlength: 1000, default: '' },
    startDate: { type: Date, required: true },
    endDate: { type: Date, required: true },
    status: {
      type: String,
      enum: ['upcoming', 'active', 'completed'],
      default: 'upcoming',
    },
    retrospective: {
      worked: { type: String, trim: true, maxlength: 3000, default: '' },
      didNotWork: { type: String, trim: true, maxlength: 3000, default: '' },
      improve: { type: String, trim: true, maxlength: 3000, default: '' },
    },
  },
  { timestamps: true },
)

sprintSchema.index({ user: 1, startDate: -1 })

module.exports = mongoose.model('Sprint', sprintSchema)
