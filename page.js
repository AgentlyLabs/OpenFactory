// Copying, the stars of the repository.
for (const b of document.querySelectorAll('[data-copy]')) {
  const words = b.querySelector('span'), was = words.textContent, art = b.querySelector('svg'), icon = art.innerHTML;
  b.onclick = async () => {
    try { await navigator.clipboard.writeText(document.querySelector(b.dataset.copy).textContent); words.textContent = 'Copied'; art.innerHTML = '<path d="m5 12.5 4.5 4.5L19 7.5"/>'; b.classList.add('did'); } catch { words.textContent = 'Select and copy it'; }
    setTimeout(() => { words.textContent = was; art.innerHTML = icon; b.classList.remove('did'); }, 1800);
  };
}

fetch('https://api.github.com/repos/AgentlyLabs/OpenFactory').then((r) => (r.ok ? r.json() : null)).then((d) => {
  if (!Number.isFinite(d?.stargazers_count)) return;
  for (const b of document.querySelectorAll('[data-stars]')) { b.textContent = d.stargazers_count.toLocaleString('en'); b.closest('.stars').hidden = false; }
}).catch(() => {});

// The film opens over the page, and stops when it is closed.
{ const film = document.querySelector('dialog.film'), open = document.querySelector('[data-film]'), v = film?.querySelector('video');
  if (film && open) { open.onclick = () => { film.showModal(); v.play().catch(() => {}); }; film.onclick = (e) => { if (e.target === film || e.target.closest('.shut')) film.close(); }; film.onclose = () => v.pause(); } }
