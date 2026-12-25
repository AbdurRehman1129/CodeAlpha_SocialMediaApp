// SocialHub – animation helpers (drop-in). Needs css/animations.css. Does not change app logic.
(function () {
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---- Scroll progress bar + navbar shadow ---- */
  const bar = document.createElement('div');
  bar.id = 'scrollProgress';
  document.body.append(bar);
  let ticking = false;
  function onScroll() {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(() => {
      const max = document.documentElement.scrollHeight - innerHeight;
      bar.style.transform = `scaleX(${max > 0 ? Math.min(1, scrollY / max) : 0})`;
      const nav = document.getElementById('navbar');
      if (nav) nav.classList.toggle('scrolled', scrollY > 8);
      ticking = false;
    });
  }
  addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  /* ---- Reveal posts as they scroll into view (staggered per batch) ---- */
  const io = 'IntersectionObserver' in window && !reduce
    ? new IntersectionObserver((entries) => {
        entries.forEach((e) => {
          if (!e.isIntersecting) return;
          e.target.classList.add('in');
          io.unobserve(e.target);
        });
      }, { threshold: 0.08, rootMargin: '0px 0px -30px 0px' })
    : null;

  let batch = 0;
  function reveal(el) {
    if (!io || el.dataset.revealed) return;
    el.dataset.revealed = '1';
    el.style.setProperty('--i', Math.min(batch++, 6));
    el.classList.add('reveal');
    io.observe(el);
    setTimeout(() => { el.style.removeProperty('--i'); }, 1200);
  }

  /* ---- Count-up for profile numbers (first render only) ---- */
  let statsDone = false;
  function countUp(root) {
    if (statsDone || reduce) return;
    const nums = root.querySelectorAll('.stat strong');
    if (!nums.length) return;
    statsDone = true;
    nums.forEach((n) => {
      const target = parseInt(n.textContent, 10);
      if (!target || target < 1) return;
      const start = performance.now();
      const dur = 900;
      (function tick(t) {
        const p = Math.min(1, (t - start) / dur);
        n.textContent = String(Math.round(target * (1 - Math.pow(1 - p, 3))));
        if (p < 1) requestAnimationFrame(tick);
        else n.textContent = String(target);
      })(start);
    });
  }

  /* ---- Watch the DOM so existing code gets animated automatically ---- */
  const mo = new MutationObserver((muts) => {
    batch = 0;
    for (const m of muts) {
      // login errors: shake the card
      if (m.target.classList && m.target.classList.contains('form-error') && m.target.textContent.trim()) {
        const card = document.querySelector('.auth-card');
        if (card) { card.classList.remove('shake'); void card.offsetWidth; card.classList.add('shake'); }
      }
      // loading text: shimmer placeholder
      const st = m.target.classList && m.target.classList.contains('feed-status') ? m.target : null;
      if (st) st.classList.toggle('is-loading', /^Loading/i.test(st.textContent.trim()) && !st.hidden);

      m.addedNodes.forEach((n) => {
        if (n.nodeType !== 1) return;
        if (n.matches('.post')) reveal(n);
        else if (n.matches('.profile') || n.querySelector('.profile')) countUp(n);
        if (n.matches('.stat strong')) return;
      });
      // numbers that changed (likes / comments): small bounce
      if (m.type === 'characterData' && m.target.parentElement && m.target.parentElement.closest('.action')) {
        const s = m.target.parentElement;
        s.classList.remove('bump'); void s.offsetWidth; s.classList.add('bump');
      }
    }
  });
  mo.observe(document.body, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ['hidden'] });
  document.querySelectorAll('.feed-status').forEach((s) => s.classList.toggle('is-loading', /^Loading/i.test(s.textContent.trim())));

  /* ---- Click effects: button ripple + heart burst ---- */
  document.addEventListener('click', (e) => {
    const btn = e.target.closest('.btn');
    if (btn && !btn.disabled && !reduce) {
      const r = btn.getBoundingClientRect();
      const d = Math.max(r.width, r.height);
      const dot = document.createElement('span');
      dot.className = 'ripple';
      dot.style.cssText = `width:${d}px;height:${d}px;left:${e.clientX - r.left - d / 2}px;top:${e.clientY - r.top - d / 2}px`;
      btn.append(dot);
      setTimeout(() => dot.remove(), 650);
    }
    const like = e.target.closest('.action[aria-label="Like"]');
    // the app toggles .liked before this handler runs, so only burst when it just became liked
    if (like && like.classList.contains('liked') && !reduce) {
      const r = like.getBoundingClientRect();
      const cx = r.left + 24, cy = r.top + r.height / 2;
      for (let i = 0; i < 14; i++) {
        const p = document.createElement('span');
        const ang = (Math.PI * 2 * i) / 14 + Math.random() * 0.4;
        const dist = 30 + Math.random() * 34;
        p.className = 'heart-particle ' + 'hhas'[i % 4];
        p.style.left = cx + 'px';
        p.style.top = cy + 'px';
        p.style.setProperty('--dx', Math.cos(ang) * dist + 'px');
        p.style.setProperty('--dy', Math.sin(ang) * dist + 'px');
        document.body.append(p);
        setTimeout(() => p.remove(), 800);
      }
    }
  });
})();
