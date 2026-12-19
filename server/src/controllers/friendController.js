const mongoose = require('mongoose')
const Friendship = require('../models/Friendship')
const Notification = require('../models/Notification')
const User = require('../models/User')
const { getPairKey } = require('../services/friendshipService')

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

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

function safeUser(user) {
  return {
    id: String(user._id),
    name: user.name,
    username: user.username || '',
  }
}

async function getFriends(req, res) {
  try {
    const userId = req.user.id
    const relationships = await Friendship.find({
      $or: [{ requester: userId }, { recipient: userId }],
    }).sort({ updatedAt: -1 })
    const relatedIds = [...new Set(relationships.map((relation) =>
      String(String(relation.requester) === userId ? relation.recipient : relation.requester),
    ))]
    const users = relatedIds.length
      ? await User.find({ _id: { $in: relatedIds } }).select('_id name username')
      : []
    const usersById = new Map(users.map((user) => [String(user._id), user]))
    const data = { friends: [], incomingRequests: [], outgoingRequests: [] }

    relationships.forEach((relation) => {
      const isRequester = String(relation.requester) === userId
      const otherUserId = String(isRequester ? relation.recipient : relation.requester)
      const user = usersById.get(otherUserId)
      if (!user) return

      const entry = {
        requestId: String(relation._id),
        user: safeUser(user),
        createdAt: relation.createdAt,
      }
      if (relation.status === 'accepted') {
        data.friends.push(entry)
      } else if (isRequester) {
        data.outgoingRequests.push(entry)
      } else {
        data.incomingRequests.push(entry)
      }
    })

    return res.json({ success: true, data })
  } catch (error) {
    return sendUnexpectedError(res, 'Could not retrieve friends.', error)
  }
}

async function searchUsers(req, res) {
  const query = typeof req.query?.q === 'string' ? req.query.q.trim() : ''
  if (query.length < 2 || query.length > 100) {
    return sendError(res, 400, 'Search must be between 2 and 100 characters.')
  }

  try {
    const matcher = new RegExp(`^${escapeRegex(query)}`, 'i')
    const searchConditions = [
      { username: matcher },
      { name: matcher },
    ]
    if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(query)) {
      searchConditions.push({ email: query.toLowerCase() })
    }
    const users = await User.find({
      _id: { $ne: req.user.id },
      $or: searchConditions,
    })
      .select('_id name username')
      .limit(10)

    const pairKeys = users.map((user) => getPairKey(req.user.id, user._id))
    const relationships = pairKeys.length
      ? await Friendship.find({ pairKey: { $in: pairKeys } })
      : []
    const byPair = new Map(relationships.map((relation) => [
      relation.pairKey,
      relation,
    ]))

    return res.json({
      success: true,
      data: users.map((user) => {
        const relation = byPair.get(getPairKey(req.user.id, user._id))
        return {
          ...safeUser(user),
          relationship: relation
            ? relation.status === 'accepted'
              ? 'friend'
              : String(relation.requester) === req.user.id
                ? 'outgoing'
                : 'incoming'
            : 'none',
          requestId: relation ? String(relation._id) : null,
        }
      }),
    })
  } catch (error) {
    return sendUnexpectedError(res, 'Could not search users.', error)
  }
}

async function sendRequest(req, res) {
  const recipientId = req.body?.recipientId
  if (!validId(recipientId)) {
    return sendError(res, 400, 'A valid recipient is required.')
  }
  if (String(recipientId) === req.user.id) {
    return sendError(res, 400, 'You cannot send a friend request to yourself.')
  }

  try {
    const recipient = await User.findById(recipientId).select('_id')
    if (!recipient) return sendError(res, 404, 'User not found.')

    const pairKey = getPairKey(req.user.id, recipientId)
    if (await Friendship.findOne({ pairKey })) {
      return sendError(res, 409, 'A friend request or friendship already exists.')
    }

    const request = await Friendship.create({
      pairKey,
      requester: req.user.id,
      recipient: recipientId,
      status: 'pending',
    })
    await Notification.create({
      recipient: recipientId,
      actor: req.user.id,
      friendship: request._id,
      type: 'friend_request',
    })
    return res.status(201).json({
      success: true,
      data: { requestId: String(request._id) },
    })
  } catch (error) {
    if (error.code === 11000) {
      return sendError(res, 409, 'A friend request or friendship already exists.')
    }
    return sendUnexpectedError(res, 'Could not send friend request.', error)
  }
}

async function acceptRequest(req, res) {
  if (!validId(req.params.requestId)) {
    return sendError(res, 400, 'The friend request ID is invalid.')
  }
  try {
    const request = await Friendship.findOneAndUpdate(
      {
        _id: req.params.requestId,
        recipient: req.user.id,
        status: 'pending',
      },
      { $set: { status: 'accepted' } },
      { new: true },
    )
    if (!request) return sendError(res, 404, 'Pending friend request not found.')
    await Notification.create({
      recipient: request.requester,
      actor: req.user.id,
      friendship: request._id,
      type: 'friend_request_accepted',
    })
    return res.json({ success: true, data: { requestId: String(request._id) } })
  } catch (error) {
    return sendUnexpectedError(res, 'Could not accept friend request.', error)
  }
}

async function removeRequest(req, res) {
  if (!validId(req.params.requestId)) {
    return sendError(res, 400, 'The friend request ID is invalid.')
  }
  try {
    const request = await Friendship.findOneAndDelete({
      _id: req.params.requestId,
      status: 'pending',
      $or: [{ requester: req.user.id }, { recipient: req.user.id }],
    })
    if (!request) {
      return sendError(res, 404, 'Pending friend request not found.')
    }
    return res.json({ success: true, data: { requestId: String(request._id) } })
  } catch (error) {
    return sendUnexpectedError(res, 'Could not remove friend request.', error)
  }
}

async function removeFriend(req, res) {
  const friendId = req.params.friendId
  if (!validId(friendId) || String(friendId) === req.user.id) {
    return sendError(res, 400, 'The friend ID is invalid.')
  }
  try {
    const friendship = await Friendship.findOneAndDelete({
      pairKey: getPairKey(req.user.id, friendId),
      status: 'accepted',
      $or: [
        { requester: req.user.id, recipient: friendId },
        { requester: friendId, recipient: req.user.id },
      ],
    })
    if (!friendship) return sendError(res, 404, 'Accepted friendship not found.')
    return res.json({ success: true, data: { friendId: String(friendId) } })
  } catch (error) {
    return sendUnexpectedError(res, 'Could not remove friend.', error)
  }
}

module.exports = {
  acceptRequest,
  getFriends,
  removeFriend,
  removeRequest,
  searchUsers,
  sendRequest,
}
