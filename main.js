(function () {
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  // ?static：跳过动画直接显示全部内容（用于截图/打印预览）
  if (location.search.includes('static')) {
    document.documentElement.classList.add('static');
    document.querySelectorAll('img[loading]').forEach(i => i.removeAttribute('loading'));
  }

  // 滚动入场
  const io = new IntersectionObserver(es => es.forEach(e => {
    if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); }
  }), { threshold: .12 });
  document.querySelectorAll('.reveal').forEach(el => io.observe(el));

  // 阅读进度 + 导航样式
  const bar = document.querySelector('.progress');
  const nav = document.querySelector('.nav');
  const links = document.querySelectorAll('.nav-links a');
  const map = new Map(Array.from(links).map(a => [a.getAttribute('href').slice(1), a]));
  const secIO = new IntersectionObserver(es => es.forEach(e => {
    if (e.isIntersecting && map.has(e.target.id)) {
      links.forEach(a => a.classList.remove('active'));
      map.get(e.target.id).classList.add('active');
    }
  }), { rootMargin: '-45% 0px -50% 0px' });
  document.querySelectorAll('section[id], footer[id]').forEach(s => secIO.observe(s));
  const onScroll = () => {
    const h = document.documentElement;
    const max = h.scrollHeight - h.clientHeight;
    bar.style.width = (max > 0 ? h.scrollTop / max * 100 : 0) + '%';
    nav.classList.toggle('scrolled', h.scrollTop > 10);
  };
  addEventListener('scroll', onScroll, { passive: true });
  addEventListener('resize', onScroll, { passive: true });
  onScroll();

  // 轮播：自动翻阅，悬停暂停，点击圆点切换
  document.querySelectorAll('.carousel').forEach(c => {
    const slides = Array.from(c.querySelectorAll('.slide'));
    let i = 0, timer;
    const dots = document.createElement('div');
    dots.className = 'dots-c';
    slides.forEach((_, n) => {
      const b = document.createElement('button');
      b.setAttribute('aria-label', '第 ' + (n + 1) + ' 张');
      b.addEventListener('click', e => { e.stopPropagation(); go(n); start(); });
      dots.appendChild(b);
    });
    c.appendChild(dots);
    function go(n) {
      i = (n + slides.length) % slides.length;
      slides.forEach((s, k) => s.classList.toggle('active', k === i));
      dots.querySelectorAll('button').forEach((b, k) => b.classList.toggle('on', k === i));
    }
    function start() {
      clearInterval(timer);
      if (!reduced) timer = setInterval(() => go(i + 1), +c.dataset.interval || 3500);
    }
    c.addEventListener('mouseenter', () => clearInterval(timer));
    c.addEventListener('mouseleave', start);
    // 触屏左右滑动切换
    let sx = 0, sy = 0, swiped = false;
    c.addEventListener('pointerdown', e => { sx = e.clientX; sy = e.clientY; swiped = false; });
    c.addEventListener('pointerup', e => {
      const dx = e.clientX - sx, dy = e.clientY - sy;
      if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy)) {
        swiped = true; go(i + (dx < 0 ? 1 : -1)); start();
      }
    });
    c.addEventListener('click', e => {
      if (!swiped) return;
      swiped = false; e.preventDefault(); e.stopPropagation();
    }, true);
    go(0); start();
  });

  // 灯箱
  const items = Array.from(document.querySelectorAll('[data-full]'));
  const lb = document.getElementById('lightbox');
  const img = lb.querySelector('img');
  const cap = lb.querySelector('figcaption');
  let idx = 0;
  function show(i) {
    idx = (i + items.length) % items.length;
    img.src = items[idx].dataset.full;
    img.alt = items[idx].dataset.cap || '';
    cap.textContent = items[idx].dataset.cap || '';
  }
  let lastFocus = null;
  function open(i) {
    lastFocus = document.activeElement;
    show(i); lb.hidden = false; document.body.style.overflow = 'hidden';
    lb.querySelector('.lb-close').focus({ preventScroll: true });
  }
  function close() {
    lb.hidden = true; document.body.style.overflow = ''; img.src = '';
    if (lastFocus && lastFocus.focus) lastFocus.focus({ preventScroll: true });
  }
  items.forEach((el, i) => el.addEventListener('click', () => open(i)));
  document.querySelectorAll('[data-open]').forEach(btn => btn.addEventListener('click', () => {
    const at = items.findIndex(el => el.dataset.full === btn.dataset.open);
    open(at >= 0 ? at : 0);
    img.src = btn.dataset.open; img.alt = btn.dataset.cap || ''; cap.textContent = btn.dataset.cap || '';
  }));
  lb.querySelector('.lb-close').addEventListener('click', close);
  lb.querySelector('.lb-prev').addEventListener('click', e => { e.stopPropagation(); show(idx - 1); });
  lb.querySelector('.lb-next').addEventListener('click', e => { e.stopPropagation(); show(idx + 1); });
  // 灯箱：触屏左右滑动切换图片
  let lx = 0, ly = 0, lbSwiped = false;
  lb.addEventListener('pointerdown', e => { if (e.target.closest('button')) return; lx = e.clientX; ly = e.clientY; lbSwiped = false; });
  lb.addEventListener('pointerup', e => {
    if (e.target.closest('button')) return;
    const dx = e.clientX - lx, dy = e.clientY - ly;
    if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy)) { lbSwiped = true; show(idx + (dx < 0 ? 1 : -1)); }
  });
  lb.addEventListener('click', e => {
    if (e.target === lb && !lbSwiped) close();
    lbSwiped = false;
  });
  document.addEventListener('keydown', e => {
    if (lb.hidden) return;
    if (e.key === 'Escape') close();
    if (e.key === 'ArrowLeft') show(idx - 1);
    if (e.key === 'ArrowRight') show(idx + 1);
  });

  // 被其他页面以 iframe 嵌入时，把页面实际高度同步给父页面，避免出现空白或裁切
  if (window.parent !== window) {
    document.querySelectorAll('img[loading]').forEach(i => i.removeAttribute('loading'));
    const postHeight = () => window.parent.postMessage({ type: 'resume-height', height: document.body.scrollHeight }, '*');
    postHeight();
    addEventListener('load', postHeight);
    addEventListener('resize', postHeight);
    if ('ResizeObserver' in window) new ResizeObserver(postHeight).observe(document.body);
    setTimeout(postHeight, 800);
  }
})();