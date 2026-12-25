// Components shared by the feed page and the profile page.
// Load after api.js and ui.js.

/* ---------- Page start: make sure the user is logged in, draw the navbar ---------- */
async function requireUser() {
  if (!Auth.token) { location.replace('login.html'); return null; }
  let me = Auth.user;
  try {
    me = (await api('/auth/me')).user;
    Auth.setUser(me);
  } catch (err) {
    if (!Auth.token) return null; // api() already redirected on a 401
  }
  if (!me) { Auth.logout(); return null; }
  renderNavbar(me);
  return me;
}

/* ---------- Modal ---------- */
function openModal(title, body, { small = false } = {}) {
  const closeBtn = h('button', { class: 'icon-btn', type: 'button', 'aria-label': 'Close' });
  closeBtn.append(icon('close'));
  const overlay = h('div', { class: 'modal-overlay' },
    h('div', { class: 'modal card' + (small ? ' modal-sm' : ''), role: 'dialog', 'aria-modal': 'true', 'aria-label': title },
      h('div', { class: 'modal-head' }, h('h2', {}, title), closeBtn),
      body));

  const closeHandlers = [];
  let closed = false;
  const onKey = (e) => { if (e.key === 'Escape') close(); };
  function close() {
    if (closed) return;
    closed = true;
    overlay.classList.add('closing');
    setTimeout(() => overlay.remove(), 200);
    document.removeEventListener('keydown', onKey);
    document.body.classList.remove('modal-open');
    closeHandlers.forEach((fn) => fn());
  }
  closeBtn.addEventListener('click', close);
  overlay.addEventListener('mousedown', (e) => { if (e.target === overlay) close(); });
  document.addEventListener('keydown', onKey);
  document.body.classList.add('modal-open');
  document.body.append(overlay);
  closeBtn.focus();
  return { close, onClose: (fn) => closeHandlers.push(fn) };
}

/* ---------- Confirm dialog (replaces the browser's confirm() popup) ---------- */
// const yes = await confirmDialog({ title: 'Delete post?', message: '...' });
function confirmDialog({ title = 'Are you sure?', message = '', confirmText = 'Delete', danger = true } = {}) {
  return new Promise((resolve) => {
    let answer = false;
    const cancel = h('button', { class: 'btn btn-ghost', type: 'button' }, 'Cancel');
    const ok = h('button', { class: 'btn ' + (danger ? 'btn-danger' : 'btn-primary'), type: 'button' }, confirmText);
    const body = h('div', { class: 'confirm-body' },
      h('p', { class: 'confirm-text' }, message),
      h('div', { class: 'modal-actions' }, cancel, ok));
    const modal = openModal(title, body, { small: true });
    modal.onClose(() => resolve(answer));
    cancel.addEventListener('click', modal.close);
    ok.addEventListener('click', () => { answer = true; modal.close(); });
    cancel.focus(); // the safe choice is focused by default
  });
}

/* ---------- Relative time with a hover tooltip showing the full date ---------- */
function timeEl(date) {
  return h('time', {
    class: 'time-tip',
    datetime: date,
    tabindex: '0',
    'data-tip': new Date(date).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' }),
  }, timeAgo(date));
}

/* ---------- Follow button ---------- */
// user needs { id, isFollowing }. onChange(result) gets { following, followersCount }.
function followButton(user, { onChange } = {}) {
  const btn = h('button', { type: 'button' });
  const paint = () => {
    btn.className = 'btn btn-sm ' + (user.isFollowing ? 'btn-ghost following' : 'btn-primary');
    btn.textContent = user.isFollowing ? 'Following' : 'Follow';
  };
  btn.addEventListener('mouseenter', () => { if (user.isFollowing) btn.textContent = 'Unfollow'; });
  btn.addEventListener('mouseleave', paint);
  btn.addEventListener('click', async () => {
    btn.disabled = true;
    try {
      const r = await api(`/users/${user.id}/follow`, { method: 'POST' });
      user.isFollowing = r.following;
      paint();
      if (onChange) onChange(r, user);
    } catch (err) {
      toast(err.message);
    } finally {
      btn.disabled = false;
    }
  });
  paint();
  return btn;
}

/* ---------- A person in a list (followers, following, suggestions) ---------- */
function userRow(u, { onFollowChange } = {}) {
  return h('div', { class: 'user-row' },
    h('a', { class: 'user-link', href: 'profile.html?u=' + encodeURIComponent(u.username) },
      avatarEl(u, 'md'),
      h('span', { class: 'user-info' },
        h('span', { class: 'post-name' }, u.name),
        h('span', { class: 'post-sub' }, '@' + u.username),
        u.bio ? h('span', { class: 'user-bio' }, u.bio) : null)),
    u.isMe ? null : followButton(u, { onChange: onFollowChange }));
}

/* ---------- Post card (with like, comments, delete) ---------- */
// p: post from the API, me: logged-in user, onDelete(): called after the post is deleted.
function postCard(p, me, { onDelete } = {}) {
  const state = { ...p };
  const card = h('article', { class: 'card post' });

  // --- header
  const profileHref = 'profile.html?u=' + encodeURIComponent(p.author.username);
  const header = h('header', { class: 'post-head' },
    h('a', { href: profileHref }, avatarEl(p.author, 'md')),
    h('div', { class: 'post-meta' },
      h('a', { class: 'post-name', href: profileHref }, p.author.name),
      h('span', { class: 'post-sub' }, '@' + p.author.username + ' · ',
        timeEl(p.createdAt)))
  );
  if (state.isMine) {
    const del = h('button', { class: 'icon-btn danger', type: 'button', title: 'Delete post', 'aria-label': 'Delete post' });
    del.append(icon('trash'));
    del.addEventListener('click', async () => {
      const yes = await confirmDialog({ title: 'Delete post?', message: 'This post and its comments will be permanently removed.' });
      if (!yes) return;
      del.disabled = true;
      try {
        await api('/posts/' + state.id, { method: 'DELETE' });
        card.remove();
        toast('Post deleted', 'success');
        if (onDelete) onDelete(card);
      } catch (err) {
        del.disabled = false;
        toast(err.message);
      }
    });
    header.append(del);
  }
  card.append(header);

  // --- body
  if (p.text) card.append(h('p', { class: 'post-text' }, p.text));
  if (p.image) {
    card.append(h('img', { class: 'post-image', src: assetUrl(p.image), alt: 'Post image', loading: 'lazy' }));
  }

  // --- actions
  const likeCount = h('span', {}, String(state.likeCount));
  const likeBtn = h('button', { class: 'action', type: 'button', 'aria-label': 'Like' }, icon('heart'), likeCount);
  const commentCount = h('span', {}, String(state.commentCount));
  const commentBtn = h('button', { class: 'action', type: 'button', 'aria-label': 'Comments', 'aria-expanded': 'false' }, icon('comment'), commentCount);

  function paintLike() {
    likeBtn.classList.toggle('liked', state.likedByMe);
    likeBtn.setAttribute('aria-pressed', String(state.likedByMe));
    likeCount.textContent = String(state.likeCount);
  }
  paintLike();

  likeBtn.addEventListener('click', async () => {
    // Optimistic update, rolled back if the request fails
    const before = { liked: state.likedByMe, count: state.likeCount };
    state.likedByMe = !before.liked;
    state.likeCount = Math.max(0, before.count + (state.likedByMe ? 1 : -1));
    paintLike();
    likeBtn.disabled = true;
    try {
      const r = await api(`/posts/${state.id}/like`, { method: 'POST' });
      state.likedByMe = r.liked;
      state.likeCount = r.likeCount;
    } catch (err) {
      state.likedByMe = before.liked;
      state.likeCount = before.count;
      toast(err.message);
    } finally {
      likeBtn.disabled = false;
      paintLike();
    }
  });

  card.append(h('div', { class: 'post-actions' }, likeBtn, commentBtn));

  // --- comments (loaded the first time they are opened)
  const panel = h('section', { class: 'comments', hidden: true });
  const list = h('div', { class: 'comment-list' });
  const moreBtn = h('button', { class: 'btn btn-ghost btn-sm', type: 'button', hidden: true }, 'Load more comments');
  const input = h('input', { type: 'text', maxlength: '300', placeholder: 'Write a comment…', 'aria-label': 'Write a comment' });
  const send = h('button', { class: 'btn btn-primary btn-sm', type: 'submit', disabled: true }, 'Send');
  const form = h('form', { class: 'comment-form' }, avatarEl(me, 'sm'), input, send);
  panel.append(list, moreBtn, form);
  card.append(panel);

  let loaded = false;
  let after = null;

  const setCommentCount = (n) => {
    state.commentCount = n;
    commentCount.textContent = String(n);
  };

  function commentItem(c) {
    const item = h('div', { class: 'comment' });
    const bubble = h('div', { class: 'comment-body' },
      h('div', { class: 'comment-head' },
        h('a', { class: 'comment-name', href: 'profile.html?u=' + encodeURIComponent(c.author.username) }, c.author.name),
        h('span', { class: 'post-sub' }, ' · ', timeEl(c.createdAt))),
      h('p', { class: 'comment-text' }, c.text));
    item.append(avatarEl(c.author, 'sm'), bubble);

    // The comment's author and the post's owner may delete it (the API enforces this too)
    if (c.author.id === me.id || state.isMine) {
      const del = h('button', { class: 'icon-btn danger', type: 'button', title: 'Delete comment', 'aria-label': 'Delete comment' });
      del.append(icon('trash'));
      del.addEventListener('click', async () => {
        const yes = await confirmDialog({ title: 'Delete comment?', message: 'This comment will be permanently removed.' });
        if (!yes) return;
        del.disabled = true;
        try {
          const r = await api('/comments/' + c.id, { method: 'DELETE' });
          item.remove();
          toast('Comment deleted', 'success');
          setCommentCount(r.commentCount);
        } catch (err) {
          del.disabled = false;
          toast(err.message);
        }
      });
      item.append(del);
    }
    return item;
  }

  async function loadComments() {
    moreBtn.disabled = true;
    try {
      const q = after ? `?after=${encodeURIComponent(after)}` : '';
      const r = await api(`/posts/${state.id}/comments${q}`);
      r.comments.forEach((c) => list.append(commentItem(c)));
      after = r.nextCursor;
      moreBtn.hidden = !after;
      loaded = true;
      if (!list.children.length) list.append(h('p', { class: 'muted no-comments' }, 'No comments yet. Be the first!'));
    } catch (err) {
      toast(err.message);
    } finally {
      moreBtn.disabled = false;
    }
  }

  moreBtn.addEventListener('click', loadComments);

  commentBtn.addEventListener('click', async () => {
    panel.hidden = !panel.hidden;
    commentBtn.setAttribute('aria-expanded', String(!panel.hidden));
    commentBtn.classList.toggle('active', !panel.hidden);
    if (!panel.hidden) {
      if (!loaded) await loadComments();
      input.focus();
    }
  });

  input.addEventListener('input', () => { send.disabled = !input.value.trim(); });

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const text = input.value.trim();
    if (!text) return;
    send.disabled = true;
    input.disabled = true;
    try {
      const r = await api(`/posts/${state.id}/comments`, { method: 'POST', body: { text } });
      const empty = list.querySelector('.no-comments');
      if (empty) empty.remove();
      // If older comments are still unloaded, the new one will arrive with them
      if (!after) list.append(commentItem(r.comment));
      setCommentCount(r.commentCount);
      input.value = '';
    } catch (err) {
      send.disabled = false;
      toast(err.message);
    } finally {
      input.disabled = false;
      input.focus();
    }
  });

  return card;
}
