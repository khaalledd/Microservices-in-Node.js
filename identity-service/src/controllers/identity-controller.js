const jwt = require("jsonwebtoken");
const argon2 = require("argon2");
const crypto = require("crypto");

const User = require("../models/User");
const RefreshToken = require("../models/RefreshToken");
const logger = require("../utils/logger");
const generateToken = require("../utils/generateToken");
const { validateRegistration, validateLogin } = require("../utils/validation");

// User regestration

const register = async (req, res, next) => {
  logger.info("Register endpoint called");
  try {
    const { error } = await User.validateRegistration(req.body);
    if (error) {
      logger.warn(`Validation error: ${error.details[0].message}`);
      return res.status(400).json({ message: error.details[0].message });
    }
    const { email, password, username } = req.body;

    let user = await User.findOne({ $or: [{ email }, { username }] });
    if (user) {
      logger.warn(
        `Registration attempt with existing email or username: ${email}, ${username}`
      );
      return res
        .status(400)
        .json({ message: "Email or username already in use" });
    }

    user = new User({ email, password, username });
    await user.save();
    logger.info(`New user registered: ${username} (${email})`);

    const { accesstoken, refreshToken } = await generateToken(user);

    res.status(201).json({
      success: true,
      message: "User registered successfully",
      accesstoken,
      refreshToken,
    });
  } catch (error) {
    logger.error(`Error during user registration: ${error.message}`);
    res.status(500).json({ success: false, message: "Internal Server Error" });
  }
};

// User login

const login = async (req, res, next) => {
  logger.info("Login endpoint called");
  try {
    const { error } = validateLogin(req.body);
    if (error) {
      logger.warn(`Validation error: ${error.details[0].message}`);
      return res
        .status(400)
        .json({ success: false, message: error.details[0].message });
    }
    const { email, password } = req.body;
    
    const user = await User.findOne({ email });
    if (!user) {
      logger.warn(`Login attempt with unregistered email: ${email}`);
      return res
      .status(400)
      .json({ success: false, message: "Invalid email or password" });
    }
    console.log("found");
    const validPassword = await user.comparePassword(password);
    if (!validPassword) {
      logger.warn(`Invalid password attempt for email: ${email}`);
      return res
        .status(400)
        .json({ success: false, message: "Invalid email or password" });
    }
    const { accesstoken, refreshToken } = await generateToken(user);
    logger.info(`User logged in: ${user.username} (${email})`);
    res.status(200).json({
      success: true,
      message: "User logged in successfully",
      accesstoken,
      refreshToken,
      userId: user._id,
    });
  } catch (error) {
    logger.error(`Error during user login: ${error.message}`);
    res.status(500).json({ success: false, message: "Internal Server Error" });
  }
};

// Refresh token

const refreshTokenController = async (req, res, next) => {
  logger.info("Refresh token endpoint called");
  try {
    const { refreshToken } = req.body;
    if (!token) {
      logger.warn("No refresh token provided");
      return res.status(400).json({ message: "Refresh token is required" });
    }
    const storedToken = await RefreshToken.findOne({ token: refreshToken });

    if (!storedToken || storedToken.expiryDate < new Date()) {
      logger.warn("Invalid or expired refresh token");
      return res.status(403).json({ message: "Invalid or expired refresh token" });
    }
  
    const user = await User.findById(storedToken.user);
    if (!user) {
      logger.warn("User not found for the provided refresh token");
      return res.status(404).json({ message: "User not found" });
    }
    const { accesstoken, refreshToken: newRefreshToken } = await generateToken(user);

    await RefreshToken.deleteOne({ _id: storedToken._id });

  
    res.status(200).json({
      success: true,
      accesstoken,
      refreshToken: newRefreshToken,
    });
  }
  catch (error) {
    logger.error(`Error during token refresh: ${error.message}`);
    res.status(500).json({ success: false, message: "Internal Server Error" });
  }
};

// logout

const logout = async (req, res, next) => {
  logger.info("Logout endpoint called");
  try {
    const { refreshToken } = req.body;
    if (!refreshToken) {
      logger.warn("No refresh token provided");
      return res.status(400).json({ message: "Refresh token is required" });
    }
    await RefreshToken.deleteOne({ token: refreshToken });
    logger.info("User logged out successfully");
    res.status(200).json({ success: true, message: "User logged out successfully" });
  }
  catch (error) {
    logger.error(`Error during user logout: ${error.message}`);
    res.status(500).json({ success: false, message: "Internal Server Error" });
  } 
};

module.exports = { register, login, refreshTokenController, logout };
