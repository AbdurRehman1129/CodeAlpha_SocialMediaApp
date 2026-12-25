// Profile page: header with counts, follow / edit button, followers & following lists, the user's posts.
(async function () {
  let me = await requireUser();
  if (!me) return;

  const headerEl = document.getElementById('profileHeader');
  const postsEl = document.getElementById('posts');
  const statusEl = document.getElementById('postsStatus');
  const headingEl = document.getElementById('postsHeading');
  const loadMoreBtn = document.getElementById('loadMore');

  // profile.html?u=sara_ahmed   (no ?u= means your own profile)
  const username = (new URLSearchParams(location.search).get('u') || me.username).trim().toLowerCase();
  let profile = null;

  /* ------------------------------------------------------------------ */
  /* Header                                                              */
  /* ------------------------------------------------------------------ */
  const stat = (key, label, value, onClick) => {
    const inner = [h('strong', {}, String(value)), h('span', {}, ' ' + label)];
    return onClick
      ? h('button', { class: 'stat stat-btn', 'data-stat': key, type: 'button', onclick: onClick }, inner)
      : h('div', { class: 'stat', 'data-stat': key }, inner);
  };

  function renderHeader() {
    const p = profile;
    document.title = `${p.name} (@${p.username}) · SocialHub`;

    let action = null;
    if (p.isMe) {
      action = h('button', { class: 'btn btn-ghost', type: 'button', onclick: openEditModal }, 'Edit profile');
    } else {
      action = followButton(p, {
        // Only touch the count: re-rendering the button under the mouse would flash "Unfollow"
        onChange: (r) => {
          p.followersCount = r.followersCount;
          const n = headerEl.querySelector('[data-stat="followers"] strong');
          if (n) n.textContent = String(r.followersCount);
        },
      });
      action.classList.remove('btn-sm');
    }

    const joined = p.createdAt
      ? 'Joined ' + new Date(p.createdAt).toLocaleDateString(undefined, { month: 'long', year: 'numeric' })
      : null;

    headerEl.replaceChildren(
      h('div', { class: 'card profile' },
        h('div', { class: 'profile-banner' }),
        h('div', { class: 'profile-body' },
          h('div', { class: 'profile-top' },
            avatarEl(p, 'lg'),
            h('div', { class: 'profile-action' }, action)),
          h('h1', { class: 'profile-name' }, p.name),
          h('p', { class: 'profile-username' }, '@' + p.username),
          p.bio ? h('p', { class: 'profile-bio' }, p.bio) : (p.isMe ? h('p', { class: 'profile-bio muted' }, 'You have not written a bio yet.') : null),
          joined ? h('p', { class: 'profile-joined muted' }, joined) : null,
          h('div', { class: 'stats' },
            stat('posts', 'Posts', p.postsCount),
            stat('followers', 'Followers', p.followersCount, () => openList('Followers', 'followers')),
            stat('following', 'Following', p.followingCount, () => openList('Following', 'following'))))));
  }

  async function refreshProfile() {
    try {
      profile = (await api('/users/' + encodeURIComponent(username))).user;
      renderHeader();
    } catch { /* keep what is on screen */ }
  }

  /* ------------------------------------------------------------------ */
  /* Followers / Following modal                                         */
  /* ------------------------------------------------------------------ */
  async function openList(title, which) {
    const body = h('div', { class: 'modal-list' }, h('p', { class: 'muted modal-empty' }, 'Loading…'));
    const modal = openModal(title, body);
    // Following someone from inside the list changes the counts, so refresh them when it closes
    modal.onClose(refreshProfile);
    try {
      const r = await api(`/users/${encodeURIComponent(username)}/${which}`);
      body.replaceChildren(...(r.users.length
        ? r.users.map((u) => userRow(u))
        : [h('p', { class: 'muted modal-empty' }, which === 'followers' ? 'No followers yet.' : 'Not following anyone yet.')]));
    } catch (err) {
      body.replaceChildren(h('p', { class: 'muted modal-empty' }, err.message));
    }
  }

  /* ------------------------------------------------------------------ */
  /* Change password                                                     */
  /* ------------------------------------------------------------------ */
  function openChangePasswordModal() {
    const mk = (auto, ph) => h('input', { type: 'password', autocomplete: auto, placeholder: ph, required: true, maxlength: '72' });
    const cur = mk('current-password', 'Your current password');
    const next = mk('new-password', 'At least 6 characters');
    const again = mk('new-password', 'Repeat the new password');
    next.minLength = 6;
    const err = h('p', { class: 'form-error', role: 'alert' });
    const cancel = h('button', { class: 'btn btn-ghost', type: 'button' }, 'Cancel');
    const ok = h('button', { class: 'btn btn-primary', type: 'submit' }, 'Change password');
    const form = h('form', { class: 'edit-form', novalidate: true },
      h('label', { class: 'field' }, 'Current password', passwordToggle(cur)),
      h('label', { class: 'field' }, 'New password', passwordToggle(next)),
      h('label', { class: 'field' }, 'Confirm new password', passwordToggle(again)),
      err,
      h('div', { class: 'modal-actions' }, cancel, ok));
    const modal = openModal('Change password', form, { small: true });
    cancel.addEventListener('click', modal.close);
    cur.focus();

    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      err.textContent = '';
      if (!cur.value || !next.value) { err.textContent = 'Fill in all the fields'; return; }
      if (next.value.length < 6) { err.textContent = 'New password must be at least 6 characters'; return; }
      if (next.value !== again.value) { err.textContent = 'The new passwords do not match'; return; }
      ok.disabled = true;
      ok.textContent = 'Saving…';
      try {
        const r = await api('/auth/password', { method: 'PUT', body: { currentPassword: cur.value, newPassword: next.value } });
        Auth.save(r.token, r.user); // fresh token for this device
        modal.close();
        toast('Password changed', 'success');
      } catch (e2) {
        err.textContent = e2.message;
        ok.disabled = false;
        ok.textContent = 'Change password';
      }
    });
  }

  /* ------------------------------------------------------------------ */
  /* Delete account                                                      */
  /* ------------------------------------------------------------------ */
  function openDeleteAccountModal() {
    const pw = h('input', { type: 'password', autocomplete: 'current-password', placeholder: 'Your password', required: true });
    const err = h('p', { class: 'form-error', role: 'alert' });
    const cancel = h('button', { class: 'btn btn-ghost', type: 'button' }, 'Cancel');
    const ok = h('button', { class: 'btn btn-danger', type: 'submit' }, 'Delete my account');
    const form = h('form', { class: 'confirm-body' },
      h('p', { class: 'confirm-text' }, 'This permanently deletes your account, posts, comments, likes and photos. This cannot be undone. Enter your password to confirm.'),
      h('label', { class: 'field' }, 'Password', passwordToggle(pw)),
      err,
      h('div', { class: 'modal-actions' }, cancel, ok));
    const modal = openModal('Delete account?', form, { small: true });
    cancel.addEventListener('click', modal.close);
    pw.focus();

    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      err.textContent = '';
      if (!pw.value) { err.textContent = 'Enter your password'; return; }
      ok.disabled = true;
      ok.textContent = 'Deleting…';
      try {
        await api('/users/me', { method: 'DELETE', body: { password: pw.value } });
        Auth.clear();
        location.href = 'login.html?deleted=1';
      } catch (e2) {
        err.textContent = e2.message;
        ok.disabled = false;
        ok.textContent = 'Delete my account';
      }
    });
  }

  /* ------------------------------------------------------------------ */
  /* Edit profile modal                                                  */
  /* ------------------------------------------------------------------ */
  function openEditModal() {
    let newFile = null;     // a freshly chosen photo
    let removeAvatar = false;

    const nameIn = h('input', { type: 'text', maxlength: '50', value: profile.name, required: true });
    const bioIn = h('textarea', { rows: '3', maxlength: '160', placeholder: 'Tell people about yourself' });
    bioIn.value = profile.bio || '';
    const bioCount = h('span', { class: 'char-count' }, `${bioIn.value.length} / 160`);
    bioIn.addEventListener('input', () => { bioCount.textContent = `${bioIn.value.length} / 160`; });

    const avatarBox = h('div', { class: 'edit-avatar' });
    const fileIn = h('input', { type: 'file', accept: 'image/jpeg,image/png,image/gif,image/webp', hidden: true });
    const errorEl = h('p', { class: 'form-error', role: 'alert' });

    function paintAvatar() {
      let preview;
      if (newFile) {
        preview = h('img', { class: 'avatar avatar-lg', src: URL.createObjectURL(newFile), alt: '' });
      } else {
        preview = avatarEl(removeAvatar ? { ...profile, avatar: '' } : profile, 'lg');
      }
      const hasPhoto = newFile || (profile.avatar && !removeAvatar);
      avatarBox.replaceChildren(
        preview,
        h('div', { class: 'edit-avatar-actions' },
          h('button', { class: 'btn btn-ghost btn-sm', type: 'button', onclick: () => fileIn.click() }, hasPhoto ? 'Change photo' : 'Add photo'),
          hasPhoto ? h('button', { class: 'btn btn-ghost btn-sm', type: 'button', onclick: () => { newFile = null; removeAvatar = true; paintAvatar(); } }, 'Remove') : null));
    }
    paintAvatar();

    fileIn.addEventListener('change', () => {
      const f = fileIn.files[0];
      fileIn.value = '';
      if (!f) return;
      if (!/^image\/(jpeg|png|gif|webp)$/.test(f.type)) return toast('Only JPEG, PNG, GIF or WebP images are allowed');
      if (f.size > 2 * 1024 * 1024) return toast('Image is too large (max 2 MB)');
      newFile = f;
      removeAvatar = false;
      paintAvatar();
    });

    const saveBtn = h('button', { class: 'btn btn-primary', type: 'submit' }, 'Save');
    const cancelBtn = h('button', { class: 'btn btn-ghost', type: 'button' }, 'Cancel');
    const pwBtn = h('button', { class: 'btn btn-ghost btn-sm', type: 'button' }, 'Change password');
    const delBtn = h('button', { class: 'btn btn-danger btn-sm', type: 'button' }, 'Delete account');
    const form = h('form', { class: 'edit-form' },
      avatarBox, fileIn,
      h('label', { class: 'field' }, 'Name', nameIn),
      h('label', { class: 'field' }, 'Bio', bioIn, h('div', { class: 'field-foot' }, bioCount)),
      errorEl,
      h('div', { class: 'modal-actions' }, cancelBtn, saveBtn),
      h('div', { class: 'security-row' },
        h('div', {}, h('strong', {}, 'Password'), h('p', { class: 'muted' }, 'Change the password you use to log in.')),
        pwBtn),
      h('div', { class: 'danger-zone' },
        h('div', {}, h('strong', {}, 'Delete account'), h('p', { class: 'muted' }, 'Permanently remove your account, posts, comments and photos.')),
        delBtn));

    const modal = openModal('Edit profile', form);
    cancelBtn.addEventListener('click', modal.close);
    pwBtn.addEventListener('click', () => { modal.close(); openChangePasswordModal(); });
    delBtn.addEventListener('click', () => { modal.close(); openDeleteAccountModal(); });

    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      errorEl.textContent = '';
      const name = nameIn.value.trim();
      const bio = bioIn.value.trim();
      if (name.length < 2) { errorEl.textContent = 'Name must be 2 to 50 characters'; return; }

      const updates = {};
      if (name !== profile.name) updates.name = name;
      if (bio !== (profile.bio || '')) updates.bio = bio;
      if (removeAvatar) updates.avatar = '';

      saveBtn.disabled = true;
      saveBtn.textContent = 'Saving…';
      try {
        if (newFile) {
          const fd = new FormData();
          fd.append('image', newFile);
          updates.avatar = (await api('/images', { method: 'POST', form: fd })).url;
        }
        if (!Object.keys(updates).length) { modal.close(); return; }

        const r = await api('/users/me', { method: 'PUT', body: updates });
        profile = r.user;
        me = { ...me, name: profile.name, bio: profile.bio, avatar: profile.avatar };
        Auth.setUser(me);
        renderNavbar(me);
        renderHeader();
        modal.close();
        toast('Profile updated', 'success');
        loadPosts({ reset: true }); // post cards show your name and photo too
      } catch (err) {
        errorEl.textContent = err.message;
        saveBtn.disabled = false;
        saveBtn.textContent = 'Save';
      }
    });
  }

  /* ------------------------------------------------------------------ */
  /* Posts                                                               */
  /* ------------------------------------------------------------------ */
  let cursor = null;
  let loading = false;
  let generation = 0;

  function showEmpty() {
    statusEl.hidden = false;
    statusEl.textContent = profile.isMe ? "You haven't posted anything yet." : 'No posts yet.';
  }
  function afterDelete() {
    profile.postsCount = Math.max(0, profile.postsCount - 1);
    renderHeader();
    if (!postsEl.children.length) showEmpty();
  }

  async function loadPosts({ reset = false } = {}) {
    if (reset) {
      generation++;
      cursor = null;
      loading = false;
      postsEl.replaceChildren();
      loadMoreBtn.hidden = true;
      statusEl.hidden = false;
      statusEl.textContent = 'Loading posts…';
    }
    if (loading) return;
    loading = true;
    const mine = generation;
    loadMoreBtn.disabled = true;
    try {
      const q = cursor ? `?before=${encodeURIComponent(cursor)}` : '';
      const r = await api(`/posts/user/${encodeURIComponent(username)}${q}`);
      if (mine !== generation) return;
      r.posts.forEach((p) => postsEl.append(postCard(p, me, { onDelete: afterDelete })));
      cursor = r.nextCursor;
      loadMoreBtn.hidden = !cursor;
      if (postsEl.children.length) statusEl.hidden = true;
      else showEmpty();
    } catch (err) {
      if (mine !== generation) return;
      statusEl.hidden = false;
      statusEl.textContent = 'Could not load posts. ' + err.message;
    } finally {
      if (mine === generation) {
        loading = false;
        loadMoreBtn.disabled = false;
      }
    }
  }
  loadMoreBtn.addEventListener('click', () => loadPosts());

  /* ------------------------------------------------------------------ */
  /* Start                                                               */
  /* ------------------------------------------------------------------ */
  try {
    profile = (await api('/users/' + encodeURIComponent(username))).user;
  } catch (err) {
    document.title = 'Not found · SocialHub';
    statusEl.hidden = true;
    headerEl.replaceChildren(
      h('div', { class: 'card not-found' },
        h('h1', {}, 'User not found'),
        h('p', { class: 'muted' }, err.message === 'User not found'
          ? `There is no account called @${username}.`
          : err.message),
        h('a', { class: 'btn btn-primary', href: 'index.html' }, 'Back to home')));
    return;
  }
  renderHeader();
  headingEl.hidden = false;
  loadPosts();
})();
