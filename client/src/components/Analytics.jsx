const DAYS_IN_WEEK = 7
const WEEKDAY_LABELS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']

function getLocalDate(dateValue) {
  const datePart = dateValue.slice(0, 10)
  const [year, month, day] = datePart.split('-').map(Number)

  return new Date(year, month - 1, day)
}

function formatStudyTime(minutes) {
  const hours = Math.floor(minutes / 60)
  const remainingMinutes = minutes % 60

  if (hours === 0) {
    return `${remainingMinutes} min`
  }

  if (remainingMinutes === 0) {
    return `${hours} hr`
  }

  return `${hours} hr ${remainingMinutes} min`
}

function Analytics({ sessions, showWeeklyActivity = true }) {
  const totalMinutes = sessions.reduce(
    (total, session) => total + session.duration,
    0,
  )
  const completedSessions = sessions.filter(
    (session) => session.status === 'Completed',
  ).length
  const completionPercentage =
    sessions.length === 0
      ? 0
      : Math.round((completedSessions / sessions.length) * 100)

  // Use local calendar dates to put sessions into the current Monday-Sunday week.
  const today = new Date()
  const monday = new Date(today)
  monday.setHours(0, 0, 0, 0)
  monday.setDate(monday.getDate() - ((monday.getDay() + 6) % DAYS_IN_WEEK))

  const dailyMinutes = Array(DAYS_IN_WEEK).fill(0)

  sessions.forEach((session) => {
    const sessionDate = getLocalDate(session.date)
    const dayIndex = Math.floor(
      (sessionDate.getTime() - monday.getTime()) / (24 * 60 * 60 * 1000),
    )

    if (dayIndex >= 0 && dayIndex < DAYS_IN_WEEK) {
      dailyMinutes[dayIndex] += session.duration
    }
  })

  const maxDailyMinutes = Math.max(...dailyMinutes, 0)

  const subjectMinutes = sessions.reduce((totals, session) => {
    totals[session.subject] = (totals[session.subject] || 0) + session.duration
    return totals
  }, {})
  const subjects = Object.entries(subjectMinutes).sort(
    (first, second) => second[1] - first[1],
  )
  const maxSubjectMinutes = Math.max(
    ...subjects.map(([, minutes]) => minutes),
    0,
  )

  return (
    <section className="analytics" aria-labelledby="analytics-heading">
      <div className="analytics-heading">
        <div>
          <p className="section-eyebrow">Your progress</p>
          <h2 id="analytics-heading">Study analytics</h2>
        </div>
        <p className="analytics-caption">Insights from all your study sessions</p>
      </div>

      <div className="analytics-summary">
        <article className="analytics-stat">
          <span className="analytics-stat-label">Total study hours</span>
          <strong>{formatStudyTime(totalMinutes)}</strong>
          <span className="analytics-stat-note">Across all sessions</span>
        </article>
        <article className="analytics-stat">
          <span className="analytics-stat-label">Total sessions</span>
          <strong>{sessions.length}</strong>
          <span className="analytics-stat-note">Study sessions recorded</span>
        </article>
        <article className="analytics-stat">
          <span className="analytics-stat-label">Completed</span>
          <strong>{completedSessions}</strong>
          <span className="analytics-stat-note">Sessions finished</span>
        </article>
        <article className="analytics-stat">
          <span className="analytics-stat-label">Completion rate</span>
          <strong>{completionPercentage}%</strong>
          <span className="analytics-progress-track">
            <span
              className="analytics-progress-fill"
              style={{ width: `${completionPercentage}%` }}
            />
          </span>
        </article>
      </div>

      {sessions.length === 0 ? (
        <p className="analytics-empty">
          Add a study session to see your activity and subject breakdown here.
        </p>
      ) : (
        <div className={`analytics-charts${showWeeklyActivity ? '' : ' single-chart'}`}>
          {showWeeklyActivity && (
            <article className="analytics-card weekly-activity">
            <div className="analytics-card-heading">
              <div>
                <h3>This week&apos;s activity</h3>
                <p>Study time by day</p>
              </div>
              <span className="chart-period">Mon – Sun</span>
            </div>

            <div className="weekly-chart">
              {dailyMinutes.map((minutes, index) => {
                const barHeight =
                  maxDailyMinutes === 0
                    ? 0
                    : Math.max((minutes / maxDailyMinutes) * 100, 4)

                return (
                  <div className="weekly-chart-day" key={WEEKDAY_LABELS[index]}>
                    <span className="weekly-chart-value">
                      {minutes > 0 ? formatStudyTime(minutes) : ''}
                    </span>
                    <div className="weekly-chart-bar-area">
                      <div
                        className={`weekly-chart-bar${minutes > 0 ? ' has-activity' : ''}`}
                        style={{ height: `${barHeight}%` }}
                        title={`${WEEKDAY_LABELS[index]}: ${formatStudyTime(minutes)}`}
                      />
                    </div>
                    <span className="weekly-chart-label">
                      {WEEKDAY_LABELS[index]}
                    </span>
                  </div>
                )
              })}
            </div>
            </article>
          )}

          <article className="analytics-card subject-breakdown">
            <div className="analytics-card-heading">
              <div>
                <h3>Time by subject</h3>
                <p>All recorded study time</p>
              </div>
            </div>

            {subjects.length === 0 ? (
              <p className="analytics-chart-empty">No subject data yet.</p>
            ) : (
              <div className="subject-bars">
                {subjects.map(([subject, minutes]) => (
                  <div className="subject-bar-row" key={subject}>
                    <div className="subject-bar-label">
                      <span title={subject}>{subject}</span>
                      <strong>{formatStudyTime(minutes)}</strong>
                    </div>
                    <div className="subject-bar-track">
                      <div
                        className="subject-bar-fill"
                        style={{
                          width: `${(minutes / maxSubjectMinutes) * 100}%`,
                        }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </article>
        </div>
      )}
    </section>
  )
}

export default Analytics
