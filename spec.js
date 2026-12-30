// The page of the spec: the sculpture becomes the chapter that is being read, or the file under the pointer. A line opens what it means.
(() => {
  const chaps = [...document.querySelectorAll('.chap')], canvas = document.querySelector('.scene canvas'), draw = window.stage?.(canvas, 'folder') ?? (() => {}), to = (f) => { const [n, a] = f.split(':'); draw(n, ...(a ? JSON.parse(`[${a}]`) : [])); }; let now = 'folder';
  const at = new IntersectionObserver((list) => { for (const e of list) if (e.isIntersecting) { now = e.target.dataset.form; to(now); } }, { rootMargin: '-55% 0px -44% 0px' }); chaps.forEach((c) => at.observe(c));
  for (const a of document.querySelectorAll('.tree-of a')) { for (const on of ['pointerenter', 'focus']) a.addEventListener(on, () => to(a.dataset.form)); for (const off of ['pointerleave', 'blur']) a.addEventListener(off, () => to(now)); }
  for (const leaf of document.querySelectorAll('.leaf')) {
    const rows = [...leaf.querySelectorAll('.has')], open = (r) => rows.forEach((x) => { const on = x === r && !x.classList.contains('on'); x.classList.toggle('on', on); x.setAttribute('aria-expanded', on); });
    rows.forEach((r) => { r.addEventListener('click', () => open(r)); r.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); open(r); } }); }); if (rows[0]) open(rows[Math.min(1, rows.length - 1)]);
  }
})();
