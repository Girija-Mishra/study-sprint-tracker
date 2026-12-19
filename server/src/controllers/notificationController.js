const mongoose = require('mongoose')
const Notification = require('../models/Notification')

function sendError(res, status, message) {
  return res.status(status).json({ success: false, message })
}

function sendUnexpectedError(res, message, error) {
  console.error(message, error)
  return sendError(res, 500, message)
}

function validId(value) {
  return mongoose.Types.ObjectId.isValid(value)
}

function serializeNotification(notification) {
  const actor = notification.actor
  return {
    id: String(notification._id),
    type: notification.type,
    actor: actor
      ? {
          id: String(actor._id),
          name: actor.name,
          username: actor.username || '',
        }
      : null,
    createdAt: notification.createdAt,
    readAt: notification.readAt,
  }
}

async function getNotifications(req, res) {
  try {
    const [notifications, unreadCount] = await Promise.all([
      Notification.find({ recipient: req.user.id })
        .sort({ createdAt: -1 })
        .limit(50)
        .populate('actor', '_id name username'),
      Notification.countDocuments({ recipient: req.user.id, readAt: null }),
    ])
    return res.json({
      success: true,
      data: {
        notifications: notifications.map(serializeNotification),
        unreadCount,
      },
    })
  } catch (error) {
    return sendUnexpectedError(res, 'Could not retrieve notifications.', error)
  }
}

async function markNotificationRead(req, res) {
  if (!validId(req.params.notificationId)) {
    return sendError(res, 400, 'The notification ID is invalid.')
  }
  try {
    const notification = await Notification.findOneAndUpdate(
      {
        _id: req.params.notificationId,
        recipient: req.user.id,
      },
      { $set: { readAt: new Date() } },
      { new: true },
    )
    if (!notification) return sendError(res, 404, 'Notification not found.')
    return res.json({
      success: true,
      data: { id: String(notification._id), readAt: notification.readAt },
    })
  } catch (error) {
    return sendUnexpectedError(res, 'Could not mark notification as read.', error)
  }
}

async function markAllNotificationsRead(req, res) {
  try {
    const result = await Notification.updateMany(
      { recipient: req.user.id, readAt: null },
      { $set: { readAt: new Date() } },
    )
    return res.json({
      success: true,
      data: { updatedCount: result.modifiedCount },
    })
  } catch (error) {
    return sendUnexpectedError(res, 'Could not mark notifications as read.', error)
  }
}

module.exports = {
  getNotifications,
  markAllNotificationsRead,
  markNotificationRead,
}
