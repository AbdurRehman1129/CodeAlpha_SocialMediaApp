const express = require('express');
const multer = require('multer');
const Image = require('../models/Image');
const { protect } = require('../middleware/auth');
const { isId } = require('../utils/helpers');

const router = express.Router();

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 2 * 1024 * 1024, files: 1 }, // 2 MB
});

// Detect the real image type from the file's first bytes (never trust the filename or client MIME type).
// SVG is deliberately not allowed because SVG files can contain scripts.
function sniffType(buf) {
  if (buf.length < 12) return null;
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return 'image/jpeg';
  if (buf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return 'image/png';
  if (buf.subarray(0, 4).toString('ascii') === 'GIF8') return 'image/gif';
  if (buf.subarray(0, 4).toString('ascii') === 'RIFF' && buf.subarray(8, 12).toString('ascii') === 'WEBP') return 'image/webp';
  return null;
}

// POST /api/images   (multipart form, field name "image")  ->  { url }
router.post(
  '/',
  protect,
  (req, res, next) => {
    upload.single('image')(req, res, (err) => {
      if (!err) return next();
      if (err.code === 'LIMIT_FILE_SIZE') {
        return res.status(413).json({ message: 'Image is too large (max 2 MB)' });
      }
      return res.status(400).json({ message: 'Upload failed: ' + err.message });
    });
  },
  async (req, res, next) => {
    try {
      if (!req.file) {
        return res.status(400).json({ message: 'No image uploaded (form field must be named "image")' });
      }
      const contentType = sniffType(req.file.buffer);
      if (!contentType) {
        return res.status(400).json({ message: 'Only JPEG, PNG, GIF or WebP images are allowed' });
      }
      const image = await Image.create({
        data: req.file.buffer,
        contentType,
        owner: req.user._id,
      });
      res.status(201).json({ url: `/api/images/${image._id}` });
    } catch (err) {
      next(err);
    }
  }
);

// GET /api/images/:id   (public, so plain <img> tags can load it)
router.get('/:id', async (req, res, next) => {
  try {
    if (!isId(req.params.id)) return res.status(404).json({ message: 'Image not found' });
    const image = await Image.findById(req.params.id);
    if (!image) return res.status(404).json({ message: 'Image not found' });

    res.set({
      'Content-Type': image.contentType,
      'Cache-Control': 'public, max-age=31536000, immutable',
      'X-Content-Type-Options': 'nosniff',
    });
    res.send(Buffer.from(image.data));
  } catch (err) {
    next(err);
  }
});

module.exports = router;
