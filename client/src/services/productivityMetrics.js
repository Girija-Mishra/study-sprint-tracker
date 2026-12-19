export const DEFAULT_DAILY_GOAL_MINUTES = 120

const DAY_LABELS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']

export function getLocalDateKey(date) {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

function getActivityDateKey(activity) {
  return activity.studyDate || activity.date?.slice(0, 10)
}

export function getDailyStudyMinutes(sessions, pomodoroSessions) {
  const minutesByDate = new Map()
  const addMinutes = (dateKey, minutes) => {
    if (!dateKey || !Number.isFinite(minutes) || minutes <= 0) return
    minutesByDate.set(dateKey, (minutesByDate.get(dateKey) || 0) + minutes)
  }

  sessions.forEach((session) => {
    addMinutes(getActivityDateKey(session), session.duration)
  })

  const recordedPomodoros = new Set()
  pomodoroSessions.forEach((session) => {
    if (session.sessionId && recordedPomodoros.has(session.sessionId)) return
    if (session.sessionId) recordedPomodoros.add(session.sessionId)
    addMinutes(getActivityDateKey(session), session.durationMinutes)
  })

  return minutesByDate
}

function getGoalForDate(dateKey, goalHistory, currentGoalMinutes, todayKey) {
  if (dateKey === todayKey) return currentGoalMinutes

  let latestGoal
  goalHistory.forEach((entry) => {
    if (
      entry.dateKey <= dateKey &&
      (!latestGoal || entry.dateKey >= latestGoal.dateKey)
    ) {
      latestGoal = entry
    }
  })
  return latestGoal?.goalMinutes || DEFAULT_DAILY_GOAL_MINUTES
}

function addDays(dateKey, days) {
  const [year, month, day] = dateKey.split('-').map(Number)
  const date = new Date(year, month - 1, day)
  date.setDate(date.getDate() + days)
  return getLocalDateKey(date)
}

export function getStudyStreaks(
  minutesByDate,
  goalHistory,
  currentGoalMinutes,
  now = new Date(),
) {
  const todayKey = getLocalDateKey(now)
  const reachedGoal = (dateKey) =>
    (minutesByDate.get(dateKey) || 0) >=
    getGoalForDate(dateKey, goalHistory, currentGoalMinutes, todayKey)

  let currentStreak = 0
  let currentDate = reachedGoal(todayKey) ? todayKey : addDays(todayKey, -1)
  while (reachedGoal(currentDate)) {
    currentStreak += 1
    currentDate = addDays(currentDate, -1)
  }

  const recordedDates = [...minutesByDate.keys()]
    .filter((dateKey) => dateKey <= todayKey)
    .sort()
  let longestStreak = 0
  let runningStreak = 0
  let previousDate = ''
  recordedDates.forEach((dateKey) => {
    if (!reachedGoal(dateKey)) {
      runningStreak = 0
    } else {
      runningStreak =
        previousDate && addDays(previousDate, 1) === dateKey
          ? runningStreak + 1
          : 1
      longestStreak = Math.max(longestStreak, runningStreak)
    }
    previousDate = dateKey
  })

  return { currentStreak, longestStreak }
}

export function getWeeklyStudyData(
  minutesByDate,
  goalHistory,
  currentGoalMinutes,
  now = new Date(),
) {
  const monday = new Date(now)
  monday.setHours(0, 0, 0, 0)
  monday.setDate(monday.getDate() - ((monday.getDay() + 6) % 7))
  const todayKey = getLocalDateKey(now)

  return DAY_LABELS.map((label, index) => {
    const date = new Date(monday)
    date.setDate(monday.getDate() + index)
    const dateKey = getLocalDateKey(date)
    return {
      label,
      dateKey,
      actualMinutes: minutesByDate.get(dateKey) || 0,
      goalMinutes: getGoalForDate(
        dateKey,
        goalHistory,
        currentGoalMinutes,
        todayKey,
      ),
    }
  })
}

export function getGoalProgress(actualMinutes, goalMinutes) {
  const percentage = goalMinutes > 0
    ? Math.round((actualMinutes / goalMinutes) * 100)
    : 0
  return {
    percentage,
    remainingMinutes: Math.max(0, goalMinutes - actualMinutes),
    status: actualMinutes > goalMinutes
      ? 'exceeded'
      : actualMinutes === goalMinutes
        ? 'achieved'
        : 'in-progress',
  }
}

export function getTodayKey(now = new Date()) {
  return getLocalDateKey(now)
}
