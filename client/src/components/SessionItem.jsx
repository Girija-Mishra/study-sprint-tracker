function SessionItem({ session, onEdit, onDelete }) {
  return (
    <article className="session-item">
      <h3>{session.subject}</h3>
      <p>
        <strong>Goal:</strong> {session.goal}
      </p>
      <p>
        <strong>Date:</strong> {session.date}
      </p>
      <p>
        <strong>Duration:</strong> {session.duration} minutes
      </p>
      <p>
        <strong>Status:</strong>{' '}
        <span
          className={`status-badge status-${session.status
            .toLowerCase()
            .replace(' ', '-')}`}
        >
          {session.status}
        </span>
      </p>

      <div className="session-actions">
        <button type="button" onClick={() => onEdit(session)}>
          Edit
        </button>
        <button type="button" onClick={() => onDelete(session._id)}>
          Delete
        </button>
      </div>
    </article>
  )
}

export default SessionItem