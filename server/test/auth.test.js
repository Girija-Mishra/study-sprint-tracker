const {
  afterEach,
  before,
  test,
} = require('node:test')
const assert = require('node:assert/strict')
const User = require('../src/models/User')
const {
  login,
  logout,
  signup,
} = require('../src/controllers/authController')
const authenticateUser = require('../src/middleware/authenticateUser')
const {
  createToken,
  hashPassword,
  verifyPassword,
} = require('../src/services/authService')

const userId = '507f1f77bcf86cd799439011'
const originalMethods = {}
let hashedPassword

process.env.JWT_SECRET = 'test-secret-with-at-least-32-characters'

before(async () => {
  hashedPassword = await hashPassword('correct-password')
})

afterEach(() => {
  for (const [name, original] of Object.entries(originalMethods)) {
    if (original.owned) {
      User[name] = original.value
    } else {
      delete User[name]
    }
  }
  for (const name of Object.keys(originalMethods)) {
    delete originalMethods[name]
  }
})

function replaceUserMethod(name, implementation) {
  if (!Object.prototype.hasOwnProperty.call(originalMethods, name)) {
    originalMethods[name] = {
      owned: Object.prototype.hasOwnProperty.call(User, name),
      value: User[name],
    }
  }
  User[name] = implementation
}

function makeUser(overrides = {}) {
  return {
    _id: { toString: () => userId },
    name: 'Study Student',
    email: 'student@example.com',
    passwordHash: hashedPassword,
    tokenVersion: 0,
    toJSON() {
      return {
        id: userId,
        name: this.name,
        username: this.username,
        email: this.email,
      }
    },
    ...overrides,
  }
}

function makeResponse() {
  return {
    statusCode: 200,
    body: undefined,
    cookies: {},
    clearedCookies: [],
    status(code) {
      this.statusCode = code
      return this
    },
    json(body) {
      this.body = body
      return this
    },
    cookie(name, value, options) {
      this.cookies[name] = { value, options }
      return this
    },
    clearCookie(name, options) {
      this.clearedCookies.push({ name, options })
      return this
    },
  }
}

test('signup validates required fields, email, and password length', async (t) => {
  await t.test('rejects invalid input', async () => {
    const response = makeResponse()
    await signup(
      { body: { name: ' ', email: 'not-an-email', password: 'short' } },
      response,
    )

    assert.equal(response.statusCode, 400)
    assert.equal(response.body.success, false)
    assert.equal(response.body.data.errors.length, 3)
  })

  await t.test('requires an object request body', async () => {
    const response = makeResponse()
    await signup({ body: null }, response)
    assert.equal(response.statusCode, 400)
  })

  await t.test('validates a supplied username', async () => {
    const response = makeResponse()
    await signup(
      {
        body: {
          name: 'Study Student',
          username: 'no spaces',
          email: 'student@example.com',
          password: 'correct-password',
        },
      },
      response,
    )
    assert.equal(response.statusCode, 400)
    assert.ok(response.body.data.errors.some((error) => /Username/.test(error)))
  })

  await t.test("rejects passwords that exceed bcrypt's UTF-8 byte limit", async () => {
    const response = makeResponse()
    await signup(
      {
        body: {
          name: 'Study Student',
          email: 'student@example.com',
          password: '😀'.repeat(19),
        },
      },
      response,
    )
    assert.equal(response.statusCode, 400)
  })
})

test('signup normalizes email, hashes password, and returns no hash', async () => {
  let createdUser
  replaceUserMethod('create', async (data) => {
    createdUser = makeUser(data)
    return createdUser
  })

  const response = makeResponse()
  await signup(
    {
      body: {
        name: '  Study Student  ',
        username: '  Study.Student  ',
        email: ' STUDENT@Example.com ',
        password: 'correct-password',
      },
    },
    response,
  )

  assert.equal(response.statusCode, 201)
  assert.equal(createdUser.name, 'Study Student')
  assert.equal(createdUser.username, 'study.student')
  assert.equal(createdUser.email, 'student@example.com')
  assert.notEqual(createdUser.passwordHash, 'correct-password')
  assert.equal(await verifyPassword('correct-password', createdUser.passwordHash), true)
  assert.equal(response.body.data.user.passwordHash, undefined)
  assert.equal(response.body.data.user.email, 'student@example.com')
  assert.equal(response.body.data.user.username, 'study.student')
  assert.equal(response.cookies.studySprintToken.options.httpOnly, true)
  assert.equal(response.cookies.studySprintToken.options.sameSite, 'lax')
  assert.equal(response.cookies.studySprintToken.options.secure, false)
})

test('signup prevents duplicate normalized email addresses', async () => {
  replaceUserMethod('create', async () => {
    const duplicateError = new Error('duplicate key')
    duplicateError.code = 11000
    throw duplicateError
  })

  const response = makeResponse()
  await signup(
    {
      body: {
        name: 'Another Student',
        email: 'student@example.com',
        password: 'correct-password',
      },
    },
    response,
  )

  assert.equal(response.statusCode, 409)
  assert.match(response.body.message, /already exists/i)
})

test('signup reports a duplicate username without exposing account details', async () => {
  replaceUserMethod('create', async () => {
    const duplicateError = new Error('duplicate key')
    duplicateError.code = 11000
    duplicateError.keyPattern = { username: 1 }
    throw duplicateError
  })

  const response = makeResponse()
  await signup(
    {
      body: {
        name: 'Another Student',
        username: 'study.student',
        email: 'another@example.com',
        password: 'correct-password',
      },
    },
    response,
  )

  assert.equal(response.statusCode, 409)
  assert.equal(response.body.message, 'That username is already taken.')
})

test('login accepts correct credentials and returns a safe user object', async () => {
  replaceUserMethod('findOne', () => ({
    select: async () => makeUser(),
  }))

  const response = makeResponse()
  await login(
    { body: { email: 'STUDENT@example.com', password: 'correct-password' } },
    response,
  )

  assert.equal(response.statusCode, 200)
  assert.equal(response.body.success, true)
  assert.equal(response.body.data.user.passwordHash, undefined)
  assert.equal(response.cookies.studySprintToken.options.httpOnly, true)
})

test('login uses a generic error for an incorrect password', async () => {
  replaceUserMethod('findOne', () => ({
    select: async () => makeUser(),
  }))

  const response = makeResponse()
  await login(
    { body: { email: 'student@example.com', password: 'wrong-password' } },
    response,
  )

  assert.equal(response.statusCode, 401)
  assert.equal(response.body.message, 'Email or password is incorrect.')
})

test('login uses the same generic error when no account exists', async () => {
  replaceUserMethod('findOne', () => ({
    select: async () => null,
  }))
  const response = makeResponse()
  await login(
    { body: { email: 'unknown@example.com', password: 'wrong-password' } },
    response,
  )

  assert.equal(response.statusCode, 401)
  assert.equal(response.body.message, 'Email or password is incorrect.')
})

test('authentication rejects missing and invalid tokens', async (t) => {
  await t.test('rejects a missing cookie', async () => {
    const response = makeResponse()
    let continued = false
    await authenticateUser({ cookies: {} }, response, () => {
      continued = true
    })

    assert.equal(response.statusCode, 401)
    assert.equal(continued, false)
  })

  await t.test('rejects a malformed token', async () => {
    const response = makeResponse()
    await authenticateUser(
      { cookies: { studySprintToken: 'not-a-token' } },
      response,
      () => assert.fail('invalid token must not continue'),
    )
    assert.equal(response.statusCode, 401)
  })
})

test('logout invalidates existing tokens and clears the cookie', async () => {
  let tokenVersion = 0
  replaceUserMethod('findByIdAndUpdate', async (_id, update) => {
    tokenVersion += update.$inc.tokenVersion
  })

  const oldToken = createToken({ _id: { toString: () => userId }, tokenVersion })
  const response = makeResponse()
  await logout({ user: { id: userId } }, response)

  assert.equal(response.statusCode, 200)
  assert.equal(tokenVersion, 1)
  assert.equal(response.clearedCookies[0].name, 'studySprintToken')

  replaceUserMethod('findById', () => ({
    select: async () => makeUser({ tokenVersion }),
  }))
  const protectedResponse = makeResponse()
  await authenticateUser(
    { cookies: { studySprintToken: oldToken } },
    protectedResponse,
    () => assert.fail('revoked token must not continue'),
  )
  assert.equal(protectedResponse.statusCode, 401)
})
