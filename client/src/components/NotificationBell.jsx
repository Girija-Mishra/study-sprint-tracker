import { useEffect, useState } from 'react'
import {
  getNotifications,
  markAllNotificationsRead,
  markNotificationRead,
} from '../services/notificationsApi.js'

function getErrorMessage(error) {
  return error.message || 'Could not load notifications.'
}

function getNotificationMessage(notification) {
  const name = notification.actor?.name || 'Someone'
  if (notification.type === 'friend_request') {
    return `${name} sent you a friend request.`
  }
  if (notification.type === 'friend_request_accepted') {
    return `${name} accepted your friend request.`
  }
  return 'You have a new notification.'
}

function NotificationBell() {
  const [notifications, setNotifications] = useState([])
  const [unreadCount, setUnreadCount] = useState(0)
  const [isOpen, setIsOpen] = useState(false)
  const [isLoading, setIsLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true
    let requestInFlight = false

    async function refreshNotifications() {
      if (requestInFlight || document.visibilityState === 'hidden') return
      requestInFlight = true
      try {
        const response = await getNotifications()
        const data = response?.data
        if (
          !Array.isArray(data?.notifications) ||
          !Number.isInteger(data.unreadCount)
        ) {
          throw new Error('The server returned an invalid notifications response.')
        }
        if (active) {
          setNotifications(data.notifications)
          setUnreadCount(data.unreadCount)
          setError('')
        }
      } catch (requestError) {
        if (active) setError(getErrorMessage(requestError))
      } finally {
        requestInFlight = false
        if (active) setIsLoading(false)
      }
    }

    refreshNotifications()
    const intervalId = window.setInterval(refreshNotifications, 5000)
    function handleVisibilityChange() {
      if (document.visibilityState === 'visible') refreshNotifications()
    }
    document.addEventListener('visibilitychange', handleVisibilityChange)

    return () => {
      active = false
      window.clearInterval(intervalId)
      document.removeEventListener('visibilitychange', handleVisibilityChange)
    }
  }, [])

  async function handleMarkRead(notificationId) {
    if (busy) return
    setBusy(true)
    setError('')
    try {
      await markNotificationRead(notificationId)
      setNotifications((current) =>
        current.map((notification) =>
          notification.id === notificationId && !notification.readAt
            ? { ...notification, readAt: new Date().toISOString() }
            : notification,
        ),
      )
      setUnreadCount((current) => {
        const notification = notifications.find((item) => item.id === notificationId)
        return notification && !notification.readAt ? Math.max(0, current - 1) : current
      })
    } catch (requestError) {
      setError(getErrorMessage(requestError))
    } finally {
      setBusy(false)
    }
  }

  async function handleMarkAllRead() {
    if (busy || unreadCount === 0) return
    setBusy(true)
    setError('')
    try {
      await markAllNotificationsRead()
      const readAt = new Date().toISOString()
      setNotifications((current) =>
        current.map((notification) =>
          notification.readAt ? notification : { ...notification, readAt },
        ),
      )
      setUnreadCount(0)
    } catch (requestError) {
      setError(getErrorMessage(requestError))
    } finally {
      setBusy(false)
    }
  }

  const countLabel = unreadCount > 99 ? '99+' : String(unreadCount)

  return (
    <div className="notification-control">
      <button
        aria-controls="notification-panel"
        aria-expanded={isOpen}
        aria-label={
          unreadCount
            ? `Notifications, ${unreadCount} unread`
            : 'Notifications'
        }
        className="notification-bell"
        onClick={() => setIsOpen((open) => !open)}
        type="button"
      >
        <svg
          aria-hidden="true"
          fill="none"
          stroke="currentColor"
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth="1.8"
          viewBox="0 0 24 24"
        >
          <path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9" />
          <path d="M10 21h4" />
        </svg>
        {unreadCount > 0 && (
          <span aria-hidden="true" className="notification-count">
            {countLabel}
          </span>
        )}
      </button>

      {isOpen && (
        <section
          aria-label="Notifications"
          className="notification-panel"
          id="notification-panel"
        >
          <div className="notification-panel-heading">
            <div>
              <h2>Notifications</h2>
              <p>{unreadCount} unread</p>
            </div>
            <button
              className="notification-mark-all"
              disabled={busy || unreadCount === 0}
              onClick={handleMarkAllRead}
              type="button"
            >
              Mark all as read
            </button>
          </div>

          {error && <p className="notification-error" role="alert">{error}</p>}
          {isLoading ? (
            <p aria-live="polite" className="notification-empty">Loading notifications…</p>
          ) : notifications.length === 0 ? (
            error ? null : <p className="notification-empty">You’re all caught up.</p>
          ) : (
            <ul className="notification-list">
              {notifications.map((notification) => (
                <li
                  className={`notification-item${notification.readAt ? '' : ' unread'}`}
                  key={notification.id}
                >
                  <div className="notification-copy">
                    <p>{getNotificationMessage(notification)}</p>
                    <time dateTime={notification.createdAt}>
                      {new Intl.DateTimeFormat(undefined, {
                        dateStyle: 'medium',
                        timeStyle: 'short',
                      }).format(new Date(notification.createdAt))}
                    </time>
                  </div>
                  {!notification.readAt && (
                    <button
                      aria-label={`Mark as read: ${getNotificationMessage(notification)}`}
                      className="notification-mark-read"
                      disabled={busy}
                      onClick={() => handleMarkRead(notification.id)}
                      type="button"
                    >
                      Mark read
                    </button>
                  )}
                </li>
              ))}
            </ul>
          )}
        </section>
      )}
    </div>
  )
}

export default NotificationBell
