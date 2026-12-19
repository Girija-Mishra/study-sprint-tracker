import SessionItem from './SessionItem'

function SessionList({
  sessions,
  onEdit,
  onDelete,
  heading = 'Recent study sessions',
  emptyMessage = 'No study sessions yet. Add your first session!',
}) {
  const recentSessions = [...sessions].sort(
    (first, second) =>
      new Date(second.date).getTime() - new Date(first.date).getTime(),
  )

  return (
    <section className="session-list" id="my-sessions">
      <div className="session-list-heading">
        <div>
          <p className="section-eyebrow">Keep your momentum</p>
          <h2>{heading}</h2>
        </div>
        <span className="session-count">{sessions.length} total</span>
      </div>

      {sessions.length === 0 ? (
        <p>{emptyMessage}</p>
      ) : (
        recentSessions.map((session) => (
          <SessionItem
            key={session._id}
            session={session}
            onEdit={onEdit}
            onDelete={onDelete}
          />
        ))
      )}
    </section>
  )
}

export default SessionList