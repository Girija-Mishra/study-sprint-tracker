const { afterEach, test } = require('node:test')
const assert = require('node:assert/strict')
const Sprint = require('../src/models/Sprint')
const StudyTask = require('../src/models/StudyTask')
const {
  carryOverTasks,
  createSprint,
  createTask,
  deleteTask,
  getTasks,
  updateTask,
} = require('../src/controllers/sprintController')
const PomodoroCompletion = require('../src/models/PomodoroCompletion')

const userId = '507f1f77bcf86cd799439011'
const sprintId = '507f1f77bcf86cd799439012'
const targetSprintId = '507f1f77bcf86cd799439013'
const originals = new Map()

afterEach(() => {
  for (const [model, methods] of originals) {
    for (const [name, original] of methods) {
      if (original.owned) model[name] = original.value
      else delete model[name]
    }
  }
  originals.clear()
})

function replaceMethod(model, name, implementation) {
  if (!originals.has(model)) originals.set(model, new Map())
  const methods = originals.get(model)
  if (!methods.has(name)) {
    methods.set(name, {
      owned: Object.prototype.hasOwnProperty.call(model, name),
      value: model[name],
    })
  }
  model[name] = implementation
}

function makeResponse() {
  return {
    statusCode: 200,
    body: undefined,
    status(code) {
      this.statusCode = code
      return this
    },
    json(body) {
      this.body = body
      return this
    },
  }
}

function validTask(overrides = {}) {
  return {
    subject: 'Biology',
    title: 'Cell structure',
    itemType: 'Chapter',
    estimatedMinutes: 45,
    ...overrides,
  }
}

test('sprint creation rejects an end date before its start date', async () => {
  let createCalls = 0
  replaceMethod(Sprint, 'create', async () => {
    createCalls += 1
  })

  const response = makeResponse()
  await createSprint({
    user: { id: userId },
    body: {
      name: 'Exam week',
      startDate: '2026-12-20',
      endDate: '2026-12-19',
    },
  }, response)

  assert.equal(response.statusCode, 400)
  assert.equal(createCalls, 0)
})

test('task creation validates sprint ownership and stores only authenticated ownership', async () => {
  let query
  let created
  replaceMethod(Sprint, 'findOne', async (filter) => {
    query = filter
    return { _id: sprintId }
  })
  replaceMethod(StudyTask, 'create', async (data) => {
    created = data
    return data
  })

  const response = makeResponse()
  await createTask({
    user: { id: userId },
    body: validTask({ sprintId }),
  }, response)

  assert.deepEqual(query, { _id: sprintId, user: userId })
  assert.equal(created.user, userId)
  assert.equal(String(created.sprint), sprintId)
  assert.equal(response.statusCode, 201)
})

test('task creation rejects assignment to another user’s sprint', async () => {
  let createCalls = 0
  replaceMethod(Sprint, 'findOne', async () => null)
  replaceMethod(StudyTask, 'create', async () => {
    createCalls += 1
  })

  const response = makeResponse()
  await createTask({
    user: { id: userId },
    body: validTask({ sprintId }),
  }, response)

  assert.equal(response.statusCode, 404)
  assert.equal(createCalls, 0)
})

test('carry-over moves unfinished tasks and appends history without deleting tasks', async () => {
  const tasks = [
    { status: 'In Progress', sprintHistory: [], save: async () => {} },
    { status: 'Blocked', sprintHistory: [], save: async () => {} },
  ]
  let filter
  replaceMethod(Sprint, 'findOne', async ({ _id }) =>
    String(_id) === sprintId ? { _id: sprintId } : { _id: targetSprintId, status: 'upcoming' },
  )
  replaceMethod(StudyTask, 'find', async (query) => {
    filter = query
    return tasks
  })

  const response = makeResponse()
  await carryOverTasks({
    user: { id: userId },
    params: { id: sprintId },
    body: { targetSprintId },
  }, response)

  assert.deepEqual(filter, {
    user: userId,
    sprint: sprintId,
    status: { $ne: 'Done' },
  })
  assert.equal(response.body.data.movedCount, 2)
  assert.equal(String(tasks[0].sprint), targetSprintId)
  assert.equal(tasks[0].sprintHistory[0].reason, 'carried-over')
  assert.equal(String(tasks[0].sprintHistory[0].fromSprint), sprintId)
  assert.equal(String(tasks[0].sprintHistory[0].toSprint), targetSprintId)
})

test('task reads add only the authenticated user’s linked focus time', async () => {
  const task = {
    _id: targetSprintId,
    actualMinutes: 10,
    toObject() {
      return { _id: this._id, actualMinutes: this.actualMinutes }
    },
  }
  let taskFilter
  let focusFilter
  replaceMethod(StudyTask, 'find', (filter) => {
    taskFilter = filter
    return { sort: async () => [task] }
  })
  replaceMethod(PomodoroCompletion, 'find', (filter) => {
    focusFilter = filter
    return { select: async () => [{ task: targetSprintId, durationMinutes: 25 }] }
  })

  const response = makeResponse()
  await getTasks({ user: { id: userId }, query: {} }, response)

  assert.deepEqual(taskFilter, { user: userId })
  assert.deepEqual(focusFilter, {
    user: userId,
    task: { $in: [targetSprintId] },
  })
  assert.equal(response.body.data[0].focusMinutes, 25)
})

test('task status updates append history for sprint analytics', async () => {
  const task = {
    _id: targetSprintId,
    status: 'Not Started',
    sprint: sprintId,
    sprintHistory: [],
    statusHistory: [{ status: 'Not Started', changedAt: new Date('2026-12-19T10:00:00Z') }],
    save: async () => {},
  }
  let filter
  replaceMethod(StudyTask, 'findOne', async (query) => {
    filter = query
    return task
  })

  const response = makeResponse()
  await updateTask({
    user: { id: userId },
    params: { id: targetSprintId },
    body: { status: 'In Progress' },
  }, response)

  assert.deepEqual(filter, { _id: targetSprintId, user: userId })
  assert.equal(task.status, 'In Progress')
  assert.equal(task.statusHistory.length, 2)
  assert.equal(task.statusHistory[1].status, 'In Progress')
  assert.equal(response.statusCode, 200)
})

test('tasks with sprint history cannot be deleted', async () => {
  replaceMethod(StudyTask, 'findOne', async () => ({
    _id: targetSprintId,
    sprint: null,
    sprintHistory: [{ fromSprint: sprintId, toSprint: null }],
  }))

  const response = makeResponse()
  await deleteTask({
    user: { id: userId },
    params: { id: targetSprintId },
  }, response)

  assert.equal(response.statusCode, 409)
  assert.match(response.body.message, /sprint history cannot be deleted/i)
})
