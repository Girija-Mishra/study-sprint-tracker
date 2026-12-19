const { afterEach, test } = require('node:test')
const assert = require('node:assert/strict')
const StudyRoadmap = require('../src/models/StudyRoadmap')
const {
  createRoadmap,
  deleteRoadmap,
  getRoadmaps,
  updateRoadmap,
} = require('../src/controllers/roadmapController')

const userA = '507f1f77bcf86cd799439011'
const userB = '507f191e810c19729de860ea'
const roadmapId = '507f1f77bcf86cd799439012'
const originalMethods = {}

afterEach(() => {
  for (const [name, original] of Object.entries(originalMethods)) {
    if (original.owned) {
      StudyRoadmap[name] = original.value
    } else {
      delete StudyRoadmap[name]
    }
  }
  for (const name of Object.keys(originalMethods)) {
    delete originalMethods[name]
  }
})

function replaceRoadmapMethod(name, implementation) {
  if (!Object.prototype.hasOwnProperty.call(originalMethods, name)) {
    originalMethods[name] = {
      owned: Object.prototype.hasOwnProperty.call(StudyRoadmap, name),
      value: StudyRoadmap[name],
    }
  }
  StudyRoadmap[name] = implementation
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

function validRoadmap(overrides = {}) {
  return {
    title: 'Algebra foundations',
    subject: 'Mathematics',
    description: 'Build confidence with core algebra.',
    startDate: '2026-01-01',
    targetDate: '2026-02-01',
    topics: [
      {
        name: 'Linear equations',
        status: 'Not Started',
        priority: 'High',
        targetDate: '2026-01-20',
        subtopics: [{ name: 'One variable', status: 'Not Started' }],
      },
    ],
    ...overrides,
  }
}

function makeCurrentRoadmap() {
  const roadmap = validRoadmap()
  roadmap._id = roadmapId
  roadmap.user = userA
  roadmap.startDate = new Date(`${roadmap.startDate}T00:00:00.000Z`)
  roadmap.targetDate = new Date(`${roadmap.targetDate}T00:00:00.000Z`)
  roadmap.topics = roadmap.topics.map((topic) => ({
    ...topic,
    targetDate: new Date(`${topic.targetDate}T00:00:00.000Z`),
    subtopics: topic.subtopics.map((subtopic) => ({
      ...subtopic,
      priority: 'Medium',
      description: '',
    })),
    description: '',
  }))
  roadmap.toObject = () => ({ ...roadmap, toObject: undefined })
  return roadmap
}

test('roadmap list only retrieves records owned by the authenticated user', async () => {
  let filter
  let pageSkip
  let pageLimit
  let countFilter
  replaceRoadmapMethod('find', (query) => {
    filter = query
    return {
      sort() {
        return this
      },
      skip(value) {
        pageSkip = value
        return this
      },
      limit(value) {
        pageLimit = value
        return Promise.resolve([])
      },
    }
  })
  replaceRoadmapMethod('countDocuments', async (query) => {
    countFilter = query
    return 25
  })

  const response = makeResponse()
  await getRoadmaps(
    { user: { id: userA }, query: { page: '2', limit: '10' } },
    response,
  )

  assert.deepEqual(filter, { user: userA })
  assert.deepEqual(countFilter, { user: userA })
  assert.equal(pageSkip, 10)
  assert.equal(pageLimit, 10)
  assert.equal(response.body.success, true)
  assert.deepEqual(response.body.data.pagination, {
    page: 2,
    limit: 10,
    total: 25,
    totalPages: 3,
  })
})

test('roadmap list rejects invalid pagination parameters', async () => {
  let findCalls = 0
  replaceRoadmapMethod('find', () => {
    findCalls += 1
  })

  const response = makeResponse()
  await getRoadmaps(
    { user: { id: userA }, query: { page: '0', limit: '1000' } },
    response,
  )

  assert.equal(response.statusCode, 400)
  assert.equal(findCalls, 0)
})

test('roadmap list returns an empty page beyond the owner-scoped result count', async () => {
  let findCalls = 0
  replaceRoadmapMethod('countDocuments', async () => 3)
  replaceRoadmapMethod('find', () => {
    findCalls += 1
  })

  const response = makeResponse()
  await getRoadmaps(
    { user: { id: userA }, query: { page: '2', limit: '10' } },
    response,
  )

  assert.equal(response.body.data.roadmaps.length, 0)
  assert.equal(response.body.data.pagination.totalPages, 1)
  assert.equal(findCalls, 0)
})

test('roadmap creation assigns the authenticated owner and ignores client ownership', async () => {
  let created
  replaceRoadmapMethod('create', async (data) => {
    created = new StudyRoadmap(data)
    await created.validate()
    return created
  })

  const response = makeResponse()
  await createRoadmap(
    {
      user: { id: userA },
      body: validRoadmap({ user: userB }),
    },
    response,
  )

  assert.equal(response.statusCode, 201)
  assert.equal(String(created.user), userA)
  assert.notEqual(String(created.user), userB)
  assert.ok(created.topics[0].targetDate instanceof Date)
})

test('roadmap validation rejects invalid date ranges and topic status without writing', async () => {
  let writes = 0
  replaceRoadmapMethod('create', async () => {
    writes += 1
  })

  const response = makeResponse()
  await createRoadmap(
    {
      user: { id: userA },
      body: validRoadmap({
        startDate: '2026-02-01',
        targetDate: '2026-01-01',
        topics: [
          {
            name: 'Linear equations',
            status: 'Finished',
            targetDate: '2026-01-20',
          },
        ],
      }),
    },
    response,
  )

  assert.equal(response.statusCode, 400)
  assert.equal(writes, 0)
  assert.ok(response.body.data.errors.some((error) => /Target date/.test(error)))
  assert.ok(response.body.data.errors.some((error) => /status is invalid/.test(error)))
})

test('roadmap updates require ownership and cannot change the owner', async () => {
  let findFilter
  let updateFilter
  let updateFields
  replaceRoadmapMethod('findOne', async (query) => {
    findFilter = query
    return makeCurrentRoadmap()
  })
  replaceRoadmapMethod('findOneAndUpdate', async (query, fields) => {
    updateFilter = query
    updateFields = fields
    return { ...makeCurrentRoadmap(), ...fields }
  })

  const response = makeResponse()
  await updateRoadmap(
    {
      user: { id: userA },
      params: { id: roadmapId },
      body: { title: 'Updated algebra plan', user: userB },
    },
    response,
  )

  assert.deepEqual(findFilter, { _id: roadmapId, user: userA })
  assert.deepEqual(updateFilter, { _id: roadmapId, user: userA })
  assert.equal(updateFields.title, 'Updated algebra plan')
  assert.equal('user' in updateFields, false)
  assert.equal(response.body.success, true)
})

test('roadmap update returns not found for a record outside the owner scope', async () => {
  let updateCalls = 0
  replaceRoadmapMethod('findOne', async () => null)
  replaceRoadmapMethod('findOneAndUpdate', async () => {
    updateCalls += 1
  })

  const response = makeResponse()
  await updateRoadmap(
    {
      user: { id: userA },
      params: { id: roadmapId },
      body: { title: 'Attempted update' },
    },
    response,
  )

  assert.equal(response.statusCode, 404)
  assert.equal(updateCalls, 0)
})

test('roadmap update rejects invalid topic payloads before writing', async () => {
  let updateCalls = 0
  replaceRoadmapMethod('findOne', async () => makeCurrentRoadmap())
  replaceRoadmapMethod('findOneAndUpdate', async () => {
    updateCalls += 1
  })

  const response = makeResponse()
  await updateRoadmap(
    {
      user: { id: userA },
      params: { id: roadmapId },
      body: { topics: 'not-an-array' },
    },
    response,
  )

  assert.equal(response.statusCode, 400)
  assert.equal(updateCalls, 0)
  assert.ok(response.body.data.errors.some((error) => /Topics must be an array/.test(error)))
})

test('roadmap update preserves legacy topics that have no target date', async () => {
  const legacyRoadmap = makeCurrentRoadmap()
  const topicId = '507f1f77bcf86cd799439013'
  legacyRoadmap.topics[0]._id = topicId
  delete legacyRoadmap.topics[0].targetDate
  let updateFields
  replaceRoadmapMethod('findOne', async () => legacyRoadmap)
  replaceRoadmapMethod('findOneAndUpdate', async (_query, fields) => {
    updateFields = fields
    return { ...legacyRoadmap, ...fields }
  })

  const response = makeResponse()
  await updateRoadmap(
    {
      user: { id: userA },
      params: { id: roadmapId },
      body: {
        topics: [
          {
            _id: topicId,
            name: 'Linear equations',
            status: 'In Progress',
            priority: 'High',
            subtopics: [],
          },
        ],
      },
    },
    response,
  )

  assert.equal(response.statusCode, 200)
  assert.equal(response.body.success, true)
  assert.equal(updateFields.topics[0].targetDate, undefined)
})

test('roadmap update still requires a target date for newly added topics', async () => {
  let updateCalls = 0
  const roadmap = makeCurrentRoadmap()
  roadmap.topics = []
  replaceRoadmapMethod('findOne', async () => roadmap)
  replaceRoadmapMethod('findOneAndUpdate', async () => {
    updateCalls += 1
  })

  const response = makeResponse()
  await updateRoadmap(
    {
      user: { id: userA },
      params: { id: roadmapId },
      body: {
        topics: [{ name: 'New topic', status: 'Not Started', subtopics: [] }],
      },
    },
    response,
  )

  assert.equal(response.statusCode, 400)
  assert.equal(updateCalls, 0)
  assert.ok(response.body.data.errors.some((error) => /target date is required/i.test(error)))
})

test('roadmap deletion only targets the authenticated owner', async () => {
  let filter
  replaceRoadmapMethod('findOneAndDelete', async (query) => {
    filter = query
    return null
  })

  const response = makeResponse()
  await deleteRoadmap(
    {
      user: { id: userA },
      params: { id: roadmapId },
    },
    response,
  )

  assert.deepEqual(filter, { _id: roadmapId, user: userA })
  assert.equal(response.statusCode, 404)
})

test('roadmap progress includes topics and subtopics', () => {
  const roadmap = new StudyRoadmap({
    user: userA,
    title: 'Algebra foundations',
    subject: 'Mathematics',
    startDate: '2026-01-01',
    targetDate: '2026-02-01',
    topics: [
      {
        name: 'Linear equations',
        status: 'Completed',
        targetDate: '2026-01-20',
        subtopics: [{ name: 'One variable', status: 'Not Started' }],
      },
    ],
  })

  assert.equal(roadmap.progress, 50)
  assert.equal(roadmap.status, 'In Progress')
})
