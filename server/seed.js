// Run with:  node seed.js      (or: npm run seed)
// Creates 30 demo users (password: password123) with profile photos, ~85 posts (about 30 with pictures),
// follows, likes and comments. Re-running removes the old demo users (emails ending in @demo.test) and their content first.
// Pictures come from server/seed-images/avatars and server/seed-images/posts (make them with: python3 generate_images.py,
// or drop your own .jpg/.png/.webp files into those folders).
require('dotenv').config();
const dns = require('dns');
dns.setServers(['8.8.8.8', '1.1.1.1']);

const fs = require('fs');
const path = require('path');
const mongoose = require('mongoose');
const User = require('./models/User');
const Post = require('./models/Post');
const Comment = require('./models/Comment');
const Image = require('./models/Image');

const PASSWORD = 'password123';

/* ---------- Deterministic random numbers (same data on every run) ---------- */
function mulberry32(a) {
  return function () {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const rnd = mulberry32(20260101);
const int = (a, b) => a + Math.floor(rnd() * (b - a + 1));
const pick = (arr) => arr[Math.floor(rnd() * arr.length)];
function shuffle(arr) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}

/* ---------- Pictures ---------- */
function loadImages(dir) {
  const full = path.join(__dirname, 'seed-images', dir);
  if (!fs.existsSync(full)) return [];
  const types = { '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.png': 'image/png', '.webp': 'image/webp' };
  return fs.readdirSync(full).sort()
    .filter((f) => types[path.extname(f).toLowerCase()])
    .map((f) => ({ data: fs.readFileSync(path.join(full, f)), contentType: types[path.extname(f).toLowerCase()] }));
}

/* ---------- People (the first 5 are the original demo users) ---------- */
const people = [
  { key: 'ali', name: 'Ali Khan', username: 'ali_khan', bio: 'Full-stack developer. Coffee first, code second.' },
  { key: 'sara', name: 'Sara Ahmed', username: 'sara_ahmed', bio: 'UI designer who loves clean layouts.' },
  { key: 'hamza', name: 'Hamza Malik', username: 'hamza_malik', bio: 'Cricket, cars and Node.js.' },
  { key: 'zainab', name: 'Zainab Noor', username: 'zainab_noor', bio: 'Photographer and traveller.' },
  { key: 'bilal', name: 'Bilal Raza', username: 'bilal_raza', bio: 'Learning something new every day.' },
  { key: 'ayesha', name: 'Ayesha Siddiqui', username: 'ayesha_sid', bio: 'Book lover, tea addict, aspiring novelist.' },
  { key: 'usman', name: 'Usman Tariq', username: 'usman_tariq', bio: 'Mobile developer. Flutter all day.' },
  { key: 'fatima', name: 'Fatima Zahra', username: 'fatima_zahra', bio: 'Digital artist. Pixels and chai.' },
  { key: 'omar', name: 'Omar Farooq', username: 'omar_farooq', bio: 'Startup founder. Building in public.' },
  { key: 'hira', name: 'Hira Baig', username: 'hira_baig', bio: 'Data science student. Python enthusiast.' },
  { key: 'daniyal', name: 'Daniyal Shah', username: 'daniyal_shah', bio: 'Gym, gaming and good food.' },
  { key: 'maryam', name: 'Maryam Iqbal', username: 'maryam_iqbal', bio: 'Home baker. Dessert is a lifestyle.' },
  { key: 'hassan', name: 'Hassan Ali', username: 'hassan_ali', bio: 'Football fan. Midfielder on weekends.' },
  { key: 'noor', name: 'Noor Fatima', username: 'noor_fatima', bio: 'Teacher by day, blogger by night.' },
  { key: 'talha', name: 'Talha Mehmood', username: 'talha_mehmood', bio: 'Cybersecurity learner. CTF addict.' },
  { key: 'iqra', name: 'Iqra Yousaf', username: 'iqra_yousaf', bio: 'Fashion, travel and film.' },
  { key: 'saad', name: 'Saad Hussain', username: 'saad_hussain', bio: 'Backend engineer. Postgres evangelist.' },
  { key: 'laiba', name: 'Laiba Khan', username: 'laiba_khan', bio: 'Medical student. Sleep is a myth.' },
  { key: 'faizan', name: 'Faizan Butt', username: 'faizan_butt', bio: 'Cyclist. Coffee. Mountains.' },
  { key: 'amna', name: 'Amna Rauf', username: 'amna_rauf', bio: 'Illustrator. I draw a lot of cats.' },
  { key: 'rayyan', name: 'Rayyan Siddiqui', username: 'rayyan_sid', bio: 'Film buff. Ask me about Nolan.' },
  { key: 'sana', name: 'Sana Javed', username: 'sana_javed', bio: 'Yoga and mindful living.' },
  { key: 'kamran', name: 'Kamran Aslam', username: 'kamran_aslam', bio: 'Electrical engineer who codes for fun.' },
  { key: 'mahnoor', name: 'Mahnoor Tariq', username: 'mahnoor_tariq', bio: 'Poetry, rain and old songs.' },
  { key: 'zeeshan', name: 'Zeeshan Haider', username: 'zeeshan_haider', bio: 'Cloud engineer. Docker enthusiast.' },
  { key: 'areeba', name: 'Areeba Naeem', username: 'areeba_naeem', bio: 'UX researcher. Always curious.' },
  { key: 'junaid', name: 'Junaid Anwar', username: 'junaid_anwar', bio: 'Entrepreneur. Chasing ideas.' },
  { key: 'dua', name: 'Dua Rehman', username: 'dua_rehman', bio: 'Nature photographer. Chasing light.' },
  { key: 'ibrahim', name: 'Ibrahim Qureshi', username: 'ibrahim_q', bio: 'Chess player and puzzle lover.' },
  { key: 'rabia', name: 'Rabia Anjum', username: 'rabia_anjum', bio: 'Foodie exploring every street stall.' },
];
const keys = people.map((p) => p.key);

/* ---------- Original hand-written posts (indexes 0-9 are used by the fixed comments/likes below) ---------- */
const postSpecs = [
  ['bilal', 'Just joined! Excited to meet new people here.', 600],
  ['zainab', 'Golden hour in the mountains never gets old.', 540],
  ['hamza', 'That last-over finish was unreal. What a match!', 480],
  ['sara', 'Spent the morning refining a design system. Consistency is everything.', 420],
  ['ali', 'Shipped my first full-stack project today. Feels great!', 300],
  ['zainab', 'Travel tip: always carry a spare battery.', 240],
  ['ali', 'Reminder: write the README before you forget how it works.', 180],
  ['sara', 'Small details make big differences in UI.', 120],
  ['hamza', 'Node.js tip of the day: handle every promise rejection.', 60],
  ['ali', 'What is everyone building this week?', 15],
].map(([who, text, minsAgo]) => ({ who, text, minsAgo }));

const fixedComments = [
  [4, 'sara', 'Congratulations, well done!'], [4, 'hamza', 'Awesome work, share the link!'], [4, 'zainab', 'Proud of you!'],
  [1, 'ali', 'Stunning view.'], [9, 'sara', 'Working on a new landing page.'], [9, 'bilal', 'Learning React!'],
];
const fixedLikes = { 4: ['sara', 'hamza', 'zainab', 'bilal'], 1: ['ali', 'sara'], 9: ['sara'], 6: ['hamza'], 7: ['ali', 'zainab'] };

/* ---------- Text pools ---------- */
const textPosts = [
  'Monday motivation: small progress is still progress.', 'Just finished a 10 km run. Legs are jelly, mind is clear.',
  'Anyone else think tea tastes better when it rains?', 'Debugging for 3 hours. The bug was a missing semicolon. Classic.',
  'Started reading a new novel tonight. No spoilers please!', 'Hot take: dark mode should be the default everywhere.',
  'Learning Git branching properly this week. Merge conflicts, I am ready for you.', 'Best biryani in town? Drop your recommendations below.',
  'Finally cleaned my desk. Productivity level: unlocked.', 'Weekend plan: no alarms, long breakfast, old movies.',
  'Tried a new recipe today and it actually worked. Miracles happen.', 'Hackathon this weekend! Who else is in?',
  'Reminder to drink water. Yes, you. Right now.', 'The best code is the code you do not have to write.',
  'Sunset chai on the rooftop. Highly recommend.', 'Just booked tickets for the north trip. Counting down the days!',
  'Unpopular opinion: tabs are better than spaces. Fight me.', 'Three weeks of consistent workouts. The mirror is starting to notice.',
  'Why is it so satisfying when all tests pass on the first try?', 'Today I learned that CSS grid can do almost everything. Wow.',
  'Quiet mornings are underrated.', 'New playlist on repeat: lo-fi beats for coding sessions.',
  'Started a side project today. Wish me luck, and wish my free time luck too.', 'Rainy day, hot pakoras, good friends. Perfect.',
  'Anyone know a good resource to learn system design? Looking for suggestions.', 'Cricket on the street with friends will always be the best.',
  'Be kind. You never know what someone is going through.', 'Sketching again after months. It feels so good to be back.',
  'Presentation went well today! Thank you for all the support.', 'Coffee number three. Do not judge me.',
  'Spent the evening learning chess openings. My brain hurts, in a good way.', 'Just deployed to production on a Friday. Living dangerously.',
  'Grateful for tiny moments today. A warm cup, a good song, a kind message.', 'If your code works and you do not know why, do not touch it.',
  'Exam week survival kit: snacks, playlists and a lot of prayers.', 'Reading about how databases handle indexes. Fascinating stuff.',
  'Morning walk, birds chirping, zero notifications. Bliss.', 'Trying to learn German. Der, die, das are my new enemies.',
  'Spent a whole afternoon at a bookstore and left with five books. Regret nothing.', 'Our team just hit a big milestone. Proud of everyone!',
  'Fresh bread from the oven. The whole house smells amazing.', 'Reminder: rest is productive too.',
  'What is one skill you want to learn this year? I will go first: video editing.', 'Mountains are calling and my leave application is ready.',
  'Late night coding session. Send snacks.', 'Just discovered a hidden cafe near campus. Secret spot unlocked.',
];
const captions = [
  'Golden hour hits different.', 'Found this view after a long hike. Totally worth it.', 'City lights never sleep.', 'Lost in the pines.',
  'Desert silence is a kind of music.', 'The sky put on a show tonight.', 'Colours of the week.', 'Spring is finally here.',
  'Chasing sunsets again.', 'Calm water, calm mind.', 'Night walk through downtown.', 'Into the woods.',
  'Sand, wind and quiet.', 'Northern lights were unreal!', 'Mood of the day.', 'Wildflowers everywhere.',
  'Sunrise over the ridge.', 'Evening by the sea.', 'The skyline from my window.', 'A walk among tall trees.',
  'Dunes at golden hour.', 'Aurora season is here.', 'Painting with light.', 'Fields as far as I could see.',
  'Mountains in the mist.', 'Horizon therapy.', 'Rooftop views.', 'Green everywhere, finally.',
  'Warm sand, warm sky.', 'Stars, silence and a hot flask of tea.', 'Experimenting with colour today.', 'Sunday stroll through the hills.',
];
const commentPool = [
  'Great post!', 'Totally agree with this.', 'Haha, so true.', 'Love this!', 'Well said.', 'This made my day.', 'Thanks for sharing!',
  'Same here, I feel this.', 'Congratulations!', 'Keep it up!', 'Amazing work.', 'Need more posts like this.', 'Wow, did not expect that.',
  'Count me in!', 'Facts.', 'Exactly what I needed to hear today.', 'Good luck with it!', 'Nice one.', 'I was just thinking the same thing.',
  'Absolutely, 100 percent.', 'Can you share more details?', 'This is so relatable.', 'Super inspiring.', 'Respect.',
];
const photoComments = [
  'Stunning shot!', 'Wow, what a view.', 'This looks like a painting.', 'The colours are unreal.', 'Beautiful composition.',
  'Wallpaper material!', 'Where is this?', 'I need to go there.', 'Absolutely gorgeous.', 'Pure magic.', 'Frame worthy.',
];

(async () => {
  try {
    const avatarFiles = loadImages('avatars');
    const photoFiles = loadImages('posts');
    if (!avatarFiles.length || !photoFiles.length) {
      console.log('Note: no pictures found in server/seed-images/. Run "python3 generate_images.py" first for avatars and photo posts.');
    }

    await mongoose.connect(process.env.MONGO_URI);
    console.log('MongoDB connected');

    // remove previous demo data
    const old = await User.find({ email: /@demo\.test$/ }).select('_id');
    const oldIds = old.map((u) => u._id);
    if (oldIds.length) {
      const oldPosts = await Post.find({ author: { $in: oldIds } }).select('_id');
      await Comment.deleteMany({ $or: [{ author: { $in: oldIds } }, { post: { $in: oldPosts.map((p) => p._id) } }] });
      await Post.deleteMany({ author: { $in: oldIds } });
      await Image.deleteMany({ owner: { $in: oldIds } });
      await User.deleteMany({ _id: { $in: oldIds } });
    }

    /* ----- users + profile photos ----- */
    const byKey = {};
    for (const [i, { key, ...p }] of people.entries()) {
      const user = await User.create({ ...p, email: `${key}@demo.test`, password: PASSWORD });
      if (avatarFiles.length) {
        const a = avatarFiles[i % avatarFiles.length];
        const img = await Image.create({ data: a.data, contentType: a.contentType, owner: user._id });
        user.avatar = `/api/images/${img._id}`;
        await User.updateOne({ _id: user._id }, { $set: { avatar: user.avatar } });
      }
      byKey[key] = user;
    }

    /* ----- follows (first 8 people are "popular" and get followed more) ----- */
    const following = {};
    const baseFollows = { ali: ['sara', 'hamza', 'zainab'], sara: ['ali', 'zainab'], hamza: ['ali'], zainab: ['ali', 'sara', 'bilal'], bilal: [] };
    const pool = people.flatMap((p, i) => Array(i < 8 ? 3 : 1).fill(p.key));
    for (const me of keys) {
      const set = new Set(baseFollows[me] || []);
      const target = int(6, 15);
      while (set.size < target) { const k = pick(pool); if (k !== me) set.add(k); }
      following[me] = set;
    }
    const followers = Object.fromEntries(keys.map((k) => [k, new Set()]));
    for (const [me, set] of Object.entries(following)) set.forEach((o) => followers[o].add(me));
    await User.bulkWrite(keys.map((k) => ({
      updateOne: {
        filter: { _id: byKey[k]._id },
        update: { $set: { following: [...following[k]].map((o) => byKey[o]._id), followers: [...followers[k]].map((o) => byKey[o]._id) } },
      },
    })));

    /* ----- posts: original ones + text posts + photo posts ----- */
    const photoAuthors = [...keys, 'zainab', 'zainab', 'dua', 'dua', 'dua', 'faizan', 'amna', 'fatima'];
    shuffle(textPosts).forEach((text) => postSpecs.push({ who: pick(keys), text, minsAgo: int(700, 20000) }));
    if (photoFiles.length) {
      const total = Math.max(photoFiles.length, 30);
      for (let i = 0; i < total; i++) {
        postSpecs.push({ who: pick(photoAuthors), text: captions[i % captions.length], photo: photoFiles[i % photoFiles.length], minsAgo: int(30, 20000) });
      }
    }

    const docs = [];
    for (const spec of postSpecs) {
      let image = '';
      if (spec.photo) {
        const img = await Image.create({ data: spec.photo.data, contentType: spec.photo.contentType, owner: byKey[spec.who]._id });
        image = `/api/images/${img._id}`;
      }
      docs.push({ author: byKey[spec.who]._id, text: spec.text, image, createdAt: new Date(Date.now() - spec.minsAgo * 60000) });
    }

    /* ----- likes and comments ----- */
    const commentDocs = [];
    postSpecs.forEach((spec, idx) => {
      const others = keys.filter((k) => k !== spec.who);
      const likeSet = new Set(fixedLikes[idx] || []);
      if (idx >= 10) {
        const n = Math.min(others.length, Math.floor(rnd() * rnd() * 26) + (spec.photo ? 5 : 0));
        shuffle(others).slice(0, n).forEach((k) => likeSet.add(k));
      }
      docs[idx].likes = [...likeSet].map((k) => byKey[k]._id);

      const list = fixedComments.filter(([i]) => i === idx).map(([, who, text]) => ({ who, text }));
      if (idx >= 10) {
        const n = Math.floor(rnd() * rnd() * 9) + (spec.photo ? 1 : 0);
        for (let c = 0; c < n; c++) list.push({ who: pick(others), text: pick(spec.photo && rnd() < 0.6 ? photoComments : commentPool) });
      }
      docs[idx].commentCount = list.length;
      docs[idx]._comments = list;
    });

    const created = await Post.insertMany(docs.map(({ _comments, ...d }) => d));
    created.forEach((post, idx) => {
      let t = post.createdAt.getTime();
      for (const c of docs[idx]._comments) {
        t = Math.min(Date.now() - 1000, t + int(1, 240) * 60000);
        commentDocs.push({ post: post._id, author: byKey[c.who]._id, text: c.text, createdAt: new Date(t) });
      }
    });
    await Comment.insertMany(commentDocs);

    const photoCount = postSpecs.filter((p) => p.photo).length;
    const likeTotal = docs.reduce((n, d) => n + d.likes.length, 0);
    console.log(`Created ${people.length} users (${avatarFiles.length ? 'with' : 'without'} profile photos), ${created.length} posts (${photoCount} with photos), ${likeTotal} likes, ${commentDocs.length} comments.`);
    console.log('Demo logins (any of these):', keys.slice(0, 8).map((k) => `${k}@demo.test`).join(', '), '... and ' + (keys.length - 8) + ' more (<first name>@demo.test)');
    console.log(`Password for all: ${PASSWORD}`);
  } catch (err) {
    console.error('Seed failed:', err.code === 11000
      ? 'a demo username/email is already used by a real account (' + err.message + ')'
      : err.message);
    process.exitCode = 1;
  } finally {
    await mongoose.disconnect();
  }
})();
