const mongoose = require("mongoose");

const bookingSchema = new mongoose.Schema(
  {
    customer: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: [true, "Customer is required"],
      index: true,
    },

    provider: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "ProviderProfile",
      required: [true, "Provider is required"],
      index: true,
    },

    service: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Service",
      required: [true, "Service is required"],
      index: true,
    },

    // Copy of the service title at booking time (history stays correct
    // even if the provider renames the service later)
    serviceTitle: {
      type: String,
      trim: true,
      default: "",
    },

    requestedDate: {
      type: Date,
      required: [true, "Requested date is required"],
    },

    startTime: {
      type: String,
      required: [true, "Start time is required"],
      match: [/^([01]\d|2[0-3]):[0-5]\d$/, "Use HH:mm format"],
    },

    endTime: {
      type: String,
      required: [true, "End time is required"],
      match: [/^([01]\d|2[0-3]):[0-5]\d$/, "Use HH:mm format"],
    },

    location: {
      address: {
        type: String,
        trim: true,
        required: [true, "Booking address is required"],
      },

      city: {
        type: String,
        trim: true,
        default: "",
      },

      state: {
        type: String,
        trim: true,
        default: "",
      },

      postalCode: {
        type: String,
        trim: true,
        default: "",
      },
    },

    details: {
      type: String,
      trim: true,
      maxlength: [1500, "Details cannot exceed 1500 characters"],
      default: "",
    },

    agreedPrice: {
      amount: {
        type: Number,
        required: [true, "Agreed price is required"],
        min: [0, "Price cannot be negative"],
      },

      currency: {
        type: String,
        uppercase: true,
        default: "INR",
      },

      pricingType: {
        type: String,
        enum: ["fixed", "hourly", "starting_from", "quote"],
        default: "fixed",
      },
    },

    // Stage 8 uses: pending, accepted, rejected, completed, cancelled.
    // "confirmed" and "in_progress" stay in the list but are not used.
    status: {
      type: String,
      enum: [
        "pending",
        "accepted",
        "rejected",
        "confirmed",
        "in_progress",
        "completed",
        "cancelled",
      ],
      default: "pending",
      index: true,
    },

    rejectionReason: {
      type: String,
      trim: true,
      maxlength: [500, "Rejection reason cannot exceed 500 characters"],
      default: "",
    },

    respondedAt: {
      type: Date,
      default: null,
    },

    completedAt: {
      type: Date,
      default: null,
    },

    cancellation: {
      cancelledBy: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
        default: null,
      },

      reason: {
        type: String,
        trim: true,
        maxlength: [500, "Cancellation reason cannot exceed 500 characters"],
        default: "",
      },

      cancelledAt: {
        type: Date,
        default: null,
      },
    },

    payment: {
      method: {
        type: String,
        enum: ["cash", "bank_transfer", "upi", "other", "not_decided"],
        default: "not_decided",
      },

      note: {
        type: String,
        trim: true,
        maxlength: [500, "Payment note cannot exceed 500 characters"],
        default: "",
      },

      status: {
        type: String,
        enum: ["not_recorded", "pending", "paid", "disputed"],
        default: "not_recorded",
      },
    },
  },
  {
    timestamps: true,
    versionKey: false,
  }
);

bookingSchema.index({ provider: 1, requestedDate: 1, status: 1 });
bookingSchema.index({ customer: 1, createdAt: -1 });

const Booking = mongoose.model("Booking", bookingSchema);

module.exports = Booking;