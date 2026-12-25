const express = require('express');
const Comment = require('../models/Comment');
const Post = require('../models/Post');
const { protect } = require('../middleware/auth');
const { isId } = require('../utils/helpers');

const router = express.Router();
router.use(protect);

// DELETE /api/comments/:id   (the comment's author, or the owner of the post)
router.delete('/:id', async (req, res, next) => {
  try {
    if (!isId(req.params.id)) return res.status(404).json({ message: 'Comment not found' });
    const comment = await Comment.findById(req.params.id);
    if (!comment) return res.status(404).json({ message: 'Comment not found' });

    const post = await Post.findById(comment.post).select('author commentCount');
    const me = String(req.user._id);
    const allowed = String(comment.author) === me || (post && String(post.author) === me);
    if (!allowed) return res.status(403).json({ message: 'You cannot delete this comment' });

    await Comment.deleteOne({ _id: comment._id });
    let commentCount = 0;
    if (post) {
      const updated = await Post.findOneAndUpdate(
        { _id: post._id, commentCount: { $gt: 0 } },
        { $inc: { commentCount: -1 } },
        { new: true }
      ).select('commentCount');
      commentCount = updated ? updated.commentCount : 0;
    }
    res.json({ message: 'Comment deleted', commentCount });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
