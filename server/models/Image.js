const mongoose = require('mongoose');

// Uploaded images are stored in MongoDB so they survive redeploys on free hosts
// (their disks are wiped). For a big production app you would use S3 / Cloudinary instead.
const imageSchema = new mongoose.Schema(
  {
    data: { type: Buffer, required: true },
    contentType: { type: String, required: true },
    owner: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Image', imageSchema);
