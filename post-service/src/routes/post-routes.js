const express = require("express");
const { createPost, getPosts, getPostById, deletePostById } = require("../controllers/postController");
const { authenticate } = require("../middlewares/authMiddleware");

const router = express.Router();

router.use(authenticate);

router.post("/create-post", createPost);

router.get('/get-posts', getPosts);

router.get('/:id', getPostById);

router.delete('/:id', deletePostById);

module.exports = router;
