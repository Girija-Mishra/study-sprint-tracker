import NotificationBell from './NotificationBell.jsx'

function DashboardHeader({ onAddSession, onLogout, user, pageTitle }) {
  return (
    <header className="dashboard-header workspace-topbar">
      <div className="workspace-breadcrumb">
        <span>Workspace</span><i aria-hidden="true">/</i><strong>{pageTitle}</strong>
      </div>
      <div className="header-actions">
        <button className="quick-add-button" type="button" onClick={onAddSession}>
          <span aria-hidden="true">+</span> Quick add session
        </button>
        <NotificationBell />
        <div aria-label={`Signed in as ${user.name}`} className="profile-placeholder" role="img">
          <span>{user.name.trim().charAt(0).toUpperCase()}</span>
        </div>
        <span className="profile-name">{user.name}</span>
        <button className="logout-button" onClick={onLogout} type="button">
          Log out
        </button>
      </div>
    </header>
  )
}

export default DashboardHeader