require("dotenv").config();
const mongoose = require("mongoose");
const logger = require("./logger");

const connectDB = async () => {
  const mongoUrl = process.env.MONGODB_URI;
  if (!mongoUrl) {
    const message = "MONGODB_URI is missing in environment varables";
    logger.error(message);
    throw new Error(message);
  }

  try {
    mongoose.set("bufferCommands", false);
    await mongoose.connect(mongoUrl, {
      serverSelectionTimeoutMS: 5000,
    });
    logger.info("MONGODB connected successfully");
    return mongoose.connection;
  } catch (error) {
    logger.error("MONGODB failed to connect" + error.message);
    throw error;
  }
};

module.exports = connectDB;
