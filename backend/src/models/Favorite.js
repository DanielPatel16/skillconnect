const mongoose = require("mongoose");

const favoriteSchema = new mongoose.Schema(
  {
    customer: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: [true, "Customer is required"],
    },

    provider: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "ProviderProfile",
      default: null,
    },

    service: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Service",
      default: null,
    },
  },
  {
    timestamps: true,
    versionKey: false,
  }
);

// Newer Mongoose versions do not pass "next" to this hook, so none is used here
favoriteSchema.pre("validate", function () {
  const hasProvider = Boolean(this.provider);
  const hasService = Boolean(this.service);

  if (hasProvider === hasService) {
    this.invalidate(
      "provider",
      "A favorite must reference either a provider or a service, not both."
    );
  }
});

favoriteSchema.index(
  { customer: 1, provider: 1 },
  {
    unique: true,
    partialFilterExpression: { provider: { $type: "objectId" } },
  }
);

favoriteSchema.index(
  { customer: 1, service: 1 },
  {
    unique: true,
    partialFilterExpression: { service: { $type: "objectId" } },
  }
);

const Favorite = mongoose.model("Favorite", favoriteSchema);

module.exports = Favorite;