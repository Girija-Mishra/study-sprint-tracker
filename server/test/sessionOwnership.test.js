const { afterEach, test } = require('node:test')
const assert = require('node:assert/strict')
const StudySession = require('../src/models/StudySession')
const {
  createSession,
  deleteSession,
  getSessions,
  updateSession,
} = require('../src/controllers/sessionController')

const userA = '507f1f77bcf86cd799439011'
const userB = '507f191e810c19729de860ea'
const originalMethods = {}

afterEach(() => {
  for (const [name, original] of Object.entries(originalMethods)) {
    if (original.owned) {
      StudySession[name] = original.value
    } else {
      delete StudySession[name]
    }
  }
  for (const name of Object.keys(originalMethods)) {
    delete originalMethods[name]
  }
})

function replaceSessionMethod(name, implementation) {
  if (!Object.prototype.hasOwnProperty.call(originalMethods, name)) {
    originalMethods[name] = {
      owned: Object.prototype.hasOwnProperty.call(StudySession, name),
      value: StudySession[name],
    }
  }
  StudySession[name] = implementation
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

test('session list is scoped to the authenticated user', async () => {
  let filter
  replaceSessionMethod('find', (query) => {
    filter = query
    return { sort: async () => [] }
  })

  const response = makeResponse()
  await getSessions({ user: { id: userA } }, response)

  assert.deepEqual(filter, { user: userA })
  assert.equal(response.body.success, true)
})

test('session creation always assigns the authenticated owner', async () => {
  let created
  replaceSessionMethod('create', async (data) => {
    created = data
    return data
  })

  const response = makeResponse()
  await createSession(
    {
      user: { id: userA },
      body: {
        subject: 'Mathematics',
        goal: 'Review algebra',
        date: '2026-12-18',
        duration: 30,
        user: userB,
      },
    },
    response,
  )

  assert.equal(response.statusCode, 201)
  assert.equal(created.user, userA)
  assert.notEqual(created.user, userB)
})

test('session updates can only target records owned by the authenticated user', async () => {
  let filter
  replaceSessionMethod('findOneAndUpdate', async (query) => {
    filter = query
    return null
  })

  const response = makeResponse()
  await updateSession(
    {
      user: { id: userA },
      params: { id: '507f1f77bcf86cd799439012' },
      body: { goal: 'Changed by another user', user: userB },
    },
    response,
  )

  assert.deepEqual(filter, {
    _id: '507f1f77bcf86cd799439012',
    user: userA,
  })
  assert.equal(response.statusCode, 404)
})

test('session deletion can only target records owned by the authenticated user', async () => {
  let filter
  replaceSessionMethod('findOneAndDelete', async (query) => {
    filter = query
    return null
  })

  const response = makeResponse()
  await deleteSession(
    {
      user: { id: userA },
      params: { id: '507f1f77bcf86cd799439012' },
    },
    response,
  )

  assert.deepEqual(filter, {
    _id: '507f1f77bcf86cd799439012',
    user: userA,
  })
  assert.equal(response.statusCode, 404)
})
