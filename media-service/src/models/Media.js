const mongose = require("mongoose");

const mediaSchema = new mongose.Schema(
  {
    publicId: { type: String, required: true },
    orginalName: { type: String, required: true },
    mimeType: { type: String, required: true },
    url: { type: String, required: true },
    userId: {
      type: mongose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    // size: { type: Number, required: true },
    // uploadedAt: { type: Date, default: Date.now },
  },
  { timestamps: true }
);

module.exports = mongose.model("Media", mediaSchema);
