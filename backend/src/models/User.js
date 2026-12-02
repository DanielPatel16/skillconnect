
const mongoose = require("mongoose");

const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, "Name is required"],
      trim: true,
      minlength: [2, "Name must contain at least 2 characters"],
      maxlength: [80, "Name cannot exceed 80 characters"],
    },

    email: {
      type: String,
      required: [true, "Email is required"],
      unique: true,
      lowercase: true,
      trim: true,
      match: [
        /^[^\s@]+@[^\s@]+\.[^\s@]+$/,
        "Please enter a valid email address",
      ],
    },

    passwordHash: {
      type: String,
      required: [true, "Password hash is required"],
      select: false,
    },

    role: {
      type: String,
      enum: {
        values: ["customer", "provider", "admin"],
        message: "Invalid user role",
      },
      default: "customer",
      required: true,
    },

    accountStatus: {
      type: String,
      enum: {
        values: ["active", "suspended", "deactivated"],
        message: "Invalid account status",
      },
      default: "active",
      required: true,
    },

    isEmailVerified: {
      type: Boolean,
      default: false,
    },

    isPhoneVerified: {
      type: Boolean,
      default: false,
    },
  },
  {
    timestamps: true,
    versionKey: false,
  }
);

// Additional indexes for account queries.
userSchema.index({ role: 1, accountStatus: 1 });

const User = mongoose.model("User", userSchema);

module.exports = User;
