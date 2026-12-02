
const mongoose = require("mongoose");

const portfolioSchema = new mongoose.Schema(
  {
    provider: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "ProviderProfile",
      required: [true, "Provider is required"],
      index: true,
    },

    title: {
      type: String,
      required: [true, "Portfolio title is required"],
      trim: true,
      minlength: [3, "Title must contain at least 3 characters"],
      maxlength: [120, "Title cannot exceed 120 characters"],
    },

    description: {
      type: String,
      trim: true,
      maxlength: [1000, "Description cannot exceed 1000 characters"],
      default: "",
    },

    images: [
      {
        url: {
          type: String,
          required: [true, "Image URL is required"],
          trim: true,
        },

        publicId: {
          type: String,
          trim: true,
          default: "",
        },
      },
    ],

    projectDate: {
      type: Date,
      default: null,
    },

    isVisible: {
      type: Boolean,
      default: true,
    },
  },
  {
    timestamps: true,
    versionKey: false,
  }
);

portfolioSchema.index({ provider: 1, isVisible: 1 });

const Portfolio = mongoose.model("Portfolio", portfolioSchema);

module.exports = Portfolio;
