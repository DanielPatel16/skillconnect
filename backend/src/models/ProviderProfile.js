
const mongoose = require("mongoose");

const providerProfileSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: [true, "User reference is required"],
      unique: true,
    },

    bio: {
      type: String,
      trim: true,
      maxlength: [1500, "Bio cannot exceed 1500 characters"],
      default: "",
    },

    skills: [
      {
        type: String,
        trim: true,
        maxlength: [60, "Each skill cannot exceed 60 characters"],
      },
    ],

    experienceYears: {
      type: Number,
      min: [0, "Experience cannot be negative"],
      max: [60, "Experience cannot exceed 60 years"],
      default: 0,
    },

    location: {
      street: {
        type: String,
        trim: true,
        default: "",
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
      country: {
        type: String,
        trim: true,
        default: "India",
      },
    },

    serviceAreas: [
      {
        city: {
          type: String,
          trim: true,
        },
        state: {
          type: String,
          trim: true,
        },
        country: {
          type: String,
          trim: true,
          default: "India",
        },
      },
    ],

    profileImage: {
      type: String,
      trim: true,
      default: "",
    },

    verificationStatus: {
      type: String,
      enum: ["not_submitted", "pending", "verified", "rejected"],
      default: "not_submitted",
    },

    isAvailable: {
      type: Boolean,
      default: true,
    },

    averageRating: {
      type: Number,
      min: 0,
      max: 5,
      default: 0,
    },

    totalReviews: {
      type: Number,
      min: 0,
      default: 0,
    },
  },
  {
    timestamps: true,
    versionKey: false,
  }
);

providerProfileSchema.index({ "location.city": 1 });
providerProfileSchema.index({ skills: 1 });
providerProfileSchema.index({ verificationStatus: 1 });

const ProviderProfile = mongoose.model(
  "ProviderProfile",
  providerProfileSchema
);

module.exports = ProviderProfile;
