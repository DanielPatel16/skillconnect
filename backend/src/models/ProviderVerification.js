
const mongoose = require("mongoose");

const documentSchema = new mongoose.Schema(
  {
    documentType: {
      type: String,
      required: [true, "Document type is required"],
      trim: true,
    },

    fileUrl: {
      type: String,
      required: [true, "Document file URL is required"],
      trim: true,
    },

    publicId: {
      type: String,
      trim: true,
      default: "",
    },
  },
  { _id: false }
);

const providerVerificationSchema = new mongoose.Schema(
  {
    provider: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "ProviderProfile",
      required: [true, "Provider is required"],
      unique: true,
    },

    submittedDetails: {
      fullName: {
        type: String,
        trim: true,
        required: [true, "Full name is required"],
      },

      businessName: {
        type: String,
        trim: true,
        default: "",
      },

      phone: {
        type: String,
        trim: true,
        default: "",
      },

      address: {
        type: String,
        trim: true,
        default: "",
      },
    },

    documents: {
      type: [documentSchema],
      default: [],
    },

    status: {
      type: String,
      enum: ["not_submitted", "pending", "approved", "rejected"],
      default: "not_submitted",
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

providerVerificationSchema.index({ status: 1, createdAt: -1 });

const ProviderVerification = mongoose.model(
  "ProviderVerification",
  providerVerificationSchema
);

module.exports = ProviderVerification;
