import { useCallback, useEffect, useRef, useState } from 'react'
import DashboardSidebar from './components/DashboardSidebar'
import DashboardHeader from './components/DashboardHeader'
import Analytics from './components/Analytics'
import StudyGoalsDashboard from './components/StudyGoalsDashboard.jsx'
import SessionForm from './components/SessionForm'
import SessionsPage from './components/SessionsPage'
import CalendarPage from './components/CalendarPage'
import FriendsPage from './components/FriendsPage'
import StudyGroupsPage from './components/StudyGroupsPage'
import SprintWorkspace from './components/SprintWorkspace.jsx'
import OverviewDashboard from './components/OverviewDashboard.jsx'
import SprintAnalytics from './components/SprintAnalytics.jsx'
import AchievementsPage from './components/AchievementsPage.jsx'
import LeaderboardPage from './components/LeaderboardPage.jsx'
import SettingsPage from './components/SettingsPage.jsx'
import PomodoroTimer from './components/PomodoroTimer.jsx'
import LoginPage from './components/LoginPage'
import SignupPage from './components/SignupPage'
import { useAuth } from './context/authContext.js'
import {
  createSession,
  deleteSession,
  getSessions,
  updateSession,
} from './services/sessionsApi'
import {
  getProductivity,
  recordPomodoroCompletion,
  updateDailyGoal,
  updateLeaderboardPreference,
} from './services/productivityApi.js'
import {
  carryOverSprintTasks,
  createSprint,
  createTask,
  deleteSprint,
  deleteTask,
  getSprints,
  getTasks,
  updateSprint,
  updateTask,
} from './services/sprintsApi.js'
import {
  DEFAULT_DAILY_GOAL_MINUTES,
  getLocalDateKey,
} from './services/productivityMetrics.js'
import './App.css'

function App() {
  const { user, status, authError, signIn, signUp, signOut, retryAuthentication } =
    useAuth()
  const [authPage, setAuthPage] = useState('login')

  if (status === 'checking') {
    return (
      <main aria-live="polite" className="auth-state">
        <span className="loading-spinner" />
        <p>Checking your secure sign-in…</p>
      </main>
    )
  }

  if (status === 'error') {
    return (
      <main className="auth-state auth-state-error">
        <h1>We couldn’t connect</h1>
        <p>{authError}</p>
        <button className="auth-submit" onClick={retryAuthentication} type="button">
          Try again
        </button>
      </main>
    )
  }

  if (!user || status !== 'authenticated') {
    return authPage === 'signup' ? (
      <SignupPage
        onSignup={signUp}
        onSwitchToLogin={() => setAuthPage('login')}
      />
    ) : (
      <LoginPage
        onLogin={signIn}
        onSwitchToSignup={() => setAuthPage('signup')}
      />
    )
  }

  return (
    <AuthenticatedDashboard
      key={user.id}
      authError={authError}
      onLogout={signOut}
      user={user}
    />
  )
}

function getSavedTheme() {
  try {
    return window.localStorage.getItem('study-sprint-theme') === 'dark'
      ? 'dark'
      : 'light'
  } catch (error) {
    console.error('Could not read the saved theme setting.', error)
    return 'light'
  }
}

function AuthenticatedDashboard({ user, onLogout, authError }) {
  const [sessions, setSessions] = useState([])
  const [pomodoroSessions, setPomodoroSessions] = useState([])
  const [dailyGoalMinutes, setDailyGoalMinutes] = useState(
    DEFAULT_DAILY_GOAL_MINUTES,
  )
  const [dailyGoalHistory, setDailyGoalHistory] = useState([])
  const [tasks, setTasks] = useState([])
  const [sprints, setSprints] = useState([])
  const [isWorkspaceLoading, setIsWorkspaceLoading] = useState(true)
  const [shareLeaderboard, setShareLeaderboard] = useState(false)
  const [selectedFocusTask, setSelectedFocusTask] = useState(null)
  const [theme, setTheme] = useState(getSavedTheme)
  const [isFormVisible, setIsFormVisible] = useState(false)
  const [sessionBeingEdited, setSessionBeingEdited] = useState(null)
  const [activePage, setActivePage] = useState('overview')
  const [newSessionDate, setNewSessionDate] = useState('')
  const [isLoading, setIsLoading] = useState(true)
  const [isProductivityLoading, setIsProductivityLoading] = useState(true)
  const [isSaving, setIsSaving] = useState(false)
  const [errorMessage, setErrorMessage] = useState('')
  const saveInProgress = useRef(false)

  useEffect(() => {
    async function loadSessions() {
      try {
        const result = await getSessions()

        if (!Array.isArray(result.data)) {
          throw new Error('The server returned an invalid sessions response.')
        }

        setSessions(result.data)
      } catch (error) {
        setErrorMessage(error.message || 'Could not load study sessions.')
      } finally {
        setIsLoading(false)
      }
    }

    loadSessions()
  }, [])

  useEffect(() => {
    let active = true
    async function loadProductivity() {
      try {
        const result = await getProductivity()
        const data = result?.data
        if (
          !Number.isInteger(data?.dailyGoalMinutes) ||
          !Array.isArray(data.dailyGoalHistory) ||
          !Array.isArray(data.pomodoroSessions)
        ) {
          throw new Error('The server returned invalid productivity data.')
        }
        if (!active) return
        setDailyGoalMinutes(data.dailyGoalMinutes)
        setDailyGoalHistory(data.dailyGoalHistory)
        setPomodoroSessions(data.pomodoroSessions)
        setShareLeaderboard(Boolean(data.shareLeaderboard))
      } catch (error) {
        if (active) {
          setErrorMessage(error.message || 'Could not load productivity data.')
        }
      } finally {
        if (active) setIsProductivityLoading(false)
      }
    }

    loadProductivity()
    return () => {
      active = false
    }
  }, [])

  useEffect(() => {
    let active = true
    async function loadSprintWorkspace() {
      try {
        const [taskResult, sprintResult] = await Promise.all([getTasks(), getSprints()])
        if (!Array.isArray(taskResult.data) || !Array.isArray(sprintResult.data)) {
          throw new Error('The server returned invalid sprint workspace data.')
        }
        if (!active) return
        setTasks(taskResult.data)
        setSprints(sprintResult.data)
      } catch (error) {
        if (active) setErrorMessage(error.message || 'Could not load your sprint workspace.')
      } finally {
        if (active) setIsWorkspaceLoading(false)
      }
    }
    loadSprintWorkspace()
    return () => { active = false }
  }, [])

  useEffect(() => {
    document.documentElement.dataset.theme = theme
  }, [theme])

  const handleDailyGoalChange = useCallback(async (goalMinutes) => {
    const result = await updateDailyGoal(goalMinutes, getLocalDateKey(new Date()))
    setDailyGoalMinutes(result.data.dailyGoalMinutes)
    setDailyGoalHistory(result.data.dailyGoalHistory)
  }, [])

  const handlePomodoroComplete = useCallback(async (completion) => {
    const result = await recordPomodoroCompletion({
      sessionId: completion.sessionId,
      studyDate: completion.studyDate,
      durationMinutes: completion.durationMinutes,
      startedAt: completion.startedAt,
      taskId: completion.taskId || null,
    })
    setPomodoroSessions((current) =>
      current.some((session) => session.sessionId === result.data.completion.sessionId)
        ? current
        : [result.data.completion, ...current],
    )
    return result.data.completion
  }, [])

  async function handleTaskCreate(task) {
    const result = await createTask(task)
    setTasks((current) => [result.data, ...current])
    return result
  }

  async function handleTaskUpdate(taskId, changes) {
    const result = await updateTask(taskId, changes)
    setTasks((current) => current.map((task) => task._id === taskId
      ? { ...result.data, focusMinutes: task.focusMinutes || 0 }
      : task))
    return result
  }

  async function handleTaskDelete(taskId) {
    const result = await deleteTask(taskId)
    setTasks((current) => current.filter((task) => task._id !== taskId))
    return result
  }

  async function handleSprintCreate(sprint) {
    const result = await createSprint(sprint)
    if (sprint.status === 'active') {
      setSprints((current) => [
        ...current.map((item) => item.status === 'active' ? { ...item, status: 'upcoming' } : item),
        result.data,
      ])
    } else {
      setSprints((current) => [result.data, ...current])
    }
    return result
  }

  async function handleSprintUpdate(sprintId, changes) {
    const result = await updateSprint(sprintId, changes)
    setSprints((current) => current.map((sprint) =>
      sprint._id === sprintId ? result.data : changes.status === 'active'
        ? { ...sprint, status: 'upcoming' }
        : sprint,
    ))
    return result
  }

  async function handleSprintDelete(sprintId) {
    const result = await deleteSprint(sprintId)
    setSprints((current) => current.filter((sprint) => sprint._id !== sprintId))
    return result
  }

  async function handleSprintCarryOver(sprintId, targetSprintId) {
    const result = await carryOverSprintTasks(sprintId, targetSprintId)
    const changedAt = new Date().toISOString()
    setTasks((current) => current.map((task) => task.sprint === sprintId && task.status !== 'Done'
      ? {
          ...task,
          sprint: targetSprintId,
          sprintHistory: [
            ...(task.sprintHistory || []),
            {
              fromSprint: sprintId,
              toSprint: targetSprintId,
              changedAt,
              reason: 'carried-over',
            },
          ],
        }
      : task))
    return result
  }

  async function handleLeaderboardPreferenceChange(share) {
    setErrorMessage('')
    try {
      const result = await updateLeaderboardPreference(share)
      setShareLeaderboard(result.data.shareLeaderboard)
    } catch (error) {
      setErrorMessage(error.message || 'Could not update leaderboard settings.')
    }
  }

  function handleThemeChange(nextTheme) {
    setTheme(nextTheme)
    try {
      window.localStorage.setItem('study-sprint-theme', nextTheme)
      setErrorMessage('')
    } catch (error) {
      setErrorMessage(error.message || 'Could not save the appearance setting.')
    }
  }

  function handleStartFocus(task) {
    setSelectedFocusTask(task)
    if (task) setActivePage('pomodoro')
  }

  function handleAddSession(date = '') {
    setSessionBeingEdited(null)
    setNewSessionDate(date)
    setErrorMessage('')
    setIsFormVisible(true)
  }

  async function handleSaveSession(sessionDetails) {
    if (saveInProgress.current) {
      return
    }

    saveInProgress.current = true
    setIsSaving(true)
    setErrorMessage('')

    try {
      if (sessionBeingEdited) {
        const result = await updateSession(
          sessionBeingEdited._id,
          sessionDetails,
        )

        setSessions((currentSessions) =>
          currentSessions.map((session) =>
            session._id === sessionBeingEdited._id ? result.data : session,
          ),
        )
      } else {
        const result = await createSession(sessionDetails)

        setSessions((currentSessions) =>
          [...currentSessions, result.data].sort(
            (first, second) =>
              new Date(second.date).getTime() - new Date(first.date).getTime(),
          ),
        )
      }

      setSessionBeingEdited(null)
      setNewSessionDate('')
      setIsFormVisible(false)
    } catch (error) {
      setErrorMessage(error.message || 'Could not save the study session.')
    } finally {
      saveInProgress.current = false
      setIsSaving(false)
    }
  }

  function handleEditSession(session) {
    setSessionBeingEdited(session)
    setErrorMessage('')
    setIsFormVisible(true)
  }

  async function handleDeleteSession(sessionId) {
    if (!window.confirm('Are you sure you want to delete this study session?')) {
      return
    }

    setErrorMessage('')

    try {
      await deleteSession(sessionId)

      setSessions((currentSessions) =>
        currentSessions.filter((session) => session._id !== sessionId),
      )
    } catch (error) {
      setErrorMessage(error.message || 'Could not delete the study session.')
    }
  }

  const analyticsSessions = [
    ...sessions,
    ...pomodoroSessions.map((session) => ({
      _id: `pomodoro-${session.sessionId}`,
      subject: tasks.find((task) => task._id === session.taskId)?.subject || 'Pomodoro focus',
      taskTitle: tasks.find((task) => task._id === session.taskId)?.title || '',
      goal: 'Completed focus period',
      date: `${session.studyDate}T00:00:00.000Z`,
      duration: session.durationMinutes,
      status: 'Completed',
    })),
  ]
  const studyGoalsDashboard = (
    <StudyGoalsDashboard
      dailyGoalHistory={dailyGoalHistory}
      dailyGoalMinutes={dailyGoalMinutes}
      onDailyGoalChange={handleDailyGoalChange}
      onFocusComplete={handlePomodoroComplete}
      pomodoroSessions={pomodoroSessions}
      sessions={sessions}
      userId={user.id}
      focusTask={selectedFocusTask}
    />
  )
  const sprintWorkspaceProps = {
    tasks,
    sprints,
    sessions,
    loading: isWorkspaceLoading,
    onCreateTask: handleTaskCreate,
    onUpdateTask: handleTaskUpdate,
    onDeleteTask: handleTaskDelete,
    onCreateSprint: handleSprintCreate,
    onUpdateSprint: handleSprintUpdate,
    onDeleteSprint: handleSprintDelete,
    onCarryOver: handleSprintCarryOver,
    onStartFocus: handleStartFocus,
    onEditSession: handleEditSession,
    onDeleteSession: handleDeleteSession,
  }

  function handleCancelForm() {
    setSessionBeingEdited(null)
    setNewSessionDate('')
    setIsFormVisible(false)
  }

  const activePageTitle = {
    overview: 'Overview',
    'my-schedule': 'My Schedule',
    'topic-backlog': 'Topic Backlog',
    'active-sprint': 'Active Sprint',
    'all-tasks': 'All Tasks',
    kanban: 'Kanban Board',
    'sprint-calendar': 'Sprint Calendar',
    'sprint-history': 'Sprint History',
    goals: 'Study Goals',
    pomodoro: 'Pomodoro Timer',
    analytics: 'Analytics',
    achievements: 'Streaks & Achievements',
    friends: 'Friends',
    groups: 'Study Groups',
    leaderboard: 'Leaderboard',
    settings: 'Settings',
    sessions: 'Study Sessions',
  }[activePage] || 'Workspace'

  return (
    <div className="dashboard-layout">
      <DashboardSidebar activePage={activePage} onNavigate={setActivePage} />
      <main className="app" id="overview">
        <DashboardHeader
          onAddSession={handleAddSession}
          onLogout={onLogout}
          user={user}
          pageTitle={activePageTitle}
        />

        {authError && (
          <p className="error-message" role="alert">
            {authError}
          </p>
        )}
        {errorMessage && (
          <p className="error-message" role="alert">
            {errorMessage}
          </p>
        )}

        {isFormVisible && (
          <section aria-label="Study session editor" className="session-editor">
            <div className="editor-heading">
              <div>
                <p className="section-eyebrow">
                  {sessionBeingEdited ? 'Update your progress' : 'Make it count'}
                </p>
                <h2>{sessionBeingEdited ? 'Edit session' : 'Plan a study sprint'}</h2>
              </div>
              {isSaving && <span className="saving-indicator">Saving…</span>}
            </div>
            <SessionForm
              key={sessionBeingEdited?._id ?? `new-session-${newSessionDate}`}
              initialValues={
                sessionBeingEdited
                  ? {
                      ...sessionBeingEdited,
                      date: sessionBeingEdited.date.slice(0, 10),
                    }
                  : newSessionDate
                    ? { date: newSessionDate }
                    : null
              }
              onSave={handleSaveSession}
              onCancel={handleCancelForm}
            />
          </section>
        )}

        {isLoading || isProductivityLoading || isWorkspaceLoading ? (
          <div aria-live="polite" className="dashboard-loading">
            <span className="loading-spinner" />
            <p>Loading your study dashboard…</p>
          </div>
        ) : activePage === 'overview' ? (
          <OverviewDashboard
            dailyGoalHistory={dailyGoalHistory}
            dailyGoalMinutes={dailyGoalMinutes}
            onNavigate={setActivePage}
            onStartFocus={handleStartFocus}
            pomodoroSessions={pomodoroSessions}
            sessions={sessions}
            sprints={sprints}
            tasks={tasks}
            user={user}
          />
        ) : activePage === 'sessions' ? (
          <SessionsPage
            sessions={sessions}
            onEdit={handleEditSession}
            onDelete={handleDeleteSession}
          />
        ) : activePage === 'friends' ? (
          <FriendsPage />
        ) : activePage === 'groups' ? (
          <StudyGroupsPage currentUserId={user.id} />
        ) : activePage === 'goals' ? (
          studyGoalsDashboard
        ) : activePage === 'pomodoro' ? (
          <section className="dedicated-pomodoro-page">
            <div className="sprint-page-heading">
              <div><p className="section-eyebrow">Take one focused step</p><h1>Pomodoro Timer</h1><p>Completed focus blocks are added to your study analytics.</p></div>
              {selectedFocusTask && <button className="sprint-quiet-button" onClick={() => setSelectedFocusTask(null)} type="button">Clear task</button>}
            </div>
            <PomodoroTimer
              completedCount={pomodoroSessions.length}
              focusTask={selectedFocusTask}
              onFocusComplete={handlePomodoroComplete}
              userId={user.id}
            />
          </section>
        ) : activePage === 'analytics' ? (
          <div className="analytics-page">
            <div className="sprint-page-heading"><div><p className="section-eyebrow">Your learning patterns</p><h1>Analytics</h1><p>Study time, sprint delivery, and effort trends in one place.</p></div></div>
            <Analytics sessions={analyticsSessions} showWeeklyActivity />
            <SprintAnalytics sprints={sprints} tasks={tasks} />
          </div>
        ) : activePage === 'achievements' ? (
          <AchievementsPage
            dailyGoalHistory={dailyGoalHistory}
            dailyGoalMinutes={dailyGoalMinutes}
            pomodoroSessions={pomodoroSessions}
            sessions={sessions}
            tasks={tasks}
          />
        ) : activePage === 'leaderboard' ? (
          <LeaderboardPage shareLeaderboard={shareLeaderboard} />
        ) : activePage === 'settings' ? (
          <SettingsPage
            onLeaderboardChange={handleLeaderboardPreferenceChange}
            onThemeChange={handleThemeChange}
            shareLeaderboard={shareLeaderboard}
            theme={theme}
          />
        ) : activePage === 'topic-backlog' ||
          activePage === 'active-sprint' ||
          activePage === 'all-tasks' ||
          activePage === 'kanban' ||
          activePage === 'sprint-calendar' ||
          activePage === 'sprint-history' ||
          activePage === 'my-schedule' ? (
          <SprintWorkspace key={activePage} mode={activePage} {...sprintWorkspaceProps} />
        ) : (
          <CalendarPage
            sessions={sessions}
            onAddSession={handleAddSession}
            onEdit={handleEditSession}
            onDelete={handleDeleteSession}
          />
        )}
      </main>
    </div>
  )
}

export default App
