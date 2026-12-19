const mongoose = require('mongoose')

const ownershipMigrationLockSchema = new mongoose.Schema(
  {
    _id: {
      type: String,
      required: true,
    },
    runId: {
      type: String,
      required: true,
    },
    startedAt: {
      type: Date,
      required: true,
    },
  },
  {
    collection: 'ownershipmigrationlocks',
    versionKey: false,
  },
)

module.exports = mongoose.model(
  'OwnershipMigrationLock',
  ownershipMigrationLockSchema,
)
