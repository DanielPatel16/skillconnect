
const mongoose = require("mongoose");

const serviceSchema = new mongoose.Schema(
  {
    provider: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "ProviderProfile",
      required: [true, "Provider is required"],
      index: true,
    },

    category: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Category",
      required: [true, "Category is required"],
      index: true,
    },

    title: {
      type: String,
      required: [true, "Service title is required"],
      trim: true,
      minlength: [3, "Service title must contain at least 3 characters"],
      maxlength: [120, "Service title cannot exceed 120 characters"],
    },

    description: {
      type: String,
      required: [true, "Service description is required"],
      trim: true,
      minlength: [20, "Description must contain at least 20 characters"],
      maxlength: [2000, "Description cannot exceed 2000 characters"],
    },

    pricingType: {
      type: String,
      enum: ["fixed", "hourly", "starting_from", "quote"],
      required: [true, "Pricing type is required"],
      default: "fixed",
    },

    price: {
      type: Number,
      min: [0, "Price cannot be negative"],
      default: 0,
    },

    currency: {
      type: String,
      uppercase: true,
      trim: true,
      default: "INR",
    },

    serviceAreas: [
      {
        type: String,
        trim: true,
      },
    ],

    isActive: {
      type: Boolean,
      default: true,
    },
  },
  {
    timestamps: true,
    versionKey: false,
  }
);

serviceSchema.index({ category: 1, isActive: 1 });
serviceSchema.index({ provider: 1, isActive: 1 });
serviceSchema.index({ title: "text", description: "text" });

const Service = mongoose.model("Service", serviceSchema);

module.exports = Service;
