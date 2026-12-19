const DEFAULT_DURATION_SECONDS = 25 * 60

function serializeFocusTimer(timer, now = new Date()) {
  const value = timer || {}
  let status = value.status || 'idle'
  let remainingSeconds = 0

  if (status === 'running' && value.endsAt) {
    remainingSeconds = Math.max(
      0,
      Math.ceil((new Date(value.endsAt).getTime() - now.getTime()) / 1000),
    )
    if (remainingSeconds === 0) status = 'ended'
  } else if (status === 'paused') {
    remainingSeconds = Math.max(0, value.pausedRemainingSeconds || 0)
  }

  return {
    status,
    durationSeconds: value.durationSeconds || DEFAULT_DURATION_SECONDS,
    remainingSeconds,
    startedAt: value.startedAt || null,
    endsAt: status === 'running' ? value.endsAt : null,
  }
}

module.exports = {
  DEFAULT_DURATION_SECONDS,
  serializeFocusTimer,
}
