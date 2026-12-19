const mongoose = require('mongoose')
const StudyGroup = require('../models/StudyGroup')
const groupPresence = require('../services/groupPresence')
const { serializeFocusTimer } = require('../services/focusTimer')

const MIN_DURATION_MINUTES = 1
const MAX_DURATION_MINUTES = 180

function sendError(res, status, message) {
  return res.status(status).json({ success: false, message })
}

function sendUnexpectedError(res, message, error) {
  console.error(message, error)
  return sendError(res, 500, message)
}

function validId(value) {
  return mongoose.Types.ObjectId.isValid(value)
}

function publishTimer(groupId, group, now) {
  const focusTimer = serializeFocusTimer(group.focusTimer, now)
  groupPresence.publishToGroup(groupId, {
    type: 'focus-timer',
    groupId: String(groupId),
    focusTimer,
  })
  return focusTimer
}

async function groupNotFound(req) {
  return !(await StudyGroup.exists({
    _id: req.params.groupId,
    'members.user': req.user.id,
  }))
}

async function startFocusTimer(req, res) {
  const { groupId } = req.params
  const { durationMinutes } = req.body || {}
  if (!validId(groupId)) return sendError(res, 400, 'The study group ID is invalid.')
  if (
    !Number.isInteger(durationMinutes) ||
    durationMinutes < MIN_DURATION_MINUTES ||
    durationMinutes > MAX_DURATION_MINUTES
  ) {
    return sendError(res, 400, 'Focus duration must be between 1 and 180 minutes.')
  }

  try {
    const now = new Date()
    const group = await StudyGroup.findOneAndUpdate(
      {
        _id: groupId,
        'members.user': req.user.id,
        $or: [
          { 'focusTimer.status': { $nin: ['running', 'paused'] } },
          { 'focusTimer.status': 'running', 'focusTimer.endsAt': { $lte: now } },
        ],
      },
      {
        $set: {
          focusTimer: {
            status: 'running',
            durationSeconds: durationMinutes * 60,
            pausedRemainingSeconds: 0,
            startedAt: now,
            endsAt: new Date(now.getTime() + durationMinutes * 60_000),
            endedAt: null,
            updatedBy: req.user.id,
          },
        },
      },
      { new: true, runValidators: true },
    )
    if (!group) {
      if (await groupNotFound(req)) return sendError(res, 404, 'Study group not found.')
      return sendError(res, 409, 'A focus session is already running or paused.')
    }

    const focusTimer = publishTimer(groupId, group, now)
    return res.status(201).json({ success: true, data: { focusTimer } })
  } catch (error) {
    return sendUnexpectedError(res, 'Could not start the focus session.', error)
  }
}

async function pauseFocusTimer(req, res) {
  const { groupId } = req.params
  if (!validId(groupId)) return sendError(res, 400, 'The study group ID is invalid.')

  try {
    const now = new Date()
    const currentGroup = await StudyGroup.findOne({
      _id: groupId,
      'members.user': req.user.id,
    })
    if (!currentGroup) return sendError(res, 404, 'Study group not found.')
    const timer = currentGroup.focusTimer
    const remainingSeconds = timer?.endsAt
      ? Math.max(0, Math.ceil((new Date(timer.endsAt).getTime() - now.getTime()) / 1000))
      : 0
    if (timer?.status !== 'running' || remainingSeconds === 0) {
      if (timer?.status === 'running' && remainingSeconds === 0) {
        const endedGroup = await StudyGroup.findOneAndUpdate(
          {
            _id: groupId,
            'members.user': req.user.id,
            'focusTimer.status': 'running',
            'focusTimer.endsAt': timer.endsAt,
          },
          {
            $set: {
              'focusTimer.status': 'ended',
              'focusTimer.endsAt': null,
              'focusTimer.pausedRemainingSeconds': 0,
              'focusTimer.endedAt': now,
              'focusTimer.updatedBy': req.user.id,
            },
          },
          { new: true },
        )
        if (endedGroup) publishTimer(groupId, endedGroup, now)
      }
      return sendError(res, 409, 'There is no running focus session to pause.')
    }

    const group = await StudyGroup.findOneAndUpdate(
      {
        _id: groupId,
        'members.user': req.user.id,
        'focusTimer.status': 'running',
        'focusTimer.endsAt': timer.endsAt,
      },
      {
        $set: {
          'focusTimer.status': 'paused',
          'focusTimer.endsAt': null,
          'focusTimer.pausedRemainingSeconds': remainingSeconds,
          'focusTimer.updatedBy': req.user.id,
        },
      },
      { new: true },
    )
    if (!group) return sendError(res, 409, 'The focus session changed. Refresh and try again.')

    const focusTimer = publishTimer(groupId, group, now)
    return res.json({ success: true, data: { focusTimer } })
  } catch (error) {
    return sendUnexpectedError(res, 'Could not pause the focus session.', error)
  }
}

async function resumeFocusTimer(req, res) {
  const { groupId } = req.params
  if (!validId(groupId)) return sendError(res, 400, 'The study group ID is invalid.')

  try {
    const now = new Date()
    const currentGroup = await StudyGroup.findOne({
      _id: groupId,
      'members.user': req.user.id,
    })
    if (!currentGroup) return sendError(res, 404, 'Study group not found.')
    const timer = currentGroup.focusTimer
    if (timer?.status !== 'paused' || timer.pausedRemainingSeconds <= 0) {
      return sendError(res, 409, 'There is no paused focus session to resume.')
    }
    const group = await StudyGroup.findOneAndUpdate(
      {
        _id: groupId,
        'members.user': req.user.id,
        'focusTimer.status': 'paused',
        'focusTimer.pausedRemainingSeconds': timer.pausedRemainingSeconds,
      },
      {
        $set: {
          'focusTimer.status': 'running',
          'focusTimer.endsAt': new Date(now.getTime() + timer.pausedRemainingSeconds * 1000),
          'focusTimer.pausedRemainingSeconds': 0,
          'focusTimer.updatedBy': req.user.id,
        },
      },
      { new: true },
    )
    if (!group) return sendError(res, 409, 'The focus session changed. Refresh and try again.')

    const focusTimer = publishTimer(groupId, group, now)
    return res.json({ success: true, data: { focusTimer } })
  } catch (error) {
    return sendUnexpectedError(res, 'Could not resume the focus session.', error)
  }
}

async function endFocusTimer(req, res) {
  const { groupId } = req.params
  if (!validId(groupId)) return sendError(res, 400, 'The study group ID is invalid.')

  try {
    const now = new Date()
    const group = await StudyGroup.findOneAndUpdate(
      {
        _id: groupId,
        'members.user': req.user.id,
        'focusTimer.status': { $in: ['running', 'paused'] },
      },
      {
        $set: {
          'focusTimer.status': 'ended',
          'focusTimer.endsAt': null,
          'focusTimer.pausedRemainingSeconds': 0,
          'focusTimer.endedAt': now,
          'focusTimer.updatedBy': req.user.id,
        },
      },
      { new: true },
    )
    if (!group) {
      if (await groupNotFound(req)) return sendError(res, 404, 'Study group not found.')
      return sendError(res, 409, 'There is no active focus session to end.')
    }

    const focusTimer = publishTimer(groupId, group, now)
    return res.json({ success: true, data: { focusTimer } })
  } catch (error) {
    return sendUnexpectedError(res, 'Could not end the focus session.', error)
  }
}

module.exports = {
  endFocusTimer,
  pauseFocusTimer,
  resumeFocusTimer,
  startFocusTimer,
}
