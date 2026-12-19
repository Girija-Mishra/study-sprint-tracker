import { useEffect, useState } from 'react'

function formatDuration(totalSeconds) {
  const minutes = Math.floor(totalSeconds / 60)
  const seconds = totalSeconds % 60
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`
}

function SharedFocusTimer({ timer, busy, onStart, onPause, onResume, onEnd }) {
  const [durationMinutes, setDurationMinutes] = useState('25')
  const [tick, setTick] = useState(() => performance.now())

  useEffect(() => {
    if (timer.status !== 'running') return undefined
    const intervalId = window.setInterval(() => setTick(performance.now()), 250)
    return () => window.clearInterval(intervalId)
  }, [timer.status])

  const elapsedSeconds = Math.max(
    0,
    Math.floor((tick - (timer.clientSyncedAt ?? tick)) / 1000),
  )
  const remainingSeconds = timer.status === 'running'
    ? Math.max(0, timer.remainingSeconds - elapsedSeconds)
    : timer.remainingSeconds
  const visibleStatus = timer.status === 'running' && remainingSeconds === 0
    ? 'ended'
    : timer.status
  const statusLabel = {
    idle: 'Ready to focus',
    running: 'Focus session in progress',
    paused: 'Focus session paused',
    ended: 'Focus session complete',
  }[visibleStatus]

  return (
    <section aria-label="Shared focus timer" className="focus-timer-card">
      <div className="focus-timer-heading">
        <div>
          <p className="section-eyebrow">Focus together</p>
          <h4>Shared focus timer</h4>
        </div>
        <span className={`focus-timer-status focus-timer-${visibleStatus}`}>
          <i aria-hidden="true" />
          {statusLabel}
        </span>
      </div>

      <p aria-live="off" className="focus-timer-clock">
        {formatDuration(remainingSeconds)}
      </p>
      <p className="focus-timer-caption">
        {visibleStatus === 'running'
          ? 'Everyone in this group sees the same session.'
          : visibleStatus === 'paused'
            ? 'The timer will continue when a member resumes it.'
            : visibleStatus === 'ended'
              ? 'Start another session whenever your group is ready.'
              : 'Start a shared countdown for your next study sprint.'}
      </p>

      <div className="focus-timer-actions">
        {(timer.status === 'idle' || visibleStatus === 'ended') && (
          <>
            <label className="focus-duration-field">
              <span>Minutes</span>
              <input
                aria-label="Focus duration in minutes"
                max="180"
                min="1"
                onChange={(event) => setDurationMinutes(event.target.value)}
                type="number"
                value={durationMinutes}
              />
            </label>
            <button
              className="community-primary"
              disabled={Boolean(busy) || !Number.isInteger(Number(durationMinutes)) || Number(durationMinutes) < 1 || Number(durationMinutes) > 180}
              onClick={() => onStart(Number(durationMinutes))}
              type="button"
            >Start focus</button>
          </>
        )}
        {timer.status === 'running' && remainingSeconds > 0 && (
          <>
            <button
              className="community-secondary"
              disabled={Boolean(busy)}
              onClick={onPause}
              type="button"
            >Pause</button>
            <button
              className="community-text-danger"
              disabled={Boolean(busy)}
              onClick={onEnd}
              type="button"
            >End session</button>
          </>
        )}
        {timer.status === 'paused' && (
          <>
            <button
              className="community-primary"
              disabled={Boolean(busy)}
              onClick={onResume}
              type="button"
            >Resume</button>
            <button
              className="community-text-danger"
              disabled={Boolean(busy)}
              onClick={onEnd}
              type="button"
            >End session</button>
          </>
        )}
        {busy && <span aria-live="polite" className="focus-timer-saving">Updating…</span>}
      </div>
    </section>
  )
}

export default SharedFocusTimer
