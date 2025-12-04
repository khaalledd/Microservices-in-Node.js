require("dotenv").config();
const express = require("express");
const helmet = require("helmet");
const cors = require("cors");
const redis = require("ioredis");
const rateLimit = require("express-rate-limit");
const { RedisStore } = require("rate-limit-redis");
const proxy = require("express-http-proxy");

const logger = require("./utils/logger");
const errorHandler = require("./middlewares/errorHandler");
const validateToken = require("./middlewares/authmiddleware");

const app = express();
const port = process.env.PORT || 3000;

// Middlewares

app.use(helmet());
app.use(cors());
app.use(express.json());

// IP based rate limiting using express-rate-limit and Redis
const redisClient = new redis(process.env.REDIS_URL);
const rateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 100, // limit each IP to 100 requests per windowMs
  standardHeaders: true, // Return rate limit info in the `RateLimit-*` headers
  legacyHeaders: false, // Disable the `X-RateLimit-*` headers

  handler: (req, res) => {
    logger.warn(`IP ${req.ip} has been rate limited`);
    res.status(429).json({
      success: false,
      message: "Too many requests, please try again later.",
    });
  },

  store: new RedisStore({
    sendCommand: (...args) => redisClient.call(...args),
  }),
});
app.use(rateLimiter);
app.use((req, res, next) => {
  logger.info(`Received ${req.method} request to ${req.url}`);
  logger.info(`Request body: ${req.body}`);
  next();
});

//prxy setup

const proxyOptions = {
  proxyReqPathResolver: (req) => {
    return req.originalUrl.replace(/^\/v1/, "/api");
  },
  proxyErrorHandler: (err, res, next) => {
    logger.error(`Proxy error: ${err.message}`);
    res
      .status(500)
      .json({ message: "Internal Server Error", error: err.message });
  },
};

// setting up proxies for identity services
app.use(
  "/v1/auth",
  proxy(process.env.IDENTITY_SERVICE_URL, {
    ...proxyOptions,
    proxyReqOptDecorator: (proxyReqOpts, srcReq) => {
      proxyReqOpts.headers["content-type"] = "application/json";
      return proxyReqOpts;
    },
    userResDecorator: (proxyRes, proxyResData, userReq, userRes) => {
      logger.info(
        `Response from Auth Service for ${userReq.url}: ${proxyRes.statusCode}`
      );
      return proxyResData;
    },
  })
);

// setting up proxies for post services
app.use(
  "/v1/posts",
  validateToken,
  proxy(process.env.POST_SERVICE_URL, {
    ...proxyOptions,
    proxyReqOptDecorator: (proxyReqOpts, srcReq) => {
      proxyReqOpts.headers["content-type"] = "application/json";
      proxyReqOpts.headers["x-user-id"] = srcReq.user.id;

      return proxyReqOpts;
    },
    userResDecorator: (proxyRes, proxyResData, userReq, userRes) => {
      logger.info(
        `Response from Post Service for ${userReq.url}: ${proxyRes.statusCode}`
      );
      return proxyResData;
    },
  })
);

// setting up proxies for Media services
app.use(
  "/v1/media",
  validateToken,
  proxy(process.env.MEDIA_SERVICE_URL, {
    ...proxyOptions,
    proxyReqOptDecorator: (proxyReqOpts, srcReq) => {
      proxyReqOpts.headers["x-user-id"] = srcReq.user.id;
      if (!srcReq.headers["content-type"].startsWith("multipart/form-data")) {
        proxyReqOpts.headers["content-type"] = "application/json";
      }
      return proxyReqOpts;
    },
    userResDecorator: (proxyRes, proxyResData, userReq, userRes) => {
      logger.info(
        `Response from Media Service for ${userReq.url}: ${proxyRes.statusCode}`
      );
      return proxyResData;
    },
    parseReqBody: false,
  })
);

// setting up proxies for search services
app.use(
  "/v1/search",
  validateToken,
  proxy(process.env.SEARCH_SERVICE_URL, {
    ...proxyOptions,
    proxyReqOptDecorator: (proxyReqOpts, srcReq) => {
      proxyReqOpts.headers["content-type"] = "application/json";
      proxyReqOpts.headers["x-user-id"] = srcReq.user.id;

      return proxyReqOpts;
    },
    userResDecorator: (proxyRes, proxyResData, userReq, userRes) => {
      logger.info(
        `Response from search Service for ${userReq.url}: ${proxyRes.statusCode}`
      );
      return proxyResData;
    },
  })
);

// error handling
app.use(errorHandler);

app.listen(port, () => {
  logger.info(`API Gateway running on port ${port}`);
  logger.info(
    `Identity Service proxying requests to ${process.env.IDENTITY_SERVICE_URL}`
  );
  logger.info(
    `Post Service proxying requests to ${process.env.POST_SERVICE_URL}`
  );
  logger.info(
    `Media Service proxying requests to ${process.env.MEDIA_SERVICE_URL}`
  );
  logger.info(
    `Search Service proxying requests to ${process.env.SEARCH_SERVICE_URL}`
  );
  logger.info(`redis url: ${process.env.REDIS_URL}`);
});
