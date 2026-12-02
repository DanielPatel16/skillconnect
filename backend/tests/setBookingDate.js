// Moves one booking's date (test data only).
// Usage: node tests/setBookingDate.js <bookingId> <YYYY-MM-DD>
const path = require("path");
const mongoose = require("mongoose");
require("dotenv").config({ path: path.join(__dirname, "..", ".env") });

const run = async () => {
  const [bookingId, dateText] = process.argv.slice(2);

  if (!bookingId || !/^\d{4}-\d{2}-\d{2}$/.test(dateText || "")) {
    console.log("Usage: node tests/setBookingDate.js <bookingId> <YYYY-MM-DD>");
    return;
  }

  await mongoose.connect(process.env.MONGO_URI);

  const result = await mongoose.connection.collection("bookings").updateOne(
    { _id: new mongoose.Types.ObjectId(bookingId) },
    { $set: { requestedDate: new Date(`${dateText}T00:00:00.000Z`) } }
  );

  console.log(`Matched: ${result.matchedCount}, Modified: ${result.modifiedCount}`);
  await mongoose.disconnect();
};

run().catch((error) => {
  console.log("Error:", error.message);
});