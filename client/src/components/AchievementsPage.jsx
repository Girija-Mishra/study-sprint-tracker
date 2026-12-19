import { useMemo } from 'react'
import {
  getDailyStudyMinutes,
  getStudyStreaks,
} from '../services/productivityMetrics.js'

function AchievementsPage({ sessions, pomodoroSessions, dailyGoalHistory, dailyGoalMinutes, tasks }) {
  const minutesByDate = useMemo(
    () => getDailyStudyMinutes(sessions, pomodoroSessions),
    [sessions, pomodoroSessions],
  )
  const streaks = getStudyStreaks(minutesByDate, dailyGoalHistory, dailyGoalMinutes)
  const completedTasks = tasks.filter((task) => task.status === 'Done').length
  const achievements = [
    { icon: '✦', title: 'First focus', detail: 'Complete your first Pomodoro session.', value: pomodoroSessions.length, target: 1 },
    { icon: '◎', title: 'A week of momentum', detail: 'Reach your daily study goal 7 days in a row.', value: streaks.longestStreak, target: 7 },
    { icon: '↗', title: 'Sprint finisher', detail: 'Complete 10 study tasks.', value: completedTasks, target: 10 },
    { icon: '◷', title: 'Deep work', detail: 'Complete 25 Pomodoro focus blocks.', value: pomodoroSessions.length, target: 25 },
  ]
  return (
    <section className="achievements-page">
      <div className="sprint-page-heading"><div><p className="section-eyebrow">Celebrate consistent progress</p><h1>Streaks &amp; achievements</h1><p>Your study streak is {streaks.currentStreak} days. Your longest streak is {streaks.longestStreak} days.</p></div></div>
      <div className="achievement-grid">{achievements.map((achievement) => {
        const unlocked = achievement.value >= achievement.target
        const progress = Math.min(100, Math.round(achievement.value / achievement.target * 100))
        return (
          <article className={`achievement-card${unlocked ? ' achievement-unlocked' : ''}`} key={achievement.title}>
            <span className="achievement-icon">{achievement.icon}</span>
            <div><span className={`achievement-state ${unlocked ? 'is-unlocked' : ''}`}>{unlocked ? 'Unlocked' : 'In progress'}</span><h2>{achievement.title}</h2><p>{achievement.detail}</p></div>
            <div className="achievement-progress"><div className="sprint-progress-track"><i style={{ width: `${progress}%` }} /></div><span>{Math.min(achievement.value, achievement.target)} / {achievement.target}</span></div>
          </article>
        )
      })}</div>
    </section>
  )
}

export default AchievementsPage
