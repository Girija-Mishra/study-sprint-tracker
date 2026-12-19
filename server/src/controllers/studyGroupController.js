const crypto = require('node:crypto')
const mongoose = require('mongoose')
const Friendship = require('../models/Friendship')
const StudyGroup = require('../models/StudyGroup')
const groupPresence = require('../services/groupPresence')
const { serializeFocusTimer } = require('../services/focusTimer')
const { getPairKey } = require('../services/friendshipService')

const INVITE_LIFETIME_MS = 7 * 24 * 60 * 60 * 1000
const MAX_GROUP_MEMBERS = 50
const presenceStatuses = ['Online', 'Studying', 'On break']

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

function hashInviteCode(code) {
  return crypto.createHash('sha256').update(code).digest('hex')
}

function createInviteCode() {
  return crypto.randomBytes(16).toString('hex')
}

function getMemberId(member) {
  return String(member.user?._id || member.user)
}

function serializeGroup(group) {
  const value = typeof group.toObject === 'function' ? group.toObject() : group
  const members = (value.members || []).map((member) => {
    const user = member.user && typeof member.user === 'object' && member.user._id
      ? member.user
      : null
    const userId = String(user?._id || member.user)
    return {
      userId,
      name: user?.name || '',
      username: user?.username || '',
      role: member.role,
      joinedAt: member.joinedAt,
      status: groupPresence.getStatus(userId),
    }
  })

  return {
    id: String(value._id),
    name: value.name,
    description: value.description || '',
    ownerId: String(value.owner),
    members,
    focusTimer: serializeFocusTimer(value.focusTimer),
    createdAt: value.createdAt,
    inviteCodeExpiresAt: value.inviteCodeExpiresAt,
    inviteCodeUsed: Boolean(value.inviteCodeUsedAt),
  }
}

async function findGroupForMember(groupId, userId) {
  return StudyGroup.findOne({
    _id: groupId,
    'members.user': userId,
  }).populate('members.user', 'name username')
}

async function getGroups(req, res) {
  try {
    const groups = await StudyGroup.find({ 'members.user': req.user.id })
      .sort({ createdAt: -1 })
      .populate('members.user', 'name username')
    return res.json({
      success: true,
      data: groups.map(serializeGroup),
    })
  } catch (error) {
    return sendUnexpectedError(res, 'Could not retrieve study groups.', error)
  }
}

async function getGroup(req, res) {
  if (!validId(req.params.groupId)) {
    return sendError(res, 400, 'The study group ID is invalid.')
  }
  try {
    const group = await findGroupForMember(req.params.groupId, req.user.id)
    if (!group) return sendError(res, 404, 'Study group not found.')
    return res.json({ success: true, data: serializeGroup(group) })
  } catch (error) {
    return sendUnexpectedError(res, 'Could not retrieve study group.', error)
  }
}

async function createGroup(req, res) {
  const { name, description = '' } = req.body || {}
  const errors = []
  if (typeof name !== 'string' || !name.trim()) {
    errors.push('Group name is required.')
  } else if (name.trim().length > 80) {
    errors.push('Group name must be 80 characters or fewer.')
  }
  if (typeof description !== 'string' || description.trim().length > 500) {
    errors.push('Group description must be 500 characters or fewer.')
  }
  if (errors.length) return sendError(res, 400, 'Invalid study group data.', errors)

  try {
    const inviteCode = createInviteCode()
    const createdAt = new Date()
    const group = await StudyGroup.create({
      name: name.trim(),
      description: description.trim(),
      owner: req.user.id,
      members: [{ user: req.user.id, role: 'owner', joinedAt: createdAt }],
      inviteCodeHash: hashInviteCode(inviteCode),
      inviteCodeExpiresAt: new Date(createdAt.getTime() + INVITE_LIFETIME_MS),
    })
    const memberIds = group.members.map(getMemberId)
    groupPresence.addGroupForUser(req.user.id, group._id, memberIds)
    return res.status(201).json({
      success: true,
      data: { group: serializeGroup(group), inviteCode },
    })
  } catch (error) {
    if (error.code === 11000) {
      return sendError(res, 503, 'Could not generate a unique invitation code. Please retry.')
    }
    if (error.name === 'ValidationError') {
      return sendError(res, 400, 'Invalid study group data.', [error.message])
    }
    return sendUnexpectedError(res, 'Could not create study group.', error)
  }
}

async function joinGroup(req, res) {
  const code = typeof req.body?.code === 'string'
    ? req.body.code.trim().toLowerCase()
    : ''
  if (!/^[a-f0-9]{32}$/.test(code)) {
    return sendError(res, 400, 'Enter a valid invitation code.')
  }

  try {
    const inviteCodeHash = hashInviteCode(code)
    const group = await StudyGroup.findOne({ inviteCodeHash })
    if (!group) return sendError(res, 404, 'Invitation code was not found.')

    const now = new Date()
    if (group.inviteCodeUsedAt) {
      return sendError(res, 409, 'This invitation code has already been used.')
    }
    if (group.inviteCodeExpiresAt <= now) {
      return sendError(res, 410, 'This invitation code has expired.')
    }
    if (group.members.some((member) => getMemberId(member) === req.user.id)) {
      return sendError(res, 409, 'You are already a member of this group.')
    }
    if (group.members.length >= MAX_GROUP_MEMBERS) {
      return sendError(res, 409, 'This group has reached its member limit.')
    }

    const updatedGroup = await StudyGroup.findOneAndUpdate(
      {
        _id: group._id,
        inviteCodeHash,
        inviteCodeExpiresAt: { $gt: now },
        inviteCodeUsedAt: null,
        'members.user': { $ne: req.user.id },
        members: { $size: group.members.length },
      },
      {
        $push: {
          members: { user: req.user.id, role: 'member', joinedAt: now },
        },
        $set: { inviteCodeUsedAt: now },
      },
      { new: true },
    ).populate('members.user', 'name username')

    if (!updatedGroup) {
      return sendError(res, 409, 'This invitation code has already been used or is no longer available.')
    }

    const memberIds = updatedGroup.members.map(getMemberId)
    groupPresence.addGroupForUser(req.user.id, updatedGroup._id, memberIds)
    groupPresence.memberJoined(updatedGroup._id, req.user.id)
    return res.json({ success: true, data: serializeGroup(updatedGroup) })
  } catch (error) {
    return sendUnexpectedError(res, 'Could not join study group.', error)
  }
}

async function rotateInviteCode(req, res) {
  if (!validId(req.params.groupId)) {
    return sendError(res, 400, 'The study group ID is invalid.')
  }
  try {
    const inviteCode = createInviteCode()
    const now = new Date()
    const group = await StudyGroup.findOneAndUpdate(
      { _id: req.params.groupId, owner: req.user.id },
      {
        $set: {
          inviteCodeHash: hashInviteCode(inviteCode),
          inviteCodeExpiresAt: new Date(now.getTime() + INVITE_LIFETIME_MS),
          inviteCodeUsedAt: null,
        },
      },
      { new: true },
    ).populate('members.user', 'name username')
    if (!group) return sendError(res, 404, 'Study group not found.')
    return res.json({
      success: true,
      data: { group: serializeGroup(group), inviteCode },
    })
  } catch (error) {
    if (error.code === 11000) {
      return sendError(res, 503, 'Could not generate a unique invitation code. Please retry.')
    }
    return sendUnexpectedError(res, 'Could not renew invitation code.', error)
  }
}

async function inviteFriend(req, res) {
  const { groupId, friendId } = req.params
  if (!validId(groupId) || !validId(friendId) || friendId === req.user.id) {
    return sendError(res, 400, 'The group or friend ID is invalid.')
  }
  try {
    const group = await StudyGroup.findOne({ _id: groupId, owner: req.user.id })
    if (!group) return sendError(res, 404, 'Study group not found.')
    if (group.members.some((member) => getMemberId(member) === friendId)) {
      return sendError(res, 409, 'This user is already a group member.')
    }
    if (group.members.length >= MAX_GROUP_MEMBERS) {
      return sendError(res, 409, 'This group has reached its member limit.')
    }
    const acceptedFriendship = await Friendship.findOne({
      pairKey: getPairKey(req.user.id, friendId),
      status: 'accepted',
    })
    if (!acceptedFriendship) {
      return sendError(res, 403, 'Only accepted friends can be invited.')
    }

    const updatedGroup = await StudyGroup.findOneAndUpdate(
      {
        _id: groupId,
        owner: req.user.id,
        'members.user': { $ne: friendId },
        members: { $size: group.members.length },
      },
      {
        $push: {
          members: { user: friendId, role: 'member', joinedAt: new Date() },
        },
      },
      { new: true },
    ).populate('members.user', 'name username')
    if (!updatedGroup) {
      return sendError(res, 409, 'This user is already a group member.')
    }

    const memberIds = updatedGroup.members.map(getMemberId)
    groupPresence.addGroupForUser(friendId, groupId, memberIds)
    groupPresence.memberJoined(groupId, friendId)
    return res.json({ success: true, data: serializeGroup(updatedGroup) })
  } catch (error) {
    return sendUnexpectedError(res, 'Could not invite friend to group.', error)
  }
}

async function removeMember(req, res) {
  const { groupId, memberId } = req.params
  if (!validId(groupId) || !validId(memberId) || memberId === req.user.id) {
    return sendError(res, 400, 'The group or member ID is invalid.')
  }
  try {
    const group = await StudyGroup.findOne({ _id: groupId, owner: req.user.id })
    if (!group) return sendError(res, 404, 'Study group not found.')
    if (!group.members.some((member) => getMemberId(member) === memberId)) {
      return sendError(res, 404, 'Group member not found.')
    }
    const result = await StudyGroup.updateOne(
      { _id: groupId, owner: req.user.id },
      { $pull: { members: { user: memberId } } },
    )
    if (!result.modifiedCount) return sendError(res, 404, 'Group member not found.')
    groupPresence.removeGroupMember(groupId, memberId)
    return res.json({ success: true, data: { memberId } })
  } catch (error) {
    return sendUnexpectedError(res, 'Could not remove group member.', error)
  }
}

async function leaveGroup(req, res) {
  const { groupId } = req.params
  if (!validId(groupId)) {
    return sendError(res, 400, 'The study group ID is invalid.')
  }
  try {
    const group = await StudyGroup.findOne({
      _id: groupId,
      'members.user': req.user.id,
    })
    if (!group) return sendError(res, 404, 'Study group not found.')
    if (String(group.owner) === req.user.id) {
      return sendError(res, 409, 'The group owner cannot leave the group.')
    }
    const result = await StudyGroup.updateOne(
      { _id: groupId, 'members.user': req.user.id },
      { $pull: { members: { user: req.user.id } } },
    )
    if (!result.modifiedCount) return sendError(res, 404, 'Study group not found.')
    groupPresence.removeGroupMember(groupId, req.user.id)
    return res.json({ success: true, data: { groupId } })
  } catch (error) {
    return sendUnexpectedError(res, 'Could not leave study group.', error)
  }
}

async function updatePresence(req, res) {
  const { groupId } = req.params
  const { status } = req.body || {}
  if (!validId(groupId)) return sendError(res, 400, 'The study group ID is invalid.')
  if (!presenceStatuses.includes(status)) {
    return sendError(res, 400, 'Presence must be Online, Studying, or On break.')
  }
  try {
    const group = await StudyGroup.exists({
      _id: groupId,
      'members.user': req.user.id,
    })
    if (!group) return sendError(res, 404, 'Study group not found.')
    if (!groupPresence.setStatus(req.user.id, status)) {
      return sendError(res, 409, 'Open the group page to establish a live presence connection first.')
    }
    return res.json({ success: true, data: { status } })
  } catch (error) {
    return sendUnexpectedError(res, 'Could not update study presence.', error)
  }
}

async function streamPresence(req, res) {
  try {
    const groups = await StudyGroup.find({ 'members.user': req.user.id })
      .select('_id members.user focusTimer')
      .lean()
    const candidateGroupIds = groups.map((group) => group._id)
    const currentGroups = candidateGroupIds.length
      ? await StudyGroup.find({
        _id: { $in: candidateGroupIds },
        'members.user': req.user.id,
      })
        .select('_id members.user focusTimer')
        .lean()
      : []
    const presenceGroups = currentGroups.map((group) => ({
      id: String(group._id),
      memberIds: group.members.map((member) => String(member.user)),
      focusTimer: serializeFocusTimer(group.focusTimer),
    }))

    res.set({
      'Cache-Control': 'no-cache, no-transform',
      Connection: 'keep-alive',
      'Content-Type': 'text/event-stream',
      'X-Accel-Buffering': 'no',
    })
    res.flushHeaders?.()
    res.write('retry: 3000\n\n')
    const unsubscribe = groupPresence.subscribe(req.user.id, presenceGroups, res)
    const heartbeat = setInterval(() => {
      if (!res.destroyed && !res.writableEnded) res.write(': keepalive\n\n')
    }, 25000)
    heartbeat.unref?.()
    res.on('close', () => {
      clearInterval(heartbeat)
      unsubscribe()
    })
  } catch (error) {
    return sendUnexpectedError(res, 'Could not start live group presence.', error)
  }
}

module.exports = {
  createGroup,
  getGroup,
  getGroups,
  inviteFriend,
  joinGroup,
  leaveGroup,
  removeMember,
  rotateInviteCode,
  streamPresence,
  updatePresence,
}
