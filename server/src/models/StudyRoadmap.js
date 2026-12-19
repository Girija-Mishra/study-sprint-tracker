const mongoose = require('mongoose')

const roadmapStatuses = ['Not Started', 'In Progress', 'Completed']
const priorities = ['Low', 'Medium', 'High']
const topicKinds = ['learning', 'revision', 'project', 'general']
const resourceSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true, maxlength: 160 },
    url: { type: String, trim: true, maxlength: 2048, default: '' },
    note: { type: String, trim: true, maxlength: 500, default: '' },
  },
  { _id: true },
)

const milestoneSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true, maxlength: 160 },
    description: { type: String, trim: true, maxlength: 1000, default: '' },
    targetDate: { type: Date },
    status: { type: String, enum: roadmapStatuses, default: 'Not Started' },
    order: { type: Number, min: 0, default: 0 },
  },
  { _id: true },
)

const subtopicSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 120 },
    description: { type: String, trim: true, maxlength: 500, default: '' },
    status: { type: String, enum: roadmapStatuses, default: 'Not Started' },
    priority: { type: String, enum: priorities, default: 'Medium' },
    targetDate: { type: Date },
    suggestedDurationMinutes: { type: Number, min: 1, max: 525600 },
    resources: { type: [resourceSchema], default: [] },
    notes: { type: String, trim: true, maxlength: 2000, default: '' },
    order: { type: Number, min: 0, default: 0 },
  },
  { _id: true },
)

const topicSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 120 },
    description: { type: String, trim: true, maxlength: 500, default: '' },
    status: { type: String, enum: roadmapStatuses, default: 'Not Started' },
    priority: { type: String, enum: priorities, default: 'Medium' },
    targetDate: { type: Date },
    suggestedDurationMinutes: { type: Number, min: 1, max: 525600 },
    learningObjectives: {
      type: [{ type: String, trim: true, maxlength: 500 }],
      default: [],
    },
    practicalExercises: {
      type: [{ type: String, trim: true, maxlength: 1000 }],
      default: [],
    },
    resources: { type: [resourceSchema], default: [] },
    notes: { type: String, trim: true, maxlength: 2000, default: '' },
    kind: { type: String, enum: topicKinds, default: 'general' },
    order: { type: Number, min: 0, default: 0 },
    subtopics: { type: [subtopicSchema], default: [] },
  },
  {
    _id: true,
    toJSON: { virtuals: true },
    toObject: { virtuals: true },
  },
)

function getProgress(items = []) {
  const total = items.length
  const completed = items.filter((item) => item.status === 'Completed').length
  const started = items.some((item) => item.status && item.status !== 'Not Started')

  return {
    progress: total ? Math.round((completed / total) * 100) : 0,
    status:
      total && completed === total
        ? 'Completed'
        : started
          ? 'In Progress'
          : 'Not Started',
    total,
    completed,
    remaining: total - completed,
  }
}

function getTopicItems(topics = []) {
  return topics.flatMap((topic) => [topic, ...(topic.subtopics || [])])
}

function getModuleItems(modules = []) {
  return modules.flatMap((entry) => getTopicItems(entry.topics || []))
}

const moduleSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true, maxlength: 160 },
    description: { type: String, trim: true, maxlength: 1000, default: '' },
    order: { type: Number, min: 0, default: 0 },
    suggestedDurationMinutes: { type: Number, min: 1, max: 525600 },
    targetDate: { type: Date },
    topics: { type: [topicSchema], default: [] },
    milestones: { type: [milestoneSchema], default: [] },
    notes: { type: String, trim: true, maxlength: 2000, default: '' },
  },
  {
    _id: true,
    toJSON: { virtuals: true },
    toObject: { virtuals: true },
  },
)

moduleSchema.virtual('progress').get(function moduleProgress() {
  return getProgress(getTopicItems(this.topics))
})

const finalProjectSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true, maxlength: 160 },
    description: { type: String, trim: true, maxlength: 2000, default: '' },
    suggestedDurationMinutes: { type: Number, min: 1, max: 525600 },
    targetDate: { type: Date },
    resources: { type: [resourceSchema], default: [] },
    notes: { type: String, trim: true, maxlength: 2000, default: '' },
  },
  { _id: false },
)

const generationSchema = new mongoose.Schema(
  {
    engine: { type: String, enum: ['curated-rule-based'], required: true },
    template: { type: String, required: true, trim: true, maxlength: 80 },
    skillLevel: { type: String, enum: ['Beginner', 'Intermediate', 'Advanced'] },
    generatedAt: { type: Date },
  },
  { _id: false },
)

const studyRoadmapSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    title: { type: String, required: true, trim: true, maxlength: 100 },
    subject: { type: String, required: true, trim: true, maxlength: 80 },
    description: { type: String, trim: true, maxlength: 1000, default: '' },
    startDate: { type: Date, required: true },
    targetDate: { type: Date, required: true },
    goal: { type: String, trim: true, maxlength: 500, default: '' },
    skillLevel: { type: String, enum: ['Beginner', 'Intermediate', 'Advanced'] },
    durationDays: { type: Number, min: 1, max: 365 },
    dailyStudyHours: { type: Number, min: 0.25, max: 16 },
    learningStyle: { type: String, trim: true, maxlength: 80, default: '' },
    includeProject: { type: Boolean, default: false },
    topics: { type: [topicSchema], default: [] },
    modules: { type: [moduleSchema], default: [] },
    milestones: { type: [milestoneSchema], default: [] },
    finalProject: { type: finalProjectSchema, default: undefined },
    generation: { type: generationSchema, default: undefined },
  },
  {
    timestamps: true,
    toJSON: { virtuals: true },
    toObject: { virtuals: true },
  },
)

function getRoadmapProgress(roadmap) {
  return roadmap.modules?.length
    ? getProgress(getModuleItems(roadmap.modules))
    : getProgress(getTopicItems(roadmap.topics))
}

studyRoadmapSchema.virtual('progress').get(function progress() {
  return getRoadmapProgress(this).progress
})

studyRoadmapSchema.virtual('status').get(function status() {
  return getRoadmapProgress(this).status
})

studyRoadmapSchema.virtual('totalTopics').get(function totalTopics() {
  return getRoadmapProgress(this).total
})

studyRoadmapSchema.virtual('completedTopics').get(function completedTopics() {
  return getRoadmapProgress(this).completed
})

studyRoadmapSchema.virtual('remainingTopics').get(function remainingTopics() {
  return getRoadmapProgress(this).remaining
})

module.exports = mongoose.model('StudyRoadmap', studyRoadmapSchema)
