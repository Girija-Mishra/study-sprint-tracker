const streamsByUser = new Map()
const streamsByGroup = new Map()
const statusByUser = new Map()
const revokedMembersByGroup = new Map()

function writeEvent(response, event) {
  if (!response.destroyed && !response.writableEnded) {
    response.write(`data: ${JSON.stringify(event)}\n\n`)
  }
}

function getStatus(userId) {
  return statusByUser.get(String(userId)) || 'Offline'
}

function getGroupStatuses(memberIds) {
  return memberIds.map((userId) => ({
    userId: String(userId),
    status: getStatus(userId),
  }))
}

function isRevoked(groupId, userId) {
  return revokedMembersByGroup.get(String(groupId))?.has(String(userId)) || false
}

function setRevoked(groupId, userId) {
  const normalizedGroupId = String(groupId)
  if (!revokedMembersByGroup.has(normalizedGroupId)) {
    revokedMembersByGroup.set(normalizedGroupId, new Set())
  }
  revokedMembersByGroup.get(normalizedGroupId).add(String(userId))
}

function clearRevoked(groupId, userId) {
  const normalizedGroupId = String(groupId)
  const revokedUsers = revokedMembersByGroup.get(normalizedGroupId)
  if (!revokedUsers) return

  revokedUsers.delete(String(userId))
  if (revokedUsers.size === 0) revokedMembersByGroup.delete(normalizedGroupId)
}

function broadcastToGroup(groupId, event, except) {
  const connections = streamsByGroup.get(String(groupId))
  if (!connections) return

  for (const connection of connections) {
    if (connection !== except) writeEvent(connection.response, event)
  }
}

function publishToGroup(groupId, event) {
  broadcastToGroup(groupId, event)
}

function addConnectionToGroup(connection, groupId, memberIds) {
  const normalizedGroupId = String(groupId)
  if (connection.groups.has(normalizedGroupId) || isRevoked(normalizedGroupId, connection.userId)) {
    return false
  }

  connection.groups.set(normalizedGroupId, memberIds.map(String))
  if (!streamsByGroup.has(normalizedGroupId)) {
    streamsByGroup.set(normalizedGroupId, new Set())
  }
  streamsByGroup.get(normalizedGroupId).add(connection)
  return true
}

function subscribe(userId, groups, response) {
  const normalizedUserId = String(userId)
  const existingConnections = streamsByUser.get(normalizedUserId) || new Set()
  const isFirstConnection = existingConnections.size === 0
  const connection = { userId: normalizedUserId, response, groups: new Map() }

  if (!streamsByUser.has(normalizedUserId)) {
    streamsByUser.set(normalizedUserId, existingConnections)
  }
  existingConnections.add(connection)

  if (isFirstConnection || getStatus(normalizedUserId) === 'Offline') {
    statusByUser.set(normalizedUserId, 'Online')
  }

  groups.forEach((group) => {
    const groupId = String(group.id)
    const memberIds = group.memberIds.map(String)
    if (!addConnectionToGroup(connection, groupId, memberIds)) {
      writeEvent(response, { type: 'access-revoked', groupId })
      return
    }
    writeEvent(response, {
      type: 'snapshot',
      groupId,
      members: getGroupStatuses(memberIds),
      focusTimer: group.focusTimer,
    })
    broadcastToGroup(groupId, {
      type: 'status',
      groupId,
      userId: normalizedUserId,
      status: getStatus(normalizedUserId),
    }, connection)
  })

  return () => unsubscribe(connection)
}

function unsubscribe(connection) {
  const userConnections = streamsByUser.get(connection.userId)
  if (!userConnections || !userConnections.delete(connection)) return

  for (const groupId of connection.groups.keys()) {
    const groupConnections = streamsByGroup.get(groupId)
    if (!groupConnections) continue
    groupConnections.delete(connection)
    if (groupConnections.size === 0) streamsByGroup.delete(groupId)
  }

  if (userConnections.size === 0) {
    streamsByUser.delete(connection.userId)
    statusByUser.set(connection.userId, 'Offline')
    for (const groupId of connection.groups.keys()) {
      broadcastToGroup(groupId, {
        type: 'status',
        groupId,
        userId: connection.userId,
        status: 'Offline',
      })
    }
    statusByUser.delete(connection.userId)
  }
}

function setStatus(userId, status) {
  const normalizedUserId = String(userId)
  if (!streamsByUser.get(normalizedUserId)?.size) return false

  statusByUser.set(normalizedUserId, status)
  const sentGroups = new Set()
  for (const connection of streamsByUser.get(normalizedUserId)) {
    for (const groupId of connection.groups.keys()) {
      if (sentGroups.has(groupId)) continue
      sentGroups.add(groupId)
      broadcastToGroup(groupId, {
        type: 'status',
        groupId,
        userId: normalizedUserId,
        status,
      })
    }
  }
  return true
}

function addGroupForUser(userId, groupId, memberIds) {
  clearRevoked(groupId, userId)
  const connections = streamsByUser.get(String(userId))
  if (!connections) return

  for (const connection of connections) {
    addConnectionToGroup(connection, groupId, memberIds)
    writeEvent(connection.response, {
      type: 'snapshot',
      groupId: String(groupId),
      members: getGroupStatuses(memberIds),
    })
  }
  broadcastToGroup(groupId, {
    type: 'status',
    groupId: String(groupId),
    userId: String(userId),
    status: getStatus(userId),
  })
}

function removeGroupMember(groupId, userId) {
  const normalizedGroupId = String(groupId)
  const normalizedUserId = String(userId)
  setRevoked(normalizedGroupId, normalizedUserId)
  const connections = streamsByGroup.get(normalizedGroupId)
  if (connections) {
    for (const connection of [...connections]) {
      if (connection.userId !== normalizedUserId) continue
      connections.delete(connection)
      connection.groups.delete(normalizedGroupId)
      writeEvent(connection.response, {
        type: 'access-revoked',
        groupId: normalizedGroupId,
      })
    }
    if (connections.size === 0) streamsByGroup.delete(normalizedGroupId)
  }

  broadcastToGroup(normalizedGroupId, {
    type: 'member-removed',
    groupId: normalizedGroupId,
    userId: normalizedUserId,
  })
}

function memberJoined(groupId, userId) {
  clearRevoked(groupId, userId)
  broadcastToGroup(groupId, {
    type: 'member-joined',
    groupId: String(groupId),
    userId: String(userId),
    status: getStatus(userId),
  })
}

module.exports = {
  addGroupForUser,
  getGroupStatuses,
  getStatus,
  memberJoined,
  publishToGroup,
  removeGroupMember,
  setStatus,
  subscribe,
}
