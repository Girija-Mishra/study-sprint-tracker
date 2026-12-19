const mongoose = require('mongoose')

const taskStatuses = [
  'Not Started',
  'In Progress',
  'Blocked',
  'Needs Review',
  'Done',
]
const priorities = ['Low', 'Medium', 'High', 'Urgent']
const itemTypes = ['Topic', 'Chapter', 'Assignment', 'Practice Set', 'Exam Prep', 'Other']

const sprintHistorySchema = new mongoose.Schema(
  {
    fromSprint: { type: mongoose.Schema.Types.ObjectId, ref: 'Sprint', default: null },
    toSprint: { type: mongoose.Schema.Types.ObjectId, ref: 'Sprint', default: null },
    changedAt: { type: Date, required: true },
    reason: { type: String, enum: ['assigned', 'removed', 'carried-over'], required: true },
  },
  { _id: false },
)

const statusHistorySchema = new mongoose.Schema(
  {
    status: { type: String, enum: taskStatuses, required: true },
    changedAt: { type: Date, required: true },
  },
  { _id: false },
)

const studyTaskSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    parentTask: { type: mongoose.Schema.Types.ObjectId, ref: 'StudyTask', default: null },
    sprint: { type: mongoose.Schema.Types.ObjectId, ref: 'Sprint', default: null },
    subject: { type: String, required: true, trim: true, maxlength: 100 },
    title: { type: String, required: true, trim: true, maxlength: 180 },
    description: { type: String, trim: true, maxlength: 3000, default: '' },
    itemType: { type: String, enum: itemTypes, default: 'Topic' },
    priority: { type: String, enum: priorities, default: 'Medium' },
    status: { type: String, enum: taskStatuses, default: 'Not Started' },
    estimatedMinutes: { type: Number, min: 1, max: 100000, default: 25 },
    actualMinutes: { type: Number, min: 0, max: 1000000, default: 0 },
    dueDate: { type: Date, default: null },
    blockerExplanation: { type: String, trim: true, maxlength: 1000, default: '' },
    needsRevision: { type: Boolean, default: false },
    sprintHistory: { type: [sprintHistorySchema], default: [] },
    statusHistory: { type: [statusHistorySchema], default: [] },
  },
  { timestamps: true },
)

studyTaskSchema.index({ user: 1, sprint: 1, status: 1 })
studyTaskSchema.index({ user: 1, dueDate: 1 })

module.exports = mongoose.model('StudyTask', studyTaskSchema)
