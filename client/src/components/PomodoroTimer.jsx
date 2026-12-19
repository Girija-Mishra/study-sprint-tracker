import { useEffect, useRef, useState } from 'react'
import { getLocalDateKey } from '../services/productivityMetrics.js'

const STORAGE_VERSION = 1
const SESSION_MODES = ['focus', 'shortBreak', 'longBreak']
const TIMER_STATUSES = ['idle', 'running', 'paused', 'completing']

function createDefaultTimer() {
  return {
    version: STORAGE_VERSION,
    settings: { focusMinutes: 25, shortBreakMinutes: 5, longBreakMinutes: 15 },
    mode: 'focus',
    status: 'idle',
    periodDurationSeconds: 25 * 60,
    remainingSeconds: 25 * 60,
    endsAt: null,
    focusSessionId: null,
    focusTaskId: null,
    focusStartedAt: null,
    activeFocusMinutes: null,
    focusesSinceLongBreak: 0,
    pendingCompletion: null,
  }
}

function isValidTimer(timer) {
  return Boolean(
    timer &&
      timer.version === STORAGE_VERSION &&
      SESSION_MODES.includes(timer.mode) &&
      TIMER_STATUSES.includes(timer.status) &&
      Number.isFinite(timer.periodDurationSeconds) &&
      Number.isFinite(timer.remainingSeconds) &&
      timer.remainingSeconds >= 0 &&
      timer.settings?.focusMinutes >= 1 &&
      Number.isInteger(timer.settings.focusMinutes) &&
      timer.settings.focusMinutes <= 120 &&
      Number.isInteger(timer.settings.shortBreakMinutes) &&
      timer.settings.shortBreakMinutes >= 1 &&
      timer.settings.shortBreakMinutes <= 60 &&
      Number.isInteger(timer.settings.longBreakMinutes) &&
      timer.settings.longBreakMinutes >= 1 &&
      timer.settings.longBreakMinutes <= 60 &&
      (timer.status !== 'running' || Number.isFinite(timer.endsAt)) &&
      (timer.status !== 'completing' || Boolean(timer.pendingCompletion?.sessionId)),
  )
}

function readTimer(storageKey) {
  try {
    const stored = window.localStorage.getItem(storageKey)
    if (!stored) return { timer: createDefaultTimer(), error: '' }
    const timer = JSON.parse(stored)
    if (!isValidTimer(timer)) {
      return {
        timer: createDefaultTimer(),
        error: 'Saved Pomodoro settings were invalid and could not be restored.',
      }
    }
    return { timer, error: '' }
  } catch (error) {
    return {
      timer: createDefaultTimer(),
      error: error instanceof SyntaxError
        ? 'Saved Pomodoro settings could not be read.'
        : 'Browser storage is unavailable; timer changes may not survive a refresh.',
    }
  }
}

function getRemainingSeconds(timer, now) {
  if (timer.status === 'running') {
    return Math.max(0, Math.ceil((timer.endsAt - now) / 1000))
  }
  return timer.remainingSeconds
}

function getBreakDuration(timer, mode) {
  return mode === 'longBreak'
    ? timer.settings.longBreakMinutes
    : timer.settings.shortBreakMinutes
}

function startFocusPeriod(timer, now, sessionId, focusTaskId = null) {
  const durationSeconds = timer.settings.focusMinutes * 60
  return {
    ...timer,
    mode: 'focus',
    status: 'running',
    periodDurationSeconds: durationSeconds,
    remainingSeconds: durationSeconds,
    endsAt: now + durationSeconds * 1000,
    focusSessionId: sessionId,
    focusTaskId,
    focusStartedAt: now,
    activeFocusMinutes: timer.settings.focusMinutes,
    pendingCompletion: null,
  }
}

function startBreakPeriod(timer, mode, now) {
  const durationSeconds = getBreakDuration(timer, mode) * 60
  return {
    ...timer,
    mode,
    status: 'running',
    periodDurationSeconds: durationSeconds,
    remainingSeconds: durationSeconds,
    endsAt: now + durationSeconds * 1000,
    focusSessionId: null,
    focusTaskId: null,
    focusStartedAt: null,
    activeFocusMinutes: null,
    pendingCompletion: null,
  }
}

function formatTime(seconds) {
  const minutes = Math.floor(seconds / 60)
  const remainingSeconds = seconds % 60
  return `${String(minutes).padStart(2, '0')}:${String(remainingSeconds).padStart(2, '0')}`
}

function PomodoroTimer({ userId, completedCount, onFocusComplete, focusTask = null }) {
  const storageKey = `study-sprint-pomodoro-${userId}`
  const [persisted] = useState(() => readTimer(storageKey))
  const [timer, setTimer] = useState(persisted.timer)
  const [now, setNow] = useState(() => Date.now())
  const [persistenceError, setPersistenceError] = useState(persisted.error)
  const [completionError, setCompletionError] = useState('')
  const [retryToken, setRetryToken] = useState(0)
  const completionInFlight = useRef('')

  useEffect(() => {
    if (persistenceError) return
    try {
      window.localStorage.setItem(storageKey, JSON.stringify(timer))
    } catch {
      window.setTimeout(() => {
        setPersistenceError(
          'Browser storage is unavailable; timer changes may not survive a refresh.',
        )
      }, 0)
    }
  }, [persistenceError, storageKey, timer])

  useEffect(() => {
    if (timer.status !== 'running') return undefined
    const intervalId = window.setInterval(() => setNow(Date.now()), 250)
    return () => window.clearInterval(intervalId)
  }, [timer.status])

  useEffect(() => {
    if (
      timer.status !== 'running' ||
      getRemainingSeconds(timer, now) > 0
    ) {
      return undefined
    }
    const transitionAt = Date.now()
    const nextSessionId = timer.mode === 'focus' ? null : crypto.randomUUID()
    const timeoutId = window.setTimeout(() => {
      setTimer((current) => {
        if (
          current.status !== 'running' ||
          current.endsAt > transitionAt
        ) {
          return current
        }
        if (current.mode === 'focus') {
          return {
            ...current,
            status: 'completing',
            remainingSeconds: 0,
            endsAt: null,
            pendingCompletion: {
              sessionId: current.focusSessionId,
              durationMinutes: current.activeFocusMinutes,
              startedAt: current.focusStartedAt,
              taskId: current.focusTaskId || null,
              studyDate: getLocalDateKey(new Date(current.focusStartedAt)),
            },
          }
        }
        return startFocusPeriod(current, transitionAt, nextSessionId, focusTask?._id || null)
      })
    }, 0)
    return () => window.clearTimeout(timeoutId)
  }, [focusTask?._id, now, timer])

  useEffect(() => {
    const completion = timer.pendingCompletion
    if (
      timer.status !== 'completing' ||
      !completion ||
      completionInFlight.current === completion.sessionId
    ) {
      return
    }

    completionInFlight.current = completion.sessionId
    onFocusComplete({
      ...completion,
      startedAt: new Date(completion.startedAt).toISOString(),
    })
      .then(() => {
        completionInFlight.current = ''
        setCompletionError('')
        setTimer((current) => {
          if (current.pendingCompletion?.sessionId !== completion.sessionId) {
            return current
          }
          const nextCycleCount = current.focusesSinceLongBreak + 1
          const nextMode = nextCycleCount >= 4 ? 'longBreak' : 'shortBreak'
          return startBreakPeriod(
            {
              ...current,
              focusesSinceLongBreak: nextMode === 'longBreak' ? 0 : nextCycleCount,
            },
            nextMode,
            Date.now(),
          )
        })
      })
      .catch((error) => {
        completionInFlight.current = ''
        setCompletionError(error.message || 'Could not save this completed focus period.')
      })
  }, [onFocusComplete, retryToken, timer])

  const remainingSeconds = getRemainingSeconds(timer, now)
  const progress = timer.periodDurationSeconds > 0
    ? Math.max(0, Math.min(1, remainingSeconds / timer.periodDurationSeconds))
    : 0
  const circumference = 2 * Math.PI * 47
  const modeLabel = {
    focus: 'Focus',
    shortBreak: 'Short break',
    longBreak: 'Long break',
  }[timer.mode]
  const taskMatchesFocus = timer.mode === 'focus' &&
    timer.focusTaskId &&
    focusTask?._id === timer.focusTaskId

  function startOrResume() {
    const startedAt = Date.now()
    setTimer((current) => {
      if (current.status === 'paused') {
        return {
          ...current,
          status: 'running',
          endsAt: startedAt + current.remainingSeconds * 1000,
        }
      }
      const durationSeconds = current.periodDurationSeconds
      return current.mode === 'focus'
        ? {
            ...current,
            status: 'running',
            remainingSeconds: durationSeconds,
            endsAt: startedAt + durationSeconds * 1000,
            focusSessionId: crypto.randomUUID(),
            focusTaskId: focusTask?._id || null,
            focusStartedAt: startedAt,
            activeFocusMinutes: current.settings.focusMinutes,
          }
        : {
            ...current,
            status: 'running',
            remainingSeconds: durationSeconds,
            endsAt: startedAt + durationSeconds * 1000,
          }
    })
  }

  function pause() {
    const pausedAt = Date.now()
    setTimer((current) => {
      const remaining = getRemainingSeconds(current, pausedAt)
      if (current.status !== 'running' || remaining === 0) return current
      return {
        ...current,
        status: 'paused',
        remainingSeconds: remaining,
        endsAt: null,
      }
    })
  }

  function reset() {
    setTimer((current) => {
      return {
        ...current,
        mode: 'focus',
        status: 'idle',
        periodDurationSeconds: current.settings.focusMinutes * 60,
        remainingSeconds: current.settings.focusMinutes * 60,
        endsAt: null,
        focusSessionId: null,
        focusTaskId: null,
        focusStartedAt: null,
        activeFocusMinutes: null,
        focusesSinceLongBreak: 0,
        pendingCompletion: null,
        settings: current.settings,
        version: STORAGE_VERSION,
      }
    })
    completionInFlight.current = ''
    setCompletionError('')
  }

  function skip() {
    const skippedAt = Date.now()
    if (timer.mode === 'focus') {
      setTimer((current) => startBreakPeriod(current, 'shortBreak', skippedAt))
    } else {
      const sessionId = crypto.randomUUID()
      setTimer((current) => startFocusPeriod(
        current,
        skippedAt,
        sessionId,
        focusTask?._id || null,
      ))
    }
  }

  function updateDuration(setting, value) {
    const minutes = Number(value)
    const maximum = setting === 'focusMinutes' ? 120 : 60
    if (!Number.isInteger(minutes) || minutes < 1 || minutes > maximum) return
    setTimer((current) => {
      const settings = { ...current.settings, [setting]: minutes }
      if (current.status !== 'idle') return { ...current, settings }
      const durationSeconds = current.mode === 'focus'
        ? settings.focusMinutes * 60
        : getBreakDuration({ ...current, settings }, current.mode) * 60
      return {
        ...current,
        settings,
        periodDurationSeconds: durationSeconds,
        remainingSeconds: durationSeconds,
      }
    })
  }

  return (
    <article aria-label="Personal Pomodoro timer" className="pomodoro-card">
      <div className="pomodoro-card-heading">
        <div>
          <p className="section-eyebrow">Personal focus</p>
          <h3>Pomodoro timer</h3>
        </div>
        <span className={`pomodoro-mode pomodoro-mode-${timer.mode}`}>
          {modeLabel}
        </span>
      </div>

      <div className="pomodoro-dial">
        <svg aria-hidden="true" viewBox="0 0 100 100">
          <circle className="pomodoro-dial-track" cx="50" cy="50" r="47" />
          <circle
            className="pomodoro-dial-progress"
            cx="50"
            cy="50"
            r="47"
            style={{
              strokeDasharray: circumference,
              strokeDashoffset: circumference * (1 - progress),
            }}
          />
        </svg>
        <div className="pomodoro-dial-content">
          <strong role="timer">{formatTime(remainingSeconds)}</strong>
          <span>{timer.status === 'paused' ? 'Paused' : modeLabel}</span>
        </div>
      </div>

      <p className="pomodoro-completed-count">
        <strong>{completedCount}</strong> Pomodoros completed
      </p>
      {taskMatchesFocus && (
        <p className="pomodoro-task-context">
          Focus task: <strong>{focusTask.title}</strong>
        </p>
      )}

      <div className="pomodoro-controls">
        {timer.status === 'idle' && (
          <button className="community-primary" onClick={startOrResume} type="button">
            Start
          </button>
        )}
        {timer.status === 'running' && (
          <button className="community-secondary" onClick={pause} type="button">
            Pause
          </button>
        )}
        {timer.status === 'paused' && (
          <button className="community-primary" onClick={startOrResume} type="button">
            Resume
          </button>
        )}
        {timer.status === 'completing' && (
          <span aria-live="polite" className="pomodoro-saving">Saving completed focus…</span>
        )}
        {timer.status !== 'completing' && (
          <>
            <button className="pomodoro-text-button" onClick={reset} type="button">
              Reset
            </button>
            <button
              className="pomodoro-text-button"
              onClick={skip}
              type="button"
            >Skip</button>
          </>
        )}
      </div>

      {completionError && (
        <div className="pomodoro-error" role="alert">
          <span>{completionError}</span>
          <button onClick={() => setRetryToken((current) => current + 1)} type="button">
            Retry save
          </button>
        </div>
      )}
      {persistenceError && (
        <p className="pomodoro-warning" role="status">{persistenceError}</p>
      )}

      <details className="pomodoro-settings">
        <summary>Timer durations</summary>
        <div className="pomodoro-settings-grid">
          <label>
            <span>Focus (min)</span>
            <input
              max="120"
              min="1"
              onChange={(event) => updateDuration('focusMinutes', event.target.value)}
              type="number"
              value={timer.settings.focusMinutes}
            />
          </label>
          <label>
            <span>Short break</span>
            <input
              max="60"
              min="1"
              onChange={(event) => updateDuration('shortBreakMinutes', event.target.value)}
              type="number"
              value={timer.settings.shortBreakMinutes}
            />
          </label>
          <label>
            <span>Long break</span>
            <input
              max="60"
              min="1"
              onChange={(event) => updateDuration('longBreakMinutes', event.target.value)}
              type="number"
              value={timer.settings.longBreakMinutes}
            />
          </label>
        </div>
        <p>A long break starts after every four completed focus periods.</p>
      </details>
    </article>
  )
}

export default PomodoroTimer
