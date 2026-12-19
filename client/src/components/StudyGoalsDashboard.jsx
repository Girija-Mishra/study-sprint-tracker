import { useMemo, useState } from 'react'
import PomodoroTimer from './PomodoroTimer.jsx'
import {
  getDailyStudyMinutes,
  getGoalProgress,
  getStudyStreaks,
  getTodayKey,
  getWeeklyStudyData,
} from '../services/productivityMetrics.js'

function formatStudyTime(minutes) {
  const hours = Math.floor(minutes / 60)
  const remainingMinutes = minutes % 60
  if (hours === 0) return `${remainingMinutes} min`
  if (remainingMinutes === 0) return `${hours} hr`
  return `${hours} hr ${remainingMinutes} min`
}

function formatHours(minutes) {
  return `${(minutes / 60).toFixed(1).replace(/\.0$/, '')}h`
}

function StudyGoalsDashboard({
  sessions,
  pomodoroSessions,
  dailyGoalMinutes,
  dailyGoalHistory,
  userId,
  onDailyGoalChange,
  onFocusComplete,
  focusTask,
}) {
  const [goalInput, setGoalInput] = useState(null)
  const [goalError, setGoalError] = useState('')
  const [savingGoal, setSavingGoal] = useState(false)
  const todayKey = getTodayKey()
  const minutesByDate = useMemo(
    () => getDailyStudyMinutes(sessions, pomodoroSessions),
    [sessions, pomodoroSessions],
  )
  const todayMinutes = minutesByDate.get(todayKey) || 0
  const progress = getGoalProgress(todayMinutes, dailyGoalMinutes)
  const streaks = getStudyStreaks(
    minutesByDate,
    dailyGoalHistory,
    dailyGoalMinutes,
  )
  const weeklyData = getWeeklyStudyData(
    minutesByDate,
    dailyGoalHistory,
    dailyGoalMinutes,
  )
  const maxChartMinutes = Math.max(
    dailyGoalMinutes,
    ...weeklyData.map((day) => day.actualMinutes),
    60,
  )
  const totalPomodoros = pomodoroSessions.length

  async function saveGoal(event) {
    event.preventDefault()
    const hours = Number(goalInput ?? dailyGoalMinutes / 60)
    const minutes = Math.round(hours * 60)
    if (
      !Number.isFinite(hours) ||
      minutes < 15 ||
      minutes > 720 ||
      minutes % 15 !== 0
    ) {
      setGoalError('Choose a goal from 0.25 to 12 hours in 0.25-hour increments.')
      return
    }

    setSavingGoal(true)
    setGoalError('')
    try {
      await onDailyGoalChange(minutes)
      setGoalInput(null)
    } catch (error) {
      setGoalError(error.message || 'Could not update your daily goal.')
    } finally {
      setSavingGoal(false)
    }
  }

  return (
    <section aria-labelledby="productivity-heading" className="productivity-dashboard">
      <div className="productivity-heading">
        <div>
          <p className="section-eyebrow">Build consistent momentum</p>
          <h2 id="productivity-heading">Study goals &amp; streaks</h2>
        </div>
        <p>Daily progress combines logged study time and completed Pomodoros.</p>
      </div>

      <div className="productivity-main-grid">
        <article className={`goal-progress-card goal-${progress.status}`}>
          <div className="goal-card-heading">
            <div>
              <p className="section-eyebrow">Today&apos;s goal</p>
              <h3>Study progress</h3>
            </div>
            <span className={`goal-state-pill goal-pill-${progress.status}`}>
              {progress.status === 'exceeded'
                ? 'Goal exceeded'
                : progress.status === 'achieved'
                  ? 'Goal achieved'
                  : 'In progress'}
            </span>
          </div>
          <div className="goal-progress-content">
            <div
              aria-label={`${progress.percentage}% of daily goal completed`}
              className="goal-progress-ring"
              role="img"
              style={{ '--goal-progress': `${Math.min(progress.percentage, 100) * 3.6}deg` }}
            >
              <span>{progress.percentage}%</span>
            </div>
            <div className="goal-progress-details">
              <div><span>Actual</span><strong>{formatStudyTime(todayMinutes)}</strong></div>
              <div><span>Daily target</span><strong>{formatStudyTime(dailyGoalMinutes)}</strong></div>
              <div><span>Remaining</span><strong>{formatStudyTime(progress.remainingMinutes)}</strong></div>
            </div>
          </div>
          <form className="daily-goal-form" onSubmit={saveGoal}>
            <label htmlFor="daily-goal-hours">Daily goal</label>
            <input
              id="daily-goal-hours"
              max="12"
              min="0.25"
              onChange={(event) => setGoalInput(event.target.value)}
              step="0.25"
              type="number"
              value={goalInput ?? String(dailyGoalMinutes / 60)}
            />
            <span>hours</span>
            <button className="daily-goal-save" disabled={savingGoal} type="submit">
              {savingGoal ? 'Saving…' : 'Update'}
            </button>
          </form>
          {goalError && <p className="goal-error" role="alert">{goalError}</p>}
        </article>

        <article className="streak-stat-card">
          <span aria-hidden="true" className="streak-stat-icon">✦</span>
          <p>Current streak</p>
          <strong>{streaks.currentStreak}</strong>
          <span>goal days in a row</span>
        </article>

        <article className="streak-stat-card longest-streak-card">
          <span aria-hidden="true" className="streak-stat-icon">↗</span>
          <p>Longest streak</p>
          <strong>{streaks.longestStreak}</strong>
          <span>goal days in a row</span>
        </article>

        <PomodoroTimer
          completedCount={totalPomodoros}
          onFocusComplete={onFocusComplete}
          focusTask={focusTask}
          userId={userId}
        />
      </div>

      <article className="weekly-goal-card">
        <div className="weekly-goal-heading">
          <div>
            <p className="section-eyebrow">Weekly comparison</p>
            <h3>Actual study vs daily goal</h3>
          </div>
          <div aria-label="Chart legend" className="weekly-goal-legend">
            <span><i className="legend-actual" />Actual</span>
            <span><i className="legend-target" />Daily goal</span>
          </div>
        </div>
        <div className="weekly-goal-chart">
          {weeklyData.map((day) => (
            <div
              aria-label={`${day.label}: ${formatStudyTime(day.actualMinutes)} actual, ${formatStudyTime(day.goalMinutes)} goal`}
              className="weekly-goal-day"
              key={day.dateKey}
              title={`${day.label}: ${formatStudyTime(day.actualMinutes)} actual / ${formatStudyTime(day.goalMinutes)} goal`}
            >
              <span className="weekly-goal-value">
                {day.actualMinutes ? formatHours(day.actualMinutes) : '—'}
              </span>
              <div className="weekly-goal-bar-area">
                <span
                  aria-hidden="true"
                  className="weekly-goal-target-marker"
                  style={{ bottom: `${(day.goalMinutes / maxChartMinutes) * 100}%` }}
                />
                <span
                  aria-hidden="true"
                  className="weekly-goal-actual-bar"
                  style={{ height: `${(day.actualMinutes / maxChartMinutes) * 100}%` }}
                />
              </div>
              <span className="weekly-goal-day-label">{day.label}</span>
            </div>
          ))}
        </div>
        <p className="weekly-goal-caption">
          Actual time counts each StudySession and each completed Pomodoro once.
        </p>
      </article>
    </section>
  )
}

export default StudyGoalsDashboard
