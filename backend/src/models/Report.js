
const mongoose = require("mongoose");

const reportSchema = new mongoose.Schema(
  {
    reporter: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: [true, "Reporter is required"],
      index: true,
    },

    reportedUser: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },

    reportedContentType: {
      type: String,
      enum: ["user", "service", "review", "portfolio"],
      required: [true, "Reported content type is required"],
    },

    reportedContent: {
      type: mongoose.Schema.Types.ObjectId,
      default: null,
    },

    reason: {
      type: String,
      enum: [
        "spam",
        "fake_profile",
        "inappropriate_content",
        "fraud",
        "harassment",
        "poor_service",
        "other",
      ],
      required: [true, "Report reason is required"],
    },

    description: {
      type: String,
      trim: true,
      maxlength: [1500, "Description cannot exceed 1500 characters"],
      default: "",
    },

    status: {
      type: String,
      enum: ["pending", "under_review", "resolved", "dismissed"],
      default: "pending",
      index: true,
    },

    adminReview: {
      reviewedBy: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
        default: null,
      },

      reviewedAt: {
        type: Date,
        default: null,
      },

      remarks: {
        type: String,
        trim: true,
        maxlength: [1000, "Remarks cannot exceed 1000 characters"],
        default: "",
      },
    },
  },
  {
    timestamps: true,
    versionKey: false,
  }
);

reportSchema.index({ status: 1, createdAt: -1 });

const Report = mongoose.model("Report", reportSchema);

module.exports = Report;
