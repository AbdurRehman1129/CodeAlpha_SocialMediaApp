const mongoose = require('mongoose');

const IMAGE_URL = /^\/api\/images\/[0-9a-f]{24}$/;

exports.isId = (v) => typeof v === 'string' && mongoose.isValidObjectId(v);
exports.isImageUrl = (v) => typeof v === 'string' && IMAGE_URL.test(v);
exports.escapeRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// Reads a query value only if it is a plain string (blocks ?q[$ne]=x style tricks)
exports.qs = (v) => (typeof v === 'string' ? v : '');

exports.parseLimit = (v, def = 10, max = 30) => {
  const n = parseInt(v, 10);
  if (isNaN(n) || n < 1) return def;
  return Math.min(n, max);
};

exports.userShort = (u) =>
  u && u._id
    ? { id: u._id, name: u.name, username: u.username, avatar: u.avatar || '' }
    : { id: null, name: 'Deleted user', username: 'deleted', avatar: '' };

// meId: ObjectId of the logged-in user. post.author must be populated.
exports.postJSON = (p, meId) => {
  const author = exports.userShort(p.author);
  return {
    id: p._id,
    text: p.text,
    image: p.image,
    createdAt: p.createdAt,
    author,
    likeCount: p.likes.length,
    likedByMe: p.likes.some((id) => id.equals(meId)),
    commentCount: p.commentCount,
    isMine: !!author.id && String(author.id) === String(meId),
  };
};

exports.commentJSON = (c) => ({
  id: c._id,
  text: c.text,
  createdAt: c.createdAt,
  post: c.post,
  author: exports.userShort(c.author),
});
