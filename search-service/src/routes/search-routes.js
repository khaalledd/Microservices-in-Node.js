const express = require("express");
const { searchPostController } = require("../controllers/search-controller");
const { authenticate } = require("../middlewares/authMiddleware");

const router = express.Router();

router.use(authenticate);

router.get("/posts", searchPostController);

module.exports = router;
