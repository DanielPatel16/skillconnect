
const app = require("./app");
const connectDB = require("./config/db");
const { PORT } = require("./config/env");

const startServer = async () => {
  try {
    await connectDB();

    const server = app.listen(PORT, () => {
      console.log("----------------------------------");
      console.log("SkillConnect Backend Started");
      console.log(`Server: http://localhost:${PORT}`);
      console.log(`Health: http://localhost:${PORT}/api/health`);
      console.log("----------------------------------");
    });

    process.on("unhandledRejection", (error) => {
      console.error("Unhandled rejection:", error.message);

      server.close(() => {
        process.exit(1);
      });
    });
  } catch (error) {
    console.error("Server startup failed:", error.message);
    process.exit(1);
  }
};

startServer();

