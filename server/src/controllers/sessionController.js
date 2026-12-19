const StudySession = require('../models/StudySession')
const mongoose = require('mongoose')

const allowedStatuses = ['Pending', 'In Progress', 'Completed']

function validateSessionData(data, isCreating = false) {
  const errors = []
  const requiredFields = isCreating
    ? ['subject', 'goal', 'date', 'duration']
    : []

  if (!data || typeof data !== 'object' || Array.isArray(data)) {
    return ['Request body must be an object.']
  }

  for (const field of requiredFields) {
    if (data[field] === undefined || data[field] === '') {
      errors.push(`${field} is required.`)
    }
  }

  if (
    'subject' in data &&
    (typeof data.subject !== 'string' || !data.subject.trim())
  ) {
    errors.push('Subject must be a non-empty string.')
  }

  if (
    'goal' in data &&
    (typeof data.goal !== 'string' || !data.goal.trim())
  ) {
    errors.push('Goal must be a non-empty string.')
  }

  if (
    'date' in data &&
    (typeof data.date !== 'string' ||
      !data.date.trim() ||
      Number.isNaN(Date.parse(data.date)))
  ) {
    errors.push('Date must be a valid date.')
  }

  if (
    'duration' in data &&
    (typeof data.duration !== 'number' ||
      !Number.isFinite(data.duration) ||
      data.duration < 1)
  ) {
    errors.push('Duration must be a positive number of at least 1.')
  }

  if ('status' in data && !allowedStatuses.includes(data.status)) {
    errors.push('Status must be Pending, In Progress, or Completed.')
  }

  return errors
}

function sendValidationError(res, errors) {
  return res.status(400).json({
    success: false,
    message: 'Invalid study session data',
    data: { errors },
  })
}

function sendUnexpectedError(res, message, error) {
  console.error(message, error)
  return res.status(500).json({
    success: false,
    message,
  })
}

function getSessionFields(data) {
  const fields = {}

  for (const field of ['subject', 'goal', 'date', 'duration', 'status']) {
    if (Object.prototype.hasOwnProperty.call(data, field)) {
      fields[field] = data[field]
    }
  }

  return fields
}

async function getSessions(req, res) {
  try {
    const sessions = await StudySession.find({ user: req.user.id }).sort({
      date: -1,
    })

    res.json({
      success: true,
      message: 'Study sessions retrieved successfully',
      data: sessions,
    })
  } catch (error) {
    return sendUnexpectedError(
      res,
      'Could not retrieve study sessions',
      error,
    )
  }
}

async function createSession(req, res) {
  const errors = validateSessionData(req.body, true)

  if (errors.length > 0) {
    return sendValidationError(res, errors)
  }

  try {
    const session = await StudySession.create({
      ...getSessionFields(req.body),
      user: req.user.id,
    })

    res.status(201).json({
      success: true,
      message: 'Study session created successfully',
      data: session,
    })
  } catch (error) {
    if (error.name === 'ValidationError' || error.name === 'CastError') {
      return sendValidationError(res, [error.message])
    }

    return sendUnexpectedError(res, 'Could not create study session', error)
  }
}

async function updateSession(req, res) {
  if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
    return sendValidationError(res, ['The session ID is invalid.'])
  }

  const errors = validateSessionData(req.body)

  if (errors.length > 0) {
    return sendValidationError(res, errors)
  }

  try {
    const session = await StudySession.findOneAndUpdate(
      { _id: req.params.id, user: req.user.id },
      getSessionFields(req.body),
      { new: true, runValidators: true },
    )

    if (!session) {
      return res.status(404).json({
        success: false,
        message: 'Study session not found',
      })
    }

    res.json({
      success: true,
      message: 'Study session updated successfully',
      data: session,
    })
  } catch (error) {
    if (error.name === 'ValidationError' || error.name === 'CastError') {
      return sendValidationError(res, [error.message])
    }

    return sendUnexpectedError(res, 'Could not update study session', error)
  }
}

async function deleteSession(req, res) {
  if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
    return sendValidationError(res, ['The session ID is invalid.'])
  }

  try {
    const session = await StudySession.findOneAndDelete({
      _id: req.params.id,
      user: req.user.id,
    })

    if (!session) {
      return res.status(404).json({
        success: false,
        message: 'Study session not found',
      })
    }

    res.json({
      success: true,
      message: 'Study session deleted successfully',
      data: session,
    })
  } catch (error) {
    return sendUnexpectedError(res, 'Could not delete study session', error)
  }
}

module.exports = {
  getSessions,
  createSession,
  updateSession,
  deleteSession,
}
