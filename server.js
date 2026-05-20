require("dotenv").config();
const fs = require("fs");
const http = require("http");
const morgan = require("morgan");
const express = require("express");
const { Server } = require("socket.io");

const connectDB = require("./src/config/db");
const logger = require("./src/config/logger");
const menuRoute = require("./src/routes/menuRoute");
const { connectRD } = require("./src/config/redis");
const { initSocket } = require("./src/socket/socket");
const orderRoute = require("./src/routes/orderRoute");
const initWebhook = require('./src/routes/paystackWebhook')
const sessionMiddleware = require("./src/middleware/session");
const errorHandler = require("./src/middleware/errorHandler");

const app = express();
const httpServer = http.createServer(app);
const io = new Server(httpServer);

// Ensure logs directory exists when move to a new environment(Render)
if (!fs.existsSync("logs")) fs.mkdirSync("logs");

// Paystack Webhook
app.use('/api', initWebhook(io))

// Middleware
app.use(express.json());
app.use(morgan("dev"));
app.use(express.urlencoded({ extended: true }));
app.use(express.static("public"));

// Routes
app.use("/api/menu", menuRoute);

// Health check to verify if the app is still alive
app.get("/health", (req, res) => {
  res.status(200).json({ success: "ok", timestamp: new Date().toISOString() });
});

// Start server
const startServer = async () => {
  try {
    await connectRD();
    await connectDB();
    initSocket(io, sessionMiddleware);
    app.use(sessionMiddleware);
    app.use("/api/orders", orderRoute);
    app.use(errorHandler);

    const PORT = process.env.PORT || 3000;
    httpServer.listen(PORT, () => {
      logger.info(`🚀 Server running at http://localhost:${PORT}`);
    });
  } catch (error) {
    logger.error(`Startup error: ${error.message}`);
    process.exit(1);
  }
};

startServer();
