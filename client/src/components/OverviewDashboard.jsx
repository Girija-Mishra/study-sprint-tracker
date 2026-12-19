import { useMemo } from 'react'
import {
  getDailyStudyMinutes,
  getGoalProgress,
  getStudyStreaks,
  getTodayKey,
  getWeeklyStudyData,
} from '../services/productivityMetrics.js'

function formatMinutes(minutes) {
  const hours = Math.floor(minutes / 60)
  const rest = minutes % 60
  if (!hours) return `${rest} min`
  return rest ? `${hours}h ${rest}m` : `${hours}h`
}

function OverviewDashboard({
  user,
  sessions,
  pomodoroSessions,
  dailyGoalMinutes,
  dailyGoalHistory,
  tasks,
  sprints,
  onNavigate,
  onStartFocus,
}) {
  const minutesByDate = useMemo(
    () => getDailyStudyMinutes(sessions, pomodoroSessions),
    [sessions, pomodoroSessions],
  )
  const todayKey = getTodayKey()
  const todayMinutes = minutesByDate.get(todayKey) || 0
  const progress = getGoalProgress(todayMinutes, dailyGoalMinutes)
  const streaks = getStudyStreaks(minutesByDate, dailyGoalHistory, dailyGoalMinutes)
  const week = getWeeklyStudyData(minutesByDate, dailyGoalHistory, dailyGoalMinutes)
  const activeSprint = sprints.find((sprint) => sprint.status === 'active')
  const sprintTasks = activeSprint ? tasks.filter((task) => task.sprint === activeSprint._id) : []
  const sprintDone = sprintTasks.filter((task) => task.status === 'Done').length
  const upcomingTasks = tasks
    .filter((task) => task.status !== 'Done' && task.dueDate)
    .sort((first, second) => String(first.dueDate).localeCompare(String(second.dueDate)))
    .slice(0, 4)
  const maxMinutes = Math.max(dailyGoalMinutes, ...week.map((day) => day.actualMinutes), 60)
  const greetingName = user.name?.split(/\s+/)[0] || 'Learner'

  return (
    <section className="overview-workspace">
      <header className="overview-welcome">
        <div>
          <p className="section-eyebrow">{new Intl.DateTimeFormat(undefined, { weekday: 'long', month: 'long', day: 'numeric' }).format(new Date())}</p>
          <h1>Welcome back, {greetingName}</h1>
          <p>Make today count, one focused sprint at a time.</p>
        </div>
        <button className="sprint-primary-button" onClick={() => onNavigate('topic-backlog')} type="button">Plan study work <span aria-hidden="true">→</span></button>
      </header>

      <div className="overview-stat-grid">
        <article className="overview-stat-card overview-goal-card">
          <div className="overview-stat-top"><span>Daily study goal</span><span className={`goal-state-pill goal-pill-${progress.status}`}>{progress.status === 'exceeded' ? 'Exceeded' : progress.status === 'achieved' ? 'Achieved' : 'In progress'}</span></div>
          <strong>{formatMinutes(todayMinutes)} <small>of {formatMinutes(dailyGoalMinutes)}</small></strong>
          <div aria-label={`${progress.percentage}% of daily goal`} className="overview-progress-track"><i style={{ width: `${Math.min(progress.percentage, 100)}%` }} /></div>
          <span className="overview-stat-foot">{progress.remainingMinutes ? `${formatMinutes(progress.remainingMinutes)} remaining` : `${progress.percentage}% of your target`}</span>
        </article>
        <article className="overview-stat-card">
          <span>Current streak</span>
          <strong>{streaks.currentStreak} <small>days</small></strong>
          <span className="overview-stat-foot">Best: {streaks.longestStreak} days</span>
        </article>
        <article className="overview-stat-card">
          <span>Active sprint</span>
          <strong>{activeSprint ? `${sprintDone}/${sprintTasks.length}` : '—'}</strong>
          <span className="overview-stat-foot">{activeSprint?.name || 'No active sprint'}</span>
        </article>
        <article className="overview-stat-card overview-focus-card">
          <span>Ready for a focus block?</span>
          <strong>Start a Pomodoro</strong>
          <button className="overview-focus-action" onClick={() => {
            onNavigate('pomodoro')
            onStartFocus(null)
          }} type="button">25 min focus <span aria-hidden="true">→</span></button>
        </article>
      </div>

      <div className="overview-main-grid">
        <article className="overview-panel overview-chart-panel">
          <div className="overview-panel-heading"><div><p className="section-eyebrow">This week</p><h2>Study time</h2></div><button className="text-link-button" onClick={() => onNavigate('analytics')} type="button">View analytics →</button></div>
          <div aria-label="Weekly actual study hours and daily target" className="overview-week-chart">
            {week.map((day) => (
              <div className="overview-week-day" key={day.dateKey}>
                <span className="overview-week-target" style={{ bottom: `${Math.max(3, day.goalMinutes / maxMinutes * 100)}%` }} />
                <div className="overview-week-bar" style={{ height: `${Math.max(3, day.actualMinutes / maxMinutes * 100)}%` }} title={`${formatMinutes(day.actualMinutes)} actual`} />
                <span className="overview-week-label">{day.label}</span>
              </div>
            ))}
          </div>
          <div className="overview-chart-legend"><span><i />Actual study</span><span><i />Daily goal</span></div>
        </article>

        <article className="overview-panel overview-tasks-panel">
          <div className="overview-panel-heading"><div><p className="section-eyebrow">Your next steps</p><h2>Upcoming tasks</h2></div><button className="text-link-button" onClick={() => onNavigate('all-tasks')} type="button">All tasks →</button></div>
          {upcomingTasks.length ? (
            <div className="overview-upcoming-list">
              {upcomingTasks.map((task) => (
                <div className="overview-upcoming-task" key={task._id}>
                  <span className={`overview-task-marker status-marker-${task.status.toLowerCase().replaceAll(' ', '-')}`} />
                  <div><strong>{task.title}</strong><span>{task.subject} · {task.dueDate ? new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric' }).format(new Date(`${String(task.dueDate).slice(0, 10)}T00:00:00`)) : 'No due date'}</span></div>
                  <button aria-label={`Start focus for ${task.title}`} onClick={() => {
                    onStartFocus(task)
                    onNavigate('pomodoro')
                  }} type="button">Focus</button>
                </div>
              ))}
            </div>
          ) : (
            <div className="overview-empty-tasks"><p>No upcoming tasks with due dates.</p><button className="text-link-button" onClick={() => onNavigate('topic-backlog')} type="button">Add a task →</button></div>
          )}
        </article>
      </div>
    </section>
  )
}

export default OverviewDashboard
