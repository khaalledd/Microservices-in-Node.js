const logger = require("../utils/logger");
const Media = require("../models/Media");
const {
  uploadMediaToCloudinary,
  deleteMediaFromCloudinary,
} = require("../utils/cloudinary");
const mongoose = require("mongoose");
const { log } = require("winston");

// Upload Media Controller
const uploadMedia = async (req, res) => {
  logger.info("Upload media endpoint called");
  try {
    if (!req.file) {
      logger.error("No file provided for upload");
      return res
        .status(400)
        .json({ success: false, message: "No file provided" });
    }
    const { originalname, mimetype, buffer } = req.file;
    const userId = req.user.userId;

    logger.info(
      `File details: file name: ${originalname}, type: ${mimetype}, userId: ${userId}`
    );
    logger.info("Uploading media to Cloudinary");

    const result = await uploadMediaToCloudinary(req.file);
    console.log(result);

    logger.info(
      "Media uploaded to Cloudinary successfully. publicId: " + result.public_id
    );

    const media = new Media({
      publicId: result.public_id,
      orginalName: originalname,
      mimeType: mimetype,
      url: result.secure_url,
      userId,
    });
    console.log(media);

    await media.save();
    res.status(201).json({
      success: true,
      data: media,
      message: "Media uploaded successfully",
    });
  } catch (error) {
    logger.error(`Error uploading media: ${error.message}`);
    res.status(500).json({ message: "Internal Server Error" });
  }
};

// Delete Media Controller
// const deleteMedia = async (req, res) => {
//   logger.info("Delete media endpoint called");
//   try {
//     const mediaId = req.params.id;
//     const media = await Media.findById(mediaId);
//     if (!media) {
//       logger.warn(`Media with ID ${mediaId} not found`);
//       return res
//         .status(404)
//         .json({ success: false, message: "Media not found" });
//     }
//     logger.info(`Deleting media with ID ${mediaId}`);
//     const result = await deleteMediaFromCloudinary(media.publicId);
//     if (result.result === "ok") {
//       await Media.findByIdAndDelete(mediaId);
//       logger.info(`Media with ID ${mediaId} deleted successfully`);
//       return res
//         .status(200)
//         .json({ success: true, message: "Media deleted successfully" });
//     } else {
//       logger.error(`Error deleting media with ID ${mediaId}`);
//       return res
//         .status(500)
//         .json({ success: false, message: "Error deleting media" });
//     }
//   } catch (error) {
//     logger.error(`Error deleting media: ${error.message}`);
//     res.status(500).json({ message: "Internal Server Error" });
//   }
// };

module.exports = { uploadMedia };
