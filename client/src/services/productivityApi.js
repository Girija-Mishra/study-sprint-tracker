import { apiRequest } from './apiClient.js'

const PRODUCTIVITY_PATH = '/productivity'

export function getProductivity() {
  return apiRequest(PRODUCTIVITY_PATH, { requireAuthentication: true })
}

export function getLeaderboard() {
  return apiRequest(`${PRODUCTIVITY_PATH}/leaderboard`, {
    requireAuthentication: true,
  })
}

export function updateLeaderboardPreference(shareLeaderboard) {
  return apiRequest(`${PRODUCTIVITY_PATH}/leaderboard-preference`, {
    method: 'PATCH',
    body: { shareLeaderboard },
    requireAuthentication: true,
  })
}

export function updateDailyGoal(goalMinutes, dateKey) {
  return apiRequest(`${PRODUCTIVITY_PATH}/goal`, {
    method: 'PATCH',
    body: { goalMinutes, dateKey },
    requireAuthentication: true,
  })
}

export function recordPomodoroCompletion(completion) {
  return apiRequest(`${PRODUCTIVITY_PATH}/pomodoros`, {
    method: 'POST',
    body: completion,
    requireAuthentication: true,
  })
}
