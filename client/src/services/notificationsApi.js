import { apiRequest } from './apiClient.js'

const NOTIFICATIONS_PATH = '/notifications'

export function getNotifications() {
  return apiRequest(NOTIFICATIONS_PATH, { requireAuthentication: true })
}

export function markNotificationRead(notificationId) {
  return apiRequest(
    `${NOTIFICATIONS_PATH}/${encodeURIComponent(notificationId)}/read`,
    {
      method: 'PATCH',
      requireAuthentication: true,
    },
  )
}

export function markAllNotificationsRead() {
  return apiRequest(`${NOTIFICATIONS_PATH}/read-all`, {
    method: 'PATCH',
    requireAuthentication: true,
  })
}
