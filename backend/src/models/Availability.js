
const mongoose = require("mongoose");

const timeSlotSchema = new mongoose.Schema(
  {
    startTime: {
      type: String,
      required: true,
      match: [/^([01]\d|2[0-3]):[0-5]\d$/, "Use HH:mm format"],
    },

    endTime: {
      type: String,
      required: true,
      match: [/^([01]\d|2[0-3]):[0-5]\d$/, "Use HH:mm format"],
    },
  },
  { _id: false }
);

const weeklyScheduleSchema = new mongoose.Schema(
  {
    day: {
      type: String,
      enum: [
        "monday",
        "tuesday",
        "wednesday",
        "thursday",
        "friday",
        "saturday",
        "sunday",
      ],
      required: true,
    },

    isAvailable: {
      type: Boolean,
      default: true,
    },

    timeSlots: {
      type: [timeSlotSchema],
      default: [],
    },
  },
  { _id: false }
);

const availabilitySchema = new mongoose.Schema(
  {
    provider: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "ProviderProfile",
      required: true,
      unique: true,
    },

    weeklySchedule: {
      type: [weeklyScheduleSchema],
      default: [],
    },

    blockedDates: {
      type: [Date],
      default: [],
    },

    timezone: {
      type: String,
      trim: true,
      default: "Asia/Kolkata",
    },
  },
  {
    timestamps: true,
    versionKey: false,
  }
);



const Availability = mongoose.model("Availability", availabilitySchema);

module.exports = Availability;
