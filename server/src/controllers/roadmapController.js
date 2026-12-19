const mongoose = require('mongoose')
const StudyRoadmap = require('../models/StudyRoadmap')
const {
  generateCurriculum,
  learningStyles,
  levels,
} = require('../services/curriculumGenerator')

const statuses = ['Not Started', 'In Progress', 'Completed']
const priorities = ['Low', 'Medium', 'High']
const roadmapFields = [
  'title',
  'subject',
  'description',
  'goal',
  'skillLevel',
  'durationDays',
  'dailyStudyHours',
  'learningStyle',
  'includeProject',
  'startDate',
  'targetDate',
  'topics',
  'modules',
  'milestones',
  'finalProject',
  'generation',
]

function isValidDate(value) {
  if (value instanceof Date) {
    return !Number.isNaN(value.getTime())
  }

  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false
  }

  const date = new Date(`${value}T00:00:00.000Z`)
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value
}

function dateValue(value) {
  return value instanceof Date ? value : new Date(`${value}T00:00:00.000Z`)
}

function validateText(value, label, maximum, required = false) {
  if (required && (typeof value !== 'string' || !value.trim())) {
    return `${label} is required.`
  }

  if (value !== undefined && (
    typeof value !== 'string' ||
    value.trim().length > maximum
  )) {
    return `${label} must be a string of at most ${maximum} characters.`
  }

  return null
}

function validateStringList(value, label, maximumItems, maximumLength, errors) {
  if (value === undefined) return
  if (!Array.isArray(value)) {
    errors.push(`${label} must be an array.`)
    return
  }
  if (value.length > maximumItems) {
    errors.push(`${label} cannot contain more than ${maximumItems} items.`)
  }
  value.forEach((entry, index) => {
    const error = validateText(
      entry,
      `${label} item ${index + 1}`,
      maximumLength,
      true,
    )
    if (error) errors.push(error)
  })
}

function validateResources(value, label, errors) {
  if (value === undefined) return
  if (!Array.isArray(value)) {
    errors.push(`${label} must be an array.`)
    return
  }
  if (value.length > 50) {
    errors.push(`${label} cannot contain more than 50 resources.`)
  }
  value.forEach((resource, index) => {
    const resourceLabel = `${label} resource ${index + 1}`
    if (!resource || typeof resource !== 'object' || Array.isArray(resource)) {
      errors.push(`${resourceLabel} must be an object.`)
      return
    }
    const titleError = validateText(resource.title, `${resourceLabel} title`, 160, true)
    const noteError = validateText(resource.note, `${resourceLabel} note`, 500)
    if (titleError) errors.push(titleError)
    if (noteError) errors.push(noteError)
    if (resource.url !== undefined) {
      const urlError = validateText(resource.url, `${resourceLabel} URL`, 2048)
      if (urlError) {
        errors.push(urlError)
      } else if (resource.url && !/^https?:\/\/\S+$/i.test(resource.url.trim())) {
        errors.push(`${resourceLabel} URL must use http or https.`)
      }
    }
  })
}

function validateDuration(value, label, errors, { required = false, maximum = 525600 } = {}) {
  if (value === undefined && !required) return
  if (
    typeof value !== 'number' ||
    !Number.isFinite(value) ||
    value < 1 ||
    value > maximum
  ) {
    errors.push(`${label} must be a number from 1 to ${maximum}.`)
  }
}

function validateOrder(value, label, errors) {
  if (
    value !== undefined &&
    (!Number.isInteger(value) || value < 0 || value > 10000)
  ) {
    errors.push(`${label} order must be a whole number from 0 to 10000.`)
  }
}

function validateRoadmapTopic(
  topic,
  label,
  errors,
  {
    startDate,
    targetDate,
    requireTargetDate = false,
    allowMissingTargetDate = false,
  } = {},
) {
  if (!topic || typeof topic !== 'object' || Array.isArray(topic)) {
    errors.push(`${label} must be an object.`)
    return
  }

  for (const [field, fieldLabel, maximum] of [
    ['name', 'name', 120],
    ['description', 'description', 500],
    ['notes', 'notes', 2000],
  ]) {
    const error = validateText(
      topic[field],
      `${label} ${fieldLabel}`,
      maximum,
      field === 'name',
    )
    if (error) errors.push(error)
  }
  if (topic.status !== undefined && !statuses.includes(topic.status)) {
    errors.push(`${label} status is invalid.`)
  }
  if (topic.priority !== undefined && !priorities.includes(topic.priority)) {
    errors.push(`${label} priority is invalid.`)
  }
  if (topic.kind !== undefined && !['learning', 'revision', 'project', 'general'].includes(topic.kind)) {
    errors.push(`${label} kind is invalid.`)
  }
  if (
    topic.targetDate === undefined &&
    requireTargetDate &&
    !allowMissingTargetDate
  ) {
    errors.push(`${label} target date is required.`)
  } else if (topic.targetDate !== undefined) {
    if (!isValidDate(topic.targetDate)) {
      errors.push(`${label} target date must be a valid date in YYYY-MM-DD format.`)
    } else {
      const topicDate = dateValue(topic.targetDate)
      if (startDate && topicDate < dateValue(startDate)) {
        errors.push(`${label} target date cannot be before the roadmap start date.`)
      }
      if (targetDate && topicDate > dateValue(targetDate)) {
        errors.push(`${label} target date cannot be after the roadmap target date.`)
      }
    }
  }
  validateDuration(topic.suggestedDurationMinutes, `${label} suggested duration`, errors)
  validateOrder(topic.order, `${label}`, errors)
  validateStringList(topic.learningObjectives, `${label} learning objectives`, 30, 500, errors)
  validateStringList(topic.practicalExercises, `${label} practical exercises`, 30, 1000, errors)
  validateResources(topic.resources, `${label}`, errors)

  if (topic.subtopics !== undefined && !Array.isArray(topic.subtopics)) {
    errors.push(`${label} subtopics must be an array.`)
    return
  }
  if ((topic.subtopics || []).length > 100) {
    errors.push(`${label} cannot have more than 100 subtopics.`)
  }
  ;(topic.subtopics || []).forEach((subtopic, subtopicIndex) => {
    const subtopicLabel = `${label}, subtopic ${subtopicIndex + 1}`
    if (!subtopic || typeof subtopic !== 'object' || Array.isArray(subtopic)) {
      errors.push(`${subtopicLabel} must be an object.`)
      return
    }
    const nameError = validateText(subtopic.name, `${subtopicLabel} name`, 120, true)
    const descriptionError = validateText(subtopic.description, `${subtopicLabel} description`, 500)
    const notesError = validateText(subtopic.notes, `${subtopicLabel} notes`, 2000)
    if (nameError) errors.push(nameError)
    if (descriptionError) errors.push(descriptionError)
    if (notesError) errors.push(notesError)
    if (subtopic.status !== undefined && !statuses.includes(subtopic.status)) {
      errors.push(`${subtopicLabel} status is invalid.`)
    }
    if (subtopic.priority !== undefined && !priorities.includes(subtopic.priority)) {
      errors.push(`${subtopicLabel} priority is invalid.`)
    }
    if (subtopic.targetDate !== undefined) {
      if (!isValidDate(subtopic.targetDate)) {
        errors.push(`${subtopicLabel} target date must be a valid date in YYYY-MM-DD format.`)
      } else {
        const subtopicDate = dateValue(subtopic.targetDate)
        if (startDate && subtopicDate < dateValue(startDate)) {
          errors.push(`${subtopicLabel} target date cannot be before the roadmap start date.`)
        }
        if (targetDate && subtopicDate > dateValue(targetDate)) {
          errors.push(`${subtopicLabel} target date cannot be after the roadmap target date.`)
        }
      }
    }
    validateDuration(subtopic.suggestedDurationMinutes, `${subtopicLabel} suggested duration`, errors)
    validateOrder(subtopic.order, subtopicLabel, errors)
    validateResources(subtopic.resources, subtopicLabel, errors)
  })
}

function validateMilestones(milestones, label, errors, { startDate, targetDate } = {}) {
  if (milestones === undefined) return
  if (!Array.isArray(milestones)) {
    errors.push(`${label} must be an array.`)
    return
  }
  if (milestones.length > 100) {
    errors.push(`${label} cannot contain more than 100 items.`)
  }
  milestones.forEach((milestone, index) => {
    const milestoneLabel = `${label} ${index + 1}`
    if (!milestone || typeof milestone !== 'object' || Array.isArray(milestone)) {
      errors.push(`${milestoneLabel} must be an object.`)
      return
    }
    const titleError = validateText(milestone.title, `${milestoneLabel} title`, 160, true)
    const descriptionError = validateText(milestone.description, `${milestoneLabel} description`, 1000)
    if (titleError) errors.push(titleError)
    if (descriptionError) errors.push(descriptionError)
    if (milestone.status !== undefined && !statuses.includes(milestone.status)) {
      errors.push(`${milestoneLabel} status is invalid.`)
    }
    validateOrder(milestone.order, milestoneLabel, errors)
    if (milestone.targetDate !== undefined) {
      if (!isValidDate(milestone.targetDate)) {
        errors.push(`${milestoneLabel} target date must be a valid date in YYYY-MM-DD format.`)
      } else {
        const milestoneDate = dateValue(milestone.targetDate)
        if (startDate && milestoneDate < dateValue(startDate)) {
          errors.push(`${milestoneLabel} target date cannot be before the roadmap start date.`)
        }
        if (targetDate && milestoneDate > dateValue(targetDate)) {
          errors.push(`${milestoneLabel} target date cannot be after the roadmap target date.`)
        }
      }
    }
  })
}

function validateRoadmapData(data, isCreating = false, options = {}) {
  if (!data || typeof data !== 'object' || Array.isArray(data)) {
    return ['Request body must be an object.']
  }

  const errors = []
  for (const [field, label, maximum] of [
    ['title', 'Title', 100],
    ['subject', 'Subject', 80],
    ['description', 'Description', 1000],
    ['goal', 'Learning goal', 500],
  ]) {
    const error = validateText(
      data[field],
      label,
      maximum,
      isCreating && (field === 'title' || field === 'subject'),
    )
    if (error) errors.push(error)
  }

  if (data.skillLevel !== undefined && !levels.includes(data.skillLevel)) {
    errors.push('Skill level must be Beginner, Intermediate, or Advanced.')
  }
  if (
    data.durationDays !== undefined &&
    (!Number.isInteger(data.durationDays) || data.durationDays < 1 || data.durationDays > 365)
  ) {
    errors.push('Duration must be a whole number of days from 1 to 365.')
  }
  if (
    data.dailyStudyHours !== undefined &&
    (typeof data.dailyStudyHours !== 'number' ||
      !Number.isFinite(data.dailyStudyHours) ||
      data.dailyStudyHours < 0.25 ||
      data.dailyStudyHours > 16)
  ) {
    errors.push('Available study hours per day must be between 0.25 and 16.')
  }
  if (
    data.learningStyle !== undefined &&
    data.learningStyle !== '' &&
    !learningStyles.includes(data.learningStyle)
  ) {
    errors.push(`Learning style must be one of: ${learningStyles.join(', ')}.`)
  }
  if (data.includeProject !== undefined && typeof data.includeProject !== 'boolean') {
    errors.push('Include project must be a boolean.')
  }

  for (const field of ['startDate', 'targetDate']) {
    if ((isCreating || data[field] !== undefined) && !isValidDate(data[field])) {
      errors.push(`${field === 'startDate' ? 'Start date' : 'Target date'} must be a valid date in YYYY-MM-DD format.`)
    }
  }

  const startDate = data.startDate !== undefined ? dateValue(data.startDate) : null
  const targetDate = data.targetDate !== undefined ? dateValue(data.targetDate) : null
  if (startDate && targetDate && targetDate < startDate) {
    errors.push('Target date must be on or after the start date.')
  }

  if (data.topics !== undefined && !Array.isArray(data.topics)) {
    errors.push('Topics must be an array.')
  } else if (Array.isArray(data.topics)) {
    if (data.topics.length > 100) {
      errors.push('A roadmap cannot have more than 100 topics.')
    }
    data.topics.forEach((topic, topicIndex) => {
      const label = `Topic ${topicIndex + 1}`
      const legacyTopicName = topic && options.legacyMissingTopicDates?.get(
        String(topic._id),
      )
      validateRoadmapTopic(topic, label, errors, {
        startDate,
        targetDate,
        requireTargetDate: options.requireTopicDates ?? isCreating,
        allowMissingTargetDate:
          typeof legacyTopicName === 'string' && legacyTopicName === topic.name,
      })
    })
  }

  if (data.modules !== undefined && !Array.isArray(data.modules)) {
    errors.push('Modules must be an array.')
  } else if (Array.isArray(data.modules)) {
    if (data.modules.length > 100) errors.push('A roadmap cannot have more than 100 modules.')
    data.modules.forEach((module, moduleIndex) => {
      const label = `Module ${moduleIndex + 1}`
      if (!module || typeof module !== 'object' || Array.isArray(module)) {
        errors.push(`${label} must be an object.`)
        return
      }
      const titleError = validateText(module.title, `${label} title`, 160, true)
      const descriptionError = validateText(module.description, `${label} description`, 1000)
      const notesError = validateText(module.notes, `${label} notes`, 2000)
      if (titleError) errors.push(titleError)
      if (descriptionError) errors.push(descriptionError)
      if (notesError) errors.push(notesError)
      validateDuration(module.suggestedDurationMinutes, `${label} suggested duration`, errors)
      if (module.targetDate === undefined) {
        errors.push(`${label} target date is required.`)
      } else if (!isValidDate(module.targetDate)) {
        errors.push(`${label} target date must be a valid date in YYYY-MM-DD format.`)
      } else {
        const moduleDate = dateValue(module.targetDate)
        if (startDate && moduleDate < dateValue(startDate)) {
          errors.push(`${label} target date cannot be before the roadmap start date.`)
        }
        if (targetDate && moduleDate > dateValue(targetDate)) {
          errors.push(`${label} target date cannot be after the roadmap target date.`)
        }
      }
      validateOrder(module.order, label, errors)
      if (module.topics !== undefined && !Array.isArray(module.topics)) {
        errors.push(`${label} topics must be an array.`)
      } else if (Array.isArray(module.topics)) {
        if (module.topics.length > 100) errors.push(`${label} cannot have more than 100 topics.`)
        module.topics.forEach((topic, topicIndex) => {
          validateRoadmapTopic(
            topic,
            `${label}, topic ${topicIndex + 1}`,
            errors,
            { startDate, targetDate, requireTargetDate: true },
          )
        })
      }
      validateMilestones(module.milestones, `${label} milestone`, errors, {
        startDate,
        targetDate,
      })
    })
  }

  validateMilestones(data.milestones, 'Milestone', errors, { startDate, targetDate })

  if (data.finalProject !== undefined && data.finalProject !== null) {
    if (typeof data.finalProject !== 'object' || Array.isArray(data.finalProject)) {
      errors.push('Final project must be an object.')
    } else {
      const titleError = validateText(data.finalProject.title, 'Final project title', 160, true)
      const descriptionError = validateText(data.finalProject.description, 'Final project description', 2000)
      const notesError = validateText(data.finalProject.notes, 'Final project notes', 2000)
      if (titleError) errors.push(titleError)
      if (descriptionError) errors.push(descriptionError)
      if (notesError) errors.push(notesError)
      validateDuration(
        data.finalProject.suggestedDurationMinutes,
        'Final project suggested duration',
        errors,
      )
      if (
        data.finalProject.targetDate !== undefined &&
        !isValidDate(data.finalProject.targetDate)
      ) {
        errors.push('Final project target date must be a valid date in YYYY-MM-DD format.')
      } else if (data.finalProject.targetDate !== undefined) {
        const projectDate = dateValue(data.finalProject.targetDate)
        if (startDate && projectDate < dateValue(startDate)) {
          errors.push('Final project target date cannot be before the roadmap start date.')
        }
        if (targetDate && projectDate > dateValue(targetDate)) {
          errors.push('Final project target date cannot be after the roadmap target date.')
        }
      }
      validateResources(data.finalProject.resources, 'Final project', errors)
    }
  }

  if (data.generation !== undefined && data.generation !== null) {
    if (
      typeof data.generation !== 'object' ||
      Array.isArray(data.generation) ||
      data.generation.engine !== 'curated-rule-based' ||
      typeof data.generation.template !== 'string' ||
      !data.generation.template.trim()
    ) {
      errors.push('Generation metadata is invalid.')
    } else if (
      data.generation.skillLevel !== undefined &&
      !levels.includes(data.generation.skillLevel)
    ) {
      errors.push('Generation skill level is invalid.')
    } else if (
      data.generation.generatedAt !== undefined &&
      (
        typeof data.generation.generatedAt !== 'string' ||
        Number.isNaN(new Date(data.generation.generatedAt).getTime())
      )
    ) {
      errors.push('Generation timestamp must be a valid date and time.')
    }
  }

  return errors
}

function cleanResources(resources = []) {
  return resources.map((resource) => ({
    title: resource.title.trim(),
    url: resource.url?.trim() || '',
    note: resource.note?.trim() || '',
  }))
}

function cleanMilestones(milestones = []) {
  return milestones.map((milestone, order) => ({
    title: milestone.title.trim(),
    description: milestone.description?.trim() || '',
    ...(milestone.targetDate ? { targetDate: dateValue(milestone.targetDate) } : {}),
    status: milestone.status || 'Not Started',
    order: milestone.order ?? order,
  }))
}

function cleanTopics(topics) {
  return topics.map((topic, order) => ({
    name: topic.name.trim(),
    description: topic.description?.trim() || '',
    status: topic.status || 'Not Started',
    priority: topic.priority || 'Medium',
    ...(topic.targetDate ? { targetDate: dateValue(topic.targetDate) } : {}),
    ...(topic.suggestedDurationMinutes !== undefined
      ? { suggestedDurationMinutes: topic.suggestedDurationMinutes }
      : {}),
    learningObjectives: topic.learningObjectives || [],
    practicalExercises: topic.practicalExercises || [],
    resources: cleanResources(topic.resources),
    notes: topic.notes?.trim() || '',
    kind: topic.kind || 'general',
    order: topic.order ?? order,
    subtopics: (topic.subtopics || []).map((subtopic, subtopicOrder) => ({
      name: subtopic.name.trim(),
      description: subtopic.description?.trim() || '',
      status: subtopic.status || 'Not Started',
      priority: subtopic.priority || 'Medium',
      ...(subtopic.targetDate
        ? { targetDate: dateValue(subtopic.targetDate) }
        : {}),
      ...(subtopic.suggestedDurationMinutes !== undefined
        ? { suggestedDurationMinutes: subtopic.suggestedDurationMinutes }
        : {}),
      resources: cleanResources(subtopic.resources),
      notes: subtopic.notes?.trim() || '',
      order: subtopic.order ?? subtopicOrder,
    })),
  }))
}

function cleanModules(modules) {
  return modules.map((module, order) => ({
    title: module.title.trim(),
    description: module.description?.trim() || '',
    order: module.order ?? order,
    ...(module.suggestedDurationMinutes !== undefined
      ? { suggestedDurationMinutes: module.suggestedDurationMinutes }
      : {}),
    ...(module.targetDate ? { targetDate: dateValue(module.targetDate) } : {}),
    topics: cleanTopics(module.topics || []),
    milestones: cleanMilestones(module.milestones),
    notes: module.notes?.trim() || '',
  }))
}

function getRoadmapFields(data) {
  const fields = {}
  for (const field of roadmapFields) {
    if (!Object.prototype.hasOwnProperty.call(data, field)) continue
    if (field === 'startDate' || field === 'targetDate') {
      fields[field] = dateValue(data[field])
    } else if (field === 'topics') {
      fields.topics = cleanTopics(data[field])
    } else if (field === 'modules') {
      fields.modules = cleanModules(data[field])
    } else if (field === 'milestones') {
      fields.milestones = cleanMilestones(data[field])
    } else if (field === 'finalProject') {
      fields.finalProject = data[field] === null
        ? null
        : {
            title: data[field].title.trim(),
            description: data[field].description?.trim() || '',
            ...(data[field].suggestedDurationMinutes !== undefined
              ? { suggestedDurationMinutes: data[field].suggestedDurationMinutes }
              : {}),
            ...(data[field].targetDate
              ? { targetDate: dateValue(data[field].targetDate) }
              : {}),
            resources: cleanResources(data[field].resources),
            notes: data[field].notes?.trim() || '',
          }
    } else if (field === 'generation') {
      fields.generation = data[field] === null
        ? null
        : {
            engine: data[field].engine,
            template: data[field].template.trim(),
            ...(data[field].skillLevel
              ? { skillLevel: data[field].skillLevel }
              : {}),
            ...(data[field].generatedAt
              ? { generatedAt: new Date(data[field].generatedAt) }
              : {}),
          }
    } else if (typeof data[field] === 'string') {
      fields[field] = data[field].trim()
    } else {
      fields[field] = data[field]
    }
  }
  return fields
}

function sendValidationError(res, errors) {
  return res.status(400).json({
    success: false,
    message: 'Invalid roadmap data',
    data: { errors },
  })
}

function sendUnexpectedError(res, message, error) {
  console.error(message, error)
  return res.status(500).json({ success: false, message })
}

function getComparableRoadmap(roadmap) {
  const value = typeof roadmap.toObject === 'function'
    ? roadmap.toObject()
    : roadmap
  const dateText = (date) => {
    if (!date) return date
    return date instanceof Date ? date.toISOString().slice(0, 10) : date
  }

  return {
    title: value.title,
    subject: value.subject,
    description: value.description,
    startDate: dateText(value.startDate),
    targetDate: dateText(value.targetDate),
    goal: value.goal,
    skillLevel: value.skillLevel,
    durationDays: value.durationDays,
    dailyStudyHours: value.dailyStudyHours,
    learningStyle: value.learningStyle,
    includeProject: value.includeProject,
    topics: (value.topics || []).map((topic) => ({
      name: topic.name,
      description: topic.description,
      status: topic.status,
      priority: topic.priority,
      targetDate: dateText(topic.targetDate),
      suggestedDurationMinutes: topic.suggestedDurationMinutes,
      learningObjectives: topic.learningObjectives || [],
      practicalExercises: topic.practicalExercises || [],
      resources: topic.resources || [],
      notes: topic.notes || '',
      kind: topic.kind,
      order: topic.order,
      subtopics: (topic.subtopics || []).map((subtopic) => ({
        name: subtopic.name,
        description: subtopic.description,
        status: subtopic.status,
        priority: subtopic.priority,
        ...(subtopic.targetDate
          ? { targetDate: dateText(subtopic.targetDate) }
          : {}),
        suggestedDurationMinutes: subtopic.suggestedDurationMinutes,
        resources: subtopic.resources || [],
        notes: subtopic.notes || '',
        order: subtopic.order,
      })),
    })),
    modules: (value.modules || []).map((module, order) => ({
      title: module.title,
      description: module.description,
      order: module.order ?? order,
      suggestedDurationMinutes: module.suggestedDurationMinutes,
      targetDate: dateText(module.targetDate),
      notes: module.notes || '',
      topics: (module.topics || []).map((topic) => ({
        ...topic,
        targetDate: dateText(topic.targetDate),
        subtopics: (topic.subtopics || []).map((subtopic) => ({
          ...subtopic,
          targetDate: dateText(subtopic.targetDate),
        })),
      })),
      milestones: (module.milestones || []).map((milestone) => ({
        ...milestone,
        targetDate: dateText(milestone.targetDate),
      })),
    })),
    milestones: (value.milestones || []).map((milestone) => ({
      ...milestone,
      targetDate: dateText(milestone.targetDate),
    })),
    finalProject: value.finalProject
      ? {
          ...value.finalProject,
          targetDate: dateText(value.finalProject.targetDate),
        }
      : undefined,
    generation: value.generation
      ? {
          ...value.generation,
          generatedAt: dateText(value.generation.generatedAt),
        }
      : undefined,
  }
}

function validateGenerationRequest(data) {
  if (!data || typeof data !== 'object' || Array.isArray(data)) {
    return ['Request body must be an object.']
  }
  const errors = []
  for (const [field, label, maximum] of [
    ['subject', 'Subject or technology', 80],
    ['goal', 'Learning goal', 500],
  ]) {
    const error = validateText(data[field], label, maximum, true)
    if (error) errors.push(error)
  }
  if (!levels.includes(data.skillLevel)) {
    errors.push('Skill level must be Beginner, Intermediate, or Advanced.')
  }
  if (!Number.isInteger(data.durationDays) || data.durationDays < 1 || data.durationDays > 365) {
    errors.push('Duration must be a whole number of days from 1 to 365.')
  }
  if (
    typeof data.dailyStudyHours !== 'number' ||
    !Number.isFinite(data.dailyStudyHours) ||
    data.dailyStudyHours < 0.25 ||
    data.dailyStudyHours > 16
  ) {
    errors.push('Available study hours per day must be between 0.25 and 16.')
  }
  if (
    data.learningStyle !== undefined &&
    data.learningStyle !== '' &&
    !learningStyles.includes(data.learningStyle)
  ) {
    errors.push(`Learning style must be one of: ${learningStyles.join(', ')}.`)
  }
  if (typeof data.includeProject !== 'boolean') {
    errors.push('Include project must be true or false.')
  }
  return errors
}

async function generateRoadmap(req, res) {
  const errors = validateGenerationRequest(req.body)
  if (errors.length) return sendValidationError(res, errors)

  try {
    const result = generateCurriculum({
      ...req.body,
      subject: req.body.subject.trim(),
      goal: req.body.goal.trim(),
    })
    if (!result.supported) {
      return res.json({
        success: true,
        message: result.message,
        data: result,
      })
    }
    return res.json({
      success: true,
      message: 'Curated roadmap preview generated. Review it before saving.',
      data: result,
    })
  } catch (error) {
    return sendUnexpectedError(res, 'Could not generate study roadmap.', error)
  }
}

async function getRoadmaps(req, res) {
  const page = Number(req.query?.page ?? 1)
  const limit = Number(req.query?.limit ?? 20)
  if (
    !Number.isInteger(page) ||
    page < 1 ||
    !Number.isInteger(limit) ||
    limit < 1 ||
    limit > 50
  ) {
    return sendValidationError(res, [
      'Page must be a positive whole number and limit must be from 1 to 50.',
    ])
  }

  try {
    const filter = { user: req.user.id }
    const total = await StudyRoadmap.countDocuments(filter)
    const totalPages = Math.ceil(total / limit)
    const roadmaps = page > totalPages
      ? []
      : await StudyRoadmap.find(filter)
          .sort({ targetDate: 1, _id: 1 })
          .skip((page - 1) * limit)
          .limit(limit)
    return res.json({
      success: true,
      message: 'Study roadmaps retrieved successfully.',
      data: {
        roadmaps,
        pagination: {
          page,
          limit,
          total,
          totalPages,
        },
      },
    })
  } catch (error) {
    return sendUnexpectedError(res, 'Could not retrieve study roadmaps.', error)
  }
}

async function createRoadmap(req, res) {
  const errors = validateRoadmapData(req.body, true)
  if (errors.length) return sendValidationError(res, errors)

  try {
    const roadmap = await StudyRoadmap.create({
      ...getRoadmapFields(req.body),
      user: req.user.id,
    })
    return res.status(201).json({
      success: true,
      message: 'Study roadmap created successfully.',
      data: roadmap,
    })
  } catch (error) {
    if (error.name === 'ValidationError' || error.name === 'CastError') {
      return sendValidationError(res, [error.message])
    }
    return sendUnexpectedError(res, 'Could not create study roadmap.', error)
  }
}

async function updateRoadmap(req, res) {
  if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
    return sendValidationError(res, ['The roadmap ID is invalid.'])
  }

  if (!req.body || typeof req.body !== 'object' || Array.isArray(req.body)) {
    return sendValidationError(res, ['Request body must be an object.'])
  }

  if (!roadmapFields.some((field) => Object.prototype.hasOwnProperty.call(req.body, field))) {
    return sendValidationError(res, ['At least one roadmap field must be provided.'])
  }

  try {
    const currentRoadmap = await StudyRoadmap.findOne({
      _id: req.params.id,
      user: req.user.id,
    })
    if (!currentRoadmap) {
      return res.status(404).json({
        success: false,
        message: 'Study roadmap not found.',
      })
    }

    const legacyMissingTopicDates = new Map(
      (currentRoadmap.topics || [])
        .filter((topic) => !topic.targetDate)
        .map((topic) => [topic._id.toString(), topic.name]),
    )
    const patchErrors = validateRoadmapData(req.body, false, {
      requireTopicDates: true,
      legacyMissingTopicDates,
    })
    if (patchErrors.length) return sendValidationError(res, patchErrors)

    const candidate = {
      ...getComparableRoadmap(currentRoadmap),
      ...getRoadmapFields(req.body),
    }
    const errors = validateRoadmapData(candidate, true, {
      requireTopicDates: false,
    })
    if (errors.length) return sendValidationError(res, errors)

    const roadmap = await StudyRoadmap.findOneAndUpdate(
      { _id: req.params.id, user: req.user.id },
      getRoadmapFields(req.body),
      { new: true, runValidators: true },
    )
    if (!roadmap) {
      return res.status(404).json({
        success: false,
        message: 'Study roadmap not found.',
      })
    }

    return res.json({
      success: true,
      message: 'Study roadmap updated successfully.',
      data: roadmap,
    })
  } catch (error) {
    if (error.name === 'ValidationError' || error.name === 'CastError') {
      return sendValidationError(res, [error.message])
    }
    return sendUnexpectedError(res, 'Could not update study roadmap.', error)
  }
}

async function deleteRoadmap(req, res) {
  if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
    return sendValidationError(res, ['The roadmap ID is invalid.'])
  }

  try {
    const roadmap = await StudyRoadmap.findOneAndDelete({
      _id: req.params.id,
      user: req.user.id,
    })
    if (!roadmap) {
      return res.status(404).json({
        success: false,
        message: 'Study roadmap not found.',
      })
    }

    return res.json({
      success: true,
      message: 'Study roadmap deleted successfully.',
      data: roadmap,
    })
  } catch (error) {
    return sendUnexpectedError(res, 'Could not delete study roadmap.', error)
  }
}

module.exports = {
  createRoadmap,
  deleteRoadmap,
  generateRoadmap,
  getRoadmaps,
  updateRoadmap,
  validateGenerationRequest,
  validateRoadmapData,
}
