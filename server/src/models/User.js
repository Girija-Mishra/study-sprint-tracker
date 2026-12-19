const mongoose = require('mongoose')

const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
      maxlength: 100,
    },
    username: {
      type: String,
      trim: true,
      lowercase: true,
      minlength: 3,
      maxlength: 30,
      match: /^[a-z0-9][a-z0-9._-]*$/,
      unique: true,
      sparse: true,
    },
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
      maxlength: 254,
    },
    passwordHash: {
      type: String,
      required: true,
      select: false,
    },
    tokenVersion: {
      type: Number,
      default: 0,
      select: false,
    },
    dailyGoalMinutes: {
      type: Number,
      min: 15,
      max: 720,
      default: 120,
    },
    dailyGoalHistory: {
      type: [
        new mongoose.Schema(
          {
            dateKey: { type: String, required: true },
            goalMinutes: { type: Number, min: 15, max: 720, required: true },
          },
          { _id: false },
        ),
      ],
      default: [],
    },
    shareLeaderboard: {
      type: Boolean,
      default: false,
    },
  },
  {
    timestamps: true,
    toJSON: {
      transform(document, result) {
        delete result.passwordHash
        delete result.tokenVersion
        delete result.__v
        return result
      },
    },
  },
)

module.exports = mongoose.model('User', userSchema)
