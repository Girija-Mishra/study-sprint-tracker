const { afterEach, test } = require('node:test')
const assert = require('node:assert/strict')
const Notification = require('../src/models/Notification')
const {
  getNotifications,
  markAllNotificationsRead,
  markNotificationRead,
} = require('../src/controllers/notificationController')

const ownerId = '507f1f77bcf86cd799439011'
const otherUserId = '507f191e810c19729de860ea'
const notificationId = '507f1f77bcf86cd799439015'
const originals = new Map()

afterEach(() => {
  for (const [name, original] of originals) {
    if (original.owned) Notification[name] = original.value
    else delete Notification[name]
  }
  originals.clear()
})

function replaceMethod(name, implementation) {
  if (!originals.has(name)) {
    originals.set(name, {
      owned: Object.prototype.hasOwnProperty.call(Notification, name),
      value: Notification[name],
    })
  }
  Notification[name] = implementation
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

test('notification reads and unread counts are scoped to the authenticated recipient', async () => {
  const filters = []
  const createdAt = new Date('2026-12-19T10:00:00Z')
  const notifications = [{
    _id: notificationId,
    type: 'friend_request',
    actor: { _id: otherUserId, name: 'Taylor', username: 'taylor' },
    createdAt,
    readAt: null,
  }]
  replaceMethod('find', (filter) => {
    filters.push(filter)
    return {
      sort() { return this },
      limit() { return this },
      populate: async () => notifications,
    }
  })
  replaceMethod('countDocuments', async (filter) => {
    filters.push(filter)
    return 1
  })

  const response = makeResponse()
  await getNotifications({ user: { id: ownerId } }, response)

  assert.deepEqual(filters, [
    { recipient: ownerId },
    { recipient: ownerId, readAt: null },
  ])
  assert.equal(response.body.data.unreadCount, 1)
  assert.deepEqual(response.body.data.notifications[0], {
    id: notificationId,
    type: 'friend_request',
    actor: { id: otherUserId, name: 'Taylor', username: 'taylor' },
    createdAt,
    readAt: null,
  })
})

test('marking one notification read requires both its ID and authenticated recipient', async () => {
  let filter
  replaceMethod('findOneAndUpdate', async (query) => {
    filter = query
    return null
  })

  const response = makeResponse()
  await markNotificationRead(
    { user: { id: ownerId }, params: { notificationId } },
    response,
  )

  assert.deepEqual(filter, { _id: notificationId, recipient: ownerId })
  assert.equal(response.statusCode, 404)
})

test('mark all as read updates only unread notifications belonging to the user', async () => {
  let filter
  replaceMethod('updateMany', async (query) => {
    filter = query
    return { modifiedCount: 2 }
  })

  const response = makeResponse()
  await markAllNotificationsRead({ user: { id: ownerId } }, response)

  assert.deepEqual(filter, { recipient: ownerId, readAt: null })
  assert.deepEqual(response.body.data, { updatedCount: 2 })
})
