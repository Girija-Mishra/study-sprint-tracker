const { afterEach, test } = require('node:test')
const assert = require('node:assert/strict')
const PomodoroCompletion = require('../src/models/PomodoroCompletion')
const User = require('../src/models/User')
const Friendship = require('../src/models/Friendship')
const StudySession = require('../src/models/StudySession')
const StudyTask = require('../src/models/StudyTask')
const {
  getLeaderboard,
  getProductivity,
  recordPomodoroCompletion,
  updateLeaderboardPreference,
  updateDailyGoal,
} = require('../src/controllers/productivityController')

const userId = '507f1f77bcf86cd799439011'
const sessionId = '550e8400-e29b-41d4-a716-446655440000'
const originals = new Map()

afterEach(() => {
  for (const [model, methods] of originals) {
    for (const [name, original] of methods) {
      if (original.owned) model[name] = original.value
      else delete model[name]
    }
  }
  originals.clear()
})

function replaceMethod(model, name, implementation) {
  if (!originals.has(model)) originals.set(model, new Map())
  const methods = originals.get(model)
  if (!methods.has(name)) {
    methods.set(name, {
      owned: Object.prototype.hasOwnProperty.call(model, name),
      value: model[name],
    })
  }
  model[name] = implementation
}

function makeResponse() {
  return {
    statusCode: 200,
    body: undefined,
    status(code) {
      this.statusCode = code
      return this
    },
    json(body) {
      this.body = body
      return this
    },
  }
}

test('daily goal changes validate bounds and persist an account-scoped history entry', async () => {
  let filter
  let update
  replaceMethod(User, 'findByIdAndUpdate', async (query, changes) => {
    filter = query
    update = changes
    return {
      dailyGoalMinutes: 150,
      dailyGoalHistory: [{ dateKey: '2026-12-19', goalMinutes: 150 }],
    }
  })

  const invalidResponse = makeResponse()
  await updateDailyGoal(
    { user: { id: userId }, body: { goalMinutes: 151, dateKey: '2026-12-19' } },
    invalidResponse,
  )
  assert.equal(invalidResponse.statusCode, 400)
  assert.equal(filter, undefined)

  const response = makeResponse()
  await updateDailyGoal(
    { user: { id: userId }, body: { goalMinutes: 150, dateKey: '2026-12-19' } },
    response,
  )

  assert.equal(filter, userId)
  assert.deepEqual(update.$set, { dailyGoalMinutes: 150 })
  assert.deepEqual(update.$push.dailyGoalHistory, {
    dateKey: '2026-12-19',
    goalMinutes: 150,
  })
  assert.equal(response.body.data.dailyGoalMinutes, 150)
})

test('productivity data reads Pomodoro records only for the authenticated account', async () => {
  let userFilter
  let pomodoroFilter
  replaceMethod(User, 'findById', (filter) => {
    userFilter = filter
    return {
      select: async () => ({
        dailyGoalMinutes: 120,
        dailyGoalHistory: [],
      }),
    }
  })
  replaceMethod(PomodoroCompletion, 'find', (filter) => {
    pomodoroFilter = filter
    return {
      sort: async () => [{
        _id: '507f1f77bcf86cd799439012',
        sessionId,
        studyDate: '2026-12-19',
        durationMinutes: 25,
        startedAt: new Date('2026-12-19T10:00:00Z'),
        completedAt: new Date('2026-12-19T10:25:00Z'),
      }],
    }
  })

  const response = makeResponse()
  await getProductivity({ user: { id: userId } }, response)

  assert.equal(userFilter, userId)
  assert.deepEqual(pomodoroFilter, { user: userId })
  assert.equal(response.body.data.pomodoroSessions[0].durationMinutes, 25)
  assert.equal(response.body.data.dailyGoalMinutes, 120)
})

test('incomplete or invalid Pomodoros are rejected without recording study time', async () => {
  let createCalls = 0
  replaceMethod(PomodoroCompletion, 'create', async () => {
    createCalls += 1
  })

  const incompleteResponse = makeResponse()
  await recordPomodoroCompletion(
    {
      user: { id: userId },
      body: {
        sessionId,
        studyDate: '2026-12-19',
        durationMinutes: 1,
        startedAt: new Date(Date.now() - 10_000).toISOString(),
      },
    },
    incompleteResponse,
  )
  assert.equal(incompleteResponse.statusCode, 400)
  assert.equal(createCalls, 0)

  const invalidDateResponse = makeResponse()
  await recordPomodoroCompletion(
    {
      user: { id: userId },
      body: {
        sessionId,
        studyDate: '2026-02-31',
        durationMinutes: 1,
        startedAt: new Date(Date.now() - 120_000).toISOString(),
      },
    },
    invalidDateResponse,
  )
  assert.equal(invalidDateResponse.statusCode, 400)
  assert.equal(createCalls, 0)
})

test('completed Pomodoros are owner-scoped and idempotent by session ID', async () => {
  let created
  let duplicateFilter
  const startedAt = new Date(Date.now() - 120_000)
  const completion = {
    _id: '507f1f77bcf86cd799439012',
    sessionId,
    studyDate: '2026-12-19',
    durationMinutes: 1,
    startedAt,
    completedAt: new Date(),
  }
  replaceMethod(PomodoroCompletion, 'create', async (value) => {
    created = value
    return { _id: completion._id, ...value }
  })

  const response = makeResponse()
  await recordPomodoroCompletion(
    {
      user: { id: userId },
      body: {
        sessionId,
        studyDate: '2026-12-19',
        durationMinutes: 1,
        startedAt: startedAt.toISOString(),
      },
    },
    response,
  )
  assert.equal(response.statusCode, 201)
  assert.equal(created.user, userId)
  assert.equal(created.sessionId, sessionId)
  assert.equal(response.body.data.completion.durationMinutes, 1)

  replaceMethod(PomodoroCompletion, 'create', async () => {
    const error = new Error('duplicate key')
    error.code = 11000
    throw error
  })
  replaceMethod(PomodoroCompletion, 'findOne', async (filter) => {
    duplicateFilter = filter
    return completion
  })
  const duplicateResponse = makeResponse()
  await recordPomodoroCompletion(
    {
      user: { id: userId },
      body: {
        sessionId,
        studyDate: '2026-12-19',
        durationMinutes: 1,
        startedAt: startedAt.toISOString(),
      },
    },
    duplicateResponse,
  )

  assert.deepEqual(duplicateFilter, { user: userId, sessionId })
  assert.equal(duplicateResponse.body.success, true)
  assert.equal(duplicateResponse.body.data.completion.sessionId, sessionId)
})

test('completed task focus blocks are linked only to a task owned by the authenticated user', async () => {
  const taskId = '507f1f77bcf86cd799439016'
  const startedAt = new Date(Date.now() - 120_000)
  let taskFilter
  let created
  replaceMethod(StudyTask, 'findOne', async (filter) => {
    taskFilter = filter
    return { _id: taskId }
  })
  replaceMethod(PomodoroCompletion, 'create', async (value) => {
    created = value
    return { _id: '507f1f77bcf86cd799439017', ...value }
  })

  const response = makeResponse()
  await recordPomodoroCompletion(
    {
      user: { id: userId },
      body: {
        sessionId,
        taskId,
        studyDate: '2026-12-19',
        durationMinutes: 1,
        startedAt: startedAt.toISOString(),
      },
    },
    response,
  )

  assert.deepEqual(taskFilter, { _id: taskId, user: userId })
  assert.equal(String(created.task), taskId)
  assert.equal(response.body.data.completion.taskId, taskId)
})

test('leaderboard includes only the current user and accepted friends who opted in', async () => {
  const friendId = '507f1f77bcf86cd799439014'
  const privateFriendId = '507f1f77bcf86cd799439015'
  let relationshipFilter
  let participantFilter
  replaceMethod(Friendship, 'find', async (filter) => {
    relationshipFilter = filter
    return [
      { requester: userId, recipient: friendId },
      { requester: privateFriendId, recipient: userId },
    ]
  })
  replaceMethod(User, 'find', (filter) => {
    participantFilter = filter
    return {
      select: async () => [
        { _id: userId, name: 'Me', shareLeaderboard: false },
        { _id: friendId, name: 'Shared friend', shareLeaderboard: true },
        { _id: privateFriendId, name: 'Private friend', shareLeaderboard: false },
      ],
    }
  })
  replaceMethod(StudySession, 'find', () => ({
    select: async () => [{ duration: 30 }],
  }))
  replaceMethod(PomodoroCompletion, 'find', (filter) => ({
    select: async () => filter.user === userId ? [{ durationMinutes: 25 }] : [],
  }))
  replaceMethod(StudyTask, 'countDocuments', async () => 2)

  const response = makeResponse()
  await getLeaderboard({ user: { id: userId } }, response)

  assert.deepEqual(relationshipFilter, {
    status: 'accepted',
    $or: [{ requester: userId }, { recipient: userId }],
  })
  assert.deepEqual(participantFilter._id.$in, [userId, friendId, privateFriendId])
  assert.deepEqual(response.body.data.map((entry) => entry.name).sort(), ['Me', 'Shared friend'])
  assert.equal(response.body.data.find((entry) => entry.isYou).studyMinutes, 55)
})

test('leaderboard preference rejects non-boolean values without updating the user', async () => {
  let updateCalls = 0
  replaceMethod(User, 'findByIdAndUpdate', async () => {
    updateCalls += 1
  })
  const response = makeResponse()

  await updateLeaderboardPreference(
    { user: { id: userId }, body: { shareLeaderboard: 'yes' } },
    response,
  )

  assert.equal(response.statusCode, 400)
  assert.equal(updateCalls, 0)
})
