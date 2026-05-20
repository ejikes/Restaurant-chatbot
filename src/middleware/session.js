require("dotenv").config();
const { RedisStore } = require("connect-redis");
const session = require("express-session");
const { client } = require("../config/redis");

let redisStore = new RedisStore({
  client,
  prefix: "chatbot:", // helps redis to name the session key
});

const sessionConfig = {
  // session object
  store: redisStore,
  resave: false, // if nothing changes do not save
  secret: process.env.SESSION_SECRET,
  saveUninitialized: false, // do not save an empty session
  cookie: {
    secure: false,
    httpOnly: true, // prevents hackers from using scripts to read the session
    maxAge: 1000 * 60 * 60 * 24, // sessions last for 24hours
  },
};

const sessionMiddleware = session(sessionConfig); //middleware session

module.exports = sessionMiddleware;
