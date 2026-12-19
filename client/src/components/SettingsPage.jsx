function SettingsPage({ theme, onThemeChange, shareLeaderboard, onLeaderboardChange }) {
  return (
    <section className="settings-page">
      <div className="sprint-page-heading"><div><p className="section-eyebrow">Make this workspace yours</p><h1>Settings</h1><p>Personalize your Study Sprint Tracker experience.</p></div></div>
      <article className="settings-card">
        <div><h2>Appearance</h2><p>Choose a comfortable workspace theme for this browser.</p></div>
        <label className="settings-select-label">Theme<select onChange={(event) => onThemeChange(event.target.value)} value={theme}><option value="light">Light theme</option><option value="dark">Dark theme</option></select></label>
      </article>
      <article className="settings-card">
        <div><h2>Leaderboard privacy</h2><p>When enabled, accepted friends who also opt in can see your weekly study time and completed task count.</p></div>
        <label className="settings-toggle"><input checked={shareLeaderboard} onChange={(event) => onLeaderboardChange(event.target.checked)} type="checkbox" /><span>{shareLeaderboard ? 'Sharing on' : 'Private'}</span></label>
      </article>
      <p className="settings-privacy-footnote">Leaderboard sharing is off by default. Your account email and private study notes are never shown.</p>
    </section>
  )
}

export default SettingsPage
