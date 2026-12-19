const mongoose = require('mongoose')

const migrationChangeSchema = new mongoose.Schema(
  {
    collectionName: {
      type: String,
      enum: ['studysessions', 'studyroadmaps', 'studytimetables'],
      required: true,
    },
    recordId: {
      type: mongoose.Schema.Types.ObjectId,
      required: true,
    },
    previousUser: {
      type: mongoose.Schema.Types.Mixed,
      default: null,
    },
    previousUserPresent: {
      type: Boolean,
      required: true,
      default: false,
    },
  },
  { _id: false },
)

const ownershipMigrationSchema = new mongoose.Schema(
  {
    runId: {
      type: String,
      required: true,
      unique: true,
      index: true,
    },
    collectionName: {
      type: String,
      enum: ['studysessions', 'studyroadmaps', 'studytimetables'],
      required: true,
    },
    bootstrapOwner: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    status: {
      type: String,
      enum: [
        'applying',
        'applied',
        'rolling-back',
        'rolled-back',
        'recovery-required',
      ],
      default: 'applied',
    },
    recoveryConflicts: {
      type: [String],
      default: [],
    },
    changes: {
      type: [migrationChangeSchema],
      default: [],
    },
  },
  { timestamps: true },
)

module.exports = mongoose.model('OwnershipMigration', ownershipMigrationSchema)
