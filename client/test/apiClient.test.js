import { afterEach, test } from 'node:test'
import assert from 'node:assert/strict'
import {
  ApiError,
  setUnauthorizedHandler,
} from '../src/services/apiClient.js'
import {
  getCurrentUser,
  login,
  logout,
  signup,
} from '../src/services/authApi.js'
import {
  createSession,
  deleteSession,
  getSessions,
  updateSession,
} from '../src/services/sessionsApi.js'
import {
  acceptFriendRequest,
  getFriends,
  removeFriend,
  removeFriendRequest,
  searchUsers,
  sendFriendRequest,
} from '../src/services/friendsApi.js'
import {
  getNotifications,
  markAllNotificationsRead,
  markNotificationRead,
} from '../src/services/notificationsApi.js'
import {
  connectGroupPresence,
  createGroup,
  endGroupFocusTimer,
  getGroup,
  getGroups,
  inviteFriendToGroup,
  joinGroup,
  leaveGroup,
  pauseGroupFocusTimer,
  removeGroupMember,
  resumeGroupFocusTimer,
  rotateGroupInviteCode,
  startGroupFocusTimer,
  updateGroupPresence,
} from '../src/services/studyGroupsApi.js'
import {
  getProductivity,
  getLeaderboard,
  recordPomodoroCompletion,
  updateLeaderboardPreference,
  updateDailyGoal,
} from '../src/services/productivityApi.js'
import {
  carryOverSprintTasks,
  createSprint,
  createTask,
  getSprints,
  getTasks,
  updateTask,
} from '../src/services/sprintsApi.js'

const originalFetch = globalThis.fetch
const originalEventSource = globalThis.EventSource

afterEach(() => {
  globalThis.fetch = originalFetch
  if (originalEventSource === undefined) {
    delete globalThis.EventSource
  } else {
    globalThis.EventSource = originalEventSource
  }
  setUnauthorizedHandler(undefined)
})

function mockResponse(body, { ok = true, status = 200 } = {}) {
  return {
    ok,
    status,
    json: async () => body,
  }
}

test('auth requests include cookies and use the backend auth endpoints', async () => {
  const requests = []
  globalThis.fetch = async (url, options) => {
    requests.push({ url, options })
    return mockResponse({
      success: true,
      data: { user: { id: 'user-1', email: 'learner@example.com' } },
    })
  }

  const credentials = {
    name: 'Learner',
    email: 'learner@example.com',
    password: 'strong-password',
  }
  await signup(credentials)
  await login({ email: credentials.email, password: credentials.password })
  await getCurrentUser()
  await logout()

  assert.deepEqual(
    requests.map(({ url }) => url),
    [
      'http://localhost:5000/api/auth/signup',
      'http://localhost:5000/api/auth/login',
      'http://localhost:5000/api/auth/me',
      'http://localhost:5000/api/auth/logout',
    ],
  )
  for (const { options } of requests) {
    assert.equal(options.credentials, 'include')
  }
  assert.equal(requests[0].options.method, 'POST')
  assert.deepEqual(JSON.parse(requests[0].options.body), credentials)
  assert.equal(requests[1].options.method, 'POST')
  assert.deepEqual(JSON.parse(requests[1].options.body), {
    email: credentials.email,
    password: credentials.password,
  })
  assert.equal(requests[2].options.method, undefined)
  assert.equal(requests[3].options.method, 'POST')
  assert.equal(requests[3].options.body, undefined)
})

test('session requests send cookies and preserve CRUD request details', async () => {
  const requests = []
  globalThis.fetch = async (url, options) => {
    requests.push({ url, options })
    return mockResponse({ success: true, data: [] })
  }

  const sessionData = {
    subject: 'Mathematics',
    goal: 'Review algebra',
    date: '2026-12-18',
    duration: 30,
    status: 'Pending',
  }
  await getSessions()
  await createSession(sessionData)
  await updateSession('session/1', sessionData)
  await deleteSession('session/1')

  assert.deepEqual(
    requests.map(({ url }) => url),
    [
      'http://localhost:5000/api/sessions',
      'http://localhost:5000/api/sessions',
      'http://localhost:5000/api/sessions/session%2F1',
      'http://localhost:5000/api/sessions/session%2F1',
    ],
  )
  for (const { options } of requests) {
    assert.equal(options.credentials, 'include')
  }
  assert.equal(requests[1].options.method, 'POST')
  assert.deepEqual(JSON.parse(requests[1].options.body), sessionData)
  assert.equal(requests[2].options.method, 'PUT')
  assert.deepEqual(JSON.parse(requests[2].options.body), sessionData)
  assert.equal(requests[3].options.method, 'DELETE')
})

test('friend requests use credentialed friend endpoints', async () => {
  const requests = []
  globalThis.fetch = async (url, options) => {
    requests.push({ url, options })
    return mockResponse({ success: true, data: [] })
  }

  await getFriends()
  await searchUsers('learner@example.com')
  await sendFriendRequest('user-1')
  await acceptFriendRequest('request/1')
  await removeFriendRequest('request/1')
  await removeFriend('user-1')

  assert.deepEqual(requests.map(({ url }) => url), [
    'http://localhost:5000/api/friends',
    'http://localhost:5000/api/friends/search?q=learner%40example.com',
    'http://localhost:5000/api/friends/requests',
    'http://localhost:5000/api/friends/requests/request%2F1/accept',
    'http://localhost:5000/api/friends/requests/request%2F1',
    'http://localhost:5000/api/friends/user-1',
  ])
  for (const { options } of requests) {
    assert.equal(options.credentials, 'include')
    assert.equal(options.headers['Content-Type'] || undefined, options.body ? 'application/json' : undefined)
  }
  assert.deepEqual(JSON.parse(requests[2].options.body), { recipientId: 'user-1' })
})

test('notification reads and updates use authenticated recipient-scoped endpoints', async () => {
  const requests = []
  globalThis.fetch = async (url, options) => {
    requests.push({ url, options })
    return mockResponse({ success: true, data: {} })
  }

  await getNotifications()
  await markNotificationRead('notification/1')
  await markAllNotificationsRead()

  assert.deepEqual(requests.map(({ url }) => url), [
    'http://localhost:5000/api/notifications',
    'http://localhost:5000/api/notifications/notification%2F1/read',
    'http://localhost:5000/api/notifications/read-all',
  ])
  assert.equal(requests[1].options.method, 'PATCH')
  assert.equal(requests[2].options.method, 'PATCH')
  for (const { options } of requests) {
    assert.equal(options.credentials, 'include')
    assert.equal(options.body, undefined)
  }
})

test('productivity preferences and completed Pomodoros use authenticated endpoints', async () => {
  const requests = []
  globalThis.fetch = async (url, options) => {
    requests.push({ url, options })
    return mockResponse({ success: true, data: {} })
  }
  const completion = {
    sessionId: '550e8400-e29b-41d4-a716-446655440000',
    studyDate: '2026-12-19',
    durationMinutes: 25,
    startedAt: '2026-12-19T10:00:00.000Z',
    taskId: 'task-1',
  }

  await getProductivity()
  await updateDailyGoal(120, '2026-12-19')
  await recordPomodoroCompletion(completion)

  assert.deepEqual(requests.map(({ url }) => url), [
    'http://localhost:5000/api/productivity',
    'http://localhost:5000/api/productivity/goal',
    'http://localhost:5000/api/productivity/pomodoros',
  ])
  assert.equal(requests[1].options.method, 'PATCH')
  assert.deepEqual(JSON.parse(requests[1].options.body), {
    goalMinutes: 120,
    dateKey: '2026-12-19',
  })
  assert.equal(requests[2].options.method, 'POST')
  assert.deepEqual(JSON.parse(requests[2].options.body), completion)
  for (const { options } of requests) {
    assert.equal(options.credentials, 'include')
    assert.equal(options.requireAuthentication, undefined)
  }
})

test('sprint and task requests use authenticated API routes and preserve payloads', async () => {
  const requests = []
  globalThis.fetch = async (url, options) => {
    requests.push({ url, options })
    return mockResponse({ success: true, data: [] })
  }
  const sprint = { name: 'Finals week', status: 'active' }
  const task = { subject: 'Physics', title: 'Review forces', sprintId: 'sprint/1' }

  await getSprints()
  await createSprint(sprint)
  await getTasks('sprint/1')
  await createTask(task)
  await updateTask('task/1', { status: 'Done' })
  await carryOverSprintTasks('sprint/1', 'sprint/2')

  assert.deepEqual(requests.map(({ url }) => url), [
    'http://localhost:5000/api/sprints',
    'http://localhost:5000/api/sprints',
    'http://localhost:5000/api/tasks?sprintId=sprint%2F1',
    'http://localhost:5000/api/tasks',
    'http://localhost:5000/api/tasks/task%2F1',
    'http://localhost:5000/api/sprints/sprint%2F1/carry-over',
  ])
  for (const { options } of requests) assert.equal(options.credentials, 'include')
  assert.deepEqual(JSON.parse(requests[1].options.body), sprint)
  assert.deepEqual(JSON.parse(requests[3].options.body), task)
  assert.deepEqual(JSON.parse(requests[5].options.body), { targetSprintId: 'sprint/2' })
})

test('leaderboard privacy preferences use authenticated endpoints', async () => {
  const requests = []
  globalThis.fetch = async (url, options) => {
    requests.push({ url, options })
    return mockResponse({ success: true, data: [] })
  }

  await getLeaderboard()
  await updateLeaderboardPreference(true)

  assert.deepEqual(requests.map(({ url }) => url), [
    'http://localhost:5000/api/productivity/leaderboard',
    'http://localhost:5000/api/productivity/leaderboard-preference',
  ])
  assert.equal(requests[1].options.method, 'PATCH')
  assert.deepEqual(JSON.parse(requests[1].options.body), { shareLeaderboard: true })
})

test('study group actions use authenticated requests with expected payloads', async () => {
  const requests = []
  globalThis.fetch = async (url, options) => {
    requests.push({ url, options })
    return mockResponse({ success: true, data: {} })
  }

  await getGroups()
  await getGroup('group/1')
  await createGroup({ name: 'Evening study', description: 'Focus together' })
  await joinGroup('a'.repeat(32))
  await rotateGroupInviteCode('group/1')
  await inviteFriendToGroup('group/1', 'user/2')
  await removeGroupMember('group/1', 'user/2')
  await leaveGroup('group/1')
  await updateGroupPresence('group/1', 'Studying')
  await startGroupFocusTimer('group/1', 30)
  await pauseGroupFocusTimer('group/1')
  await resumeGroupFocusTimer('group/1')
  await endGroupFocusTimer('group/1')

  assert.deepEqual(requests.map(({ url }) => url), [
    'http://localhost:5000/api/groups',
    'http://localhost:5000/api/groups/group%2F1',
    'http://localhost:5000/api/groups',
    'http://localhost:5000/api/groups/join',
    'http://localhost:5000/api/groups/group%2F1/invite-code',
    'http://localhost:5000/api/groups/group%2F1/friends/user%2F2',
    'http://localhost:5000/api/groups/group%2F1/members/user%2F2',
    'http://localhost:5000/api/groups/group%2F1/leave',
    'http://localhost:5000/api/groups/group%2F1/presence',
    'http://localhost:5000/api/groups/group%2F1/focus-timer/start',
    'http://localhost:5000/api/groups/group%2F1/focus-timer/pause',
    'http://localhost:5000/api/groups/group%2F1/focus-timer/resume',
    'http://localhost:5000/api/groups/group%2F1/focus-timer/end',
  ])
  assert.deepEqual(JSON.parse(requests[2].options.body), {
    name: 'Evening study',
    description: 'Focus together',
  })
  assert.deepEqual(JSON.parse(requests[3].options.body), { code: 'a'.repeat(32) })
  assert.deepEqual(JSON.parse(requests[8].options.body), { status: 'Studying' })
  assert.equal(requests[9].options.method, 'POST')
  assert.deepEqual(JSON.parse(requests[9].options.body), { durationMinutes: 30 })
  for (const { options } of requests.slice(10)) {
    assert.equal(options.method, 'POST')
    assert.equal(options.body, undefined)
  }
  for (const { options } of requests) assert.equal(options.credentials, 'include')
})

test('live group presence uses cookie credentials and parses membership events', () => {
  let eventSourceOptions
  let eventSourceUrl
  let eventSourceInstance
  let closed = false
  const events = []
  globalThis.EventSource = class MockEventSource {
    constructor(url, options) {
      eventSourceUrl = url
      eventSourceOptions = options
      eventSourceInstance = this
    }

    close() {
      closed = true
    }
  }
  const close = connectGroupPresence({
    onEvent: (event) => events.push(event),
    onError: () => assert.fail('valid presence payload should not error'),
  })
  eventSourceInstance.onmessage({ data: '{"type":"snapshot","groupId":"group-1"}' })
  eventSourceInstance.onmessage({
    data: '{"type":"focus-timer","groupId":"group-1","focusTimer":{"status":"running","remainingSeconds":90}}',
  })
  close()
  assert.equal(eventSourceUrl, 'http://localhost:5000/api/groups/presence/events')
  assert.equal(closed, true)
  assert.equal(eventSourceOptions.withCredentials, true)
  assert.deepEqual(events, [
    { type: 'snapshot', groupId: 'group-1' },
    {
      type: 'focus-timer',
      groupId: 'group-1',
      focusTimer: { status: 'running', remainingSeconds: 90 },
    },
  ])
})

test('API failures expose HTTP status and backend validation details', async () => {
  globalThis.fetch = async () =>
    mockResponse(
      {
        success: false,
        message: 'Please check the submitted information.',
        data: { errors: ['Email is invalid.'] },
      },
      { ok: false, status: 400 },
    )

  await assert.rejects(
    () => signup({ email: 'invalid' }),
    (error) => {
      assert.equal(error instanceof ApiError, true)
      assert.equal(error.status, 400)
      assert.equal(error.message, 'Please check the submitted information.')
      assert.deepEqual(error.details, ['Email is invalid.'])
      return true
    },
  )
})

test('API reports a useful message when a server returns non-JSON errors', async () => {
  globalThis.fetch = async () => ({
    ok: false,
    status: 503,
    json: async () => {
      throw new Error('not JSON')
    },
  })

  await assert.rejects(
    () => getCurrentUser(),
    (error) => {
      assert.equal(error.status, 503)
      assert.equal(error.message, 'Request failed with status 503')
      return true
    },
  )
})

test('authenticated session 401s notify auth state but public auth failures do not', async () => {
  let unauthorizedCalls = 0
  setUnauthorizedHandler(() => {
    unauthorizedCalls += 1
  })
  globalThis.fetch = async () =>
    mockResponse(
      { success: false, message: 'Authentication is required.' },
      { ok: false, status: 401 },
    )

  await assert.rejects(() => getSessions(), /Authentication is required/)
  assert.equal(unauthorizedCalls, 1)

  await assert.rejects(
    () => login({ email: 'learner@example.com', password: 'bad-password' }),
    /Authentication is required/,
  )
  assert.equal(unauthorizedCalls, 1)
})
