import { useCallback, useEffect, useMemo, useState } from 'react'
import { getFriends } from '../services/friendsApi.js'
import SharedFocusTimer from './SharedFocusTimer.jsx'
import {
  connectGroupPresence,
  createGroup,
  endGroupFocusTimer,
  getGroups,
  inviteFriendToGroup,
  joinGroup,
  leaveGroup,
  pauseGroupFocusTimer,
  removeGroupMember,
  resumeGroupFocusTimer,
  rotateGroupInviteCode,
  startGroupFocusTimer,
  updateGroupPresence,
} from '../services/studyGroupsApi.js'

function getErrorMessage(error, fallback) {
  if (Array.isArray(error.details) && error.details.length) {
    return error.details.join(' ')
  }
  return error.message || fallback
}

function synchronizeTimer(timer = {}) {
  return { ...timer, clientSyncedAt: performance.now() }
}

function synchronizeGroupTimers(groups) {
  return groups.map((group) => ({
    ...group,
    focusTimer: synchronizeTimer(group.focusTimer),
  }))
}

function GroupMember({ member, owner, onRemove }) {
  const statusClass = member.status.toLowerCase().replaceAll(' ', '-')
  return (
    <div className="community-row group-member-row">
      <div className="community-user">
        <span className="community-avatar" aria-hidden="true">
          {(member.username || member.name || '?').slice(0, 1).toUpperCase()}
        </span>
        <span>
          <strong>{member.name || member.username || 'Study partner'}</strong>
          <small>{member.role === 'owner' ? 'Group owner' : member.username ? `@${member.username}` : 'Member'}</small>
        </span>
      </div>
      <div className="community-row-actions">
        <span className={`presence-pill presence-${statusClass}`}>
          <i aria-hidden="true" />
          {member.status}
        </span>
        {owner && member.role !== 'owner' && (
          <button
            aria-label={`Remove ${member.name} from group`}
            className="community-text-danger"
            onClick={() => onRemove(member)}
            type="button"
          >Remove</button>
        )}
      </div>
    </div>
  )
}

function StudyGroupsPage({ currentUserId }) {
  const [groups, setGroups] = useState([])
  const [friends, setFriends] = useState([])
  const [selectedId, setSelectedId] = useState('')
  const [groupName, setGroupName] = useState('')
  const [groupDescription, setGroupDescription] = useState('')
  const [inviteCodeInput, setInviteCodeInput] = useState('')
  const [inviteCode, setInviteCode] = useState('')
  const [friendToInvite, setFriendToInvite] = useState('')
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState('')
  const [presenceConnection, setPresenceConnection] = useState('connecting')
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const selectedGroup = groups.find((group) => group.id === selectedId)
  const myMembership = selectedGroup?.members.find(
    (member) => member.userId === currentUserId,
  )
  const eligibleFriends = useMemo(() => {
    if (!selectedGroup) return []
    const memberIds = new Set(selectedGroup.members.map((member) => member.userId))
    return friends.filter((friend) => !memberIds.has(friend.user.id))
  }, [friends, selectedGroup])

  const loadData = useCallback(async () => {
    const [groupResponse, friendResponse] = await Promise.all([getGroups(), getFriends()])
    setGroups(synchronizeGroupTimers(groupResponse.data))
    setFriends(friendResponse.data.friends)
  }, [])

  useEffect(() => {
    let active = true
    Promise.all([getGroups(), getFriends()])
      .then(([groupResponse, friendResponse]) => {
        if (!active) return
        const loadedGroups = synchronizeGroupTimers(groupResponse.data)
        setGroups(loadedGroups)
        if (loadedGroups.length > 0) {
          setSelectedId((current) => current || loadedGroups[0].id)
        }
        setFriends(friendResponse.data.friends)
      })
      .catch((requestError) => {
        if (active) setError(getErrorMessage(requestError, 'Could not load study groups.'))
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [])

  useEffect(() => {
    const close = connectGroupPresence({
      onOpen: () => setPresenceConnection('connected'),
      onError: () => setPresenceConnection('reconnecting'),
      onEvent: (event) => {
        if (event.type === 'snapshot') {
          setGroups((current) =>
            current.map((group) =>
              group.id !== event.groupId
                ? group
                : {
                    ...group,
                    members: group.members.map((member) => ({
                      ...member,
                      status:
                        event.members.find((entry) => entry.userId === member.userId)?.status ||
                        'Offline',
                    })),
                    ...(event.focusTimer
                      ? { focusTimer: synchronizeTimer(event.focusTimer) }
                      : {}),
                  },
            ),
          )
        } else if (event.type === 'status') {
          setGroups((current) =>
            current.map((group) =>
              group.id !== event.groupId
                ? group
                : {
                    ...group,
                    members: group.members.map((member) =>
                      member.userId === event.userId
                        ? { ...member, status: event.status }
                        : member,
                    ),
                  },
            ),
          )
        } else if (event.type === 'focus-timer') {
          setGroups((current) =>
            current.map((group) =>
              group.id === event.groupId
                ? { ...group, focusTimer: synchronizeTimer(event.focusTimer) }
                : group,
            ),
          )
        } else if (event.type === 'member-removed' && event.userId === currentUserId) {
          setGroups((current) => current.filter((group) => group.id !== event.groupId))
          setSelectedId((current) => current === event.groupId ? '' : current)
          setNotice('Your group access has changed.')
        } else if (event.type === 'access-revoked') {
          setGroups((current) => current.filter((group) => group.id !== event.groupId))
          setSelectedId((current) => current === event.groupId ? '' : current)
          setNotice('You were removed from a study group.')
        } else if (event.type === 'member-joined' || event.type === 'member-removed') {
          loadData().catch((requestError) =>
            setError(getErrorMessage(requestError, 'Could not refresh group members.')),
          )
        }
      },
    })
    return close
  }, [currentUserId, loadData])

  async function runAction(actionId, action, successText) {
    if (busy) return null
    setBusy(actionId)
    setError('')
    setNotice('')
    try {
      const response = await action()
      await loadData()
      setNotice(successText)
      return response
    } catch (requestError) {
      setError(getErrorMessage(requestError, 'Could not complete this group action.'))
      return null
    } finally {
      setBusy('')
    }
  }

  async function handleCreateGroup(event) {
    event.preventDefault()
    const response = await runAction(
      'create',
      () => createGroup({ name: groupName, description: groupDescription }),
      'Study group created.',
    )
    if (!response) return
    setGroupName('')
    setGroupDescription('')
    setInviteCode(response.data.inviteCode)
    setSelectedId(response.data.group.id)
  }

  async function handleJoinGroup(event) {
    event.preventDefault()
    const response = await runAction(
      'join',
      () => joinGroup(inviteCodeInput),
      'You joined the study group.',
    )
    if (!response) return
    setInviteCodeInput('')
    setSelectedId(response.data.id)
  }

  async function handleInviteFriend(event) {
    event.preventDefault()
    if (!selectedGroup || !friendToInvite) return
    const response = await runAction(
      `invite-${friendToInvite}`,
      () => inviteFriendToGroup(selectedGroup.id, friendToInvite),
      'Friend invited to the group.',
    )
    if (response) setFriendToInvite('')
  }

  async function handleRotateCode() {
    if (!selectedGroup) return
    const response = await runAction(
      `code-${selectedGroup.id}`,
      () => rotateGroupInviteCode(selectedGroup.id),
      'A new invitation code is ready to share.',
    )
    if (response) setInviteCode(response.data.inviteCode)
  }

  async function handleRemoveMember(member) {
    if (!selectedGroup) return
    if (!window.confirm(`Remove ${member.name || 'this member'} from the group?`)) return
    await runAction(
      `remove-${member.userId}`,
      () => removeGroupMember(selectedGroup.id, member.userId),
      'Group member removed.',
    )
  }

  async function handleLeaveGroup() {
    if (!selectedGroup) return
    if (!window.confirm(`Leave "${selectedGroup.name}"?`)) return
    const response = await runAction(
      `leave-${selectedGroup.id}`,
      () => leaveGroup(selectedGroup.id),
      'You left the study group.',
    )
    if (response) setSelectedId('')
  }

  async function handlePresenceChange(status) {
    if (!selectedGroup) return
    await runAction(
      `presence-${selectedGroup.id}`,
      () => updateGroupPresence(selectedGroup.id, status),
      `Your status is now ${status}.`,
    )
  }

  async function handleFocusTimerAction(actionId, action, successText) {
    if (!selectedGroup || busy) return
    const groupId = selectedGroup.id
    setBusy(`timer-${actionId}-${groupId}`)
    setError('')
    setNotice('')
    try {
      const response = await action()
      setGroups((current) =>
        current.map((group) =>
          group.id === groupId
            ? {
                ...group,
                focusTimer: synchronizeTimer(response.data.focusTimer),
              }
            : group,
        ),
      )
      setNotice(successText)
    } catch (requestError) {
      setError(getErrorMessage(requestError, 'Could not update the shared focus timer.'))
    } finally {
      setBusy('')
    }
  }

  if (loading) {
    return (
      <section aria-live="polite" className="community-page">
        <div className="community-loading"><span className="loading-spinner" />Loading study groups…</div>
      </section>
    )
  }

  return (
    <section className="community-page">
      <header className="page-intro community-intro">
        <div>
          <p className="section-eyebrow">Focus together</p>
          <h2>Study Groups</h2>
          <p>Private spaces for your friends to study and keep each other on track.</p>
        </div>
        <span className={`presence-connection presence-connection-${presenceConnection}`}>
          <i aria-hidden="true" /> Live presence {presenceConnection}
        </span>
      </header>

      {error && <p className="error-message" role="alert">{error}</p>}
      {notice && <p className="community-success" role="status">{notice}</p>}
      {inviteCode && (
        <div className="community-invite-success" role="status">
          <div>
            <strong>Invitation code ready</strong>
            <span>Share this one-use code with a learner. It expires in seven days.</span>
          </div>
          <code>{inviteCode}</code>
          <button
            className="community-text-button"
            onClick={() => {
              if (!navigator.clipboard?.writeText) {
                setError('Clipboard access is unavailable in this browser.')
                return
              }
              navigator.clipboard.writeText(inviteCode)
                .then(() => setNotice('Invitation code copied.'))
                .catch(() => setError('Could not copy the invitation code.'))
            }}
            type="button"
          >Copy</button>
        </div>
      )}

      <div className="community-grid group-setup-grid">
        <section className="community-panel">
          <div className="community-panel-heading">
            <div>
              <p className="section-eyebrow">Start a private space</p>
              <h3>Create a group</h3>
            </div>
          </div>
          <form className="community-form" onSubmit={handleCreateGroup}>
            <label className="community-field">
              <span>Group name</span>
              <input
                maxLength="80"
                onChange={(event) => setGroupName(event.target.value)}
                required
                value={groupName}
              />
            </label>
            <label className="community-field">
              <span>Description <small>(optional)</small></span>
              <textarea
                maxLength="500"
                onChange={(event) => setGroupDescription(event.target.value)}
                rows="3"
                value={groupDescription}
              />
            </label>
            <button className="community-primary" disabled={Boolean(busy)} type="submit">
              {busy === 'create' ? 'Creating…' : 'Create study group'}
            </button>
          </form>
        </section>

        <section className="community-panel">
          <div className="community-panel-heading">
            <div>
              <p className="section-eyebrow">Join your friends</p>
              <h3>Use an invitation code</h3>
            </div>
          </div>
          <form className="community-form" onSubmit={handleJoinGroup}>
            <label className="community-field">
              <span>Invitation code</span>
              <input
                autoComplete="off"
                maxLength="32"
                onChange={(event) => setInviteCodeInput(event.target.value)}
                pattern="[a-fA-F0-9]{32}"
                placeholder="32-character code"
                required
                value={inviteCodeInput}
              />
            </label>
            <p className="community-field-hint">Invitation codes can be used once and expire after seven days.</p>
            <button className="community-secondary" disabled={Boolean(busy)} type="submit">
              {busy === 'join' ? 'Joining…' : 'Join group'}
            </button>
          </form>
        </section>
      </div>

      {groups.length === 0 ? (
        <div className="community-empty-state">
          <span aria-hidden="true">✦</span>
          <h3>Your study circle starts here</h3>
          <p>Create a private group or join one with an invitation code.</p>
        </div>
      ) : (
        <div className="group-workspace">
          <nav aria-label="Your study groups" className="community-panel group-list">
            <div className="community-panel-heading">
              <h3>Your groups <span className="community-count">{groups.length}</span></h3>
            </div>
            {groups.map((group) => (
              <button
                aria-current={selectedId === group.id ? 'true' : undefined}
                className={`group-list-item${selectedId === group.id ? ' selected' : ''}`}
                key={group.id}
                onClick={() => setSelectedId(group.id)}
                type="button"
              >
                <span className="group-list-icon" aria-hidden="true">{group.name.slice(0, 1).toUpperCase()}</span>
                <span>
                  <strong>{group.name}</strong>
                  <small>{group.members.length} members</small>
                </span>
              </button>
            ))}
          </nav>

          {selectedGroup ? (
            <article className="community-panel group-detail">
              <div className="group-detail-heading">
                <div>
                  <p className="section-eyebrow">Private study space</p>
                  <h3>{selectedGroup.name}</h3>
                  {selectedGroup.description && <p>{selectedGroup.description}</p>}
                </div>
                {myMembership?.role === 'owner' ? (
                  <button
                    className="community-secondary"
                    disabled={Boolean(busy)}
                    onClick={handleRotateCode}
                    type="button"
                  >{busy === `code-${selectedGroup.id}` ? 'Generating…' : 'New invite code'}</button>
                ) : (
                  <button
                    className="community-text-danger"
                    disabled={Boolean(busy)}
                    onClick={handleLeaveGroup}
                    type="button"
                  >Leave group</button>
                )}
              </div>

              {myMembership && (
                <label className="community-field group-presence-control">
                  <span>Your presence</span>
                  <select
                    disabled={Boolean(busy) || presenceConnection !== 'connected'}
                    onChange={(event) => handlePresenceChange(event.target.value)}
                    value={myMembership.status === 'On break' ? 'On break' : myMembership.status === 'Studying' ? 'Studying' : 'Online'}
                  >
                    <option>Online</option>
                    <option>Studying</option>
                    <option>On break</option>
                  </select>
                </label>
              )}

              {myMembership?.role === 'owner' && (
                <form className="group-invite-friend" onSubmit={handleInviteFriend}>
                  <label className="community-field">
                    <span>Invite an accepted friend</span>
                    <select
                      onChange={(event) => setFriendToInvite(event.target.value)}
                      value={friendToInvite}
                    >
                      <option value="">Choose a friend</option>
                      {eligibleFriends.map((friend) => (
                        <option key={friend.user.id} value={friend.user.id}>
                          {friend.user.username ? `@${friend.user.username}` : friend.user.name}
                        </option>
                      ))}
                    </select>
                  </label>
                  <button
                    className="community-secondary"
                    disabled={!friendToInvite || Boolean(busy)}
                    type="submit"
                  >Invite friend</button>
                </form>
              )}

              <SharedFocusTimer
                busy={Boolean(busy)}
                onEnd={() =>
                  handleFocusTimerAction(
                    'end',
                    () => endGroupFocusTimer(selectedGroup.id),
                    'Shared focus session ended.',
                  )
                }
                onPause={() =>
                  handleFocusTimerAction(
                    'pause',
                    () => pauseGroupFocusTimer(selectedGroup.id),
                    'Shared focus session paused.',
                  )
                }
                onResume={() =>
                  handleFocusTimerAction(
                    'resume',
                    () => resumeGroupFocusTimer(selectedGroup.id),
                    'Shared focus session resumed.',
                  )
                }
                onStart={(durationMinutes) =>
                  handleFocusTimerAction(
                    'start',
                    () => startGroupFocusTimer(selectedGroup.id, durationMinutes),
                    'Shared focus session started.',
                  )
                }
                timer={selectedGroup.focusTimer || {
                  status: 'idle',
                  durationSeconds: 1500,
                  remainingSeconds: 0,
                }}
              />

              <div className="community-panel-heading group-members-heading">
                <h4>Members <span className="community-count">{selectedGroup.members.length}</span></h4>
                <small>Presence updates live while the group page is open.</small>
              </div>
              <div className="community-list">
                {selectedGroup.members.map((member) => (
                  <GroupMember
                    key={member.userId}
                    member={member}
                    onRemove={handleRemoveMember}
                    owner={myMembership?.role === 'owner'}
                  />
                ))}
              </div>
            </article>
          ) : (
            <div className="community-panel group-detail group-select-empty">
              <h3>Select a study group</h3>
              <p>Choose one of your private groups to view members and manage presence.</p>
            </div>
          )}
        </div>
      )}
    </section>
  )
}

export default StudyGroupsPage
