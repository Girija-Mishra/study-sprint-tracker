import { useMemo, useState } from 'react'
import SessionList from './SessionList'

function SessionsPage({ sessions, onEdit, onDelete }) {
  const [searchText, setSearchText] = useState('')
  const [statusFilter, setStatusFilter] = useState('all')
  const [startDate, setStartDate] = useState('')
  const [endDate, setEndDate] = useState('')
  const [sortBy, setSortBy] = useState('date-newest')

  const visibleSessions = useMemo(() => {
    const search = searchText.trim().toLowerCase()

    return sessions
      .filter((session) => {
        const matchesSearch =
          session.subject.toLowerCase().includes(search) ||
          session.goal.toLowerCase().includes(search)
        const sessionDate = session.date.slice(0, 10)
        const matchesStatus =
          statusFilter === 'all' || session.status === statusFilter
        const matchesStartDate = !startDate || sessionDate >= startDate
        const matchesEndDate = !endDate || sessionDate <= endDate

        return (
          matchesSearch &&
          matchesStatus &&
          matchesStartDate &&
          matchesEndDate
        )
      })
      .sort((first, second) => {
        if (sortBy === 'date-oldest') {
          return first.date.localeCompare(second.date)
        }

        if (sortBy === 'duration-longest') {
          return second.duration - first.duration
        }

        if (sortBy === 'duration-shortest') {
          return first.duration - second.duration
        }

        if (sortBy === 'subject-az') {
          return first.subject.localeCompare(second.subject)
        }

        if (sortBy === 'subject-za') {
          return second.subject.localeCompare(first.subject)
        }

        return second.date.localeCompare(first.date)
      })
  }, [sessions, searchText, statusFilter, startDate, endDate, sortBy])

  return (
    <section className="sessions-page">
      <div className="page-intro">
        <div>
          <p className="section-eyebrow">Your learning history</p>
          <h2>My Sessions</h2>
          <p>Search, filter, and organize all your study sessions.</p>
        </div>
        <span className="session-count">
          {visibleSessions.length} of {sessions.length} sessions
        </span>
      </div>

      <div className="session-filters" aria-label="Session search and filters">
        <label className="filter-field search-field">
          <span>Search sessions</span>
          <input
            type="search"
            placeholder="Search subject or goal"
            value={searchText}
            onChange={(event) => setSearchText(event.target.value)}
          />
        </label>

        <label className="filter-field">
          <span>Status</span>
          <select
            value={statusFilter}
            onChange={(event) => setStatusFilter(event.target.value)}
          >
            <option value="all">All statuses</option>
            <option value="Pending">Pending</option>
            <option value="In Progress">In Progress</option>
            <option value="Completed">Completed</option>
          </select>
        </label>

        <label className="filter-field">
          <span>From</span>
          <input
            type="date"
            value={startDate}
            onChange={(event) => setStartDate(event.target.value)}
          />
        </label>

        <label className="filter-field">
          <span>To</span>
          <input
            type="date"
            value={endDate}
            onChange={(event) => setEndDate(event.target.value)}
          />
        </label>

        <label className="filter-field">
          <span>Sort by</span>
          <select
            value={sortBy}
            onChange={(event) => setSortBy(event.target.value)}
          >
            <option value="date-newest">Date (newest)</option>
            <option value="date-oldest">Date (oldest)</option>
            <option value="duration-longest">Duration (longest)</option>
            <option value="duration-shortest">Duration (shortest)</option>
            <option value="subject-az">Subject (A–Z)</option>
            <option value="subject-za">Subject (Z–A)</option>
          </select>
        </label>
      </div>

      <SessionList
        sessions={visibleSessions}
        onEdit={onEdit}
        onDelete={onDelete}
        heading="Study sessions"
        emptyMessage={
          sessions.length === 0
            ? 'No study sessions yet. Add your first session!'
            : 'No sessions match these search and filter options.'
        }
      />
    </section>
  )
}

export default SessionsPage
