// Feed page: create post, load feed, suggested people.
(async function () {
  const me = await requireUser();
  if (!me) return;

  const feedEl = document.getElementById('feed');
  const statusEl = document.getElementById('feedStatus');
  const loadMoreBtn = document.getElementById('loadMore');

  /* ------------------------------------------------------------------ */
  /* Composer                                                            */
  /* ------------------------------------------------------------------ */
  const textEl = document.getElementById('postText');
  const countEl = document.getElementById('charCount');
  const postBtn = document.getElementById('postBtn');
  const imageInput = document.getElementById('imageInput');
  const previewBox = document.getElementById('imagePreview');
  const previewImg = document.getElementById('previewImg');
  const removeImageBtn = document.getElementById('removeImage');
  let selectedFile = null;

  document.getElementById('composerAvatar').append(avatarEl(me, 'md'));
  document.getElementById('imageIcon').append(icon('image'));
  removeImageBtn.append(icon('close'));

  function refreshComposer() {
    const len = textEl.value.length;
    countEl.textContent = `${len} / 500`;
    countEl.classList.toggle('warn', len > 450);
    postBtn.disabled = !(textEl.value.trim() || selectedFile);
  }

  function clearImage() {
    selectedFile = null;
    imageInput.value = '';
    if (previewImg.src.startsWith('blob:')) URL.revokeObjectURL(previewImg.src);
    previewImg.removeAttribute('src');
    previewBox.hidden = true;
    refreshComposer();
  }

  textEl.addEventListener('input', () => {
    textEl.style.height = 'auto';
    textEl.style.height = Math.min(textEl.scrollHeight, 200) + 'px';
    refreshComposer();
  });

  imageInput.addEventListener('change', () => {
    const file = imageInput.files[0];
    if (!file) return;
    if (!/^image\/(jpeg|png|gif|webp)$/.test(file.type)) {
      imageInput.value = '';
      return toast('Only JPEG, PNG, GIF or WebP images are allowed');
    }
    if (file.size > 2 * 1024 * 1024) {
      imageInput.value = '';
      return toast('Image is too large (max 2 MB)');
    }
    selectedFile = file;
    previewImg.src = URL.createObjectURL(file);
    previewBox.hidden = false;
    refreshComposer();
  });
  removeImageBtn.addEventListener('click', clearImage);

  postBtn.addEventListener('click', async () => {
    const text = textEl.value.trim();
    if (!text && !selectedFile) return;
    postBtn.disabled = true;
    postBtn.textContent = 'Posting…';
    try {
      let image = '';
      if (selectedFile) {
        const form = new FormData();
        form.append('image', selectedFile);
        image = (await api('/images', { method: 'POST', form })).url;
      }
      const { post } = await api('/posts', { method: 'POST', body: { text, image } });

      feedEl.prepend(postCard(post, me, { onDelete: afterDelete }));
      statusEl.hidden = true;
      textEl.value = '';
      textEl.style.height = 'auto';
      clearImage();
    } catch (err) {
      toast(err.message);
    } finally {
      postBtn.textContent = 'Post';
      refreshComposer();
    }
  });

  /* ------------------------------------------------------------------ */
  /* Feed loading                                                        */
  /* ------------------------------------------------------------------ */
  let cursor = null;
  let loading = false;
  let generation = 0; // bumps on reset so a slow old response cannot append stale posts

  function showEmpty() {
    statusEl.hidden = false;
    statusEl.textContent = 'Nothing here yet. Write your first post above, or follow people to fill your feed.';
  }
  function afterDelete() {
    if (!feedEl.children.length) showEmpty();
  }

  async function loadFeed({ reset = false } = {}) {
    if (reset) {
      generation++;
      cursor = null;
      loading = false;
      feedEl.replaceChildren();
      loadMoreBtn.hidden = true;
      statusEl.hidden = false;
      statusEl.textContent = 'Loading your feed…';
    }
    if (loading) return;
    loading = true;
    const mine = generation;
    loadMoreBtn.disabled = true;
    try {
      const q = cursor ? `?before=${encodeURIComponent(cursor)}` : '';
      const r = await api('/posts/feed' + q);
      if (mine !== generation) return;
      r.posts.forEach((p) => feedEl.append(postCard(p, me, { onDelete: afterDelete })));
      cursor = r.nextCursor;
      loadMoreBtn.hidden = !cursor;
      if (feedEl.children.length) statusEl.hidden = true;
      else showEmpty();
    } catch (err) {
      if (mine !== generation) return;
      statusEl.hidden = false;
      statusEl.textContent = 'Could not load the feed. ' + err.message;
      toast(err.message);
    } finally {
      if (mine === generation) {
        loading = false;
        loadMoreBtn.disabled = false;
      }
    }
  }
  loadMoreBtn.addEventListener('click', () => loadFeed());

  /* ------------------------------------------------------------------ */
  /* Who to follow                                                       */
  /* ------------------------------------------------------------------ */
  const sugEl = document.getElementById('suggestions');

  async function loadSuggestions() {
    try {
      const r = await api('/users/suggestions');
      if (!r.users.length) {
        sugEl.replaceChildren(h('p', { class: 'muted side-empty' }, "You're following everyone for now."));
        return;
      }
      sugEl.replaceChildren(...r.users.map((u) => userRow(u, {
        // After following: the feed now includes their posts, and the list gets a fresh suggestion
        onFollowChange: () => { loadFeed({ reset: true }); setTimeout(loadSuggestions, 500); },
      })));
    } catch (err) {
      sugEl.replaceChildren(h('p', { class: 'muted side-empty' }, 'Could not load suggestions.'));
    }
  }

  refreshComposer();
  loadFeed();
  loadSuggestions();
})();
