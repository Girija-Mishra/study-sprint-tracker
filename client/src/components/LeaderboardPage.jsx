import { useEffect, useState } from 'react'
import { getLeaderboard } from '../services/productivityApi.js'

function LeaderboardPage({ shareLeaderboard }) {
  const [entries, setEntries] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true
    async function load() {
      setLoading(true)
      try {
        const result = await getLeaderboard()
        if (active) {
          setEntries(result.data)
          setError('')
        }
      } catch (loadError) {
        if (active) setError(loadError.message || 'Could not load leaderboard.')
      } finally {
        if (active) setLoading(false)
      }
    }
    load()
    return () => { active = false }
  }, [shareLeaderboard])

  return (
    <section className="leaderboard-page">
      <div className="sprint-page-heading"><div><p className="section-eyebrow">A little friendly momentum</p><h1>Leaderboard</h1><p>Friends who opted in, ranked by study minutes over the last seven days.</p></div></div>
      {!shareLeaderboard && <p className="leaderboard-privacy-note">You are not sharing your study totals. You can opt in from Settings; your friends’ totals remain hidden unless they choose to share too.</p>}
      {error && <p className="sprint-feedback" role="alert">{error}</p>}
      {loading ? <div aria-live="polite" className="dashboard-loading"><span className="loading-spinner" /><p>Loading standings…</p></div> : entries.length ? (
        <div className="leaderboard-table">
          <div className="leaderboard-table-heading"><span>Rank</span><span>Student</span><span>Study time</span><span>Tasks completed</span></div>
          {entries.map((entry) => (
            <div className={`leaderboard-row${entry.isYou ? ' leaderboard-you' : ''}`} key={entry.userId}>
              <span className="leaderboard-rank">{String(entry.rank).padStart(2, '0')}</span>
              <div className="leaderboard-user-avatar">{entry.name.slice(0, 1).toUpperCase()}<span><strong>{entry.name}{entry.isYou ? ' (you)' : ''}</strong><small>{entry.username ? `@${entry.username}` : 'Study partner'}</small></span></div>
              <strong>{(entry.studyMinutes / 60).toFixed(1)}h</strong>
              <span>{entry.completedTasks}</span>
            </div>
          ))}
        </div>
      ) : error ? null : <div className="sprint-empty-state"><h3>No standings to show yet</h3><p>Add friends and invite them to opt in to sharing their study progress.</p></div>}
    </section>
  )
}

export default LeaderboardPage
