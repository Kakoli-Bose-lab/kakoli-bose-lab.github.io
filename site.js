// Menu, publication list and team list. Content lives in the data folder.
{
  const $ = id => document.getElementById(id);
  const el = (tag, text, cls) => {
    const e = document.createElement(tag);
    if (text != null) e.textContent = text;
    if (cls) e.className = cls;
    return e;
  };

  // Phone menu
  const nav = $('nav'), menu = $('menu');
  const setMenu = open => { nav.classList.toggle('open', open); menu.setAttribute('aria-expanded', open); };
  menu.onclick = () => setMenu(!nav.classList.contains('open'));
  nav.onclick = e => { if (e.target.tagName === 'A') setMenu(false); };

  // Publications
  const papers = window.PUBLICATIONS || [], FIRST = 8;
  let topic = 'All', showAll = false;

  const authors = text => {
    const p = el('p');
    text.split(', ').forEach((name, i) => {
      if (i) p.append(', ');
      p.append(name === 'Bose K' ? el('strong', name) : name);
    });
    return p;
  };

  const draw = () => {
    const words = $('q').value.toLowerCase().split(/\s+/).filter(Boolean);
    const found = papers.filter(p => {
      const text = `${p.title} ${p.authors} ${p.journal} ${p.year}`.toLowerCase();
      return (topic === 'All' || p.topic === topic) && words.every(w => text.includes(w));
    });
    const full = showAll || words.length > 0 || topic !== 'All';
    const shown = full ? found : found.slice(0, FIRST);
    $('papers').replaceChildren(...shown.map(p => {
      const li = el('li'), box = el('div'), a = el('a', p.title), j = el('p');
      a.href = 'https://doi.org/' + p.doi;
      j.append(el('i', p.journal));
      box.append(a, authors(p.authors), j);
      li.append(el('b', p.year), box);
      return li;
    }));
    $('count').textContent = found.length
      ? `Showing ${shown.length} of ${found.length} papers, newest first`
      : 'No papers match. Try a shorter search or another topic.';
    $('more').hidden = shown.length === found.length;
    for (const b of $('topics').children) b.setAttribute('aria-pressed', b.textContent === topic);
  };

  for (const name of ['All', ...new Set(papers.map(p => p.topic))].sort((a, b) => (a === 'Other work') - (b === 'Other work'))) {
    const b = el('button', name);
    b.type = 'button';
    b.onclick = () => { topic = name; draw(); };
    $('topics').append(b);
  }
  $('q').oninput = draw;
  $('more').onclick = () => { showAll = true; draw(); };
  draw();

  // Team: each heading shows only when it has people in it
  for (const [heading, list] of [['Lab members', window.TEAM], ['Alumni', window.ALUMNI]]) {
    if (!list || !list.length) continue;
    const grid = el('div', null, 'members');
    for (const m of list) {
      const card = el('div'), pic = el('div', null, 'portrait');
      pic.append(el('span', m.name.split(/\s+/).map(w => w[0]).slice(0, 2).join('')));
      if (m.photo) {
        const img = el('img');
        img.alt = m.name;
        if (m.focus) img.style.objectPosition = m.focus + ' top';
        img.onerror = () => img.remove();
        img.src = 'images/' + m.photo;
        pic.append(img);
      }
      const text = el('div', null, 'member-text');
      text.append(el('p', m.role, 'role'), el('h4', m.name));
      const rows = [['Research', m.bio], ['About', m.about], ['Hobbies', m.hobbies]].filter(r => r[1]);
      if (rows.length) {
        const dl = el('dl');
        for (const [label, value] of rows) {
          const row = el('div');
          row.append(el('dt', label), el('dd', value));
          dl.append(row);
        }
        text.append(dl);
      }
      if (m.motto) text.append(el('p', '\u201c' + m.motto + '\u201d', 'motto'));
      card.append(pic, text);
      grid.append(card);
    }
    $('team').append(el('h3', heading), grid);
  }
}
