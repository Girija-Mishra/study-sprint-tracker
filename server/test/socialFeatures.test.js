const { afterEach, test } = require('node:test')
const assert = require('node:assert/strict')
const crypto = require('node:crypto')
const Friendship = require('../src/models/Friendship')
const Notification = require('../src/models/Notification')
const StudyGroup = require('../src/models/StudyGroup')
const User = require('../src/models/User')
const {
  acceptRequest,
  removeRequest,
  searchUsers,
  sendRequest,
} = require('../src/controllers/friendController')
const {
  createGroup,
  getGroup,
  inviteFriend,
  joinGroup,
  streamPresence,
  updatePresence,
} = require('../src/controllers/studyGroupController')
const groupPresence = require('../src/services/groupPresence')

const ownerId = '507f1f77bcf86cd799439011'
const friendId = '507f191e810c19729de860ea'
const outsiderId = '507f1f77bcf86cd799439013'
const groupId = '507f1f77bcf86cd799439014'
const requestId = '507f1f77bcf86cd799439015'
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

function makeGroup(overrides = {}) {
  return {
    _id: groupId,
    name: 'Evening study circle',
    description: 'Quiet focus sessions',
    owner: ownerId,
    members: [
      { user: ownerId, role: 'owner', joinedAt: new Date('2026-01-01T00:00:00Z') },
    ],
    inviteCodeExpiresAt: new Date(Date.now() + 60_000),
    inviteCodeUsedAt: null,
    ...overrides,
  }
}

test('user prefix search does not enumerate accounts by email prefix', async () => {
  let userQuery
  const users = [
    { _id: friendId, name: 'Taylor Learner', username: 'taylor' },
  ]
  replaceMethod(User, 'find', (query) => {
    userQuery = query
    return {
      select() { return this },
      limit: async () => users,
    }
  })
  replaceMethod(Friendship, 'find', async () => [])

  const response = makeResponse()
  await searchUsers(
    { user: { id: ownerId }, query: { q: 'tay.*' } },
    response,
  )

  assert.equal(userQuery.$or[0].username.source, '^tay\\.\\*')
  assert.equal(userQuery.$or[1].name.source, '^tay\\.\\*')
  assert.equal(userQuery.$or.some((condition) => condition.email), false)
  assert.equal(response.body.data[0].username, 'taylor')
  assert.equal(response.body.data[0].email, undefined)
  assert.equal(response.body.data[0].passwordHash, undefined)
})

test('user search supports exact normalized email matches without returning email', async () => {
  let userQuery
  replaceMethod(User, 'find', (query) => {
    userQuery = query
    return {
      select() { return this },
      limit: async () => [
        { _id: friendId, name: 'Taylor Learner', username: 'taylor' },
      ],
    }
  })
  replaceMethod(Friendship, 'find', async () => [])

  const response = makeResponse()
  await searchUsers(
    { user: { id: ownerId }, query: { q: 'TAYLOR@EXAMPLE.COM' } },
    response,
  )

  assert.deepEqual(userQuery.$or[2], { email: 'taylor@example.com' })
  assert.equal(response.body.data[0].email, undefined)
})

test('friend requests reject self-requests and existing relationships', async () => {
  let createCalls = 0
  replaceMethod(User, 'findById', () => ({
    select: async () => ({ _id: friendId }),
  }))
  replaceMethod(Friendship, 'findOne', async () => ({ status: 'pending' }))
  replaceMethod(Friendship, 'create', async () => { createCalls += 1 })

  const selfResponse = makeResponse()
  await sendRequest(
    { user: { id: ownerId }, body: { recipientId: ownerId } },
    selfResponse,
  )
  assert.equal(selfResponse.statusCode, 400)

  const duplicateResponse = makeResponse()
  await sendRequest(
    { user: { id: ownerId }, body: { recipientId: friendId } },
    duplicateResponse,
  )
  assert.equal(duplicateResponse.statusCode, 409)
  assert.equal(createCalls, 0)
})

test('friend request creation stores only an authenticated outgoing request', async () => {
  let created
  let notification
  replaceMethod(User, 'findById', () => ({
    select: async () => ({ _id: friendId }),
  }))
  replaceMethod(Friendship, 'findOne', async () => null)
  replaceMethod(Friendship, 'create', async (data) => {
    created = data
    return { _id: requestId }
  })
  replaceMethod(Notification, 'create', async (data) => {
    notification = data
  })

  const response = makeResponse()
  await sendRequest(
    { user: { id: ownerId }, body: { recipientId: friendId } },
    response,
  )

  assert.equal(response.statusCode, 201)
  assert.equal(created.requester, ownerId)
  assert.equal(created.recipient, friendId)
  assert.equal(created.status, 'pending')
  assert.deepEqual(notification, {
    recipient: friendId,
    actor: ownerId,
    friendship: requestId,
    type: 'friend_request',
  })
})

test('only the incoming recipient can accept a friend request', async () => {
  let filter
  replaceMethod(Friendship, 'findOneAndUpdate', async (query) => {
    filter = query
    return null
  })

  const response = makeResponse()
  await acceptRequest(
    { user: { id: outsiderId }, params: { requestId } },
    response,
  )

  assert.equal(response.statusCode, 404)
  assert.equal(filter.recipient, outsiderId)
  assert.equal(filter.status, 'pending')
})

test('accepting a friend request notifies the original requester', async () => {
  let notification
  replaceMethod(Friendship, 'findOneAndUpdate', async () => ({
    _id: requestId,
    requester: ownerId,
  }))
  replaceMethod(Notification, 'create', async (data) => {
    notification = data
  })

  const response = makeResponse()
  await acceptRequest(
    { user: { id: friendId }, params: { requestId } },
    response,
  )

  assert.equal(response.body.success, true)
  assert.deepEqual(notification, {
    recipient: ownerId,
    actor: friendId,
    friendship: requestId,
    type: 'friend_request_accepted',
  })
})

test('a pending friend request can be rejected by the recipient or cancelled by its sender', async () => {
  const filters = []
  replaceMethod(Friendship, 'findOneAndDelete', async (filter) => {
    filters.push(filter)
    return { _id: requestId }
  })

  const recipientResponse = makeResponse()
  await removeRequest(
    { user: { id: ownerId }, params: { requestId } },
    recipientResponse,
  )
  const senderResponse = makeResponse()
  await removeRequest(
    { user: { id: friendId }, params: { requestId } },
    senderResponse,
  )

  assert.equal(recipientResponse.body.success, true)
  assert.equal(senderResponse.body.success, true)
  for (const filter of filters) {
    assert.equal(filter.status, 'pending')
    assert.deepEqual(filter.$or, [
      { requester: filter.$or[0].requester },
      { recipient: filter.$or[0].requester },
    ])
  }
  assert.equal(filters[0].$or[0].requester, ownerId)
  assert.equal(filters[1].$or[0].requester, friendId)
})

test('group creation adds the authenticated owner and returns a one-use code, not its hash', async () => {
  let created
  replaceMethod(StudyGroup, 'create', async (data) => {
    created = data
    return { ...data, _id: groupId }
  })

  const response = makeResponse()
  await createGroup(
    {
      user: { id: ownerId },
      body: { name: 'Evening study circle', description: 'Focus together' },
    },
    response,
  )

  assert.equal(response.statusCode, 201)
  assert.equal(created.owner, ownerId)
  assert.equal(created.members[0].role, 'owner')
  assert.match(response.body.data.inviteCode, /^[a-f0-9]{32}$/)
  assert.equal(response.body.data.group.inviteCodeHash, undefined)
  assert.equal(created.inviteCodeHash.length, 64)
})

test('invitation codes are single use and joining is guarded atomically', async () => {
  const code = 'a'.repeat(32)
  const group = makeGroup()
  const updated = makeGroup({
    members: [
      ...group.members,
      { user: outsiderId, role: 'member', joinedAt: new Date() },
    ],
    inviteCodeUsedAt: new Date(),
  })
  let updateFilter
  replaceMethod(StudyGroup, 'findOne', async () => group)
  replaceMethod(StudyGroup, 'findOneAndUpdate', (query) => {
    updateFilter = query
    return {
      populate: async () => updated,
    }
  })

  const response = makeResponse()
  await joinGroup(
    { user: { id: outsiderId }, body: { code } },
    response,
  )

  assert.equal(response.body.success, true)
  assert.equal(updateFilter.inviteCodeHash, crypto.createHash('sha256').update(code).digest('hex'))
  assert.deepEqual(updateFilter.inviteCodeUsedAt, null)
  assert.deepEqual(updateFilter.members, { $size: 1 })
})

test('expired and used invitation codes return distinct errors', async () => {
  const code = 'b'.repeat(32)
  const expiredResponse = makeResponse()
  replaceMethod(StudyGroup, 'findOne', async () =>
    makeGroup({ inviteCodeExpiresAt: new Date(Date.now() - 1000) }),
  )
  await joinGroup({ user: { id: outsiderId }, body: { code } }, expiredResponse)
  assert.equal(expiredResponse.statusCode, 410)

  const usedResponse = makeResponse()
  replaceMethod(StudyGroup, 'findOne', async () =>
    makeGroup({ inviteCodeUsedAt: new Date() }),
  )
  await joinGroup({ user: { id: outsiderId }, body: { code } }, usedResponse)
  assert.equal(usedResponse.statusCode, 409)
})

test('private group reads and presence updates require membership', async () => {
  let presenceCalls = 0
  replaceMethod(StudyGroup, 'findOne', () => ({
    populate: async () => null,
  }))
  replaceMethod(StudyGroup, 'exists', async () => null)
  const originalSetStatus = groupPresence.setStatus
  groupPresence.setStatus = () => {
    presenceCalls += 1
    return true
  }

  try {
    const readResponse = makeResponse()
    await getGroup(
      { user: { id: outsiderId }, params: { groupId } },
      readResponse,
    )
    assert.equal(readResponse.statusCode, 404)

    const presenceResponse = makeResponse()
    await updatePresence(
      {
        user: { id: outsiderId },
        params: { groupId },
        body: { status: 'Studying' },
      },
      presenceResponse,
    )
    assert.equal(presenceResponse.statusCode, 404)
    assert.equal(presenceCalls, 0)
  } finally {
    groupPresence.setStatus = originalSetStatus
  }
})

test('only accepted friends can be directly invited to a private group', async () => {
  let updateCalls = 0
  replaceMethod(StudyGroup, 'findOne', async () => makeGroup())
  replaceMethod(Friendship, 'findOne', async () => null)
  replaceMethod(StudyGroup, 'findOneAndUpdate', async () => {
    updateCalls += 1
  })

  const response = makeResponse()
  await inviteFriend(
    {
      user: { id: ownerId },
      params: { groupId, friendId },
    },
    response,
  )

  assert.equal(response.statusCode, 403)
  assert.equal(updateCalls, 0)
})

function makeStream() {
  return {
    destroyed: false,
    writableEnded: false,
    events: [],
    write(value) {
      this.events.push(value)
    },
  }
}

test('live presence broadcasts only to shared groups and marks disconnects offline', () => {
  const firstStream = makeStream()
  const sharedStream = makeStream()
  const unrelatedStream = makeStream()
  const unsubscribeFirst = groupPresence.subscribe(
    ownerId,
    [{ id: groupId, memberIds: [ownerId, friendId] }],
    firstStream,
  )
  const unsubscribeShared = groupPresence.subscribe(
    friendId,
    [{ id: groupId, memberIds: [ownerId, friendId] }],
    sharedStream,
  )
  const unsubscribeUnrelated = groupPresence.subscribe(
    outsiderId,
    [{ id: '507f1f77bcf86cd799439016', memberIds: [outsiderId] }],
    unrelatedStream,
  )

  try {
    firstStream.events.length = 0
    sharedStream.events.length = 0
    unrelatedStream.events.length = 0
    assert.equal(groupPresence.setStatus(ownerId, 'Studying'), true)
    assert.ok(sharedStream.events.some((event) => event.includes('"status":"Studying"')))
    assert.equal(unrelatedStream.events.length, 0)

    unsubscribeFirst()
    assert.ok(sharedStream.events.some((event) => event.includes('"status":"Offline"')))
  } finally {
    unsubscribeShared()
    unsubscribeUnrelated()
  }
})

test('stale presence membership snapshots are revalidated before subscribing', async () => {
  const results = [
    [{ _id: groupId, members: [{ user: ownerId }] }],
    [],
  ]
  const queries = []
  replaceMethod(StudyGroup, 'find', (query) => {
    queries.push(query)
    return {
      select() { return this },
      lean: async () => results.shift(),
    }
  })

  const originalSubscribe = groupPresence.subscribe
  let subscribedGroups
  groupPresence.subscribe = (_userId, groups) => {
    subscribedGroups = groups
    return () => {}
  }
  const response = {
    set() {},
    flushHeaders() {},
    write() {},
    on() {},
  }

  try {
    await streamPresence({ user: { id: ownerId } }, response)
    assert.equal(queries.length, 2)
    assert.deepEqual(queries[1]._id, { $in: [groupId] })
    assert.deepEqual(subscribedGroups, [])
  } finally {
    groupPresence.subscribe = originalSubscribe
  }
})

test('removed members cannot reconnect with a stale snapshot and regain access only after rejoin', () => {
  groupPresence.removeGroupMember(groupId, ownerId)
  const staleStream = makeStream()
  const unsubscribeStale = groupPresence.subscribe(
    ownerId,
    [{ id: groupId, memberIds: [ownerId, friendId] }],
    staleStream,
  )

  try {
    assert.ok(staleStream.events.some((event) => event.includes('"access-revoked"')))
    assert.equal(staleStream.events.some((event) => event.includes('"snapshot"')), false)
  } finally {
    unsubscribeStale()
  }

  groupPresence.addGroupForUser(ownerId, groupId, [ownerId, friendId])
  const rejoinedStream = makeStream()
  const unsubscribeRejoined = groupPresence.subscribe(
    ownerId,
    [{ id: groupId, memberIds: [ownerId, friendId] }],
    rejoinedStream,
  )
  try {
    assert.ok(rejoinedStream.events.some((event) => event.includes('"snapshot"')))
  } finally {
    unsubscribeRejoined()
  }
})
