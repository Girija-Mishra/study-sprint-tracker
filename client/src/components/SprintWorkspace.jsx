import { useMemo, useState } from 'react'
import SessionsPage from './SessionsPage.jsx'

const STATUSES = ['Not Started', 'In Progress', 'Blocked', 'Needs Review', 'Done']
const PRIORITIES = ['Low', 'Medium', 'High', 'Urgent']
const ITEM_TYPES = ['Topic', 'Chapter', 'Assignment', 'Practice Set', 'Exam Prep', 'Other']
const DAY_LABELS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']

function dateKey(date) {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

function dateLabel(value) {
  if (!value) return 'No due date'
  return new Intl.DateTimeFormat(undefined, {
    month: 'short',
    day: 'numeric',
  }).format(new Date(`${String(value).slice(0, 10)}T00:00:00`))
}

function sprintRange(sprint) {
  return `${dateLabel(sprint.startDate)} – ${dateLabel(sprint.endDate)}`
}

function taskBelongsToSprint(task, sprintId) {
  return task.sprint === sprintId || task.sprintHistory?.some((entry) =>
    String(entry.fromSprint || '') === sprintId ||
    String(entry.toSprint || '') === sprintId,
  )
}

function taskDueState(task) {
  if (!task.dueDate || task.status === 'Done') return ''
  return String(task.dueDate).slice(0, 10) < dateKey(new Date()) ? 'Overdue' : ''
}

function taskDeleteBlockReason(task, hasSubtasks) {
  if (task.sprint || task.sprintHistory?.length) {
    return 'Tasks with sprint history cannot be deleted.'
  }
  if (task.focusMinutes > 0) {
    return 'Tasks with recorded focus time cannot be deleted.'
  }
  if (hasSubtasks) {
    return 'Remove or reassign subtasks before deleting this task.'
  }
  return ''
}

function sortTasks(tasks, sortBy) {
  const priorityRank = { Urgent: 0, High: 1, Medium: 2, Low: 3 }
  return [...tasks].sort((first, second) => {
    if (sortBy === 'priority') {
      return priorityRank[first.priority] - priorityRank[second.priority]
    }
    if (sortBy === 'subject') return first.subject.localeCompare(second.subject)
    if (sortBy === 'effort') return second.estimatedMinutes - first.estimatedMinutes
    return (first.dueDate || '9999').localeCompare(second.dueDate || '9999')
  })
}

function TaskCard({ task, subtasks, sprints, onUpdateTask, onDeleteTask, onEdit, onStartFocus }) {
  const overdue = taskDueState(task)
  const deleteBlockReason = taskDeleteBlockReason(task, subtasks.length > 0)
  return (
    <article
      className={`sprint-task-card${overdue ? ' task-overdue' : ''}`}
      draggable
      onDragStart={(event) => {
        event.dataTransfer.effectAllowed = 'move'
        event.dataTransfer.setData('text/plain', task._id)
      }}
    >
      <div className="sprint-task-card-top">
        <span className={`task-priority priority-${task.priority.toLowerCase()}`}>
          <i />{task.priority}
        </span>
        <span className="task-type-label">{task.itemType}</span>
      </div>
      <h3>{task.title}</h3>
      <p className="sprint-task-subject">{task.subject}</p>
      {task.description && <p className="sprint-task-description">{task.description}</p>}
      {task.status === 'Blocked' && task.blockerExplanation && (
        <p className="task-blocker-note">Blocked: {task.blockerExplanation}</p>
      )}
      <div className="sprint-task-metadata">
        <span className={overdue ? 'task-overdue-label' : ''}>
          {overdue || dateLabel(task.dueDate)}
        </span>
        <span>{(task.actualMinutes || 0) + (task.focusMinutes || 0)} / {task.estimatedMinutes} min</span>
        {task.needsRevision && <span className="revision-flag">Revision</span>}
      </div>
      {subtasks.length > 0 && (
        <details className="task-subtasks">
          <summary>{subtasks.filter((item) => item.status === 'Done').length}/{subtasks.length} subtasks</summary>
          {subtasks.map((subtask) => (
            <label key={subtask._id}>
              <input
                checked={subtask.status === 'Done'}
                onChange={(event) => onUpdateTask(subtask._id, {
                  status: event.target.checked ? 'Done' : 'Not Started',
                })}
                type="checkbox"
              />
              <span>{subtask.title}</span>
            </label>
          ))}
        </details>
      )}
      <div className="sprint-task-card-actions">
        <select
          aria-label={`Status for ${task.title}`}
          onChange={(event) => onUpdateTask(task._id, { status: event.target.value })}
          value={task.status}
        >
          {STATUSES.map((status) => <option key={status}>{status}</option>)}
        </select>
        <button onClick={() => onEdit(task)} type="button">Edit</button>
        <button onClick={() => onStartFocus(task)} type="button">Focus</button>
        <button
          aria-label={`Delete ${task.title}${deleteBlockReason ? ` unavailable: ${deleteBlockReason}` : ''}`}
          className="task-delete-button"
          disabled={Boolean(deleteBlockReason)}
          onClick={() => onDeleteTask(task)}
          title={deleteBlockReason || undefined}
          type="button"
        >Delete</button>
      </div>
      {sprints.length > 0 && (
        <span className="task-sprint-label">
          {sprints.find((sprint) => sprint._id === task.sprint)?.name || 'Backlog'}
        </span>
      )}
    </article>
  )
}

function TaskEditor({ task, sprints, tasks, onSave, onCancel, saving, defaultSprintId }) {
  const [values, setValues] = useState(() => ({
    subject: task?.subject || '',
    title: task?.title || '',
    description: task?.description || '',
    itemType: task?.itemType || 'Topic',
    priority: task?.priority || 'Medium',
    estimatedMinutes: task?.estimatedMinutes || 25,
    actualMinutes: task?.actualMinutes || 0,
    status: task?.status || 'Not Started',
    dueDate: task?.dueDate ? String(task.dueDate).slice(0, 10) : '',
    sprintId: task?.sprint || defaultSprintId || '',
    parentTaskId: task?.parentTask || '',
    blockerExplanation: task?.blockerExplanation || '',
    needsRevision: Boolean(task?.needsRevision),
  }))

  function update(field, value) {
    setValues((current) => ({ ...current, [field]: value }))
  }

  function submit(event) {
    event.preventDefault()
    onSave({
      ...values,
      estimatedMinutes: Number(values.estimatedMinutes),
      actualMinutes: Number(values.actualMinutes),
      sprintId: values.sprintId || null,
      parentTaskId: values.parentTaskId || null,
      dueDate: values.dueDate || null,
    })
  }

  return (
    <form className="sprint-editor-card" onSubmit={submit}>
      <div className="sprint-editor-heading">
        <div>
          <p className="section-eyebrow">{task ? 'Update your plan' : 'Add to your backlog'}</p>
          <h3>{task ? 'Edit task' : 'Create a study task'}</h3>
        </div>
        <button aria-label="Close task editor" className="editor-close" onClick={onCancel} type="button">×</button>
      </div>
      <div className="sprint-form-grid">
        <label>Title<input autoFocus maxLength="180" onChange={(event) => update('title', event.target.value)} required value={values.title} /></label>
        <label>Subject<input maxLength="100" onChange={(event) => update('subject', event.target.value)} required value={values.subject} /></label>
        <label>Type<select onChange={(event) => update('itemType', event.target.value)} value={values.itemType}>{ITEM_TYPES.map((type) => <option key={type}>{type}</option>)}</select></label>
        <label>Priority<select onChange={(event) => update('priority', event.target.value)} value={values.priority}>{PRIORITIES.map((priority) => <option key={priority}>{priority}</option>)}</select></label>
        <label>Status<select onChange={(event) => update('status', event.target.value)} value={values.status}>{STATUSES.map((status) => <option key={status}>{status}</option>)}</select></label>
        <label>Due date<input onChange={(event) => update('dueDate', event.target.value)} type="date" value={values.dueDate} /></label>
        <label>Estimated minutes<input min="1" onChange={(event) => update('estimatedMinutes', event.target.value)} required type="number" value={values.estimatedMinutes} /></label>
        <label>Actual minutes<input min="0" onChange={(event) => update('actualMinutes', event.target.value)} type="number" value={values.actualMinutes} /></label>
        <label>Sprint<select onChange={(event) => update('sprintId', event.target.value)} value={values.sprintId}><option value="">Topic backlog</option>{sprints.filter((sprint) => sprint.status !== 'completed').map((sprint) => <option key={sprint._id} value={sprint._id}>{sprint.name}</option>)}</select></label>
        <label>Parent task<select onChange={(event) => update('parentTaskId', event.target.value)} value={values.parentTaskId}><option value="">No parent</option>{tasks.filter((item) => item._id !== task?._id && !item.parentTask).map((item) => <option key={item._id} value={item._id}>{item.title}</option>)}</select></label>
        <label className="sprint-form-wide">Description<textarea maxLength="3000" onChange={(event) => update('description', event.target.value)} rows="3" value={values.description} /></label>
        {values.status === 'Blocked' && (
          <label className="sprint-form-wide">Blocker explanation<textarea maxLength="1000" onChange={(event) => update('blockerExplanation', event.target.value)} rows="2" value={values.blockerExplanation} /></label>
        )}
        <label className="revision-checkbox"><input checked={values.needsRevision} onChange={(event) => update('needsRevision', event.target.checked)} type="checkbox" /> Flag for revision</label>
      </div>
      <div className="sprint-editor-actions">
        <button className="sprint-primary-button" disabled={saving} type="submit">{saving ? 'Saving…' : task ? 'Save changes' : 'Add task'}</button>
        <button className="sprint-quiet-button" onClick={onCancel} type="button">Cancel</button>
      </div>
    </form>
  )
}

function SprintEditor({ onSave, onCancel, sprint, saving }) {
  const [values, setValues] = useState(() => {
    const today = dateKey(new Date())
    const nextWeek = new Date()
    nextWeek.setDate(nextWeek.getDate() + 6)
    return {
      name: sprint?.name || '',
      objective: sprint?.objective || '',
      startDate: sprint?.startDate ? String(sprint.startDate).slice(0, 10) : today,
      endDate: sprint?.endDate ? String(sprint.endDate).slice(0, 10) : dateKey(nextWeek),
      status: sprint?.status || 'active',
    }
  })

  return (
    <form className="sprint-editor-card sprint-create-card" onSubmit={(event) => {
      event.preventDefault()
      onSave(values)
    }}>
      <div className="sprint-editor-heading">
        <div><p className="section-eyebrow">Plan your next iteration</p><h3>{sprint ? 'Edit sprint' : 'Create a sprint'}</h3></div>
        <button aria-label="Close sprint editor" className="editor-close" onClick={onCancel} type="button">×</button>
      </div>
      <div className="sprint-form-grid">
        <label>Sprint name<input maxLength="100" onChange={(event) => setValues((current) => ({ ...current, name: event.target.value }))} required value={values.name} /></label>
        <label>Status<select onChange={(event) => setValues((current) => ({ ...current, status: event.target.value }))} value={values.status}><option value="upcoming">Upcoming</option><option value="active">Active</option><option value="completed">Completed</option></select></label>
        <label>Start date<input onChange={(event) => setValues((current) => ({ ...current, startDate: event.target.value }))} required type="date" value={values.startDate} /></label>
        <label>End date<input onChange={(event) => setValues((current) => ({ ...current, endDate: event.target.value }))} required type="date" value={values.endDate} /></label>
        <label className="sprint-form-wide">Objective<textarea maxLength="1000" onChange={(event) => setValues((current) => ({ ...current, objective: event.target.value }))} rows="2" value={values.objective} /></label>
      </div>
      <div className="sprint-editor-actions"><button className="sprint-primary-button" disabled={saving} type="submit">{saving ? 'Saving…' : 'Save sprint'}</button><button className="sprint-quiet-button" onClick={onCancel} type="button">Cancel</button></div>
    </form>
  )
}

function SprintCalendar({ tasks, sprints, sessions = [], onStartFocus }) {
  const [month, setMonth] = useState(() => new Date(new Date().getFullYear(), new Date().getMonth(), 1))
  const [selectedDate, setSelectedDate] = useState(() => dateKey(new Date()))
  const offset = (month.getDay() + 6) % 7
  const days = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate()
  const cells = [...Array(offset).fill(null), ...Array.from({ length: days }, (_, index) => index + 1)]
  const tasksOnDate = tasks.filter((task) => task.dueDate && String(task.dueDate).slice(0, 10) === selectedDate)
  const sessionsOnDate = sessions.filter((session) => String(session.date).slice(0, 10) === selectedDate)
  const sprintsOnDate = sprints.filter((sprint) =>
    String(sprint.startDate).slice(0, 10) <= selectedDate &&
    String(sprint.endDate).slice(0, 10) >= selectedDate,
  )

  function changeMonth(amount) {
    const next = new Date(month.getFullYear(), month.getMonth() + amount, 1)
    setMonth(next)
    setSelectedDate(dateKey(next))
  }

  return (
    <div className="sprint-calendar-layout">
      <section className="sprint-calendar-card">
        <div className="sprint-calendar-toolbar">
          <div><p className="section-eyebrow">Sprint calendar</p><h3>{new Intl.DateTimeFormat(undefined, { month: 'long', year: 'numeric' }).format(month)}</h3></div>
          <div><button aria-label="Previous month" onClick={() => changeMonth(-1)} type="button">‹</button><button aria-label="Next month" onClick={() => changeMonth(1)} type="button">›</button></div>
        </div>
        <div className="sprint-calendar-grid">
          {DAY_LABELS.map((day) => <span className="sprint-calendar-weekday" key={day}>{day}</span>)}
          {cells.map((day, index) => {
            if (!day) return <span aria-hidden="true" className="sprint-calendar-empty" key={`empty-${index}`} />
            const key = dateKey(new Date(month.getFullYear(), month.getMonth(), day))
            const count = tasks.filter((task) => task.dueDate && String(task.dueDate).slice(0, 10) === key).length +
              sessions.filter((session) => String(session.date).slice(0, 10) === key).length
            return <button aria-pressed={selectedDate === key} className={selectedDate === key ? 'selected' : ''} key={key} onClick={() => setSelectedDate(key)} type="button"><span>{day}</span>{count > 0 && <i>{count}</i>}</button>
          })}
        </div>
      </section>
      <aside className="sprint-calendar-agenda">
        <p className="section-eyebrow">{dateLabel(selectedDate)}</p>
        <h3>Agenda</h3>
        {sprintsOnDate.map((sprint) => <p className="calendar-sprint-entry" key={sprint._id}>{sprint.name} <span>Sprint</span></p>)}
        {sessionsOnDate.map((session) => <p className="calendar-sprint-entry" key={session._id}>{session.subject}<span>Study session · {session.duration} min</span></p>)}
        {tasksOnDate.length === 0 && sessionsOnDate.length === 0 && sprintsOnDate.length === 0 && <p className="sprint-empty-copy">No deadlines or sprints on this day.</p>}
        {tasksOnDate.map((task) => <div className="calendar-task-entry" key={task._id}><strong>{task.title}</strong><span>{task.subject} · {task.priority}</span><button onClick={() => onStartFocus(task)} type="button">Focus</button></div>)}
      </aside>
    </div>
  )
}

function SprintWorkspace({
  mode,
  tasks,
  sprints,
  sessions,
  loading,
  onCreateTask,
  onUpdateTask,
  onDeleteTask,
  onCreateSprint,
  onUpdateSprint,
  onDeleteSprint,
  onCarryOver,
  onStartFocus,
  onEditSession,
  onDeleteSession,
}) {
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('all')
  const [priorityFilter, setPriorityFilter] = useState('all')
  const [sortBy, setSortBy] = useState('dueDate')
  const [viewMode, setViewMode] = useState(mode === 'all-tasks' ? 'list' : 'cards')
  const [showTaskEditor, setShowTaskEditor] = useState(false)
  const [editingTask, setEditingTask] = useState(null)
  const [editingSprint, setEditingSprint] = useState(null)
  const [showSprintEditor, setShowSprintEditor] = useState(false)
  const [saving, setSaving] = useState(false)
  const [pageError, setPageError] = useState('')
  const [draggedTaskId, setDraggedTaskId] = useState('')
  const [carryTarget, setCarryTarget] = useState({})
  const activeSprint = sprints.find((sprint) => sprint.status === 'active')
  const titles = {
    'topic-backlog': ['Topic Backlog', 'Capture learning work before it enters a sprint.'],
    'active-sprint': ['Active Sprint', activeSprint?.objective || 'Keep this week’s study work focused and achievable.'],
    'all-tasks': ['All Tasks', 'Review and prioritize every study task in one place.'],
    kanban: ['Kanban Board', 'Move work through clear stages from planning to done.'],
    'sprint-calendar': ['Sprint Calendar', 'See upcoming deadlines and sprint windows.'],
    'sprint-history': ['Sprint History', 'Review completed work, carry-overs, and retrospectives.'],
    'my-schedule': ['My Schedule', 'Organize study deadlines and sprint milestones.'],
  }
  const [title, subtitle] = titles[mode] || titles['all-tasks']
  const visibleTasks = useMemo(() => {
    const query = search.trim().toLowerCase()
    let list = tasks
    if (mode === 'topic-backlog') list = list.filter((task) => !task.sprint)
    if (mode === 'active-sprint') list = activeSprint
      ? list.filter((task) => task.sprint === activeSprint._id)
      : []
    if (mode === 'sprint-history') list = list.filter((task) => task.status === 'Done')
    return sortTasks(list.filter((task) => {
      const matchesSearch = !query ||
        task.title.toLowerCase().includes(query) ||
        task.subject.toLowerCase().includes(query) ||
        task.description.toLowerCase().includes(query)
      return matchesSearch &&
        (statusFilter === 'all' || task.status === statusFilter) &&
        (priorityFilter === 'all' || task.priority === priorityFilter)
    }), sortBy)
  }, [tasks, mode, activeSprint, search, statusFilter, priorityFilter, sortBy])
  const activeTasks = activeSprint
    ? tasks.filter((task) => task.sprint === activeSprint._id)
    : []
  const activeDone = activeTasks.filter((task) => task.status === 'Done').length
  const completion = activeTasks.length ? Math.round((activeDone / activeTasks.length) * 100) : 0
  const showSprints = mode === 'sprint-history'
  const showCalendar = ['sprint-calendar', 'my-schedule'].includes(mode)
  const showBoard = mode === 'kanban'
  const visibleSprints = sprints
    .filter((sprint) => mode !== 'sprint-history' || sprint.status === 'completed')
    .sort((first, second) => String(second.startDate).localeCompare(String(first.startDate)))

  async function saveTask(values) {
    setSaving(true)
    setPageError('')
    try {
      if (editingTask) await onUpdateTask(editingTask._id, values)
      else await onCreateTask(values)
      setShowTaskEditor(false)
      setEditingTask(null)
    } catch (error) {
      setPageError(error.message || 'Could not save this task.')
    } finally {
      setSaving(false)
    }
  }

  async function saveSprint(values) {
    setSaving(true)
    setPageError('')
    try {
      if (editingSprint) await onUpdateSprint(editingSprint._id, values)
      else await onCreateSprint(values)
      setShowSprintEditor(false)
      setEditingSprint(null)
    } catch (error) {
      setPageError(error.message || 'Could not save this sprint.')
    } finally {
      setSaving(false)
    }
  }

  async function changeTaskStatus(taskId, status) {
    try {
      await onUpdateTask(taskId, { status })
    } catch (error) {
      setPageError(error.message || 'Could not update task status.')
    }
  }

  async function changeSprint(sprintId, changes) {
    try {
      await onUpdateSprint(sprintId, changes)
      setPageError('')
    } catch (error) {
      setPageError(error.message || 'Could not update this sprint.')
    }
  }

  async function removeTask(task) {
    if (!window.confirm(`Delete “${task.title}”?`)) return
    try {
      await onDeleteTask(task._id)
    } catch (error) {
      setPageError(error.message || 'Could not delete this task.')
    }
  }

  async function moveSprintTasks(sprint) {
    const target = carryTarget[sprint._id]
    if (!target) {
      setPageError('Choose a destination sprint for unfinished tasks.')
      return
    }
    try {
      const result = await onCarryOver(sprint._id, target)
      setPageError(`${result.data.movedCount} unfinished task${result.data.movedCount === 1 ? '' : 's'} carried over.`)
    } catch (error) {
      setPageError(error.message || 'Could not carry over unfinished tasks.')
    }
  }

  function taskCard(task) {
    return (
      <TaskCard
        key={task._id}
        onDeleteTask={removeTask}
        onEdit={(item) => {
          setEditingTask(item)
          setShowTaskEditor(true)
        }}
        onStartFocus={onStartFocus}
        onUpdateTask={changeTaskStatus}
        sprints={sprints}
        subtasks={tasks.filter((item) => item.parentTask === task._id)}
        task={task}
      />
    )
  }

  return (
    <section className="sprint-workspace">
      <div className="sprint-page-heading">
        <div><p className="section-eyebrow">Plan · Focus · Reflect</p><h1>{title}</h1><p>{subtitle}</p></div>
        <div className="sprint-page-actions">
          <button className="sprint-quiet-button" onClick={() => {
            setEditingSprint(null)
            setShowSprintEditor((current) => !current)
          }} type="button">+ New sprint</button>
          <button className="sprint-primary-button" onClick={() => {
            setEditingTask(null)
            setShowTaskEditor((current) => !current)
          }} type="button">+ Add task</button>
        </div>
      </div>

      {pageError && <p className="sprint-feedback" role="status">{pageError}</p>}
      {showTaskEditor && (
        <TaskEditor
          onCancel={() => {
            setShowTaskEditor(false)
            setEditingTask(null)
          }}
          onSave={saveTask}
          saving={saving}
          sprints={sprints}
          task={editingTask}
          tasks={tasks}
          defaultSprintId={mode === 'active-sprint' ? activeSprint?._id : ''}
        />
      )}
      {showSprintEditor && (
        <SprintEditor
          onCancel={() => {
            setShowSprintEditor(false)
            setEditingSprint(null)
          }}
          onSave={saveSprint}
          saving={saving}
          sprint={editingSprint}
        />
      )}

      {loading ? (
        <div aria-live="polite" className="dashboard-loading"><span className="loading-spinner" /><p>Loading sprint workspace…</p></div>
      ) : (
        <>
          {mode === 'active-sprint' && (
            <div className="sprint-metric-strip">
              <article><span>Tasks completed</span><strong>{activeDone}<small> / {activeTasks.length}</small></strong></article>
              <article><span>Sprint progress</span><strong>{completion}%</strong><div className="sprint-progress-track"><i style={{ width: `${completion}%` }} /></div></article>
              <article><span>Workload remaining</span><strong>{activeTasks.filter((task) => task.status !== 'Done').reduce((sum, task) => sum + task.estimatedMinutes, 0)}<small> min est.</small></strong></article>
            </div>
          )}

          {showCalendar ? (
            <>
              <SprintCalendar onStartFocus={onStartFocus} sessions={sessions} sprints={sprints} tasks={tasks} />
              {mode === 'my-schedule' && (
                <SessionsPage
                  onDelete={onDeleteSession}
                  onEdit={onEditSession}
                  sessions={sessions}
                />
              )}
            </>
          ) : showSprints ? (
            <div className="sprint-list">
              {visibleSprints.map((sprint) => {
                  const sprintTasks = tasks.filter((task) => taskBelongsToSprint(task, sprint._id))
                  const done = sprintTasks.filter((task) => task.status === 'Done').length
                  const finished = sprint.status === 'completed'
                  return (
                    <article className={`sprint-summary-card sprint-${sprint.status}`} key={sprint._id}>
                      <div className="sprint-summary-heading">
                        <div><span className={`sprint-status-pill sprint-status-${sprint.status}`}>{sprint.status}</span><h2>{sprint.name}</h2><p>{sprintRange(sprint)}</p></div>
                        <button className="sprint-quiet-button" onClick={() => {
                          setEditingSprint(sprint)
                          setShowSprintEditor(true)
                        }} type="button">Edit sprint</button>
                      </div>
                      {sprint.objective && <p className="sprint-objective">{sprint.objective}</p>}
                      <div className="sprint-summary-stats"><span>{done}/{sprintTasks.length} tasks complete</span><span>{sprintTasks.reduce((sum, task) => sum + task.estimatedMinutes, 0)} estimated minutes</span></div>
                      <div className="sprint-progress-track"><i style={{ width: `${sprintTasks.length ? Math.round(done / sprintTasks.length * 100) : 0}%` }} /></div>
                      {!finished && (
                        <div className="sprint-summary-actions">
                          <select aria-label={`Carry-over destination for ${sprint.name}`} onChange={(event) => setCarryTarget((current) => ({ ...current, [sprint._id]: event.target.value }))} value={carryTarget[sprint._id] || ''}>
                            <option value="">Carry unfinished tasks to…</option>
                            {sprints.filter((target) => target._id !== sprint._id && target.status !== 'completed').map((target) => <option key={target._id} value={target._id}>{target.name}</option>)}
                          </select>
                          <button className="sprint-quiet-button" onClick={() => moveSprintTasks(sprint)} type="button">Carry over</button>
                          <button className="sprint-primary-button" onClick={() => changeSprint(sprint._id, { status: 'completed' })} type="button">Complete sprint</button>
                          {sprintTasks.length === 0 && (
                            <button className="sprint-quiet-button" onClick={async () => {
                              if (!window.confirm(`Delete “${sprint.name}”?`)) return
                              try {
                                await onDeleteSprint(sprint._id)
                              } catch (error) {
                                setPageError(error.message || 'Could not delete this sprint.')
                              }
                            }} type="button">Delete</button>
                          )}
                        </div>
                      )}
                      {finished && (
                        <div className="sprint-retro-grid">
                          {[['worked', 'What worked'], ['didNotWork', 'What didn’t'], ['improve', 'Improve next time']].map(([key, label]) => (
                            <label key={key}>{label}<textarea defaultValue={sprint.retrospective?.[key] || ''} onBlur={(event) => {
                              if (event.target.value !== (sprint.retrospective?.[key] || '')) {
                                changeSprint(sprint._id, { retrospective: { ...sprint.retrospective, [key]: event.target.value } })
                              }
                            }} rows="3" /></label>
                          ))}
                        </div>
                      )}
                    </article>
                  )
                })}
              {visibleSprints.length === 0 && <div className="sprint-empty-state"><h3>{mode === 'sprint-history' && sprints.length ? 'No completed sprints yet' : 'No sprints yet'}</h3><p>{mode === 'sprint-history' && sprints.length ? 'Completed sprints and retrospectives will be saved here.' : 'Create a sprint to give your study work a clear timeframe and objective.'}</p>{mode !== 'sprint-history' && <button className="sprint-primary-button" onClick={() => setShowSprintEditor(true)} type="button">Create sprint</button>}</div>}
            </div>
          ) : showBoard ? (
            <div aria-label="Kanban board" className="sprint-kanban-board">
              {STATUSES.map((status) => (
                <section
                  aria-label={`${status} tasks`}
                  className={`kanban-column kanban-${status.toLowerCase().replaceAll(' ', '-')}`}
                  key={status}
                  onDragOver={(event) => event.preventDefault()}
                  onDrop={(event) => {
                    event.preventDefault()
                    const taskId = event.dataTransfer.getData('text/plain') || draggedTaskId
                    if (taskId) changeTaskStatus(taskId, status)
                    setDraggedTaskId('')
                  }}
                >
                  <header><span className="kanban-status-dot" /><h2>{status}</h2><span>{visibleTasks.filter((task) => task.status === status).length}</span></header>
                  <div className="kanban-column-content">{visibleTasks.filter((task) => task.status === status).map((task) => <div key={task._id} onDragStart={() => setDraggedTaskId(task._id)}>{taskCard(task)}</div>)}</div>
                </section>
              ))}
            </div>
          ) : (
            <>
              {activeSprint && mode === 'active-sprint' && (
                <article className="active-sprint-banner">
                  <div><p className="section-eyebrow">Sprint window</p><h2>{activeSprint.name}</h2><p>{sprintRange(activeSprint)}{activeSprint.objective ? ` · ${activeSprint.objective}` : ''}</p></div>
                  <div className="active-sprint-actions">
                    <select aria-label="Carry unfinished tasks to sprint" onChange={(event) => setCarryTarget((current) => ({ ...current, [activeSprint._id]: event.target.value }))} value={carryTarget[activeSprint._id] || ''}>
                      <option value="">Carry unfinished tasks to…</option>
                      {sprints.filter((target) => target._id !== activeSprint._id && target.status !== 'completed').map((target) => <option key={target._id} value={target._id}>{target.name}</option>)}
                    </select>
                    <button className="sprint-quiet-button" onClick={() => moveSprintTasks(activeSprint)} type="button">Carry over</button>
                    <button className="sprint-quiet-button" onClick={() => {
                      setEditingSprint(activeSprint)
                      setShowSprintEditor(true)
                    }} type="button">Sprint settings</button>
                    <button className="sprint-primary-button" onClick={() => changeSprint(activeSprint._id, { status: 'completed' })} type="button">Complete sprint</button>
                  </div>
                </article>
              )}
              {mode === 'active-sprint' && !activeSprint && (
                <div className="sprint-empty-state"><h3>No active sprint</h3><p>Create a sprint and mark it active to organize this week’s work.</p><button className="sprint-primary-button" onClick={() => setShowSprintEditor(true)} type="button">Create sprint</button></div>
              )}
              <div className="sprint-task-toolbar">
                <label className="sprint-search">Search tasks<input onChange={(event) => setSearch(event.target.value)} placeholder="Search title, subject, or description" type="search" value={search} /></label>
                <label>Status<select onChange={(event) => setStatusFilter(event.target.value)} value={statusFilter}><option value="all">All statuses</option>{STATUSES.map((status) => <option key={status}>{status}</option>)}</select></label>
                <label>Priority<select onChange={(event) => setPriorityFilter(event.target.value)} value={priorityFilter}><option value="all">All priorities</option>{PRIORITIES.map((priority) => <option key={priority}>{priority}</option>)}</select></label>
                <label>Sort<select onChange={(event) => setSortBy(event.target.value)} value={sortBy}><option value="dueDate">Due date</option><option value="priority">Priority</option><option value="subject">Subject</option><option value="effort">Effort</option></select></label>
                <div aria-label="Task layout" className="sprint-view-toggle">
                  <button aria-pressed={viewMode === 'list'} onClick={() => setViewMode('list')} type="button">List</button>
                  <button aria-pressed={viewMode === 'cards'} onClick={() => setViewMode('cards')} type="button">Cards</button>
                </div>
              </div>
              {visibleTasks.length > 0 ? (
                viewMode === 'list' ? (
                  <div className="sprint-task-table-wrap">
                    <table className="sprint-task-table">
                      <thead><tr><th>Task</th><th>Priority</th><th>Status</th><th>Due</th><th>Effort</th><th>Actions</th></tr></thead>
                      <tbody>
                        {visibleTasks.map((task) => {
                          const deleteBlockReason = taskDeleteBlockReason(
                            task,
                            tasks.some((item) => item.parentTask === task._id),
                          )
                          return (
                            <tr key={task._id}>
                              <td><strong>{task.title}</strong><span>{task.subject}{task.parentTask ? ' · Subtask' : ''}</span></td>
                              <td><span className={`task-priority priority-${task.priority.toLowerCase()}`}><i />{task.priority}</span></td>
                              <td><select aria-label={`Status for ${task.title}`} onChange={(event) => changeTaskStatus(task._id, event.target.value)} value={task.status}>{STATUSES.map((status) => <option key={status}>{status}</option>)}</select></td>
                              <td className={taskDueState(task) ? 'task-overdue-label' : ''}>{taskDueState(task) || dateLabel(task.dueDate)}</td>
                              <td>{(task.actualMinutes || 0) + (task.focusMinutes || 0)} / {task.estimatedMinutes} min</td>
                              <td className="task-table-actions">
                                <button onClick={() => onStartFocus(task)} type="button">Focus</button>
                                <button onClick={() => {
                                  setEditingTask(task)
                                  setShowTaskEditor(true)
                                }} type="button">Edit</button>
                                <button
                                  aria-label={`Delete ${task.title}${deleteBlockReason ? ` unavailable: ${deleteBlockReason}` : ''}`}
                                  disabled={Boolean(deleteBlockReason)}
                                  onClick={() => removeTask(task)}
                                  title={deleteBlockReason || undefined}
                                  type="button"
                                >Delete</button>
                              </td>
                            </tr>
                          )
                        })}
                      </tbody>
                    </table>
                  </div>
                ) : <div className="sprint-task-grid">{visibleTasks.map(taskCard)}</div>
              ) : (
                <div className="sprint-empty-state"><h3>{mode === 'topic-backlog' ? 'Your backlog is clear' : 'No tasks match these filters'}</h3><p>Add a topic, assignment, or practice set to plan your next study sprint.</p><button className="sprint-primary-button" onClick={() => setShowTaskEditor(true)} type="button">+ Add a study task</button></div>
              )}
              {mode === 'active-sprint' && sprints.some((sprint) => sprint.status === 'upcoming') && (
                <section className="planned-sprints">
                  <div className="overview-panel-heading"><div><p className="section-eyebrow">On deck</p><h2>Upcoming sprints</h2></div></div>
                  {sprints.filter((sprint) => sprint.status === 'upcoming').map((sprint) => (
                    <div className="planned-sprint-row" key={sprint._id}>
                      <div><strong>{sprint.name}</strong><span>{sprintRange(sprint)}</span></div>
                      <button className="sprint-quiet-button" onClick={() => changeSprint(sprint._id, { status: 'active' })} type="button">Start sprint</button>
                      <button className="sprint-quiet-button" onClick={() => {
                        setEditingSprint(sprint)
                        setShowSprintEditor(true)
                      }} type="button">Edit</button>
                      {tasks.every((task) => !taskBelongsToSprint(task, sprint._id)) && (
                        <button className="sprint-quiet-button" onClick={async () => {
                          if (!window.confirm(`Delete “${sprint.name}”?`)) return
                          try {
                            await onDeleteSprint(sprint._id)
                          } catch (error) {
                            setPageError(error.message || 'Could not delete this sprint.')
                          }
                        }} type="button">Delete</button>
                      )}
                    </div>
                  ))}
                </section>
              )}
            </>
          )}
        </>
      )}
    </section>
  )
}

export default SprintWorkspace
