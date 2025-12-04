const logger = require("../utils/logger");

const authenticate = (req, res, next) => {
  logger.info("Authentication middleware called");
  const userId = req.header("x-user-id");
  if (!userId) {
    logger.warn("User ID not found in request headers");
    return res.status(401).json({ message: "Unauthorized" });
  }
  req.user = { userId };
  next();
};

module.exports = {authenticate};
