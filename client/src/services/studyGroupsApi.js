import { apiRequest } from './apiClient.js'

const GROUPS_PATH = '/groups'
const API_BASE_URL = (
  import.meta.env?.VITE_API_URL || 'http://localhost:5000/api'
).replace(/\/$/, '')

export function getGroups() {
  return apiRequest(GROUPS_PATH, { requireAuthentication: true })
}

export function getGroup(groupId) {
  return apiRequest(`${GROUPS_PATH}/${encodeURIComponent(groupId)}`, {
    requireAuthentication: true,
  })
}

export function createGroup(group) {
  return apiRequest(GROUPS_PATH, {
    method: 'POST',
    body: group,
    requireAuthentication: true,
  })
}

export function joinGroup(code) {
  return apiRequest(`${GROUPS_PATH}/join`, {
    method: 'POST',
    body: { code },
    requireAuthentication: true,
  })
}

export function rotateGroupInviteCode(groupId) {
  return apiRequest(`${GROUPS_PATH}/${encodeURIComponent(groupId)}/invite-code`, {
    method: 'POST',
    requireAuthentication: true,
  })
}

export function inviteFriendToGroup(groupId, friendId) {
  return apiRequest(
    `${GROUPS_PATH}/${encodeURIComponent(groupId)}/friends/${encodeURIComponent(friendId)}`,
    {
      method: 'POST',
      requireAuthentication: true,
    },
  )
}

export function removeGroupMember(groupId, memberId) {
  return apiRequest(
    `${GROUPS_PATH}/${encodeURIComponent(groupId)}/members/${encodeURIComponent(memberId)}`,
    {
      method: 'DELETE',
      requireAuthentication: true,
    },
  )
}

export function leaveGroup(groupId) {
  return apiRequest(`${GROUPS_PATH}/${encodeURIComponent(groupId)}/leave`, {
    method: 'DELETE',
    requireAuthentication: true,
  })
}

export function updateGroupPresence(groupId, status) {
  return apiRequest(`${GROUPS_PATH}/${encodeURIComponent(groupId)}/presence`, {
    method: 'PATCH',
    body: { status },
    requireAuthentication: true,
  })
}

export function startGroupFocusTimer(groupId, durationMinutes) {
  return apiRequest(`${GROUPS_PATH}/${encodeURIComponent(groupId)}/focus-timer/start`, {
    method: 'POST',
    body: { durationMinutes },
    requireAuthentication: true,
  })
}

export function pauseGroupFocusTimer(groupId) {
  return apiRequest(`${GROUPS_PATH}/${encodeURIComponent(groupId)}/focus-timer/pause`, {
    method: 'POST',
    requireAuthentication: true,
  })
}

export function resumeGroupFocusTimer(groupId) {
  return apiRequest(`${GROUPS_PATH}/${encodeURIComponent(groupId)}/focus-timer/resume`, {
    method: 'POST',
    requireAuthentication: true,
  })
}

export function endGroupFocusTimer(groupId) {
  return apiRequest(`${GROUPS_PATH}/${encodeURIComponent(groupId)}/focus-timer/end`, {
    method: 'POST',
    requireAuthentication: true,
  })
}

export function connectGroupPresence({ onEvent, onOpen, onError }) {
  const stream = new EventSource(`${API_BASE_URL}${GROUPS_PATH}/presence/events`, {
    withCredentials: true,
  })
  stream.onopen = onOpen
  stream.onerror = onError
  stream.onmessage = (event) => {
    try {
      onEvent(JSON.parse(event.data))
    } catch (error) {
      onError?.(error)
    }
  }
  return () => stream.close()
}
