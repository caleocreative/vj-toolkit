{
const APP = document.getElementById('app');
// The newest launcher in the Vault. These links stay the same with every release, so no version here.
const DOWNLOAD = {
  mac: 'https://github.com/caleocreative/vault/releases/latest/download/VJ-Toolkit-macos-arm64.dmg',
  win: 'https://github.com/caleocreative/vault/releases/latest/download/VJ-Toolkit-windows-x64-setup.exe',
};
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const IS_MAC = /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent);
let OS = IS_MAC ? 'mac' : 'win';

const REEL = ['glitch','pixelsort','heatmap','ascii','refract','refractmx','copycat','mosh','benday','flashbang','letrix'];
const TABS = ['tools', 'plugins', 'after-effects'];
// Extra software a tool needs, from "requires" in its tool.json. Resolume, hardware and other kit tools are left out.
const NEED = {
  ndi: {pre:'', name:'the NDI Runtime', href:'https://ndi.video/tools/', post:''},
  loopmidi: {pre:'On Windows ', name:'loopMIDI', href:'https://www.tobias-erichsen.de/software/loopmidi.html', post:' for virtual MIDI ports (macOS has them built in)'},
};
function needsHtml(it){
  const n = (it.requires || []).map(k => NEED[k]).filter(Boolean);
  if (!n.length && !it.needs) return '';
  return `<p class="needs">${it.needs ? esc(it.needs) + ' ' : ''}${n.map(r => `${r.pre ? esc(r.pre) + 'you' : 'You'} also need <a href="${r.href}" target="_blank" rel="noopener">${esc(r.name)}</a>${esc(r.post)}.`).join(' ')}</p>`;
}

const FLOWS = {};
const TOOL_CATS = [['control','Control'],['show','Show & Time'],['mapping','Mapping'],['pixel','Pixel & DMX'],['prep','Prep & Test'],['backup','Backup'],['fun','Miscellaneous'],['core','Core']];

// A picture in two sizes: the browser takes the one that fits, the space is reserved before it arrives.
const SIZES = {shot:'(max-width:1200px) 95vw, 1120px', grid:'(max-width:640px) 95vw, 620px'};
const small = s => s.m ? s.file.replace('.avif', '-m.avif') : s.file;
const srcs = (s, where, d = '') => `${d}src="${esc(small(s))}"${s.m ? ` ${d}srcset="${esc(small(s))} 1280w, ${esc(s.file)} ${s.w}w" sizes="${SIZES[where]}"` : ''} width="${s.w}" height="${s.h}" decoding="async"`;

// Stills that cross-fade every two seconds, only while they are on screen. The next one is loaded before it is shown.
const STILL = matchMedia('(prefers-reduced-motion: reduce)');
const slidesHtml = it => `<div class="slides" role="img" aria-label="${esc(it.name)}: ${esc(it.shots.map(s => s.caption).join('. '))}">${it.shots.map((s, k) => k ? `<img ${srcs(s, 'shot', 'data-')} alt="">` : `<img class="on" ${srcs(s, 'shot')} fetchpriority="high" alt="">`).join('')}</div>`;
const load = im => { if (im.dataset.src) { if (im.dataset.srcset) { im.srcset = im.dataset.srcset; delete im.dataset.srcset; } im.src = im.dataset.src; delete im.dataset.src; } };
const watcher = new IntersectionObserver(es => es.forEach(e => {
  const el = e.target, imgs = [...el.children];
  clearInterval(el.timer); clearTimeout(el.wait);
  if (!e.isIntersecting || imgs.length < 2 || STILL.matches) return;
  let k = imgs.findIndex(i => i.classList.contains('on'));
  load(imgs[(k + 1) % imgs.length]);
  const step = () => {
    if (!el.isConnected) return clearInterval(el.timer);
    const next = imgs[(k + 1) % imgs.length];
    if (!next.complete || !next.naturalWidth) return;
    imgs.forEach((im, i) => { im.classList.toggle('prev', i === k); im.classList.toggle('on', im === next); });
    k = (k + 1) % imgs.length;
    load(imgs[(k + 1) % imgs.length]);
  };
  el.wait = setTimeout(() => { el.timer = setInterval(step, 2000); }, +el.dataset.offset || 0);
}), {rootMargin:'80px'});
function runSlides(root){ root.querySelectorAll('.slides').forEach((el, k) => { el.dataset.offset = k * 370 % 2000; watcher.observe(el); }); }

function compare(root){
  root.querySelectorAll('.compare').forEach(c => {
    const inp = c.querySelector('input');
    const set = () => c.style.setProperty('--x', inp.value + '%');
    inp.addEventListener('input', set); set();
  });
}

function capsHtml(s){
  const one = a => {
    a = a.trim();
    let parts;
    if (/^[⌘⇧⌥⌃]+.+$/.test(a)) { const m = a.match(/^([⌘⇧⌥⌃]+)(.+)$/); parts = [...m[1], m[2]]; }
    else if (/.\+./.test(a)) parts = a.split('+').filter(Boolean).flatMap(p => /^[⌘⇧⌥⌃]+.+$/.test(p) ? (m => [...m[1], m[2]])(p.match(/^([⌘⇧⌥⌃]+)(.+)$/)) : [p]);
    else if (/\s/.test(a) && a.split(/\s+/).every(x => x.length <= 2)) parts = a.split(/\s+/);
    else parts = [a];
    return parts.map(p => `<kbd>${esc(p)}</kbd>`).join('');
  };
  return s.split(/(\s+or\s+|\s\/\s|,\s)/).map((a, k) => k % 2 ? `<span class="or">${esc(a.trim())}</span>` : one(a)).join('');
}

const AV1 = document.createElement('video').canPlayType('video/mp4; codecs="av01.0.04M.08"') === 'probably';
const HERO = 'media/hero-m.avif 1200w, media/hero-l.avif 1800w, media/hero.avif 2400w';
const SECTIONS = ['plugins', 'tools', 'after-effects', 'guides', 'get', 'about', 'disclaimer', 'start', ''];
const here = () => decodeURIComponent(location.hash.slice(1)).split('/')[0];
// Guide, controls and pictures of a page are loaded when it is opened, or as soon as someone points at its tile.
const full = {}, asked = {};
const need = id => asked[id] ||= fetch(`data/${id}.json`).then(r => { if (!r.ok) throw r.status; return r.json(); }).then(it => full[id] = it).catch(e => { delete asked[id]; throw e; });

// SOON: announced, with a page, but without a version
let ITEMS = [], SOON = [], byId = {}, stop = () => {};
// Tiles: a video for a Resolume plug-in, or its one picture. Videos play only while they are on screen.
const media = it => it.video ? `<video muted playsinline loop preload="none" data-poster="${esc(it.poster)}" data-src="${esc(AV1 && it.av1 || it.video)}" data-alt="${esc(it.video)}"></video>`
  : it.poster ? `<img loading="lazy" src="${esc(it.poster)}" alt="">` : it.shots?.length ? `<img loading="lazy" src="${esc(it.shots[0].file.replace('.avif', '-s.avif'))}" alt="">` : '';
const player = new IntersectionObserver(es => es.forEach(({target:v, isIntersecting}) => {
  if (!isIntersecting) return v.pause();
  if (v.dataset.src) {
    const src = v.dataset.src; delete v.dataset.src;
    v.onerror = () => { v.onerror = null; fetch(v.dataset.alt).then(r => r.blob()).then(b => { v.src = URL.createObjectURL(b); v.play().catch(() => {}); }).catch(() => {}); };
    v.src = src;
  }
  v.play().catch(() => {});
}), {rootMargin:'100px'});
const posters = new IntersectionObserver(es => es.forEach(({target:v, isIntersecting}) => { if (isIntersecting) { v.poster = v.dataset.poster; posters.unobserve(v); } }), {rootMargin:'400px'});
// Moving previews only where they are wanted: not with reduced motion, not with the browser's data saver.
function runVideos(root){ root.querySelectorAll('video[data-poster]').forEach(v => posters.observe(v)); if (!STILL.matches && !navigator.connection?.saveData) root.querySelectorAll('video[data-src]').forEach(v => player.observe(v)); }

function start(){
  const plugins = ITEMS.filter(i => i.kind === 'ffgl').sort((a, b) => (REEL.indexOf(a.id) + 1 || 99) - (REEL.indexOf(b.id) + 1 || 99));
  const ae = ITEMS.filter(i => i.kind === 'ae');
  const tools = ITEMS.filter(i => i.kind === 'tool');
  const tab = TABS.includes(location.hash.slice(1)) ? location.hash.slice(1) : 'tools';
  const groupOf = t => t.id === 'gateway' ? 'control' : t.cat;
  const groups = TOOL_CATS.map(([c, label]) => [label, tools.filter(t => groupOf(t) === c)
    .sort((x, y) => (y.id === 'gateway') - (x.id === 'gateway') || x.name.localeCompare(y.name)), SOON.filter(t => t.kind === 'tool' && t.cat === c)]).filter(([, l, s]) => l.length + s.length);
  APP.innerHTML = `
  <section class="hero">
    <picture><source media="(max-width:700px)" srcset="media/hero-m.avif"><img class="bg" src="media/hero-l.avif" srcset="${HERO}" sizes="max(100vw, 178vh)" fetchpriority="high" alt=""></picture>
    <div class="shade"></div>
    <div class="wrap hero-text">
      <h1>VJ Toolkit <span>Free tools and plug-ins for Resolume</span></h1>
    </div>
  </section>

  <section class="browse" id="browse"><div class="wrap">
    <div class="tabs" role="tablist" aria-label="What's in the toolkit">
      <button role="tab" id="tab-tools" data-t="tools">Tools</button>
      <button role="tab" id="tab-plugins" data-t="plugins">Plug-ins for Resolume</button>
      <button role="tab" id="tab-after-effects" data-t="after-effects">After Effects</button>
    </div>

    <div class="tabpanel" role="tabpanel" data-t="tools" aria-labelledby="tab-tools">
      ${groups.map(([label, list, soon]) => `
      <section class="tgroup"><h3>${esc(label)}</h3>
        <div class="trows">${list.map(t => `
          <a class="trow" href="#${t.id}">
            <span class="thumb" aria-hidden="true">${t.shots?.length ? `<img loading="lazy" src="media/${t.id}-thumb.avif" alt="">` : `<span>[screenshot]</span>`}</span>
            <span class="ttxt"><span class="hd"><b>${esc(t.name)}</b><span class="mono">${esc(t.version)}</span></span><span class="tp">${esc(t.tile || t.one)}</span></span>
          </a>`).join('')}${soon.map(t => `
          <a class="trow" href="#${t.id}">
            <span class="thumb soon"><img loading="lazy" src="media/${t.id}-thumb.avif" alt=""><span class="soon-l">Coming soon</span></span>
            <span class="ttxt"><span class="hd"><b>${esc(t.name)}</b></span><span class="tp">${esc(t.one)}</span></span>
          </a>`).join('')}</div>
      </section>`).join('')}
    </div>

    <div class="tabpanel" role="tabpanel" data-t="plugins" aria-labelledby="tab-plugins">
      <div class="grid3">${plugins.map(it => `
        <a class="card" href="#${it.id}">
          <div class="media">${media(it)}</div>
          <div class="body"><div class="hd"><h3>${esc(it.name)}</h3><span class="mono">${esc(it.version)}</span></div><p>${esc(it.one)}</p></div>
        </a>`).join('')}${SOON.filter(i => i.kind === 'ffgl').map(it => `
        <a class="card" href="#${it.id}">
          <div class="media soon">${media(it)}<span class="soon-l">Coming soon</span></div>
          <div class="body"><div class="hd"><h3>${esc(it.name)}</h3></div><p>${esc(it.one)}</p></div>
        </a>`).join('')}</div>
    </div>

    <div class="tabpanel" role="tabpanel" data-t="after-effects" aria-labelledby="tab-after-effects">
      <div class="grid3">${ae.map(it => `
        <a class="card" href="#${it.id}">
          <div class="media">${media(it)}</div>
          <div class="body"><div class="hd"><h3>${esc(it.name)}</h3><span class="mono">${esc(it.version)}</span></div><p>${esc(it.one)}</p></div>
        </a>`).join('')}</div>
    </div>
  </div></section>

  <section class="band" id="about"><div class="wrap about">
    <h2>About this toolkit</h2>
    <div class="about-cols">
      <div><h3>Made with AI</h3>
        <p>VJ Toolkit was made with the help of AI. I know this is a difficult topic in the artist scene. That is why VJ Toolkit is free, and it stays that way.</p>
        <p>I build these tools for my own shows first, because I wanted these features for myself.</p>
        <p>Fuck gatekeeping. All the source code and research data that enable you to build your own tools without much trial and error will be public.</p>
        <p>I do not intend to make this software commercial. No paid version, no subscription, no premium features.</p></div>
      <div><h3>Why I share it</h3>
        <p>I'm not a fan of gatekeeping, and I like to share what I think others can benefit from too.</p>
        <p>I publish whatever helps me, so don't expect polished, production-ready AAA software. Some tools aren't finished, and some were built for one very specific use case. Please keep that in mind, and test a tool before you rely on it in a show.</p></div>
    </div>
  </div></section>

  <section class="band" id="disclaimer"><div class="wrap about">
    <h2>Disclaimer</h2>
    <div class="disc"><p>VJ Toolkit is free of charge and provided as is, without warranty, as far as the law allows.</p><p>The tools are new and not fully tested yet. Use them at your own risk.</p><p>Back up your compositions, presets and show files before a tool works on them.</p><p>Test every tool before you use it in a show. Keep a fallback.</p><p>Never use VJ Toolkit to control pyro, lasers, motors, hoists or anything else that can hurt people, and never as an emergency stop. Keep those systems completely separate from everything VJ Toolkit can reach.</p><p>When it starts and every six hours, the launcher loads the Vault list from GitHub. GitHub sees your IP address. With the list, it sends how often the app and each tool were started since the last time. Only these numbers, no ID and nothing about you or your work. You can turn this off in Settings, General.</p></div>
  </div></section>

  <section class="band" id="get"><div class="wrap get">
    <div><h2>Download</h2>
      <ul><li>You download one launcher, then install and update the tools and plug-ins from its Vault.</li><li>Questions or a bug? Join the <a href="https://discord.gg/YCPWBJKJgm">Discord server</a>.</li></ul>
      <p class="fine">VJ Toolkit is free software under the GNU General Public License v3.0. Please read the <a href="#disclaimer">disclaimer</a> before you use it.</p></div>
    <div class="dl"><a class="btn" href="${DOWNLOAD.mac}">Download for Mac <span class="mono">M1 or newer</span></a><a class="btn ghost" href="${DOWNLOAD.win}">Download for Windows <span class="mono">64-bit</span></a></div>
    <div class="hw" id="hw"><div class="hw-h"><h3>What your computer needs</h3><div class="seg" role="group" aria-label="Your system"><button type="button" data-hw="win">Windows</button><button type="button" data-hw="mac">Mac</button></div></div>
      <div class="hw-3"><div><h4>Minimum</h4><p data-for="win">Windows 10 (64-bit), 4&nbsp;cores, 8&nbsp;GB memory, built-in graphics, 1&nbsp;GB free disk space</p><p data-for="mac">macOS 13, M1, 8&nbsp;GB memory, 1&nbsp;GB free disk space</p></div><div><h4>Recommended</h4><p data-for="win">Windows 11, 6&nbsp;cores, 16&nbsp;GB memory, built-in graphics, 1&nbsp;GB free on an SSD</p><p data-for="mac">macOS 14, M2, 16&nbsp;GB memory, 1&nbsp;GB free disk space</p></div><div><h4>With Resolume on the same computer</h4><p data-for="win">Windows 11, 8&nbsp;cores, 32&nbsp;GB memory, Nvidia RTX 4070, 1&nbsp;GB free on an M.2 SSD</p><p data-for="mac">macOS 14, M2 Max, 32&nbsp;GB memory, 1&nbsp;GB free disk space</p></div></div>
      <p class="hw-tip">During a show, open only the tools you need and close prep tools like ReMapper before doors. Timebox, LTC Generator, Autosave, Crash Guard and Desklock keep working with their window closed.</p></div>
    <div class="first"><h3>The first start</h3>
      <p>VJ Toolkit has no paid certificate from Apple or Microsoft, so your computer warns you once.</p>
      <div class="first-2"><div><h4>Mac</h4><p>Open VJ Toolkit once. macOS says it wasn't opened: click Done, not Move to Trash. Then go to System Settings, Privacy &amp; Security, scroll down to Security and click Open Anyway, then Open Anyway again. The button is only there for about an hour, and your Mac asks for your password. On macOS 13 and 14, right-click the app and choose Open.</p></div>
      <div><h4>Windows</h4><p>If Windows says it protected your PC, click More info, then Run anyway. If Smart App Control is on, Windows 11 blocks VJ Toolkit and it can't be installed.</p></div></div>
    </div>
  </div></section>`;

  const hw = document.getElementById('hw');
  const hwShow = os => { hw.dataset.os = os; hw.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', b.dataset.hw === os)); };
  hw.addEventListener('click', e => { const b = e.target.closest('button'); if (b) hwShow(b.dataset.hw); });
  hwShow(OS);

  const tablist = APP.querySelector('.tabs');
  tablist.addEventListener('click', e => { const b = e.target.closest('[role=tab]'); if (b) { showTab(b.dataset.t); history.replaceState(null, '', '#' + b.dataset.t); } });
  tablist.addEventListener('keydown', e => {
    if (!['ArrowLeft', 'ArrowRight'].includes(e.key)) return;
    const k = (TABS.indexOf(APP.querySelector('[role=tab][aria-selected=true]').dataset.t) + (e.key === 'ArrowRight' ? 1 : TABS.length - 1)) % TABS.length;
    showTab(TABS[k]); APP.querySelector(`[role=tab][data-t="${TABS[k]}"]`).focus();
  });
  showTab(tab);
  runSlides(APP); runVideos(APP);
}

function showTab(t){
  APP.querySelectorAll('[role=tab]').forEach(b => { const on = b.dataset.t === t; b.setAttribute('aria-selected', String(on)); b.tabIndex = on ? 0 : -1; });
  APP.querySelectorAll('[role=tabpanel]').forEach(p => { p.hidden = p.dataset.t !== t; });
}

function neighbours(it){
  const list = ITEMS.filter(i => (i.kind === 'tool') === (it.kind === 'tool'));
  const k = list.indexOf(it);
  return [list[(k - 1 + list.length) % list.length], list[(k + 1) % list.length]];
}

function detail(it){
  const tool = it.kind === 'tool';
  const flows = FLOWS[it.id];
  const nav = tool
    ? [flows && ['flows','Workflows'], it.shots?.length > 1 && ['pictures','Pictures'], ['guide','Guide'], it.help?.keys.length && ['keys','Keys']]
    : [it.quick?.length && ['quick','Quick start'], it.presets?.length && ['presets','Presets'], it.shots?.length > 1 && ['pictures','Pictures'], it.controls?.length && ['controls','Controls']];
  let hero;
  if (!tool && it.shots?.length) hero = `<div class="player">${slidesHtml(it)}</div>`;
  else if (it.shots?.[0]) hero = `<div class="shot">${zoomHtml(it.shots[0], 'shot')}</div>`;
  else hero = `<div class="placeholder"><div><b>[Screenshots of ${esc(it.name)}]</b></div></div>`;

  APP.innerHTML = `
  <div class="backbar"><div class="wrap"><button class="back" type="button"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M10 3 5 8l5 5"/></svg>Back</button><div class="crumbs"><span>${tool ? 'Tools' : it.kind === 'ae' ? 'After Effects' : 'Plug-ins'}</span><span>/</span><span>${esc(it.catLabel)}</span></div></div></div>
  <div class="wrap">
    <div class="d-head solo"><div><h1>${esc(it.name)}</h1><p class="one">${esc(it.desc && tool ? it.desc : it.one)}</p>${tool ? needsHtml(it) : ''}${it.soon ? '<p class="needs">Not released yet, so details can still change.</p>' : ''}</div></div>
    ${it.soon ? `<div class="soon${tool ? ' shot' : ''}">${hero}<span class="soon-l">Coming soon</span></div>` : hero}
  </div>
  <nav class="local" aria-label="On this page"><div class="wrap">${nav.filter(Boolean).map(([h, l]) => `<a href="#${it.id}" data-go="${h}">${l}</a>`).join('')}</div></nav>
  <div class="wrap">
    ${tool ? toolBody(it, flows) : pluginBody(it)}
  </div>`;

  if (it.soon) APP.querySelectorAll('.shots .zoom, .shots .compare').forEach(p => { p.classList.add('soon'); p.insertAdjacentHTML('beforeend', '<span class="soon-l">Coming soon</span>'); });
  APP.querySelector('.back').addEventListener('click', () => {
    const tab = tool ? 'tools' : it.kind === 'ae' ? 'after-effects' : 'plugins';
    if (from?.tab === tab) backTo = from.y;
    location.hash = tab;
  });
  runSlides(APP); compare(APP);
  APP.querySelectorAll('.local a[data-go]').forEach(a => a.addEventListener('click', e => { e.preventDefault(); document.getElementById(a.dataset.go)?.scrollIntoView(); }));
  wireGuide(); wireControls();
  APP.querySelectorAll('.seg').forEach(seg => seg.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; const sec = seg.closest('section').id; OS = b.dataset.os; detail(it); document.getElementById(sec)?.scrollIntoView(); }));
}

const zoomHtml = (s, where) => `<button class="zoom" data-zoom="${esc(s.file)}" data-w="${s.w}" data-cap="${esc(s.caption)}" aria-label="Show larger: ${esc(s.caption)}"><img ${where === 'shot' ? 'fetchpriority="high"' : 'loading="lazy"'} ${srcs(s, where)} alt="${esc(s.caption)}"></button>`;
function compareHtml(s){
  return `<div class="compare"><img src="${esc(s.before)}" alt="Clip without the effect" loading="lazy"><img class="after" loading="lazy" ${srcs(s, 'grid')} alt="${esc(s.caption)}"><span class="line"></span><span class="knob">⇆</span><span class="lb" style="left:12px">Clip</span><span class="lb" style="right:12px">${esc(s.caption)}</span><input type="range" min="0" max="100" value="50" aria-label="Drag to compare"></div>`;
}

function pluginBody(it){
  const groups = [];
  for (const c of it.controls || []) { const g = groups.find(x => x.name === c.group) || (groups.push({name:c.group, items:[]}), groups.at(-1)); g.items.push(c); }
  const named = groups.some(g => g.name);
  const list = items => `<dl class="ctrls">${items.map(c => `<div class="ctrl"><dt>${esc(c.name)}</dt><dd>${c.what}</dd></div>`).join('')}</dl>`;
  return `
    ${it.quick?.length ? `<section class="sec" id="quick"><h2>Quick start</h2><ol class="steps">${it.quick.map(q => `<li>${q}</li>`).join('')}</ol></section>` : ''}
    ${it.presets?.length ? `<section class="sec" id="presets"><h2>Presets</h2><p class="pnote">${it.presets.length} presets come with ${esc(it.name)}. The launcher puts them into Resolume's preset list for the ${it.cat === 'resolume' && /Benday/.test(it.inResolume || '') ? 'source and the effect' : 'effect'}. Your own presets stay as they are.</p><ul class="plist">${it.presets.map(n => `<li>${esc(n)}</li>`).join('')}</ul></section>` : ''}
    ${it.shots?.length > 1 ? `<section class="sec" id="pictures"><h2>Pictures</h2><div class="shots">${it.shots.map(s => `<figure>${s.before ? compareHtml(s) : zoomHtml(s, 'grid')}<figcaption>${esc(s.caption)}</figcaption></figure>`).join('')}</div></section>` : ''}
    ${groups.length ? `<section class="sec" id="controls"><h2>Controls</h2>${named
      ? groups.map(g => `<div class="cgroup"><h3>${esc(g.name || 'Main')}</h3>${list(g.items)}</div>`).join('')
      : list(groups[0].items)}</section>` : ''}`;
}

// Controls: the one you point at, or the one you are reading, gets the yellow mark
let ctrlSpy = null;
function wireControls(){
  ctrlSpy?.disconnect(); ctrlSpy = null;
  const rows = [...APP.querySelectorAll('.ctrl')]; if (!rows.length) return;
  let hover = -1;
  const mark = k => rows.forEach((r, i) => r.toggleAttribute('data-on', i === k));
  const seen = new Map();
  const fromScroll = () => { if (hover < 0) mark(rows.findIndex(r => seen.get(r))); };
  ctrlSpy = new IntersectionObserver(es => { es.forEach(e => seen.set(e.target, e.isIntersecting)); fromScroll(); }, {rootMargin:'-140px 0px -55% 0px'});
  rows.forEach((r, i) => {
    ctrlSpy.observe(r);
    r.addEventListener('mouseenter', () => { hover = i; mark(i); });
    r.addEventListener('mouseleave', () => { hover = -1; fromScroll(); });
  });
}

// Keys named in a guide text become small keycaps: ⌘Z, Ctrl+Z, Alt+drag, Shift, Esc, (H) ...
const KEY_RX = /\(([A-Z])\)|[⌘⌥⇧⌃]+(?:[A-Z0-9](?![a-z])|(?=-))|(?<=\b[Pp]ress (?:[A-Z] or )?)[A-Z](?![a-z])|\b(?:Cmd\/Ctrl|Ctrl|Cmd|Option|Alt|Shift)(?:\+(?:Ctrl|Alt|Shift|Tab|[A-Z0-9](?![a-z])|wheel|drag|-drag|click))*\+?(?![a-z])|\bEsc\b|\bReturn\b(?! (?:the|a|an|your|it|its|to) )|\bEnter\b(?! (?:the|a|an|your|it|its) )|\bSpace(?= (?:pauses|plays|starts|stops))|\bDelete(?= (?:clears|removes|deletes))/g;
const KEY_NAMES = /^(?:Cmd\/Ctrl|Ctrl|Cmd|Option|Alt|Shift|Tab|Esc|Return|Enter|Space|Delete|[A-Z0-9]|[⌘⌥⇧⌃])$/;
function inlineKeys(text){
  let out = '', last = 0;
  for (const m of text.matchAll(KEY_RX)) {
    out += esc(text.slice(last, m.index)); last = m.index + m[0].length;
    if (m[1]) { out += `(<kbd class="ik">${m[1]}</kbd>)`; continue; }
    const sym = m[0].match(/^([⌘⌥⇧⌃]+)(.*)$/);
    const parts = sym ? [...sym[1], ...(sym[2] ? [sym[2]] : [])] : m[0].split('+');
    out += parts.map(p => KEY_NAMES.test(p) ? `<kbd class="ik">${esc(p)}</kbd>` : esc(p)).join(sym ? '' : '+');
  }
  return out + esc(text.slice(last));
}
// The first sentence carries the point, the rest is detail
function topicText(text){
  const k = text.search(/\.\s/);
  if (k < 0 || k > text.length - 3) return `<span class="first">${inlineKeys(text)}</span>`;
  return `<span class="first">${inlineKeys(text.slice(0, k + 1))}</span> ${inlineKeys(text.slice(k + 2))}`;
}
const segHtml = () => `<div class="seg" role="group" aria-label="Keyboard"><button data-os="mac" aria-pressed="${OS === 'mac'}">Mac</button><button data-os="win" aria-pressed="${OS === 'win'}">Windows</button></div>`;

function toolBody(it, flows){
  const h = it.help;
  const keys = h?.keys || [];
  return `
    ${flows ? `<section class="sec" id="flows"><h2>Workflows</h2><p class="lead">Step by step, based on the guide below.</p><div class="flows">${flows.map(f => `<div class="flow"><h3>${esc(f.t)}</h3><p>${esc(f.p)}</p><ol>${f.s.map(s => `<li><span>${s}</span></li>`).join('')}</ol></div>`).join('')}</div></section>` : ''}
    ${it.shots?.length > 1 ? `<section class="sec" id="pictures"><h2>Pictures</h2><div class="shots">${it.shots.slice(1).map(s => `<figure>${zoomHtml(s, 'grid')}<figcaption>${esc(s.caption)}</figcaption></figure>`).join('')}</div></section>` : ''}
    ${h ? `<section class="sec" id="guide"><div class="sec-h"><h2>Guide</h2>${segHtml()}</div><p class="intro-g">${inlineKeys(h.intro)}</p>
      <div class="guide">
        <aside><label class="gsearch"><svg viewBox="0 0 16 16" aria-hidden="true"><circle cx="7" cy="7" r="4.6"/><path d="M10.4 10.4 14 14"/></svg><input type="search" placeholder="Search" aria-label="Search the guide"><kbd class="ik">/</kbd></label>
          <p class="hits" aria-live="polite"></p>
          <nav class="toc" aria-label="Topics">${h.topics.map(([t], k) => `<a href="#${it.id}" data-k="${k}">${esc(t)}</a>`).join('')}</nav></aside>
        <div class="topics">${h.topics.map(([t, m, w], k) => `<article class="topic" id="t${k}"><h3>${esc(t)}</h3><p>${topicText(OS === 'mac' ? m : w)}</p></article>`).join('')}<p class="empty" hidden>No topic matches your search.</p></div>
      </div></section>`
    : `<section class="sec" id="guide"><h2>Guide</h2><p class="intro-g">The guide for ${esc(it.name)} is still being written. It goes into the tool's Help first and then appears here.</p></section>`}
    ${keys.length ? `<section class="sec" id="keys"><div class="sec-h"><h2>Keys</h2>${segHtml()}</div>
      <div class="keys">${keys.map(([m, w, d]) => `<div class="key"><span>${esc(d)}</span><span class="caps">${capsHtml(OS === 'mac' ? m : w)}</span></div>`).join('')}</div></section>` : ''}`;
}

// Guide: search, the topic in view marked in the list
let guideSpy = null;
function wireGuide(){
  guideSpy?.disconnect(); guideSpy = null;
  const g = APP.querySelector('.guide'); if (!g) return;
  const toc = [...g.querySelectorAll('.toc a')], topics = [...g.querySelectorAll('.topic')];
  const mark = k => { toc.forEach((a, i) => a.toggleAttribute('aria-current', i === k)); topics.forEach((t, i) => t.toggleAttribute('data-on', i === k)); };
  toc.forEach(a => a.addEventListener('click', e => { e.preventDefault(); const k = +a.dataset.k; topics[k].scrollIntoView({block:'start'}); mark(k); }));
  const seen = new Map();
  guideSpy = new IntersectionObserver(es => {
    es.forEach(e => seen.set(e.target, e.isIntersecting));
    const k = topics.findIndex(t => seen.get(t) && !t.hidden);
    if (k >= 0) mark(k);
  }, {rootMargin:'-140px 0px -55% 0px'});
  topics.forEach(t => guideSpy.observe(t));
  const input = g.querySelector('.gsearch input'), hits = g.querySelector('.hits');
  input.addEventListener('input', () => {
    const q = input.value.trim().toLowerCase(); let n = 0;
    topics.forEach((t, i) => { const hit = !q || t.textContent.toLowerCase().includes(q); t.hidden = !hit; toc[i].hidden = !hit; n += hit; highlight(t, hit ? q : ''); });
    g.querySelector('.empty').hidden = n > 0;
    hits.textContent = q ? `${n} of ${topics.length} topics` : '';
  });
}
// Search hits in yellow, so the eye finds them in the text
function highlight(root, q){
  root.querySelectorAll('mark').forEach(m => m.replaceWith(m.textContent));
  root.normalize();
  if (q.length < 2) return;
  const walk = document.createTreeWalker(root, NodeFilter.SHOW_TEXT), nodes = [];
  while (walk.nextNode()) nodes.push(walk.currentNode);
  for (const node of nodes) {
    const low = node.data.toLowerCase(); let at = low.indexOf(q); if (at < 0) continue;
    const frag = document.createDocumentFragment(); let last = 0;
    while (at >= 0) { frag.append(node.data.slice(last, at)); const m = document.createElement('mark'); m.textContent = node.data.slice(at, at + q.length); frag.append(m); last = at + q.length; at = low.indexOf(q, last); }
    frag.append(node.data.slice(last)); node.replaceWith(frag);
  }
}
document.addEventListener('keydown', e => {
  const input = APP.querySelector('.gsearch input');
  if (!input || e.key !== '/' || e.target.closest('input, textarea, select, [contenteditable]')) return;
  e.preventDefault(); input.focus({preventScroll:true}); input.closest('.guide').scrollIntoView({block:'start', behavior:'instant'});
});

// Back on a page returns to the place in the overview it was opened from
let from = null, backTo = null;
APP.addEventListener('click', e => {
  if (e.target.closest('.trow, .card')) from = {tab: APP.querySelector('[role=tab][aria-selected=true]').dataset.t, y: scrollY};
});
for (const ev of ['pointerover', 'touchstart', 'focusin']) APP.addEventListener(ev, e => {
  const a = e.target.closest?.('.trow, .card'); if (a) need(a.hash.slice(1)).catch(() => {});
}, {passive:true});
function route(){
  if (!box.hidden) zClose();
  const h = here();
  if (!(SECTIONS.includes(h) && APP.querySelector('.hero'))) stop();
  document.querySelectorAll('.nav a').forEach(a => a.toggleAttribute('aria-current', a.getAttribute('href') === '#' + h));
  if (byId[h] && !full[h]) {
    need(h).then(() => { if (here() === h) route(); }, () => { if (here() === h) { APP.innerHTML = `<p class="loading">This page did not load. <a href="#${h}">Try again</a> or go back to the <a href="#tools">overview</a>.</p>`; APP.querySelector('a').addEventListener('click', e => { e.preventDefault(); route(); }); } });
    return;
  }
  if (byId[h]) { detail(full[h]); window.scrollTo({top: 0, behavior: 'instant'}); return; }
  if (['impressum', 'datenschutz'].includes(h)) { location.replace(h + '.html'); return; }
  if (!APP.querySelector('.hero')) start();
  if (TABS.includes(h) && backTo !== null) { const y = backTo; backTo = null; showTab(h); window.scrollTo({top: y, behavior: 'instant'}); }
  else if (TABS.includes(h)) { showTab(h); requestAnimationFrame(() => document.getElementById('browse').scrollIntoView()); }
  else if (h && h !== 'start') requestAnimationFrame(() => document.getElementById(h)?.scrollIntoView());
  else window.scrollTo(0, 0);
}


// Bigger pictures: a click on a picture with data-zoom opens it over the page; arrows step, Esc or a click closes.
const box = document.createElement('div');
box.className = 'lightbox'; box.hidden = true; box.setAttribute('role', 'dialog'); box.setAttribute('aria-modal', 'true'); box.setAttribute('aria-label', 'Picture');
box.innerHTML = '<button class="lb-x" aria-label="Close">Close</button><button class="lb-p" aria-label="Previous picture">&lsaquo;</button><figure><span class="lb-i"><img alt="" decoding="async"><span class="soon-l">Coming soon</span></span><figcaption></figcaption></figure><button class="lb-n" aria-label="Next picture">&rsaquo;</button>';
document.body.appendChild(box);
let zList = [], zAt = 0, zFrom = null;
function zShow(k){
  zAt = (k + zList.length) % zList.length;
  const b = zList[zAt];
  const im = box.querySelector('img'), on = b.querySelector('img'), big = new Image();
  im.alt = b.dataset.cap; im.removeAttribute('srcset');
  if (on.complete && on.currentSrc && !on.currentSrc.endsWith(b.dataset.zoom)) {
    im.sizes = b.dataset.w + 'px'; im.srcset = on.currentSrc + ' 1280w';
    big.onload = () => { if (zList[zAt] === b) { im.removeAttribute('srcset'); im.src = b.dataset.zoom; } };
    big.src = b.dataset.zoom;
  } else im.src = b.dataset.zoom;
  box.querySelector('figcaption').textContent = b.dataset.cap;
  box.querySelector('.lb-i').classList.toggle('soon', !!b.closest('.soon'));
  box.querySelector('.lb-p').hidden = box.querySelector('.lb-n').hidden = zList.length < 2;
}
function zClose(){ box.hidden = true; document.body.style.overflow = ''; zFrom?.focus(); }
document.addEventListener('click', e => {
  const b = e.target.closest('[data-zoom]');
  if (!b) return;
  zList = [...b.closest('main').querySelectorAll('[data-zoom]')];
  zFrom = b; zShow(zList.indexOf(b)); box.hidden = false; document.body.style.overflow = 'hidden'; box.querySelector('.lb-x').focus();
});
box.addEventListener('click', e => {
  if (e.target.closest('.lb-p')) zShow(zAt - 1);
  else if (e.target.closest('.lb-n')) zShow(zAt + 1);
  else if (!e.target.closest('img')) zClose();
});
document.addEventListener('keydown', e => {
  if (box.hidden) return;
  if (e.key === 'Escape') zClose();
  else if (e.key === 'ArrowLeft') zShow(zAt - 1);
  else if (e.key === 'ArrowRight') zShow(zAt + 1);
});

// The legal pages are static files, so they open without items.json and without scripts.
if (/^#(impressum|datenschutz)$/.test(location.hash)) location.replace(location.hash.slice(1) + '.html');
if (SECTIONS.includes(here())) { const pre = new Image(); pre.fetchPriority = 'high'; if (matchMedia('(max-width:700px)').matches) pre.src = 'media/hero-m.avif'; else { pre.sizes = 'max(100vw, 178vh)'; pre.srcset = HERO; } }
else if (/^[a-z0-9-]+$/.test(here())) need(here()).catch(() => {});
fetch('items.json').then(r => r.json()).then(items => {
  SOON = items.filter(i => i.soon); ITEMS = items.filter(i => !i.soon); byId = Object.fromEntries(items.map(i => [i.id, i]));
  window.addEventListener('hashchange', route);
  route();
}).catch(() => { APP.innerHTML = '<p class="loading">The toolkit data did not load.</p>'; });
}
