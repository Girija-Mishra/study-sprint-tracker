import { useEffect, useState } from 'react'
import {
  acceptFriendRequest,
  getFriends,
  removeFriend,
  removeFriendRequest,
  searchUsers,
  sendFriendRequest,
} from '../services/friendsApi.js'

const EMPTY_FRIENDS = {
  friends: [],
  incomingRequests: [],
  outgoingRequests: [],
}

function getErrorMessage(error, fallback) {
  if (Array.isArray(error.details)) return error.details.join(' ')
  return error.message || fallback
}

function UserIdentity({ user }) {
  return (
    <div className="community-user">
      <span className="community-avatar" aria-hidden="true">
        {(user.username || user.name || '?').slice(0, 1).toUpperCase()}
      </span>
      <span>
        <strong>{user.name}</strong>
        <small>{user.username ? `@${user.username}` : 'Username not set'}</small>
      </span>
    </div>
  )
}

function FriendSection({ title, emptyMessage, children }) {
  return (
    <section className="community-panel">
      <div className="community-panel-heading">
        <h3>{title}</h3>
      </div>
      {!children || (Array.isArray(children) && children.length === 0)
        ? <p className="community-empty">{emptyMessage}</p>
        : children}
    </section>
  )
}

function FriendRow({ user, actions }) {
  return (
    <div className="community-row">
      <UserIdentity user={user} />
      <div className="community-row-actions">{actions}</div>
    </div>
  )
}

function FriendsPage() {
  const [friendData, setFriendData] = useState(EMPTY_FRIENDS)
  const [results, setResults] = useState([])
  const [query, setQuery] = useState('')
  const [loading, setLoading] = useState(true)
  const [searching, setSearching] = useState(false)
  const [busy, setBusy] = useState('')
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  async function loadFriends() {
    const response = await getFriends()
    setFriendData(response.data)
  }

  useEffect(() => {
    let active = true
    let requestInFlight = false

    async function refreshFriends(showLoading = false) {
      if (requestInFlight || document.visibilityState === 'hidden') return
      requestInFlight = true
      if (showLoading) setLoading(true)
      try {
        const response = await getFriends()
        if (active && response?.data) {
          setFriendData(response.data)
          setError('')
        }
      } catch (requestError) {
        if (active) {
          setError(getErrorMessage(requestError, 'Could not refresh friend requests.'))
        }
      } finally {
        requestInFlight = false
        if (active && showLoading) setLoading(false)
      }
    }

    refreshFriends(true)
    // Refresh pending requests while the page is open so the receiver does
    // not need to reload the browser after another account sends a request.
    const intervalId = window.setInterval(() => refreshFriends(), 5000)
    function handleVisibilityChange() {
      if (document.visibilityState === 'visible') refreshFriends()
    }
    document.addEventListener('visibilitychange', handleVisibilityChange)

    return () => {
      active = false
      window.clearInterval(intervalId)
      document.removeEventListener('visibilitychange', handleVisibilityChange)
    }
  }, [])

  async function handleSearch(event) {
    event.preventDefault()
    if (query.trim().length < 2) {
      setError('Enter at least two characters to search.')
      return
    }
    setSearching(true)
    setError('')
    setNotice('')
    try {
      const response = await searchUsers(query.trim())
      setResults(response.data)
    } catch (requestError) {
      setError(getErrorMessage(requestError, 'Could not search users.'))
    } finally {
      setSearching(false)
    }
  }

  async function runAction(actionId, action, successText) {
    if (busy) return
    setBusy(actionId)
    setError('')
    setNotice('')
    try {
      await action()
      await loadFriends()
      if (query.trim().length >= 2 && results.length) {
        const response = await searchUsers(query.trim())
        setResults(response.data)
      }
      setNotice(successText)
    } catch (requestError) {
      setError(getErrorMessage(requestError, 'Could not complete this action.'))
    } finally {
      setBusy('')
    }
  }

  if (loading) {
    return (
      <section aria-live="polite" className="community-page">
        <div className="community-loading"><span className="loading-spinner" />Loading friends…</div>
      </section>
    )
  }

  return (
    <section className="community-page">
      <header className="page-intro community-intro">
        <div>
          <p className="section-eyebrow">Learn together</p>
          <h2>Friends</h2>
          <p>Find classmates, share study momentum, and manage requests.</p>
        </div>
      </header>

      {error && <p className="error-message" role="alert">{error}</p>}
      {notice && <p className="community-success" role="status">{notice}</p>}

      <section className="community-panel community-search-panel">
        <div className="community-panel-heading">
          <div>
            <p className="section-eyebrow">Discover learners</p>
            <h3>Find a friend</h3>
          </div>
        </div>
        <form className="community-search-form" onSubmit={handleSearch}>
          <label className="community-field">
            <span>Username or email</span>
            <input
              autoComplete="off"
              maxLength="100"
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search by username or email"
              value={query}
            />
          </label>
          <button className="community-primary" disabled={searching} type="submit">
            {searching ? 'Searching…' : 'Search'}
          </button>
        </form>

        {results.length > 0 ? (
          <div aria-label="Search results" className="community-list">
            {results.map((user) => (
              <FriendRow
                key={user.id}
                user={user}
                actions={
                  user.relationship === 'none' ? (
                    <button
                      className="community-secondary"
                      disabled={Boolean(busy)}
                      onClick={() =>
                        runAction(
                          `send-${user.id}`,
                          () => sendFriendRequest(user.id),
                          'Friend request sent.',
                        )
                      }
                      type="button"
                    >{busy === `send-${user.id}` ? 'Sending…' : 'Add friend'}</button>
                  ) : user.relationship === 'incoming' ? (
                    <button
                      className="community-secondary"
                      disabled={Boolean(busy)}
                      onClick={() =>
                        runAction(
                          `accept-${user.requestId}`,
                          () => acceptFriendRequest(user.requestId),
                          'Friend request accepted.',
                        )
                      }
                      type="button"
                    >Accept request</button>
                  ) : (
                    <span className="community-state-pill">
                      {user.relationship === 'friend' ? 'Friends' : 'Request sent'}
                    </span>
                  )
                }
              />
            ))}
          </div>
        ) : (
          <p className="community-empty">
            {results.length === 0 && query.trim().length >= 2 && !searching
              ? 'No matching learners found. Try another username or email.'
              : 'Search by username or email to find someone.'}
          </p>
        )}
      </section>

      <div className="community-grid">
        <FriendSection title="Incoming requests" emptyMessage="New requests will appear here.">
          {friendData.incomingRequests.map((request) => (
            <FriendRow
              key={request.requestId}
              user={request.user}
              actions={
                <>
                  <button
                    className="community-primary"
                    disabled={Boolean(busy)}
                    onClick={() =>
                      runAction(
                        `accept-${request.requestId}`,
                        () => acceptFriendRequest(request.requestId),
                        'Friend request accepted.',
                      )
                    }
                    type="button"
                  >Accept</button>
                  <button
                    className="community-text-danger"
                    disabled={Boolean(busy)}
                    onClick={() =>
                      runAction(
                        `reject-${request.requestId}`,
                        () => removeFriendRequest(request.requestId),
                        'Friend request declined.',
                      )
                    }
                    type="button"
                  >Reject</button>
                </>
              }
            />
          ))}
        </FriendSection>

        <FriendSection title="Sent requests" emptyMessage="You have no outgoing requests.">
          {friendData.outgoingRequests.map((request) => (
            <FriendRow
              key={request.requestId}
              user={request.user}
              actions={
                <button
                  className="community-text-danger"
                  disabled={Boolean(busy)}
                  onClick={() =>
                    runAction(
                      `cancel-${request.requestId}`,
                      () => removeFriendRequest(request.requestId),
                      'Friend request cancelled.',
                    )
                  }
                  type="button"
                >Cancel</button>
              }
            />
          ))}
        </FriendSection>
      </div>

      <FriendSection title={`Your friends (${friendData.friends.length})`} emptyMessage="Accepted friends will appear here.">
        {friendData.friends.map((friend) => (
          <FriendRow
            key={friend.user.id}
            user={friend.user}
            actions={
              <button
                className="community-text-danger"
                disabled={Boolean(busy)}
                onClick={() => {
                  if (window.confirm(`Remove ${friend.user.name} from your friends?`)) {
                    runAction(
                      `remove-${friend.user.id}`,
                      () => removeFriend(friend.user.id),
                      'Friend removed.',
                    )
                  }
                }}
                type="button"
              >Remove</button>
            }
          />
        ))}
      </FriendSection>
    </section>
  )
}

export default FriendsPage
