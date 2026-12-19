import { apiRequest } from './apiClient.js'

const FRIENDS_PATH = '/friends'

export function getFriends() {
  return apiRequest(FRIENDS_PATH, { requireAuthentication: true })
}

export function searchUsers(query) {
  const search = new URLSearchParams({ q: query })
  return apiRequest(`${FRIENDS_PATH}/search?${search}`, {
    requireAuthentication: true,
  })
}

export function sendFriendRequest(recipientId) {
  return apiRequest(`${FRIENDS_PATH}/requests`, {
    method: 'POST',
    body: { recipientId },
    requireAuthentication: true,
  })
}

export function acceptFriendRequest(requestId) {
  return apiRequest(`${FRIENDS_PATH}/requests/${encodeURIComponent(requestId)}/accept`, {
    method: 'POST',
    requireAuthentication: true,
  })
}

export function removeFriendRequest(requestId) {
  return apiRequest(`${FRIENDS_PATH}/requests/${encodeURIComponent(requestId)}`, {
    method: 'DELETE',
    requireAuthentication: true,
  })
}

export function removeFriend(friendId) {
  return apiRequest(`${FRIENDS_PATH}/${encodeURIComponent(friendId)}`, {
    method: 'DELETE',
    requireAuthentication: true,
  })
}
