const { afterEach, test } = require('node:test')
const assert = require('node:assert/strict')
const StudyRoadmap = require('../src/models/StudyRoadmap')
const {
  generateCurriculum,
  getSupportedSubjects,
} = require('../src/services/curriculumGenerator')
const {
  createRoadmap,
  generateRoadmap,
  validateGenerationRequest,
  validateRoadmapData,
} = require('../src/controllers/roadmapController')

const fixedNow = new Date('2026-12-19T10:00:00.000Z')
const originalCreate = StudyRoadmap.create

afterEach(() => {
  StudyRoadmap.create = originalCreate
})

function request(overrides = {}) {
  return {
    subject: 'Python',
    skillLevel: 'Beginner',
    goal: 'Automate repetitive study tasks',
    durationDays: 30,
    dailyStudyHours: 1.5,
    learningStyle: 'Hands-on',
    includeProject: true,
    ...overrides,
  }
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

test('all requested subjects have non-empty curated templates', () => {
  const expectedSubjects = [
    'Python',
    'C++',
    'Java',
    'JavaScript',
    'HTML/CSS',
    'React',
    'Node.js',
    'MERN Stack',
    'SQL',
    'MongoDB',
    'Data Structures and Algorithms',
    'Data Science',
    'Machine Learning',
    'Flask',
    'Git and GitHub',
  ]

  assert.deepEqual(getSupportedSubjects(), expectedSubjects)
  for (const subject of expectedSubjects) {
    const result = generateCurriculum(request({ subject }), fixedNow)
    assert.equal(result.supported, true, subject)
    assert.ok(result.roadmap.modules.length >= 3, subject)
    assert.ok(
      result.roadmap.modules.every((entry) => entry.topics.length >= 1),
      subject,
    )
    assert.ok(
      result.roadmap.modules.flatMap((entry) => entry.topics).every(
        (topic) =>
          topic.learningObjectives.length > 0 &&
          topic.practicalExercises.length > 0 &&
          topic.subtopics.length > 0 &&
          topic.suggestedDurationMinutes > 0,
      ),
      subject,
    )
  }
})

test('generated curriculum includes ordered revision, milestones, and optional project content', () => {
  const result = generateCurriculum(request(), fixedNow)
  const roadmap = result.roadmap
  const topics = roadmap.modules.flatMap((entry) => entry.topics)

  assert.equal(roadmap.generation.engine, 'curated-rule-based')
  assert.equal(roadmap.generation.template, 'Python')
  assert.equal(roadmap.startDate, '2026-12-19')
  assert.equal(roadmap.targetDate, '2027-01-17')
  assert.ok(topics.some((topic) => topic.kind === 'revision'))
  assert.ok(topics.some((topic) => topic.kind === 'project'))
  assert.ok(roadmap.finalProject)
  assert.ok(roadmap.milestones.length >= roadmap.modules.length)
  assert.ok(roadmap.modules.every((entry, index) => entry.order === index))
  assert.equal(
    topics.reduce((sum, topic) => sum + topic.suggestedDurationMinutes, 0),
    30 * 1.5 * 60,
  )
})

test('skill level adapts curriculum depth and project preference is respected', () => {
  const beginner = generateCurriculum(
    request({ skillLevel: 'Beginner', includeProject: false }),
    fixedNow,
  ).roadmap
  const advanced = generateCurriculum(
    request({ skillLevel: 'Advanced', includeProject: false }),
    fixedNow,
  ).roadmap
  const beginnerNames = beginner.modules.flatMap((entry) => entry.topics.map((topic) => topic.name))
  const advancedNames = advanced.modules.flatMap((entry) => entry.topics.map((topic) => topic.name))

  assert.ok(beginnerNames.includes('Syntax and the Python runtime'))
  assert.ok(!advancedNames.includes('Syntax and the Python runtime'))
  assert.ok(advancedNames.some((name) => name.startsWith('Advanced practice:')))
  assert.equal(beginner.includeProject, false)
  assert.equal(beginner.finalProject, null)
  assert.ok(!beginnerNames.some((name) => name === 'Final practical project'))
})

test('unsupported subjects return a manual-builder hint instead of generated content', () => {
  const result = generateCurriculum(request({ subject: 'Kubernetes' }), fixedNow)

  assert.equal(result.supported, false)
  assert.match(result.message, /manual roadmap builder/i)
  assert.equal('roadmap' in result, false)
})

test('generation request validation requires bounded inputs and explicit project choice', () => {
  const errors = validateGenerationRequest(
    request({
      subject: ' ',
      skillLevel: 'Expert',
      durationDays: 0,
      dailyStudyHours: 24,
      learningStyle: 'Telepathy',
      includeProject: 'yes',
    }),
  )

  assert.ok(errors.some((error) => /Subject or technology is required/.test(error)))
  assert.ok(errors.some((error) => /Skill level/.test(error)))
  assert.ok(errors.some((error) => /Duration/.test(error)))
  assert.ok(errors.some((error) => /study hours/.test(error)))
  assert.ok(errors.some((error) => /Learning style/.test(error)))
  assert.ok(errors.some((error) => /Include project/.test(error)))
})

test('generation preview endpoint validates and returns curated or unsupported results without persistence', async () => {
  let writeCalls = 0
  StudyRoadmap.create = async () => {
    writeCalls += 1
  }

  const invalidResponse = makeResponse()
  await generateRoadmap({ body: request({ durationDays: 0 }) }, invalidResponse)
  assert.equal(invalidResponse.statusCode, 400)

  const unsupportedResponse = makeResponse()
  await generateRoadmap(
    { body: request({ subject: 'Kubernetes' }) },
    unsupportedResponse,
  )
  assert.equal(unsupportedResponse.body.success, true)
  assert.equal(unsupportedResponse.body.data.supported, false)

  const supportedResponse = makeResponse()
  await generateRoadmap({ body: request() }, supportedResponse)
  assert.equal(supportedResponse.body.success, true)
  assert.equal(supportedResponse.body.data.supported, true)
  assert.ok(supportedResponse.body.data.roadmap.modules.length > 0)
  assert.equal(writeCalls, 0)
})

test('generated curriculum can be saved through owner-scoped roadmap CRUD', async () => {
  const generated = generateCurriculum(request(), fixedNow).roadmap
  let created
  StudyRoadmap.create = async (data) => {
    created = new StudyRoadmap(data)
    await created.validate()
    return data
  }
  const response = makeResponse()

  await createRoadmap(
    {
      user: { id: '507f1f77bcf86cd799439011' },
      body: generated,
    },
    response,
  )

  assert.equal(response.statusCode, 201)
  assert.equal(String(created.user), '507f1f77bcf86cd799439011')
  assert.equal(created.modules.length, generated.modules.length)
  assert.ok(created.modules[0].topics[0].targetDate instanceof Date)
  assert.equal(created.generation.engine, 'curated-rule-based')
  assert.equal(created.generation.generatedAt.toISOString(), generated.generation.generatedAt)
})

test('generation metadata rejects an invalid timestamp before persistence', () => {
  const generated = generateCurriculum(request(), fixedNow).roadmap
  const errors = validateRoadmapData({
    ...generated,
    generation: { ...generated.generation, generatedAt: 'not-a-timestamp' },
  }, true)

  assert.ok(errors.some((error) => /Generation timestamp must be a valid date and time/.test(error)))
})

test('nested curriculum validation rejects unsafe resource URLs and malformed modules', () => {
  const errors = validateRoadmapData({
    title: 'Python plan',
    subject: 'Python',
    startDate: '2026-12-19',
    targetDate: '2027-01-17',
    modules: [
      {
        title: 'Foundations',
        targetDate: '2027-01-01',
        topics: [
          {
            name: 'Syntax',
            targetDate: '2026-12-20',
            resources: [{ title: 'Unsafe', url: 'javascript:alert(1)' }],
          },
        ],
      },
    ],
  }, true)

  assert.ok(errors.some((error) => /http or https/.test(error)))
  assert.ok(validateRoadmapData({
    title: 'No modules',
    subject: 'Python',
    startDate: '2026-12-19',
    targetDate: '2027-01-17',
    modules: [{ title: 'Empty', topics: 'not-an-array' }],
  }, true).some((error) => /topics must be an array/.test(error)))
})

test('subtopic dates must remain within the roadmap date range', () => {
  const errors = validateRoadmapData({
    title: 'Python plan',
    subject: 'Python',
    startDate: '2026-12-19',
    targetDate: '2027-01-17',
    topics: [
      {
        name: 'Syntax',
        targetDate: '2027-01-01',
        subtopics: [
          { name: 'Indentation', targetDate: '2027-01-18' },
        ],
      },
    ],
  }, true)

  assert.ok(errors.some((error) => /subtopic 1 target date cannot be after/i.test(error)))
})

test('module progress counts topics and subtopics without marking empty roadmaps complete', () => {
  const roadmap = new StudyRoadmap({
    user: '507f1f77bcf86cd799439011',
    title: 'Python plan',
    subject: 'Python',
    startDate: '2026-12-19',
    targetDate: '2027-01-17',
    modules: [
      {
        title: 'Foundations',
        topics: [
          {
            name: 'Syntax',
            status: 'Completed',
            subtopics: [{ name: 'Indentation', status: 'Not Started' }],
          },
          { name: 'Control flow', status: 'In Progress' },
        ],
      },
    ],
  })

  assert.equal(roadmap.progress, 33)
  assert.equal(roadmap.status, 'In Progress')
  assert.equal(roadmap.totalTopics, 3)
  assert.equal(roadmap.completedTopics, 1)
  assert.equal(roadmap.remainingTopics, 2)
  assert.equal(roadmap.modules[0].progress.progress, 33)

  const emptyRoadmap = new StudyRoadmap({
    user: '507f1f77bcf86cd799439011',
    title: 'Empty plan',
    subject: 'Python',
    startDate: '2026-12-19',
    targetDate: '2027-01-17',
    modules: [],
    topics: [],
  })
  assert.equal(emptyRoadmap.progress, 0)
  assert.equal(emptyRoadmap.status, 'Not Started')
  assert.equal(emptyRoadmap.completedTopics, 0)
})
