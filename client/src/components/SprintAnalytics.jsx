import { useMemo, useState } from 'react'

function SprintAnalytics({ tasks, sprints }) {
  const initialSprint = sprints.find((sprint) => sprint.status === 'active') || sprints[0]
  const [selectedId, setSelectedId] = useState(initialSprint?._id || '')
  const sprint = sprints.find((item) => item._id === selectedId) || initialSprint
  const sprintTasks = useMemo(() => {
    if (!sprint) return []
    return tasks.filter((task) =>
      task.sprint === sprint._id ||
      task.sprintHistory?.some((entry) =>
        String(entry.fromSprint || '') === sprint._id ||
        String(entry.toSprint || '') === sprint._id,
      ),
    )
  }, [tasks, sprint])
  const subjects = [...new Set(sprintTasks.map((task) => task.subject))]
  const subjectStats = subjects.map((subject) => ({
    subject,
    count: sprintTasks.filter((task) => task.subject === subject).length,
  }))
  const totalEstimate = sprintTasks.reduce((sum, task) => sum + task.estimatedMinutes, 0)
  const totalActual = sprintTasks.reduce((sum, task) =>
    sum + task.actualMinutes + (task.focusMinutes || 0), 0)
  const completed = sprintTasks.filter((task) => task.status === 'Done').length
  const remaining = sprintTasks
    .filter((task) => task.status !== 'Done')
    .reduce((sum, task) => sum + task.estimatedMinutes, 0)
  const start = sprint ? new Date(`${String(sprint.startDate).slice(0, 10)}T00:00:00`) : null
  const end = sprint ? new Date(`${String(sprint.endDate).slice(0, 10)}T00:00:00`) : null
  const durationDays = start ? Math.max(1, Math.ceil((end - start) / 86_400_000) + 1) : 1
  const todayEnd = new Date()
  todayEnd.setHours(23, 59, 59, 999)
  const chartMax = Math.max(totalEstimate, remaining, 1)
  const chartDays = Array.from(
    { length: Math.min(durationDays, 14) },
    (_, index) => Math.round(index * (durationDays - 1) / Math.max(1, Math.min(durationDays, 14) - 1)),
  )
  const burndown = chartDays.map((dayOffset, index) => {
    const cutoff = new Date(start)
    cutoff.setDate(cutoff.getDate() + dayOffset)
    cutoff.setHours(23, 59, 59, 999)
    const actualRemaining = sprintTasks.reduce((sum, task) => {
      const assignment = task.sprintHistory?.find((entry) =>
        String(entry.toSprint || '') === sprint._id,
      )
      const assignedAt = assignment?.changedAt || task.createdAt
      if (assignedAt && new Date(assignedAt) > cutoff) return sum
      const changes = (task.statusHistory || [])
        .filter((entry) => new Date(entry.changedAt) <= cutoff)
        .sort((first, second) => new Date(first.changedAt) - new Date(second.changedAt))
      const status = changes.at(-1)?.status || (
        task.createdAt && new Date(task.createdAt) <= cutoff ? task.status : 'Not Started'
      )
      return status === 'Done' ? sum : sum + task.estimatedMinutes
    }, 0)
    const ideal = totalEstimate * (durationDays - 1 - dayOffset) / Math.max(1, durationDays - 1)
    return {
      label: new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric' }).format(cutoff),
      ideal: Math.max(0, ideal),
      actual: cutoff <= todayEnd ? actualRemaining : null,
      index,
    }
  })
  const chartWidth = 620
  const chartHeight = 210
  const chartPadding = { left: 36, right: 12, top: 14, bottom: 26 }
  const chartInnerWidth = chartWidth - chartPadding.left - chartPadding.right
  const chartInnerHeight = chartHeight - chartPadding.top - chartPadding.bottom
  const pointFor = (value, index) => {
    const x = chartPadding.left + index * chartInnerWidth / Math.max(1, burndown.length - 1)
    const y = chartPadding.top + chartInnerHeight * (1 - value / chartMax)
    return `${x},${y}`
  }
  const idealPath = burndown.map((point) => pointFor(point.ideal, point.index)).join(' ')
  const actualPath = burndown
    .filter((point) => point.actual !== null)
    .map((point) => pointFor(point.actual, point.index))
    .join(' ')

  return (
    <section className="sprint-insights">
      <div className="sprint-page-heading">
        <div><p className="section-eyebrow">Measure and improve</p><h1>Sprint analytics</h1><p>Understand delivery, effort, and workload across your study iterations.</p></div>
        <label className="analytics-sprint-select">Sprint<select onChange={(event) => setSelectedId(event.target.value)} value={sprint?._id || ''}><option value="">Select a sprint</option>{sprints.map((item) => <option key={item._id} value={item._id}>{item.name}</option>)}</select></label>
      </div>
      {!sprint ? (
        <div className="sprint-empty-state"><h3>No sprint data yet</h3><p>Create a sprint and add tasks to see your progress insights.</p></div>
      ) : (
        <>
          <div className="sprint-metric-strip">
            <article><span>Completion</span><strong>{sprintTasks.length ? Math.round(completed / sprintTasks.length * 100) : 0}%</strong></article>
            <article><span>Remaining workload</span><strong>{remaining}<small> min estimated</small></strong></article>
            <article><span>Sprint velocity</span><strong>{sprintTasks.filter((task) => task.status === 'Done').reduce((sum, task) => sum + task.estimatedMinutes, 0)}<small> min delivered</small></strong></article>
            <article><span>Actual vs estimate</span><strong>{totalActual}<small> / {totalEstimate} min</small></strong></article>
          </div>
          <div className="sprint-insights-grid">
            <article className="overview-panel sprint-burndown-panel">
              <div className="overview-panel-heading"><div><p className="section-eyebrow">Sprint health</p><h2>Burndown snapshot</h2></div></div>
              <div className="burndown-legend"><span><i className="burndown-ideal" />Ideal</span><span><i className="burndown-actual" />Actual</span></div>
              <svg aria-label="Sprint remaining effort burndown chart" className="burndown-chart" role="img" viewBox={`0 0 ${chartWidth} ${chartHeight}`}>
                {[0, 0.25, 0.5, 0.75, 1].map((fraction) => {
                  const y = chartPadding.top + chartInnerHeight * fraction
                  return <g key={fraction}><line x1={chartPadding.left} x2={chartWidth - chartPadding.right} y1={y} y2={y} /><text x="0" y={y + 4}>{Math.round(chartMax * (1 - fraction))}</text></g>
                })}
                <polyline className="burndown-line-ideal" points={idealPath} />
                <polyline className="burndown-line-actual" points={actualPath} />
                <text className="burndown-date-label" x={chartPadding.left} y={chartHeight - 3}>{burndown[0]?.label || ''}</text>
                <text className="burndown-date-label" textAnchor="end" x={chartWidth - chartPadding.right} y={chartHeight - 3}>{burndown[burndown.length - 1]?.label || ''}</text>
              </svg>
              <p className="sprint-insight-note">Actual remaining estimates are reconstructed from task status history; newly assigned carry-over work remains visible in its original sprint history.</p>
            </article>
            <article className="overview-panel sprint-subject-panel">
              <div className="overview-panel-heading"><div><p className="section-eyebrow">Work mix</p><h2>Tasks by subject</h2></div></div>
              {subjectStats.length ? subjectStats.map((item) => <div className="subject-distribution-row" key={item.subject}><span>{item.subject}</span><div className="sprint-progress-track"><i style={{ width: `${Math.round(item.count / sprintTasks.length * 100)}%` }} /></div><strong>{item.count}</strong></div>) : <p className="sprint-empty-copy">No tasks assigned to this sprint.</p>}
            </article>
          </div>
          <article className="overview-panel sprint-effort-panel">
            <div className="overview-panel-heading"><div><p className="section-eyebrow">Delivery detail</p><h2>Estimated vs actual effort</h2></div></div>
            <div className="effort-comparison"><div><span>Estimated</span><strong>{totalEstimate} min</strong><i style={{ width: `${Math.min(100, totalEstimate / Math.max(totalEstimate, totalActual, 1) * 100)}%` }} /></div><div><span>Actual including focus sessions</span><strong>{totalActual} min</strong><i style={{ width: `${Math.min(100, totalActual / Math.max(totalEstimate, totalActual, 1) * 100)}%` }} /></div></div>
          </article>
        </>
      )}
    </section>
  )
}

export default SprintAnalytics
