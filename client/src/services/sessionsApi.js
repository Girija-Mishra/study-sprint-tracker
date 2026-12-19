import { apiRequest } from './apiClient.js'

const SESSIONS_PATH = '/sessions'

export function getSessions() {
  return apiRequest(SESSIONS_PATH, { requireAuthentication: true })
}

export function createSession(sessionData) {
  return apiRequest(SESSIONS_PATH, {
    method: 'POST',
    body: sessionData,
    requireAuthentication: true,
  })
}

export function updateSession(id, sessionData) {
  return apiRequest(`${SESSIONS_PATH}/${encodeURIComponent(id)}`, {
    method: 'PUT',
    body: sessionData,
    requireAuthentication: true,
  })
}

export function deleteSession(id) {
  return apiRequest(`${SESSIONS_PATH}/${encodeURIComponent(id)}`, {
    method: 'DELETE',
    requireAuthentication: true,
  })
}
