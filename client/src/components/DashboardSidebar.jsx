import { useState } from 'react'

const navigationSections = [
  {
    label: 'Main',
    items: [
      { label: 'Overview', page: 'overview', icon: 'grid' },
      { label: 'My Schedule', page: 'my-schedule', icon: 'calendar' },
    ],
  },
  {
    label: 'Sprint management',
    items: [
      { label: 'Topic Backlog', page: 'topic-backlog', icon: 'backlog' },
      { label: 'Active Sprint', page: 'active-sprint', icon: 'sprint' },
      { label: 'All Tasks', page: 'all-tasks', icon: 'tasks' },
      { label: 'Kanban Board', page: 'kanban', icon: 'board' },
      { label: 'Sprint Calendar', page: 'sprint-calendar', icon: 'calendar' },
      { label: 'Sprint History', page: 'sprint-history', icon: 'history' },
    ],
  },
  {
    label: 'Productivity',
    items: [
      { label: 'Study Goals', page: 'goals', icon: 'target' },
      { label: 'Pomodoro Timer', page: 'pomodoro', icon: 'timer' },
      { label: 'Analytics', page: 'analytics', icon: 'chart' },
      { label: 'Streaks & Achievements', page: 'achievements', icon: 'trophy' },
    ],
  },
  {
    label: 'Social',
    items: [
      { label: 'Friends', page: 'friends', icon: 'people' },
      { label: 'Study Groups', page: 'groups', icon: 'group' },
      { label: 'Leaderboard', page: 'leaderboard', icon: 'leaderboard' },
    ],
  },
  {
    label: 'Personalization',
    items: [{ label: 'Settings', page: 'settings', icon: 'settings' }],
  },
]

function NavigationIcon({ name }) {
  const paths = {
    grid: <><rect x="3" y="3" width="7" height="7" rx="1.5" /><rect x="14" y="3" width="7" height="7" rx="1.5" /><rect x="3" y="14" width="7" height="7" rx="1.5" /><rect x="14" y="14" width="7" height="7" rx="1.5" /></>,
    calendar: <><rect x="3" y="5" width="18" height="16" rx="2" /><path d="M16 3v4M8 3v4M3 10h18" /></>,
    backlog: <><path d="M4 5h16M4 12h16M4 19h10" /><circle cx="18" cy="18" r="3" /></>,
    sprint: <><path d="M4 19V5M4 19h17" /><path d="m7 15 4-4 3 2 6-7" /></>,
    tasks: <><rect x="4" y="4" width="16" height="16" rx="2" /><path d="m8 9 1.5 1.5L12 8M14 9h3M8 15h9" /></>,
    board: <><rect x="3" y="4" width="5" height="16" rx="1.5" /><rect x="10" y="4" width="5" height="11" rx="1.5" /><rect x="17" y="4" width="5" height="13" rx="1.5" /></>,
    history: <><path d="M3 12a9 9 0 1 0 2.6-6.4L3 8" /><path d="M3 3v5h5M12 7v5l3 2" /></>,
    target: <><circle cx="12" cy="12" r="9" /><circle cx="12" cy="12" r="5" /><circle cx="12" cy="12" r="1" /></>,
    timer: <><circle cx="12" cy="13" r="8" /><path d="M12 9v4l3 2M9 2h6M12 2v3" /></>,
    chart: <><path d="M4 19V5M4 19h17" /><path d="m7 15 4-4 3 2 6-7" /></>,
    trophy: <><path d="M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0zM7 6H4v2a4 4 0 0 0 4 4M17 6h3v2a4 4 0 0 1-4 4" /></>,
    people: <><circle cx="9" cy="8" r="3" /><path d="M3 20v-1a6 6 0 0 1 12 0v1zM16 5.3a3 3 0 0 1 0 5.4M18 14a5 5 0 0 1 3 5v1h-3" /></>,
    group: <><circle cx="12" cy="8" r="3" /><circle cx="5" cy="10" r="2" /><circle cx="19" cy="10" r="2" /><path d="M6 20v-1a6 6 0 0 1 12 0v1zM1 19v-1a4 4 0 0 1 3-3.9M23 19v-1a4 4 0 0 0-3-3.9" /></>,
    leaderboard: <><path d="M4 20h16M6 20V9h3v11M11 20V4h3v16M16 20v-8h3v8" /></>,
    settings: <><circle cx="12" cy="12" r="3" /><path d="m19.4 15 .1.1 1.4 1.1-1.4 2.4-1.7-.7a8 8 0 0 1-1.7 1l-.3 1.8h-2.8l-.3-1.8a8 8 0 0 1-1.7-1l-1.7.7-1.4-2.4 1.4-1.1a7 7 0 0 1 0-2l-1.4-1.1 1.4-2.4 1.7.7a8 8 0 0 1 1.7-1l.3-1.8h2.8l.3 1.8a8 8 0 0 1 1.7 1l1.7-.7 1.4 2.4-1.4 1.1a7 7 0 0 1 0 2Z" /></>,
  }
  return (
    <svg aria-hidden="true" className="sidebar-icon" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.7" viewBox="0 0 24 24">
      {paths[name]}
    </svg>
  )
}

function DashboardSidebar({ activePage, onNavigate }) {
  const [collapsed, setCollapsed] = useState(false)
  return (
    <aside className={`dashboard-sidebar${collapsed ? ' sidebar-collapsed' : ''}`}>
      <a aria-label="Study Sprint Tracker home" className="sidebar-brand" href="#overview" onClick={(event) => {
        event.preventDefault()
        onNavigate('overview')
      }}>
        <span aria-hidden="true" className="brand-mark">S</span>
        <span className="sidebar-brand-copy"><strong>Study Sprint</strong><small>STUDENT WORKSPACE</small></span>
      </a>
      <nav aria-label="Main navigation" className="sidebar-navigation">
        {navigationSections.map((section) => (
          <div className="sidebar-nav-section" key={section.label}>
            <div className="sidebar-section-label">{section.label}</div>
            {section.items.map((item) => (
              <button
                aria-current={activePage === item.page ? 'page' : undefined}
                aria-label={collapsed ? item.label : undefined}
                className={`sidebar-nav-item${activePage === item.page ? ' active' : ''}`}
                key={item.page}
                onClick={() => onNavigate(item.page)}
                title={collapsed ? item.label : undefined}
                type="button"
              >
                <NavigationIcon name={item.icon} />
                <span className="sidebar-nav-label">{item.label}</span>
              </button>
            ))}
          </div>
        ))}
      </nav>
      <div className="sidebar-footer">
        <span aria-hidden="true" className="sidebar-footer-mark">✦</span>
        <p>Small steps add up to big progress.</p>
      </div>
      <button
        aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
        className="sidebar-collapse-button"
        onClick={() => setCollapsed((value) => !value)}
        type="button"
      >
        <span aria-hidden="true">{collapsed ? '›' : '‹'}</span>
        <span className="sidebar-nav-label">{collapsed ? 'Expand' : 'Collapse'}</span>
      </button>
    </aside>
  )
}

export default DashboardSidebar
