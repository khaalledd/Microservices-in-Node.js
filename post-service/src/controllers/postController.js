const logger = require("../utils/logger");
const Post = require("../models/Post");
const { validateCreatePost } = require("../utils/validation");
const { publishEvent } = require("../utils/rabbitmq");

// invalidate post cashe

async function invalidatePostCache(req, input) {
  const cachedPostKey = `post_${input}`;
  await req.redisClient.del(cachedPostKey);

  const keys = await req.redisClient.keys("posts_page_*");
  if (keys.length > 0) {
    for (const key of keys) {
      await req.redisClient.del(key);
      logger.info(`Invalidated cache key: ${key}`);
    }
  }
}

// Create a new post
const createPost = async (req, res, next) => {
  logger.info("Create Post endpoint called");
  try {
    const { error } = validateCreatePost(req.body);
    if (error) {
      logger.warn(`Validation error: ${error.details[0].message}`);
      return res
        .status(400)
        .json({ success: false, message: error.details[0].message });
    }
    const { content, mediaIds } = req.body;
    const newPost = new Post({
      content,
      mediaIds: mediaIds || [],
      user: req.user.userId,
    });
    await newPost.save();

    // Publish post creation event to RabbitMQ

    await publishEvent("post.created", {
      postId: newPost._id.toString(),
      userId: req.user.userId.toString(),
      content: newPost.content,
      createdAt: newPost.createdAt,
    });

    await invalidatePostCache(req, newPost._id.toString());

    logger.info(`New post created with ID: ${newPost._id}`);
    res.status(201).json({ success: true, data: newPost });
  } catch (error) {
    logger.error(`Error creating post: ${error.message}`);
    res.status(500).json({ success: false, message: "Internal Server Error" });
  }
};

// Get posts with pagination
const getPosts = async (req, res) => {
  logger.info("Get Posts endpoint called");
  try {
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 10;
    const skip = (page - 1) * limit;

    const cacheKey = `posts_page_${page}_limit_${limit}`;

    const cachedPosts = await req.redisClient.get(cacheKey);
    if (cachedPosts) {
      logger.info(`Fetched ${cachedPosts.length} posts from cache`);
      return res.status(200).json({
        success: true,
        data: JSON.parse(cachedPosts),
        // pagination: {
        //   total: await Post.countDocuments(),
        //   page,
        //   limit,
        //   totalPages: Math.ceil(await Post.countDocuments() / limit),
        // },
      });
    }

    const posts = await Post.find()
      .skip(skip)
      .limit(limit)
      .sort({ createdAt: -1 });
    const totalPosts = await Post.countDocuments();
    logger.info(`Fetched ${posts.length} posts`);
    const result = {
      posts,
      pagination: {
        total: totalPosts,
        page,
        limit,
        totalPages: Math.ceil(totalPosts / limit),
      },
    };
    // Cache the result
    await req.redisClient.setex(cacheKey, 300, JSON.stringify(result)); // Cache for 5 minutes

    res.status(200).json({
      success: true,
      data: result,
    });
  } catch (error) {
    logger.error(`Error fetching posts: ${error.message}`);
    res.status(500).json({ success: false, message: "Internal Server Error" });
  }
};

// get a single post by ID (optional, can be implemented later)

const getPostById = async (req, res) => {
  logger.info("Get Post by ID endpoint called");
  try {
    const postId = req.params.id;
    const cacheKey = `post_${postId}`;

    const cachedPost = await req.redisClient.get(cacheKey);
    if (cachedPost) {
      logger.info(`Fetched post with ID ${postId} from cache`);
      return res
        .status(200)
        .json({ success: true, data: JSON.parse(cachedPost) });
    }
    const post = await Post.findById(postId);
    if (!post) {
      logger.warn(`Post with ID ${postId} not found`);
      return res
        .status(404)
        .json({ success: false, message: "Post not found" });
    }
    logger.info(`Fetched post with ID ${postId}`);
    // Cache the post
    await req.redisClient.setex(cacheKey, 3600, JSON.stringify(post)); // Cache for 1 hour
    res.status(200).json({ success: true, data: post });
  } catch (error) {
    logger.error(`Error fetching post: ${error.message}`);
    res.status(500).json({ success: false, message: "Internal Server Error" });
  }
};

// delete a post by ID (optional, can be implemented later)

const deletePostById = async (req, res) => {
  logger.info("Delete Post by ID endpoint called");
  try {
    const postId = req.params.id;
    const post = await Post.findOneAndDelete({
      _id: postId,
      user: req.user.userId,
    });
    if (!post) {
      logger.warn(`Post with ID ${postId} not found or unauthorized`);
      return res
        .status(404)
        .json({ success: false, message: "Post not found or unauthorized" });
    }
    logger.info(`Deleted post with ID ${postId}`);

    // Publish post deletion event to RabbitMQ

    await publishEvent("post.deleted", {
      postId: post._id.toString(),
      userId: req.user.userId,
      mediaIds: post.mediaIds,
    });

    // Invalidate the cache for the deleted post
    await invalidatePostCache(req, postId);
    res
      .status(200)
      .json({ success: true, message: "Post deleted successfully" });
  } catch (error) {
    logger.error(`Error deleting post: ${error.message}`);
    res.status(500).json({ success: false, message: "Internal Server Error" });
  }
};

module.exports = {
  createPost,
  getPosts,
  getPostById,
  deletePostById,
};
