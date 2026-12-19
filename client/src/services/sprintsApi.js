import { apiRequest } from './apiClient.js'

const SPRINTS_PATH = '/sprints'
const TASKS_PATH = '/tasks'

export function getSprints() {
  return apiRequest(SPRINTS_PATH, { requireAuthentication: true })
}

export function createSprint(sprint) {
  return apiRequest(SPRINTS_PATH, {
    method: 'POST',
    body: sprint,
    requireAuthentication: true,
  })
}

export function updateSprint(id, changes) {
  return apiRequest(`${SPRINTS_PATH}/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    body: changes,
    requireAuthentication: true,
  })
}

export function deleteSprint(id) {
  return apiRequest(`${SPRINTS_PATH}/${encodeURIComponent(id)}`, {
    method: 'DELETE',
    requireAuthentication: true,
  })
}

export function carryOverSprintTasks(id, targetSprintId) {
  return apiRequest(`${SPRINTS_PATH}/${encodeURIComponent(id)}/carry-over`, {
    method: 'POST',
    body: { targetSprintId },
    requireAuthentication: true,
  })
}

export function getTasks(sprintId) {
  const query = sprintId ? `?sprintId=${encodeURIComponent(sprintId)}` : ''
  return apiRequest(`${TASKS_PATH}${query}`, { requireAuthentication: true })
}

export function createTask(task) {
  return apiRequest(TASKS_PATH, {
    method: 'POST',
    body: task,
    requireAuthentication: true,
  })
}

export function updateTask(id, changes) {
  return apiRequest(`${TASKS_PATH}/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    body: changes,
    requireAuthentication: true,
  })
}

export function deleteTask(id) {
  return apiRequest(`${TASKS_PATH}/${encodeURIComponent(id)}`, {
    method: 'DELETE',
    requireAuthentication: true,
  })
}
