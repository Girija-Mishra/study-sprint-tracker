import { useMemo, useState } from 'react'
import SessionItem from './SessionItem'

const WEEKDAY_LABELS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']
const MONTH_FORMATTER = new Intl.DateTimeFormat('en', {
  month: 'long',
  year: 'numeric',
})

function toDateKey(date) {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')

  return `${year}-${month}-${day}`
}

function CalendarPage({ sessions, onAddSession, onEdit, onDelete }) {
  const [displayedMonth, setDisplayedMonth] = useState(() => {
    const today = new Date()
    return new Date(today.getFullYear(), today.getMonth(), 1)
  })
  const [selectedDate, setSelectedDate] = useState(() => toDateKey(new Date()))

  const sessionsByDate = useMemo(() => {
    return sessions.reduce((groupedSessions, session) => {
      const dateKey = session.date.slice(0, 10)
      groupedSessions[dateKey] ??= []
      groupedSessions[dateKey].push(session)
      return groupedSessions
    }, {})
  }, [sessions])

  const firstDayOffset = (displayedMonth.getDay() + 6) % 7
  const daysInMonth = new Date(
    displayedMonth.getFullYear(),
    displayedMonth.getMonth() + 1,
    0,
  ).getDate()
  const calendarCells = [
    ...Array(firstDayOffset).fill(null),
    ...Array.from({ length: daysInMonth }, (_, index) => index + 1),
  ]
  const sessionsOnSelectedDate = sessionsByDate[selectedDate] || []
  const selectedDateLabel = new Intl.DateTimeFormat('en', {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  }).format(new Date(`${selectedDate}T00:00:00`))

  function changeMonth(monthOffset) {
    const newMonth = new Date(
      displayedMonth.getFullYear(),
      displayedMonth.getMonth() + monthOffset,
      1,
    )

    setDisplayedMonth(newMonth)
    setSelectedDate(toDateKey(newMonth))
  }

  return (
    <section className="calendar-page">
      <div className="page-intro">
        <div>
          <p className="section-eyebrow">Plan your focus</p>
          <h2>Calendar</h2>
          <p>See your study sessions and choose a day to get started.</p>
        </div>
      </div>

      <div className="calendar-layout">
        <section aria-label="Monthly study calendar" className="calendar-card">
          <div className="calendar-toolbar">
            <h3>{MONTH_FORMATTER.format(displayedMonth)}</h3>
            <div className="calendar-month-actions">
              <button
                aria-label="Previous month"
                onClick={() => changeMonth(-1)}
                type="button"
              >
                ‹
              </button>
              <button
                aria-label="Next month"
                onClick={() => changeMonth(1)}
                type="button"
              >
                ›
              </button>
            </div>
          </div>

          <div className="calendar-grid">
            {WEEKDAY_LABELS.map((weekday) => (
              <div className="calendar-weekday" key={weekday}>
                {weekday}
              </div>
            ))}

            {calendarCells.map((day, index) => {
              if (!day) {
                return (
                  <div
                    aria-hidden="true"
                    className="calendar-day calendar-day-empty"
                    key={`empty-${index}`}
                  />
                )
              }

              const date = new Date(
                displayedMonth.getFullYear(),
                displayedMonth.getMonth(),
                day,
              )
              const dateKey = toDateKey(date)
              const daySessions = sessionsByDate[dateKey] || []
              const statuses = [...new Set(daySessions.map((item) => item.status))]
              const isSelected = selectedDate === dateKey
              const isToday = toDateKey(new Date()) === dateKey

              return (
                <button
                  aria-label={`${dateKey}${daySessions.length ? `, ${daySessions.length} study sessions` : ''}`}
                  aria-pressed={isSelected}
                  className={`calendar-day${isSelected ? ' selected' : ''}${isToday ? ' today' : ''}`}
                  key={dateKey}
                  onClick={() => setSelectedDate(dateKey)}
                  type="button"
                >
                  <span>{day}</span>
                  {statuses.length > 0 && (
                    <span aria-hidden="true" className="calendar-status-dots">
                      {statuses.map((status) => (
                        <span
                          className={`calendar-status-dot status-dot-${status
                            .toLowerCase()
                            .replace(' ', '-')}`}
                          key={status}
                        />
                      ))}
                    </span>
                  )}
                  {daySessions.length > 0 && (
                    <span className="calendar-session-count">
                      {daySessions.length}
                    </span>
                  )}
                </button>
              )
            })}
          </div>

          <div aria-label="Session status legend" className="calendar-legend">
            <span><i className="status-dot-pending" /> Pending</span>
            <span><i className="status-dot-in-progress" /> In progress</span>
            <span><i className="status-dot-completed" /> Completed</span>
          </div>
        </section>

        <aside aria-label={`Sessions on ${selectedDateLabel}`} className="calendar-day-panel">
          <div className="calendar-day-heading">
            <div>
              <p className="section-eyebrow">Selected day</p>
              <h3>{selectedDateLabel}</h3>
            </div>
            <button
              className="calendar-add-button"
              onClick={() => onAddSession(selectedDate)}
              type="button"
            >
              + Add
            </button>
          </div>

          {sessionsOnSelectedDate.length === 0 ? (
            <p className="calendar-empty">
              No sessions on this date yet. Add one to plan your study sprint.
            </p>
          ) : (
            <div className="calendar-session-list">
              {sessionsOnSelectedDate.map((session) => (
                <SessionItem
                  key={session._id}
                  session={session}
                  onEdit={onEdit}
                  onDelete={onDelete}
                />
              ))}
            </div>
          )}
        </aside>
      </div>
    </section>
  )
}

export default CalendarPage
