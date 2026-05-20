require("dotenv").config();
const { createClient } = require("redis");
const logger = require("./logger");

const redisUrl = process.env.REDIS_URL;
if (!redisUrl) {
  const message = "REDIS_URL is missing in environment varaiables";
  logger.error(message);
  throw new Error(message);
}

const client = createClient({ url: redisUrl });
client.on("error", (err) => {
  logger.error("Redis Client Error" + err.message);
});

const connectRD = async () => {
  await client.connect();
  logger.info("Redis connected successfully");
  return client;
};

module.exports = { client, connectRD };
