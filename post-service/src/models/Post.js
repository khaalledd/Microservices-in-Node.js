const mongoose = require("mongoose");

const postSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
    content: { type: String, required: true },
    createdAt: { type: Date, default: Date.now },
    mediaIds: [{ type: String }],
  },
  { timestamps: true }
);

// will have separate service for search in future
postSchema.index({ content: "text" });

module.exports = mongoose.model("Post", postSchema);
