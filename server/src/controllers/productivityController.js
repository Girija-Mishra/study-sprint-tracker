const PomodoroCompletion = require('../models/PomodoroCompletion')
const StudyTask = require('../models/StudyTask')
const mongoose = require('mongoose')
const Friendship = require('../models/Friendship')
const StudySession = require('../models/StudySession')
const User = require('../models/User')

const MIN_DAILY_GOAL_MINUTES = 15
const MAX_DAILY_GOAL_MINUTES = 720
const MAX_FOCUS_MINUTES = 120
const UUID_PATTERN = /^[\da-f]{8}-[\da-f]{4}-[1-8][\da-f]{3}-[89ab][\da-f]{3}-[\da-f]{12}$/i
const DATE_KEY_PATTERN = /^\d{4}-\d{2}-\d{2}$/

function sendError(res, status, message) {
  return res.status(status).json({ success: false, message })
}

function sendUnexpectedError(res, message, error) {
  console.error(message, error)
  return sendError(res, 500, message)
}

function validDateKey(value) {
  if (typeof value !== 'string' || !DATE_KEY_PATTERN.test(value)) return false
  const [year, month, day] = value.split('-').map(Number)
  const date = new Date(Date.UTC(year, month - 1, day))
  return date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
}

function serializePomodoro(completion) {
  return {
    id: String(completion._id),
    sessionId: completion.sessionId,
    taskId: completion.task ? String(completion.task) : null,
    studyDate: completion.studyDate,
    durationMinutes: completion.durationMinutes,
    startedAt: completion.startedAt,
    completedAt: completion.completedAt,
  }
}

async function getProductivity(req, res) {
  try {
    const [user, pomodoros] = await Promise.all([
      User.findById(req.user.id).select('dailyGoalMinutes dailyGoalHistory shareLeaderboard'),
      PomodoroCompletion.find({ user: req.user.id })
        .sort({ completedAt: -1 }),
    ])
    if (!user) return sendError(res, 404, 'User not found.')
    return res.json({
      success: true,
      data: {
        dailyGoalMinutes: user.dailyGoalMinutes || 120,
        dailyGoalHistory: user.dailyGoalHistory || [],
        shareLeaderboard: Boolean(user.shareLeaderboard),
        pomodoroSessions: pomodoros.map(serializePomodoro),
      },
    })
  } catch (error) {
    return sendUnexpectedError(res, 'Could not retrieve productivity data.', error)
  }
}

async function updateLeaderboardPreference(req, res) {
  if (typeof req.body?.shareLeaderboard !== 'boolean') {
    return sendError(res, 400, 'Leaderboard sharing must be true or false.')
  }
  try {
    const user = await User.findByIdAndUpdate(
      req.user.id,
      { $set: { shareLeaderboard: req.body.shareLeaderboard } },
      { new: true, runValidators: true },
    ).select('shareLeaderboard')
    if (!user) return sendError(res, 404, 'User not found.')
    return res.json({
      success: true,
      data: { shareLeaderboard: Boolean(user.shareLeaderboard) },
    })
  } catch (error) {
    return sendUnexpectedError(res, 'Could not update leaderboard settings.', error)
  }
}

async function getLeaderboard(req, res) {
  try {
    const relationships = await Friendship.find({
      status: 'accepted',
      $or: [{ requester: req.user.id }, { recipient: req.user.id }],
    })
    const friendIds = [...new Set(relationships.map((relationship) =>
      String(relationship.requester) === req.user.id
        ? String(relationship.recipient)
        : String(relationship.requester),
    ))]
    const visibleIds = [...new Set([req.user.id, ...friendIds])]
    const users = await User.find({ _id: { $in: visibleIds } })
      .select('_id name username shareLeaderboard')
    const participants = users.filter((user) =>
      String(user._id) === req.user.id || user.shareLeaderboard,
    )
    const weekStart = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000)
    const weekEnd = new Date()
    const entries = await Promise.all(participants.map(async (user) => {
      const ownerId = user._id
      const [sessions, pomodoros, completedTasks] = await Promise.all([
        StudySession.find({
          user: ownerId,
          date: { $gte: weekStart, $lte: weekEnd },
        }).select('duration'),
        PomodoroCompletion.find({
          user: ownerId,
          completedAt: { $gte: weekStart, $lte: weekEnd },
        }).select('durationMinutes'),
        StudyTask.countDocuments({
          user: ownerId,
          status: 'Done',
          updatedAt: { $gte: weekStart, $lte: weekEnd },
        }),
      ])
      const studyMinutes = sessions.reduce((sum, session) => sum + session.duration, 0) +
        pomodoros.reduce((sum, session) => sum + session.durationMinutes, 0)
      return {
        userId: String(ownerId),
        name: user.name,
        username: user.username || '',
        studyMinutes,
        completedTasks,
        isYou: String(ownerId) === req.user.id,
      }
    }))
    entries.sort((first, second) =>
      second.studyMinutes - first.studyMinutes ||
      second.completedTasks - first.completedTasks ||
      first.name.localeCompare(second.name),
    )
    return res.json({
      success: true,
      data: entries.map((entry, index) => ({ ...entry, rank: index + 1 })),
    })
  } catch (error) {
    return sendUnexpectedError(res, 'Could not retrieve leaderboard.', error)
  }
}

async function updateDailyGoal(req, res) {
  const { goalMinutes, dateKey } = req.body || {}
  if (
    !Number.isInteger(goalMinutes) ||
    goalMinutes < MIN_DAILY_GOAL_MINUTES ||
    goalMinutes > MAX_DAILY_GOAL_MINUTES ||
    goalMinutes % 15 !== 0
  ) {
    return sendError(res, 400, 'Daily goal must be 15-minute increments from 15 to 720 minutes.')
  }
  if (!validDateKey(dateKey)) {
    return sendError(res, 400, 'A valid local goal date is required.')
  }

  try {
    const user = await User.findByIdAndUpdate(
      req.user.id,
      {
        $set: { dailyGoalMinutes: goalMinutes },
        $push: { dailyGoalHistory: { dateKey, goalMinutes } },
      },
      { new: true, runValidators: true },
    )
    if (!user) return sendError(res, 404, 'User not found.')
    return res.json({
      success: true,
      data: {
        dailyGoalMinutes: user.dailyGoalMinutes,
        dailyGoalHistory: user.dailyGoalHistory,
      },
    })
  } catch (error) {
    return sendUnexpectedError(res, 'Could not update daily goal.', error)
  }
}

async function recordPomodoroCompletion(req, res) {
  const {
    sessionId,
    taskId: taskIdValue,
    studyDate,
    durationMinutes,
    startedAt: startedAtValue,
  } = req.body || {}
  if (typeof sessionId !== 'string' || !UUID_PATTERN.test(sessionId)) {
    return sendError(res, 400, 'The Pomodoro session ID is invalid.')
  }
  if (
    !Number.isInteger(durationMinutes) ||
    durationMinutes < 1 ||
    durationMinutes > MAX_FOCUS_MINUTES
  ) {
    return sendError(res, 400, 'Focus duration must be between 1 and 120 minutes.')
  }
  if (!validDateKey(studyDate)) {
    return sendError(res, 400, 'A valid study date is required.')
  }
  if (
    taskIdValue !== undefined &&
    taskIdValue !== null &&
    taskIdValue !== '' &&
    !mongoose.Types.ObjectId.isValid(taskIdValue)
  ) {
    return sendError(res, 400, 'The associated task is invalid.')
  }
  const startedAt = new Date(startedAtValue)
  if (
    typeof startedAtValue !== 'string' ||
    Number.isNaN(startedAt.getTime())
  ) {
    return sendError(res, 400, 'The Pomodoro start time is invalid.')
  }
  const completedAt = new Date()
  const elapsedMilliseconds = completedAt.getTime() - startedAt.getTime()
  if (elapsedMilliseconds < durationMinutes * 60_000 - 5_000) {
    return sendError(res, 400, 'The focus period must finish before it can be recorded.')
  }

  try {
    const taskId = taskIdValue || null
    if (taskId && !(await StudyTask.findOne({ _id: taskId, user: req.user.id }))) {
      return sendError(res, 404, 'Associated task not found.')
    }
    const completion = await PomodoroCompletion.create({
      user: req.user.id,
      task: taskId,
      sessionId,
      studyDate,
      durationMinutes,
      startedAt,
      completedAt,
    })
    return res.status(201).json({
      success: true,
      data: { completion: serializePomodoro(completion) },
    })
  } catch (error) {
    if (error.code === 11000) {
      try {
        const existing = await PomodoroCompletion.findOne({
          user: req.user.id,
          sessionId,
        })
        if (existing) {
          return res.json({
            success: true,
            data: { completion: serializePomodoro(existing) },
          })
        }
      } catch (lookupError) {
        return sendUnexpectedError(
          res,
          'Could not confirm the saved Pomodoro session.',
          lookupError,
        )
      }
    }
    return sendUnexpectedError(res, 'Could not record Pomodoro completion.', error)
  }
}

module.exports = {
  getLeaderboard,
  getProductivity,
  recordPomodoroCompletion,
  updateLeaderboardPreference,
  updateDailyGoal,
}
