const express = require('express');
const Post = require('../models/Post');
const Comment = require('../models/Comment');
const User = require('../models/User');
const Image = require('../models/Image');
const { protect } = require('../middleware/auth');
const { isId, isImageUrl, qs, parseLimit, postJSON, commentJSON } = require('../utils/helpers');

const router = express.Router();
router.use(protect);

const AUTHOR = 'name username avatar';

// Cursor pagination: ?limit=10&before=<postId>  ->  { posts, nextCursor }
async function sendPosts(filter, req, res) {
  const limit = parseLimit(req.query.limit, 10, 30);
  const before = qs(req.query.before);
  const query = { ...filter };
  if (before) {
    if (!isId(before)) return res.status(400).json({ message: 'Invalid cursor' });
    query._id = { $lt: before };
  }
  const posts = await Post.find(query).sort({ _id: -1 }).limit(limit).populate('author', AUTHOR);
  res.json({
    posts: posts.map((p) => postJSON(p, req.user._id)),
    nextCursor: posts.length === limit ? String(posts[posts.length - 1]._id) : null,
  });
}

// POST /api/posts   { text?, image? }
router.post('/', async (req, res, next) => {
  try {
    const { text, image } = req.body || {};
    if ((text !== undefined && typeof text !== 'string') || (image !== undefined && typeof image !== 'string')) {
      return res.status(400).json({ message: 'Invalid post data' });
    }
    const cleanText = (text || '').trim();
    const cleanImage = image || '';

    if (!cleanText && !cleanImage) {
      return res.status(400).json({ message: 'Write something or add an image' });
    }
    if (cleanText.length > 500) {
      return res.status(400).json({ message: 'Posts can be at most 500 characters' });
    }
    if (cleanImage) {
      const ok = isImageUrl(cleanImage) &&
        (await Image.exists({ _id: cleanImage.split('/').pop(), owner: req.user._id }));
      if (!ok) return res.status(400).json({ message: 'Invalid image' });
    }

    const post = await Post.create({ author: req.user._id, text: cleanText, image: cleanImage });
    await post.populate('author', AUTHOR);
    res.status(201).json({ post: postJSON(post, req.user._id) });
  } catch (err) {
    next(err);
  }
});

// GET /api/posts/feed  -> your posts + posts from people you follow
router.get('/feed', async (req, res, next) => {
  try {
    const me = await User.findById(req.user._id).select('following');
    await sendPosts({ author: { $in: [req.user._id, ...me.following] } }, req, res);
  } catch (err) {
    next(err);
  }
});

// GET /api/posts/user/:username
router.get('/user/:username', async (req, res, next) => {
  try {
    const user = await User.findOne({ username: String(req.params.username).toLowerCase() }).select('_id');
    if (!user) return res.status(404).json({ message: 'User not found' });
    await sendPosts({ author: user._id }, req, res);
  } catch (err) {
    next(err);
  }
});

// GET /api/posts/:id
router.get('/:id', async (req, res, next) => {
  try {
    if (!isId(req.params.id)) return res.status(404).json({ message: 'Post not found' });
    const post = await Post.findById(req.params.id).populate('author', AUTHOR);
    if (!post) return res.status(404).json({ message: 'Post not found' });
    res.json({ post: postJSON(post, req.user._id) });
  } catch (err) {
    next(err);
  }
});

// DELETE /api/posts/:id   (author only)
router.delete('/:id', async (req, res, next) => {
  try {
    if (!isId(req.params.id)) return res.status(404).json({ message: 'Post not found' });
    const post = await Post.findById(req.params.id);
    if (!post) return res.status(404).json({ message: 'Post not found' });
    if (String(post.author) !== String(req.user._id)) {
      return res.status(403).json({ message: 'You can only delete your own posts' });
    }

    await Promise.all([Post.deleteOne({ _id: post._id }), Comment.deleteMany({ post: post._id })]);

    // Clean up the uploaded image if nothing else uses it
    if (isImageUrl(post.image)) {
      const stillUsed = (await Post.exists({ image: post.image })) || (await User.exists({ avatar: post.image }));
      if (!stillUsed) await Image.deleteOne({ _id: post.image.split('/').pop(), owner: req.user._id });
    }
    res.json({ message: 'Post deleted' });
  } catch (err) {
    next(err);
  }
});

// POST /api/posts/:id/like   (toggle)
router.post('/:id/like', async (req, res, next) => {
  try {
    if (!isId(req.params.id)) return res.status(404).json({ message: 'Post not found' });
    const me = req.user._id;

    let post = await Post.findOneAndUpdate({ _id: req.params.id, likes: me }, { $pull: { likes: me } }, { new: true }).select('likes');
    let liked = false;
    if (!post) {
      post = await Post.findByIdAndUpdate(req.params.id, { $addToSet: { likes: me } }, { new: true }).select('likes');
      if (!post) return res.status(404).json({ message: 'Post not found' });
      liked = true;
    }
    res.json({ liked, likeCount: post.likes.length });
  } catch (err) {
    next(err);
  }
});

// POST /api/posts/:id/comments   { text }
router.post('/:id/comments', async (req, res, next) => {
  try {
    if (!isId(req.params.id)) return res.status(404).json({ message: 'Post not found' });
    const { text } = req.body || {};
    if (typeof text !== 'string' || !text.trim()) {
      return res.status(400).json({ message: 'Comment cannot be empty' });
    }
    if (text.trim().length > 300) {
      return res.status(400).json({ message: 'Comments can be at most 300 characters' });
    }
    if (!(await Post.exists({ _id: req.params.id }))) {
      return res.status(404).json({ message: 'Post not found' });
    }

    const comment = await Comment.create({ post: req.params.id, author: req.user._id, text: text.trim() });
    const post = await Post.findByIdAndUpdate(req.params.id, { $inc: { commentCount: 1 } }, { new: true }).select('commentCount');
    await comment.populate('author', AUTHOR);
    res.status(201).json({ comment: commentJSON(comment), commentCount: post ? post.commentCount : 0 });
  } catch (err) {
    next(err);
  }
});

// GET /api/posts/:id/comments?limit=50&after=<commentId>   (oldest first)
router.get('/:id/comments', async (req, res, next) => {
  try {
    if (!isId(req.params.id)) return res.status(404).json({ message: 'Post not found' });
    const limit = parseLimit(req.query.limit, 50, 100);
    const after = qs(req.query.after);
    const query = { post: req.params.id };
    if (after) {
      if (!isId(after)) return res.status(400).json({ message: 'Invalid cursor' });
      query._id = { $gt: after };
    }
    const comments = await Comment.find(query).sort({ _id: 1 }).limit(limit).populate('author', AUTHOR);
    res.json({
      comments: comments.map(commentJSON),
      nextCursor: comments.length === limit ? String(comments[comments.length - 1]._id) : null,
    });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
