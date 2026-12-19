const mongoose = require('mongoose')
const Sprint = require('../models/Sprint')
const StudyTask = require('../models/StudyTask')
const PomodoroCompletion = require('../models/PomodoroCompletion')

const sprintStatuses = ['upcoming', 'active', 'completed']
const sprintFields = ['name', 'objective', 'startDate', 'endDate', 'status', 'retrospective']
const taskStatuses = ['Not Started', 'In Progress', 'Blocked', 'Needs Review', 'Done']
const priorities = ['Low', 'Medium', 'High', 'Urgent']
const itemTypes = ['Topic', 'Chapter', 'Assignment', 'Practice Set', 'Exam Prep', 'Other']
const taskFields = [
  'parentTaskId',
  'sprintId',
  'subject',
  'title',
  'description',
  'itemType',
  'priority',
  'status',
  'estimatedMinutes',
  'actualMinutes',
  'dueDate',
  'blockerExplanation',
  'needsRevision',
]

function sendError(res, status, message, errors) {
  return res.status(status).json({
    success: false,
    message,
    ...(errors ? { data: { errors } } : {}),
  })
}

function sendUnexpectedError(res, message, error) {
  console.error(message, error)
  return sendError(res, 500, message)
}

function validId(value) {
  return mongoose.Types.ObjectId.isValid(value)
}

function validDate(value) {
  return value === null || value === '' ||
    (typeof value === 'string' && !Number.isNaN(Date.parse(value)))
}

function pickFields(data, fields) {
  return Object.fromEntries(
    fields
      .filter((field) => Object.prototype.hasOwnProperty.call(data, field))
      .map((field) => [field, data[field]]),
  )
}

function validateSprint(data, creating) {
  const errors = []
  if (!data || typeof data !== 'object' || Array.isArray(data)) {
    return ['Request body must be an object.']
  }
  if (creating && (typeof data.name !== 'string' || !data.name.trim())) {
    errors.push('Sprint name is required.')
  }
  if ('name' in data && (typeof data.name !== 'string' || !data.name.trim() || data.name.length > 100)) {
    errors.push('Sprint name must contain 1 to 100 characters.')
  }
  if ('objective' in data && (typeof data.objective !== 'string' || data.objective.length > 1000)) {
    errors.push('Sprint objective must be 1000 characters or fewer.')
  }
  for (const field of ['startDate', 'endDate']) {
    if (creating && !data[field]) errors.push(`${field} is required.`)
    if (field in data && !validDate(data[field])) errors.push(`${field} must be a valid date.`)
  }
  if ('status' in data && !sprintStatuses.includes(data.status)) {
    errors.push('Sprint status is invalid.')
  }
  if ('retrospective' in data) {
    const retrospective = data.retrospective
    if (!retrospective || typeof retrospective !== 'object' || Array.isArray(retrospective)) {
      errors.push('Retrospective must be an object.')
    } else if (['worked', 'didNotWork', 'improve'].some((field) =>
      field in retrospective &&
      (typeof retrospective[field] !== 'string' || retrospective[field].length > 3000),
    )) {
      errors.push('Retrospective notes must be 3000 characters or fewer.')
    }
  }
  const start = 'startDate' in data ? Date.parse(data.startDate) : NaN
  const end = 'endDate' in data ? Date.parse(data.endDate) : NaN
  if (Number.isFinite(start) && Number.isFinite(end) && end < start) {
    errors.push('Sprint end date must be on or after its start date.')
  }
  return errors
}

function validateTask(data, creating) {
  const errors = []
  if (!data || typeof data !== 'object' || Array.isArray(data)) {
    return ['Request body must be an object.']
  }
  for (const field of ['subject', 'title']) {
    if (creating && (typeof data[field] !== 'string' || !data[field].trim())) {
      errors.push(`${field} is required.`)
    }
    if (field in data &&
      (typeof data[field] !== 'string' || !data[field].trim() ||
        data[field].length > (field === 'title' ? 180 : 100))) {
      errors.push(`${field} must be a non-empty string within its length limit.`)
    }
  }
  if ('description' in data &&
    (typeof data.description !== 'string' || data.description.length > 3000)) {
    errors.push('Description must be 3000 characters or fewer.')
  }
  if ('blockerExplanation' in data &&
    (typeof data.blockerExplanation !== 'string' || data.blockerExplanation.length > 1000)) {
    errors.push('Blocker explanation must be 1000 characters or fewer.')
  }
  if ('itemType' in data && !itemTypes.includes(data.itemType)) errors.push('Task type is invalid.')
  if ('priority' in data && !priorities.includes(data.priority)) errors.push('Task priority is invalid.')
  if ('status' in data && !taskStatuses.includes(data.status)) errors.push('Task status is invalid.')
  for (const field of ['estimatedMinutes', 'actualMinutes']) {
    if (field in data &&
      (!Number.isInteger(data[field]) || data[field] < (field === 'actualMinutes' ? 0 : 1) ||
        data[field] > (field === 'actualMinutes' ? 1000000 : 100000))) {
      errors.push(`${field} must be a valid whole number of minutes.`)
    }
  }
  if ('dueDate' in data && !validDate(data.dueDate)) errors.push('Due date must be valid.')
  if ('needsRevision' in data && typeof data.needsRevision !== 'boolean') {
    errors.push('Revision flag must be true or false.')
  }
  for (const field of ['sprintId', 'parentTaskId']) {
    if (field in data && data[field] !== null && data[field] !== '' && !validId(data[field])) {
      errors.push(`${field} is invalid.`)
    }
  }
  return errors
}

async function getSprints(req, res) {
  try {
    const sprints = await Sprint.find({ user: req.user.id }).sort({ startDate: -1 })
    return res.json({ success: true, data: sprints })
  } catch (error) {
    return sendUnexpectedError(res, 'Could not retrieve sprints.', error)
  }
}

async function createSprint(req, res) {
  const errors = validateSprint(req.body, true)
  if (errors.length) return sendError(res, 400, 'Invalid sprint data.', errors)
  try {
    if (req.body.status === 'active') {
      await Sprint.updateMany(
        { user: req.user.id, status: 'active' },
        { $set: { status: 'upcoming' } },
      )
    }
    const sprint = await Sprint.create({
      ...pickFields(req.body, sprintFields),
      user: req.user.id,
    })
    return res.status(201).json({ success: true, data: sprint })
  } catch (error) {
    if (error.name === 'ValidationError' || error.name === 'CastError') {
      return sendError(res, 400, 'Invalid sprint data.', [error.message])
    }
    return sendUnexpectedError(res, 'Could not create sprint.', error)
  }
}

async function updateSprint(req, res) {
  if (!validId(req.params.id)) return sendError(res, 400, 'Sprint ID is invalid.')
  const errors = validateSprint(req.body, false)
  if (errors.length) return sendError(res, 400, 'Invalid sprint data.', errors)
  try {
    const sprint = await Sprint.findOne({ _id: req.params.id, user: req.user.id })
    if (!sprint) return sendError(res, 404, 'Sprint not found.')
    const fields = pickFields(req.body, sprintFields)
    const startDate = fields.startDate ?? sprint.startDate
    const endDate = fields.endDate ?? sprint.endDate
    if (new Date(endDate) < new Date(startDate)) {
      return sendError(res, 400, 'Sprint end date must be on or after its start date.')
    }
    if (fields.status === 'active') {
      await Sprint.updateMany(
        { user: req.user.id, status: 'active', _id: { $ne: sprint._id } },
        { $set: { status: 'upcoming' } },
      )
    }
    Object.assign(sprint, fields)
    await sprint.save()
    return res.json({ success: true, data: sprint })
  } catch (error) {
    if (error.name === 'ValidationError' || error.name === 'CastError') {
      return sendError(res, 400, 'Invalid sprint data.', [error.message])
    }
    return sendUnexpectedError(res, 'Could not update sprint.', error)
  }
}

async function deleteSprint(req, res) {
  if (!validId(req.params.id)) return sendError(res, 400, 'Sprint ID is invalid.')
  try {
    const sprint = await Sprint.findOne({ _id: req.params.id, user: req.user.id })
    if (!sprint) return sendError(res, 404, 'Sprint not found.')
    const taskCount = await StudyTask.countDocuments({
      user: req.user.id,
      $or: [
        { sprint: sprint._id },
        { 'sprintHistory.fromSprint': sprint._id },
        { 'sprintHistory.toSprint': sprint._id },
      ],
    })
    if (taskCount) return sendError(res, 409, 'Move sprint tasks to the backlog before deleting this sprint.')
    await sprint.deleteOne()
    return res.json({ success: true, data: { id: String(sprint._id) } })
  } catch (error) {
    return sendUnexpectedError(res, 'Could not delete sprint.', error)
  }
}

async function getTasks(req, res) {
  const filter = { user: req.user.id }
  if (req.query.sprintId === 'backlog') filter.sprint = null
  else if (req.query.sprintId) {
    if (!validId(req.query.sprintId)) return sendError(res, 400, 'Sprint ID is invalid.')
    filter.sprint = req.query.sprintId
  }
  if (req.query.status) {
    if (!taskStatuses.includes(req.query.status)) {
      return sendError(res, 400, 'Task status is invalid.')
    }
    filter.status = req.query.status
  }
  try {
    const tasks = await StudyTask.find(filter).sort({ dueDate: 1, priority: -1, createdAt: -1 })
    const focusSessions = tasks.length
      ? await PomodoroCompletion.find({
          user: req.user.id,
          task: { $in: tasks.map((task) => task._id) },
        }).select('task durationMinutes')
      : []
    const focusMinutesByTask = new Map()
    focusSessions.forEach((session) => {
      const taskId = String(session.task)
      focusMinutesByTask.set(
        taskId,
        (focusMinutesByTask.get(taskId) || 0) + session.durationMinutes,
      )
    })
    return res.json({
      success: true,
      data: tasks.map((task) => ({
        ...task.toObject(),
        focusMinutes: focusMinutesByTask.get(String(task._id)) || 0,
      })),
    })
  } catch (error) {
    return sendUnexpectedError(res, 'Could not retrieve tasks.', error)
  }
}

async function createTask(req, res) {
  const errors = validateTask(req.body, true)
  if (errors.length) return sendError(res, 400, 'Invalid task data.', errors)
  try {
    const fields = pickFields(req.body, taskFields)
    if (fields.sprintId) {
      const sprint = await Sprint.findOne({ _id: fields.sprintId, user: req.user.id })
      if (!sprint) return sendError(res, 404, 'Sprint not found.')
    }
    if (fields.parentTaskId) {
      const parent = await StudyTask.findOne({ _id: fields.parentTaskId, user: req.user.id })
      if (!parent) return sendError(res, 404, 'Parent task not found.')
    }
    const task = await StudyTask.create({
      ...fields,
      sprint: fields.sprintId || null,
      parentTask: fields.parentTaskId || null,
      user: req.user.id,
      ...(fields.sprintId
        ? { sprintHistory: [{ toSprint: fields.sprintId, changedAt: new Date(), reason: 'assigned' }] }
        : {}),
      statusHistory: [{
        status: fields.status || 'Not Started',
        changedAt: new Date(),
      }],
    })
    return res.status(201).json({ success: true, data: task })
  } catch (error) {
    if (error.name === 'ValidationError' || error.name === 'CastError') {
      return sendError(res, 400, 'Invalid task data.', [error.message])
    }
    return sendUnexpectedError(res, 'Could not create task.', error)
  }
}

async function updateTask(req, res) {
  if (!validId(req.params.id)) return sendError(res, 400, 'Task ID is invalid.')
  const errors = validateTask(req.body, false)
  if (errors.length) return sendError(res, 400, 'Invalid task data.', errors)
  try {
    const task = await StudyTask.findOne({ _id: req.params.id, user: req.user.id })
    if (!task) return sendError(res, 404, 'Task not found.')
    const fields = pickFields(req.body, taskFields)
    if (Object.prototype.hasOwnProperty.call(fields, 'sprintId')) {
      const nextSprintId = fields.sprintId || null
      const previousSprintId = task.sprint ? String(task.sprint) : null
      if (nextSprintId) {
        const sprint = await Sprint.findOne({ _id: nextSprintId, user: req.user.id })
        if (!sprint) return sendError(res, 404, 'Sprint not found.')
      }
      if (String(nextSprintId || '') !== String(previousSprintId || '')) {
        task.sprintHistory.push({
          fromSprint: previousSprintId,
          toSprint: nextSprintId,
          changedAt: new Date(),
          reason: nextSprintId ? 'assigned' : 'removed',
        })
        task.sprint = nextSprintId
      }
    }
    if (Object.prototype.hasOwnProperty.call(fields, 'parentTaskId')) {
      const parentId = fields.parentTaskId || null
      if (parentId && (String(parentId) === String(task._id) ||
        !(await StudyTask.findOne({ _id: parentId, user: req.user.id })))) {
        return sendError(res, 400, 'Parent task must be another task owned by you.')
      }
      task.parentTask = parentId
    }
    if (fields.status && fields.status !== task.status) {
      task.statusHistory.push({ status: fields.status, changedAt: new Date() })
    }
    for (const [field, value] of Object.entries(fields)) {
      if (field !== 'sprintId' && field !== 'parentTaskId') task[field] = value
    }
    await task.save()
    return res.json({ success: true, data: task })
  } catch (error) {
    if (error.name === 'ValidationError' || error.name === 'CastError') {
      return sendError(res, 400, 'Invalid task data.', [error.message])
    }
    return sendUnexpectedError(res, 'Could not update task.', error)
  }
}

async function deleteTask(req, res) {
  if (!validId(req.params.id)) return sendError(res, 400, 'Task ID is invalid.')
  try {
    const task = await StudyTask.findOne({ _id: req.params.id, user: req.user.id })
    if (!task) return sendError(res, 404, 'Task not found.')
    if (task.sprint || task.sprintHistory.length > 0) {
      return sendError(res, 409, 'Tasks with sprint history cannot be deleted.')
    }
    if (await PomodoroCompletion.exists({ user: req.user.id, task: task._id })) {
      return sendError(res, 409, 'Tasks with recorded focus time cannot be deleted.')
    }
    if (await StudyTask.exists({ user: req.user.id, parentTask: task._id })) {
      return sendError(res, 409, 'Remove or reassign subtasks before deleting this task.')
    }
    await task.deleteOne()
    return res.json({ success: true, data: { id: String(task._id) } })
  } catch (error) {
    return sendUnexpectedError(res, 'Could not delete task.', error)
  }
}

async function carryOverTasks(req, res) {
  const { targetSprintId } = req.body || {}
  if (!validId(req.params.id) || !validId(targetSprintId)) {
    return sendError(res, 400, 'Source and target sprint IDs are required.')
  }
  if (String(req.params.id) === String(targetSprintId)) {
    return sendError(res, 400, 'Choose a different sprint for carry-over.')
  }
  try {
    const [source, target] = await Promise.all([
      Sprint.findOne({ _id: req.params.id, user: req.user.id }),
      Sprint.findOne({ _id: targetSprintId, user: req.user.id }),
    ])
    if (!source || !target) return sendError(res, 404, 'Sprint not found.')
    if (target.status === 'completed') return sendError(res, 400, 'Tasks cannot be moved into a completed sprint.')
    const tasks = await StudyTask.find({
      user: req.user.id,
      sprint: source._id,
      status: { $ne: 'Done' },
    })
    const changedAt = new Date()
    await Promise.all(tasks.map((task) => {
      task.sprintHistory.push({
        fromSprint: source._id,
        toSprint: target._id,
        changedAt,
        reason: 'carried-over',
      })
      task.sprint = target._id
      return task.save()
    }))
    return res.json({
      success: true,
      data: { movedCount: tasks.length, targetSprintId: String(target._id) },
    })
  } catch (error) {
    if (error.name === 'ValidationError' || error.name === 'CastError') {
      return sendError(res, 400, 'Could not carry over sprint tasks.', [error.message])
    }
    return sendUnexpectedError(res, 'Could not carry over sprint tasks.', error)
  }
}

module.exports = {
  carryOverTasks,
  createSprint,
  createTask,
  deleteSprint,
  deleteTask,
  getSprints,
  getTasks,
  updateSprint,
  updateTask,
}
