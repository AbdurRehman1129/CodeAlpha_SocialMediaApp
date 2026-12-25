const express = require('express');
const User = require('../models/User');
const Post = require('../models/Post');
const Comment = require('../models/Comment');
const Image = require('../models/Image');
const { protect } = require('../middleware/auth');
const { isId, isImageUrl, escapeRegex, qs } = require('../utils/helpers');

const router = express.Router();
router.use(protect);

const SHORT = 'name username avatar bio';

async function followingSet(meId) {
  const me = await User.findById(meId).select('following');
  return new Set((me ? me.following : []).map(String));
}

const listUser = (u, following, meId) => ({
  id: u._id,
  name: u.name,
  username: u.username,
  avatar: u.avatar || '',
  bio: u.bio || '',
  isFollowing: following.has(String(u._id)),
  isMe: String(u._id) === String(meId),
});

async function profileJSON(user, meId) {
  const postsCount = await Post.countDocuments({ author: user._id });
  return {
    id: user._id,
    name: user.name,
    username: user.username,
    bio: user.bio || '',
    avatar: user.avatar || '',
    createdAt: user.createdAt,
    followersCount: user.followers.length,
    followingCount: user.following.length,
    postsCount,
    isFollowing: user.followers.some((id) => id.equals(meId)),
    isMe: String(user._id) === String(meId),
  };
}

// GET /api/users/search?q=ali
router.get('/search', async (req, res, next) => {
  try {
    const q = qs(req.query.q).trim().slice(0, 30);
    if (!q) return res.json({ users: [] });
    const rx = new RegExp(escapeRegex(q), 'i');
    const users = await User.find({ $or: [{ username: rx }, { name: rx }] }).select(SHORT).limit(10);
    const following = await followingSet(req.user._id);
    res.json({ users: users.map((u) => listUser(u, following, req.user._id)) });
  } catch (err) {
    next(err);
  }
});

// GET /api/users/suggestions  -> people you don't follow yet (most followed first)
router.get('/suggestions', async (req, res, next) => {
  try {
    const me = await User.findById(req.user._id).select('following');
    const users = await User.aggregate([
      { $match: { _id: { $nin: [req.user._id, ...me.following] } } },
      { $addFields: { followerTotal: { $size: '$followers' } } },
      { $sort: { followerTotal: -1, _id: -1 } },
      { $limit: 5 },
      { $project: { name: 1, username: 1, avatar: 1, bio: 1 } },
    ]);
    res.json({ users: users.map((u) => listUser(u, new Set(), req.user._id)) });
  } catch (err) {
    next(err);
  }
});

// PUT /api/users/me   { name?, bio?, avatar? }
router.put('/me', async (req, res, next) => {
  try {
    const { name, bio, avatar } = req.body || {};
    const updates = {};

    if (name !== undefined) {
      if (typeof name !== 'string' || name.trim().length < 2 || name.trim().length > 50) {
        return res.status(400).json({ message: 'Name must be 2 to 50 characters' });
      }
      updates.name = name.trim();
    }
    if (bio !== undefined) {
      if (typeof bio !== 'string' || bio.trim().length > 160) {
        return res.status(400).json({ message: 'Bio can be at most 160 characters' });
      }
      updates.bio = bio.trim();
    }
    if (avatar !== undefined) {
      if (avatar !== '') {
        const ok = isImageUrl(avatar) &&
          (await Image.exists({ _id: avatar.split('/').pop(), owner: req.user._id }));
        if (!ok) return res.status(400).json({ message: 'Invalid avatar image' });
      }
      updates.avatar = avatar;
    }
    if (!Object.keys(updates).length) {
      return res.status(400).json({ message: 'Nothing to update' });
    }

    const user = await User.findByIdAndUpdate(req.user._id, updates, { new: true, runValidators: true });
    res.json({ user: await profileJSON(user, req.user._id) });
  } catch (err) {
    next(err);
  }
});

// DELETE /api/users/me   { password }  -> permanently removes the account and everything it owns
router.delete('/me', async (req, res, next) => {
  try {
    const { password } = req.body || {};
    if (typeof password !== 'string' || !password) {
      return res.status(400).json({ message: 'Enter your password to delete your account' });
    }
    const me = await User.findById(req.user._id).select('+password');
    // 403 (not 401) so the client does not mistake a wrong password for an expired login
    if (!me || !(await me.comparePassword(password))) {
      return res.status(403).json({ message: 'Incorrect password' });
    }
    const id = me._id;

    // 1. my posts, and every comment on them
    const myPostIds = (await Post.find({ author: id }).select('_id')).map((p) => p._id);
    await Comment.deleteMany({ post: { $in: myPostIds } });
    await Post.deleteMany({ author: id });

    // 2. my comments on other people's posts (fix those posts' comment counts)
    const perPost = new Map();
    (await Comment.find({ author: id }).select('post')).forEach((c) => {
      perPost.set(String(c.post), (perPost.get(String(c.post)) || 0) + 1);
    });
    if (perPost.size) {
      await Post.bulkWrite([...perPost].map(([postId, n]) => ({
        updateOne: {
          filter: { _id: postId },
          update: [{ $set: { commentCount: { $max: [0, { $subtract: ['$commentCount', n] }] } } }],
        },
      })));
    }
    await Comment.deleteMany({ author: id });

    // 3. my likes, my follows / followers, my uploaded images (avatar and post photos)
    await Promise.all([
      Post.updateMany({ likes: id }, { $pull: { likes: id } }),
      User.updateMany({ followers: id }, { $pull: { followers: id } }),
      User.updateMany({ following: id }, { $pull: { following: id } }),
      Image.deleteMany({ owner: id }),
    ]);

    // 4. finally the account itself (last, so a failed attempt can simply be retried)
    await User.deleteOne({ _id: id });
    res.json({ message: 'Account deleted' });
  } catch (err) {
    next(err);
  }
});

// POST /api/users/:id/follow   (toggle follow / unfollow)
router.post('/:id/follow', async (req, res, next) => {
  try {
    const targetId = req.params.id;
    if (!isId(targetId)) return res.status(404).json({ message: 'User not found' });
    if (String(targetId) === String(req.user._id)) {
      return res.status(400).json({ message: 'You cannot follow yourself' });
    }
    const target = await User.findById(targetId).select('_id');
    if (!target) return res.status(404).json({ message: 'User not found' });

    const me = req.user._id;
    const already = await User.exists({ _id: me, following: target._id });

    if (already) {
      await Promise.all([
        User.updateOne({ _id: me }, { $pull: { following: target._id } }),
        User.updateOne({ _id: target._id }, { $pull: { followers: me } }),
      ]);
    } else {
      await Promise.all([
        User.updateOne({ _id: me }, { $addToSet: { following: target._id } }),
        User.updateOne({ _id: target._id }, { $addToSet: { followers: me } }),
      ]);
    }

    const updated = await User.findById(target._id).select('followers');
    res.json({ following: !already, followersCount: updated.followers.length });
  } catch (err) {
    next(err);
  }
});

// GET /api/users/:username/followers  and  /following
const relation = (field) => async (req, res, next) => {
  try {
    const user = await User.findOne({ username: String(req.params.username).toLowerCase() })
      .select(field)
      .populate({ path: field, select: SHORT, options: { limit: 100 } });
    if (!user) return res.status(404).json({ message: 'User not found' });
    const following = await followingSet(req.user._id);
    res.json({ users: user[field].map((u) => listUser(u, following, req.user._id)) });
  } catch (err) {
    next(err);
  }
};
router.get('/:username/followers', relation('followers'));
router.get('/:username/following', relation('following'));

// GET /api/users/:username   (profile)
router.get('/:username', async (req, res, next) => {
  try {
    const user = await User.findOne({ username: String(req.params.username).toLowerCase() });
    if (!user) return res.status(404).json({ message: 'User not found' });
    res.json({ user: await profileJSON(user, req.user._id) });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
