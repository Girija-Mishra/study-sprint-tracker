const { afterEach, test } = require('node:test')
const assert = require('node:assert/strict')
const StudyGroup = require('../src/models/StudyGroup')
const groupPresence = require('../src/services/groupPresence')
const { serializeFocusTimer } = require('../src/services/focusTimer')
const {
  endFocusTimer,
  pauseFocusTimer,
  resumeFocusTimer,
  startFocusTimer,
} = require('../src/controllers/focusTimerController')

const ownerId = '507f1f77bcf86cd799439011'
const outsiderId = '507f191e810c19729de860ea'
const groupId = '507f1f77bcf86cd799439014'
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

function replaceMethod(target, name, implementation) {
  if (!originals.has(target)) originals.set(target, new Map())
  const methods = originals.get(target)
  if (!methods.has(name)) {
    methods.set(name, {
      owned: Object.prototype.hasOwnProperty.call(target, name),
      value: target[name],
    })
  }
  target[name] = implementation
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

test('focus timer start validates duration and atomically scopes writes to group members', async () => {
  let filter
  let update
  let published
  replaceMethod(StudyGroup, 'findOneAndUpdate', async (query, changes) => {
    filter = query
    update = changes
    return { _id: groupId, focusTimer: changes.$set.focusTimer }
  })
  replaceMethod(groupPresence, 'publishToGroup', (id, event) => {
    published = { id, event }
  })

  const invalidResponse = makeResponse()
  await startFocusTimer(
    { params: { groupId }, body: { durationMinutes: 181 }, user: { id: ownerId } },
    invalidResponse,
  )
  assert.equal(invalidResponse.statusCode, 400)
  assert.equal(filter, undefined)

  const response = makeResponse()
  await startFocusTimer(
    { params: { groupId }, body: { durationMinutes: 30 }, user: { id: ownerId } },
    response,
  )

  assert.equal(filter._id, groupId)
  assert.equal(filter['members.user'], ownerId)
  assert.equal(update.$set.focusTimer.status, 'running')
  assert.equal(update.$set.focusTimer.durationSeconds, 1800)
  assert.equal(
    update.$set.focusTimer.endsAt.getTime() - update.$set.focusTimer.startedAt.getTime(),
    30 * 60 * 1000,
  )
  assert.equal(response.body.data.focusTimer.status, 'running')
  assert.equal(published.id, groupId)
  assert.equal(published.event.type, 'focus-timer')
})

test('non-members cannot start a focus timer', async () => {
  let updateFilter
  replaceMethod(StudyGroup, 'findOneAndUpdate', async (filter) => {
    updateFilter = filter
    return null
  })
  replaceMethod(StudyGroup, 'exists', async (filter) => {
    assert.equal(filter['members.user'], outsiderId)
    return null
  })

  const response = makeResponse()
  await startFocusTimer(
    { params: { groupId }, body: { durationMinutes: 25 }, user: { id: outsiderId } },
    response,
  )

  assert.equal(updateFilter['members.user'], outsiderId)
  assert.equal(response.statusCode, 404)
})

test('pause and resume persist server-calculated remaining time and broadcast updates', async () => {
  let pauseFilter
  let pauseUpdate
  let resumeFilter
  let resumeUpdate
  const broadcasts = []
  replaceMethod(StudyGroup, 'findOne', async () => ({
    focusTimer: {
      status: 'running',
      durationSeconds: 120,
      endsAt: new Date(Date.now() + 80_000),
      pausedRemainingSeconds: 0,
    },
  }))
  replaceMethod(StudyGroup, 'findOneAndUpdate', async (filter, update) => {
    if (update.$set['focusTimer.status'] === 'paused') {
      pauseFilter = filter
      pauseUpdate = update
      return {
        _id: groupId,
        focusTimer: {
          status: 'paused',
          durationSeconds: 120,
          pausedRemainingSeconds: update.$set['focusTimer.pausedRemainingSeconds'],
        },
      }
    }
    resumeFilter = filter
    resumeUpdate = update
    return {
      _id: groupId,
      focusTimer: {
        status: 'running',
        durationSeconds: 120,
        endsAt: update.$set['focusTimer.endsAt'],
      },
    }
  })
  replaceMethod(groupPresence, 'publishToGroup', (_id, event) => broadcasts.push(event))

  const pauseResponse = makeResponse()
  await pauseFocusTimer(
    { params: { groupId }, user: { id: ownerId } },
    pauseResponse,
  )
  assert.equal(pauseFilter['members.user'], ownerId)
  assert.equal(pauseUpdate.$set['focusTimer.status'], 'paused')
  assert.ok(pauseResponse.body.data.focusTimer.remainingSeconds > 0)
  assert.ok(pauseResponse.body.data.focusTimer.remainingSeconds <= 80)

  replaceMethod(StudyGroup, 'findOne', async () => ({
    focusTimer: {
      status: 'paused',
      durationSeconds: 120,
      pausedRemainingSeconds: pauseResponse.body.data.focusTimer.remainingSeconds,
    },
  }))
  const resumeResponse = makeResponse()
  await resumeFocusTimer(
    { params: { groupId }, user: { id: ownerId } },
    resumeResponse,
  )
  assert.equal(resumeFilter['members.user'], ownerId)
  assert.equal(resumeUpdate.$set['focusTimer.status'], 'running')
  assert.equal(resumeUpdate.$set['focusTimer.pausedRemainingSeconds'], 0)
  assert.equal(resumeResponse.body.data.focusTimer.status, 'running')
  assert.equal(broadcasts.length, 2)
})

test('ending a focus session is restricted to members and stores its ended state', async () => {
  let filter
  let update
  replaceMethod(StudyGroup, 'findOneAndUpdate', async (query, changes) => {
    filter = query
    update = changes
    return {
      _id: groupId,
      focusTimer: {
        status: 'ended',
        durationSeconds: 60,
        pausedRemainingSeconds: 0,
      },
    }
  })
  replaceMethod(groupPresence, 'publishToGroup', () => {})

  const response = makeResponse()
  await endFocusTimer(
    { params: { groupId }, user: { id: ownerId } },
    response,
  )

  assert.equal(filter['members.user'], ownerId)
  assert.deepEqual(filter['focusTimer.status'], { $in: ['running', 'paused'] })
  assert.equal(update.$set['focusTimer.status'], 'ended')
  assert.equal(response.body.data.focusTimer.status, 'ended')
})

test('a running timer is serialized as ended when its persisted deadline has passed', () => {
  const now = new Date('2026-12-19T12:00:00Z')
  const timer = serializeFocusTimer({
    status: 'running',
    durationSeconds: 60,
    endsAt: new Date(now.getTime() - 1000),
  }, now)

  assert.equal(timer.status, 'ended')
  assert.equal(timer.remainingSeconds, 0)
  assert.equal(timer.endsAt, null)
})

test('group timer broadcasts and reconnect snapshots stay scoped to subscribed groups', () => {
  const ownStream = {
    destroyed: false,
    writableEnded: false,
    events: [],
    write(value) { this.events.push(value) },
  }
  const unrelatedStream = {
    destroyed: false,
    writableEnded: false,
    events: [],
    write(value) { this.events.push(value) },
  }
  const timer = { status: 'paused', remainingSeconds: 90 }
  const unsubscribeOwner = groupPresence.subscribe(
    ownerId,
    [{ id: groupId, memberIds: [ownerId], focusTimer: timer }],
    ownStream,
  )
  const unrelatedGroupId = '507f1f77bcf86cd799439016'
  const unsubscribeUnrelated = groupPresence.subscribe(
    outsiderId,
    [{ id: unrelatedGroupId, memberIds: [outsiderId] }],
    unrelatedStream,
  )

  try {
    assert.ok(ownStream.events[0].includes('"focusTimer":{"status":"paused","remainingSeconds":90}'))
    ownStream.events.length = 0
    unrelatedStream.events.length = 0
    groupPresence.publishToGroup(groupId, {
      type: 'focus-timer',
      groupId,
      focusTimer: timer,
    })
    assert.equal(ownStream.events.length, 1)
    assert.equal(unrelatedStream.events.length, 0)
  } finally {
    unsubscribeOwner()
    unsubscribeUnrelated()
  }
})
