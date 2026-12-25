const mongoose = require('mongoose');

const postSchema = new mongoose.Schema(
  {
    author: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    text: { type: String, default: '', trim: true, maxlength: 500 },
    image: { type: String, default: '' }, // e.g. /api/images/<id>
    likes: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
    commentCount: { type: Number, default: 0, min: 0 },
  },
  { timestamps: true }
);

// A post needs text or an image
postSchema.pre('validate', function (next) {
  if (!this.text && !this.image) {
    this.invalidate('text', 'A post needs some text or an image');
  }
  next();
});

postSchema.index({ author: 1, _id: -1 });

module.exports = mongoose.model('Post', postSchema);
