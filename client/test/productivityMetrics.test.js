import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  getDailyStudyMinutes,
  getGoalProgress,
  getStudyStreaks,
  getWeeklyStudyData,
} from '../src/services/productivityMetrics.js'

function dateKey(offset, start = new Date(2026, 11, 19, 12)) {
  const date = new Date(start)
  date.setDate(date.getDate() + offset)
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

test('daily actuals add saved sessions and unique completed Pomodoros once', () => {
  const today = dateKey(0)
  const totals = getDailyStudyMinutes(
    [{ date: `${today}T00:00:00.000Z`, duration: 60 }],
    [
      { sessionId: 'focus-1', studyDate: today, durationMinutes: 25 },
      { sessionId: 'focus-1', studyDate: today, durationMinutes: 25 },
    ],
  )

  assert.equal(totals.get(today), 85)
})

test('goal progress distinguishes incomplete, achieved, and exceeded targets', () => {
  assert.deepEqual(getGoalProgress(90, 120), {
    percentage: 75,
    remainingMinutes: 30,
    status: 'in-progress',
  })
  assert.deepEqual(getGoalProgress(120, 120), {
    percentage: 100,
    remainingMinutes: 0,
    status: 'achieved',
  })
  assert.deepEqual(getGoalProgress(150, 120), {
    percentage: 125,
    remainingMinutes: 0,
    status: 'exceeded',
  })
})

test('streaks require reaching each day’s goal and use goal history', () => {
  const today = new Date(2026, 11, 19, 12)
  const keys = [-3, -2, -1, 0].map((offset) => dateKey(offset, today))
  const actual = new Map(keys.map((key) => [key, 120]))
  const history = [
    { dateKey: keys[0], goalMinutes: 120 },
    { dateKey: keys[2], goalMinutes: 90 },
  ]

  assert.deepEqual(getStudyStreaks(actual, history, 120, today), {
    currentStreak: 4,
    longestStreak: 4,
  })

  actual.set(keys[2], 60)
  assert.deepEqual(getStudyStreaks(actual, history, 120, today), {
    currentStreak: 1,
    longestStreak: 2,
  })
})

test('weekly chart exposes daily actual and goal reference values', () => {
  const today = new Date(2026, 11, 19, 12)
  const todayKey = dateKey(0, today)
  const actual = new Map([[todayKey, 90]])
  const week = getWeeklyStudyData(actual, [], 120, today)
  const currentDay = week.find((day) => day.dateKey === todayKey)

  assert.equal(week.length, 7)
  assert.equal(currentDay.actualMinutes, 90)
  assert.equal(currentDay.goalMinutes, 120)
})
