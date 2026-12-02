// Sets a new password for one existing user.
// Run from the backend folder. The email and password come from the terminal
// session (environment variables), never from a file:
//
//   $env:RESET_EMAIL = "test.customer@example.com"
//   $env:RESET_PASSWORD = 'the-new-password'
//   node src/scripts/resetPassword.js
//
require("dotenv").config();
const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");
const User = require("../models/User");

const run = async () => {
  const email = (process.env.RESET_EMAIL || "").toLowerCase().trim();
  const password = process.env.RESET_PASSWORD || "";

  if (!process.env.MONGO_URI) {
    throw new Error("MONGO_URI is missing in .env");
  }
  if (!email) {
    throw new Error("Set RESET_EMAIL first.");
  }
  if (password.length < 8 || password.length > 128) {
    throw new Error("RESET_PASSWORD must be between 8 and 128 characters.");
  }

  await mongoose.connect(process.env.MONGO_URI);

  const user = await User.findOne({ email });
  if (!user) {
    console.log(`No user found with the email ${email}. Nothing changed.`);
    return;
  }

  // Same hashing as createAdmin.js and registration (bcryptjs, cost 12)
  const passwordHash = await bcrypt.hash(password, 12);
  await User.updateOne({ _id: user._id }, { $set: { passwordHash } });

  console.log(`Password updated for ${email} (${user.role}).`);
};

run()
  .catch((error) => {
    console.error("Failed:", error.message);
    process.exitCode = 1;
  })
  .finally(() => mongoose.disconnect());