// Ported as is from the motion lab composition; HyperFrames seeks this timeline frame by frame.
import { gsap } from 'gsap';
import { loadTimings } from '@/shared/timing';

/* ---------- inputs: HyperFrames variables, or this visit's real timings ---------- */
const DECL = JSON.parse(document.documentElement.dataset.compositionVariables);
const V = {};
DECL.forEach((d) => (V[d.id] = d.default));
try {
  Object.assign(V, window.__hyperframes?.getVariables?.() || {});
} catch {}
const live = /[?&]live\b/.test(location.search);
const hash = location.hash.length > 1;
if (hash) {
  try {
    Object.assign(V, JSON.parse(decodeURIComponent(location.hash.slice(1))));
  } catch {}
}

const build = (V) => {
  const por = live && innerHeight > innerWidth * 1.1;
  if (por) { document.body.classList.add('por'); const st = document.getElementById('stage'); st.dataset.width = 1080; st.dataset.height = 1920; }
  if (live) document.body.classList.add('live');
  const W = por ? 1080 : 1920, H = por ? 1920 : 1080;
  const total = V.pre + V.dns + V.tcp + V.tls + V.wait + V.dl + V.paint;
  const fmt = v => v < 1 ? (v > 0 ? '<1' : '0') : v >= 10000 ? (v/1000).toFixed(1)+'k' : String(Math.round(v));
  const $ = s => document.querySelector(s), el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; };

  /* ---------- layout: nodes ---------- */
  const NODES = [
   ['you','You','your browser'], ['res','Resolver','finds addresses'], ['root','Root','“.”'], ['me','.me servers','the TLD'], ['ns','Name server','atharvsingh.me'], ['edge','The server', V.edge]
  ];
  const POS = por
   ? { you:[540,330], res:[540,620], root:[540,860], me:[540,1100], ns:[540,1340], edge:[540,1340] }
   : { you:[230,470], res:[640,470], root:[1010,470], me:[1360,470], ns:[1690,470], edge:[1690,470] };
  const net = $('#net'), N = {};
  // lines between the DNS chain, and you → edge
  const LINES = {};
  const line = (a,b,id) => { const [x1,y1]=POS[a],[x2,y2]=POS[b]; const L = el('div','abs ln'); const len = Math.hypot(x2-x1,y2-y1); Object.assign(L.style,{left:x1+'px',top:y1-1+'px',width:len+'px',transform:`rotate(${Math.atan2(y2-y1,x2-x1)}rad)`}); net.append(L); LINES[id]=L; };
  line('you','res','a'); line('res','root','b'); line('root','me','c'); line('me','ns','d'); line('you','edge','e');
  NODES.forEach(([id,name,sub]) => { const n = el('div','abs nd', `<i class="ring"></i><i class="core"></i><div class="lb">${name}<small></small></div>`); n.querySelector('small').textContent = sub; n.style.left = POS[id][0]+'px'; n.style.top = POS[id][1]+'px'; net.append(n); N[id]=n; });
  const mid = (a,b,off) => { const [x1,y1]=POS[a],[x2,y2]=POS[b]; return por ? [(x1+x2)/2 + (off||0) - 250, (y1+y2)/2] : [(x1+x2)/2, (y1+y2)/2 - 70 + (off||0)]; };
  // "loop" pills sit beside a node
  const beside = id => por ? [POS[id][0]-260, POS[id][1]] : [POS[id][0], POS[id][1]-110];
  for (const id of ['spin']) { const s = $('#'+id); s.style.left = POS.edge[0]+'px'; s.style.top = POS.edge[1]+'px'; }

  /* ---------- HUD per scene ---------- */
  const hud = $('#hud'), CAP = {}, STAT = {};
  const cap = (id, k, s) => { const c = el('div','abs cap', `<div class="k">${k}</div><div class="s">${s}</div>`); hud.append(c); CAP[id]=c; };
  const stat = (id, unit) => { const c = el('div','abs stat', `<div class="u">${unit}</div><div class="n"><span class="v">0</span><span style="font-size:.38em;color:var(--dim)"> ms</span></div>`); hud.append(c); STAT[id]=c; };
  cap('dns','01 · DNS', V.dns > .5 ? 'Your browser asks around until someone<br>knows where atharvsingh.me lives.' : 'You’ve been here before.<br>Your browser remembered the address.');
  cap('tcp','02 · TCP', V.tcp > .5 ? 'Three quick knocks to open a line.' : 'A line to the server was already open.<br>No knocking needed.');
  cap('tls','03 · TLS', V.tls > .5 ? 'They agree on a secret,<br>and the server proves who it is.' : 'Same secure line as before.<br>Nothing to agree on.');
  cap('req','04 · Request', 'Your browser asks for the page.<br>The server gets to work.');
  cap('res','05 · Response', `${(V.bytes/1024).toFixed(1)} KB of HTML streams back.`);
  cap('paint','06 · Paint', V.bg && V.paint > 2000 ? 'Your tab was in the background,<br>so painting waited for you to look.' : 'Your browser reads it, lays it out,<br>and paints the first words.');
  stat('dns','finding the address'); stat('tcp','opening the line'); stat('tls','securing it'); stat('req','waiting for the first byte'); stat('res','downloading'); stat('paint','painting');
  const slowBy = Math.max(1, Math.round(28000 / Math.max(total,1)));
  $('#slow').textContent = `real timings · slowed ${slowBy}×`;

  /* stack + legend */
  const PH = [['pre','getting ready','#5A5360'],['dns','DNS','#8FA2FF'],['tcp','TCP','#7DD3B0'],['tls','TLS','#E9C46A'],['wait','waiting','#B3A89B'],['dl','download','#F28C38'],['paint','paint','#EEE7DC']];
  const stack = $('#stack'), legend = $('#legend'), SEG = [];
  PH.forEach(([k,label,c]) => { const share = total ? V[k]/total : 0; const s = el('i'); s.style.background = c; s.style.flex = `${Math.max(share,0.006)} 0 0`; stack.append(s); SEG.push(s); const l = el('span', null, `<b style="background:${c}"></b>${label} <em></em>`); l.querySelector('em').textContent = fmt(V[k])+' ms'; legend.append(l); });
  $('#sr').textContent = `Your page load: ${fmt(total)} ms. DNS ${fmt(V.dns)} ms, TCP ${fmt(V.tcp)} ms, TLS ${fmt(V.tls)} ms, waiting ${fmt(V.wait)} ms, download ${fmt(V.dl)} ms, paint ${fmt(V.paint)} ms.`;

  /* ---------- timeline ---------- */
  gsap.defaults({ ease:'power3.out' });
  const tl = gsap.timeline({ paused:true });
  window.__timelines = window.__timelines || {}; window.__timelines.request = tl;
  const OUT = 'expo.out', IO = 'power3.inOut';

  // initial state (set at 0 so seeking back restores it)
  const HIDE0 = ['#title span','#flash','#lock','#cert','#spin','#win','#pk','#tot','#stack','#legend','#closer','#slow', ...Object.values(CAP), ...Object.values(STAT), ...Object.values(N), ...Object.values(LINES)];
  gsap.set(HIDE0, { autoAlpha:0 });
  tl.set(['#title span','#flash','#lock','#cert','#spin','#win','#pk','#tot','#stack','#legend','#closer', ...Object.values(CAP), ...Object.values(STAT), ...Object.values(N), ...Object.values(LINES)], { autoAlpha:0 }, 0);
  tl.set('#bar', { autoAlpha:1, y:0, scale:1 }, 0).set('#cam', { scale:1.18, x:0, y:0 }, 0).set('#slow', { autoAlpha:0 }, 0);

  // typing (seek-safe: text derived from a tweened number)
  const word = 'atharvsingh.me';
  tl.fromTo('#cam', { scale:1.18 }, { scale:1, duration:3.0, ease:'power2.inOut' }, 0);
  tl.fromTo('#car', { opacity:1 }, { opacity:0, duration:.01, repeat:5, yoyo:true, repeatDelay:.25 }, 0);
  const url = $('#url'); url.textContent=''; const CH = [...word].map(c => { const s = el('span'); s.textContent = c; url.append(s); return s; });
  tl.set(CH, { display:'none' }, 0); CH.forEach((c,i) => tl.set(c, { display:'inline' }, .5 + i*.11 + (i%3)*.02));
  tl.fromTo('#key', { scale:1, backgroundColor:'rgba(0,0,0,0)', color:'#8B8278' }, { scale:.9, backgroundColor:'#EEE7DC', color:'#0E0D10', duration:.12, ease:'power2.out' }, 2.5)
    .to('#key', { scale:1, backgroundColor:'rgba(0,0,0,0)', color:'#8B8278', duration:.3 }, 2.66);
  tl.fromTo('#flash', { autoAlpha:1, scale:1 }, { autoAlpha:0, scale:16, duration:.9, ease:'expo.out' }, 2.55);
  tl.to('#bar', { y: por ? -420 : -330, scale:.42, autoAlpha:0, duration:.8, ease:IO }, 3.0);
  tl.fromTo('#slow', { autoAlpha:0 }, { autoAlpha:1, duration:.6 }, 3.0);

  // title
  tl.fromTo('#title span', { autoAlpha:0, y:50 }, { autoAlpha:1, y:0, duration:.7, ease:OUT, stagger:.14 }, 3.2);
  tl.to('#title', { autoAlpha:0, y:-40, duration:.5, ease:'power2.in' }, 5.0);

  // helpers
  const show = (t, ...els) => tl.fromTo(els, { autoAlpha:0, y:20 }, { autoAlpha:1, y:0, duration:.5, ease:OUT, stagger:.04 }, t);
  const hide = (t, ...els) => tl.to(els, { autoAlpha:0, duration:.3, ease:'power2.in' }, t);
  const pills = [];
  const pill = (text, [x,y], cls) => { const p = el('div','abs '+(cls||'pill')); p.textContent = text; p.style.left = x+'px'; p.style.top = y+'px'; $('#cam').append(p); pills.push(p); gsap.set(p,{xPercent:-50,yPercent:-50,rotation:cls==='stamp'?-6:0}); tl.set(p,{autoAlpha:0},0); return p; };
  const glow = (t, id) => tl.fromTo(N[id].querySelector('.ring'), { borderColor:'#5A5360', scale:1 }, { borderColor:'#8FA2FF', scale:1.14, duration:.18, ease:'power2.out', yoyo:true, repeat:1 }, t);
  // one leg: packet from a to b with a label pill
  function leg(t, a, b, label, dur=.55, color){
   const [x1,y1]=POS[a],[x2,y2]=POS[b], ang = Math.atan2(y2-y1,x2-x1);
   tl.set('#pk', { x:x1, y:y1, rotation:ang*180/Math.PI, autoAlpha:1, backgroundColor: color || '#fff' }, t);
   tl.fromTo('#pk', { scaleX:1 }, { scaleX:3.2, duration:dur*.35, ease:'power2.out', yoyo:true, repeat:1 }, t);
   tl.fromTo('#pk', { x:x1, y:y1 }, { x:x2, y:y2, duration:dur, ease:'power3.inOut' }, t);
   if (label) { const p = pill(label, mid(a,b)); tl.fromTo(p, { autoAlpha:0, scale:.9 }, { autoAlpha:1, scale:1, duration:.22, ease:OUT }, t).to(p, { autoAlpha:0, duration:.2 }, t + dur + .25); }
   glow(t + dur - .05, b);
   return t + dur + .08;
  }
  function loopAt(t, id, label, dur=1.1){
   const p = pill(label, beside(id));
   tl.fromTo(p, { autoAlpha:0, scale:.9 }, { autoAlpha:1, scale:1, duration:.25, ease:OUT }, t).to(p, { autoAlpha:0, duration:.2 }, t+dur);
   tl.fromTo(N[id].querySelector('.ring'), { rotation:0, borderColor:'#5A5360' }, { borderColor:'#8FA2FF', duration:.3 }, t).to(N[id].querySelector('.ring'), { borderColor:'#5A5360', duration:.3 }, t+dur-.2);
   return t + dur;
  }
  function count(t, id, v, dur){ const n = STAT[id].querySelector('.v');
   if (v > 0 && v < 1) { tl.set(n, { textContent:'<1' }, t + dur); return; }
   tl.fromTo(n, { textContent:0 }, { textContent:Math.round(v), duration:dur, ease:'power1.inOut', snap:{ textContent:1 } }, t); }

  /* 01 DNS: 5.0 – 11.6 */
  show(5.1, N.you, N.res, N.root, N.me, N.ns);
  tl.fromTo([LINES.a,LINES.b,LINES.c,LINES.d], { autoAlpha:1, scaleX:0 }, { scaleX:1, duration:.8, ease:IO, stagger:.08 }, 5.2);
  show(5.3, CAP.dns, STAT.dns);
  if (V.dns > .5) {
   let t = loopAt(5.9, 'you', 'know it?  no', .7);
   t = leg(t, 'you','res','where is atharvsingh.me?');
   t = leg(t, 'res','root','who runs .me?', .5); t = leg(t, 'root','res', null, .45);
   t = leg(t, 'res','me','who runs atharvsingh.me?', .5); t = leg(t, 'me','res', null, .45);
   t = leg(t, 'res','ns','its address?', .5); t = leg(t, 'ns','res', 'here: an IP', .5);
   t = leg(t, 'res','you', null, .5);
   count(6.6, 'dns', V.dns, t - 6.6);
   tl.set('#pk', { autoAlpha:0 }, t);
  } else {
   loopAt(5.9, 'you', 'know it?  yes', 1.6);
   tl.to([N.res,N.root,N.me,N.ns,LINES.a,LINES.b,LINES.c,LINES.d], { opacity:.25, duration:.4 }, 6.3);
   const s = pill('REMEMBERED', por ? [540, 860] : [1010, 300], 'stamp');
   tl.fromTo(s, { autoAlpha:0, scale:1.6 }, { autoAlpha:1, scale:1, duration:.35, ease:'back.out(2)' }, 6.6).to(s, { autoAlpha:0, duration:.3 }, 11.0);
   count(6.6, 'dns', 0, .3);
  }
  hide(11.2, CAP.dns, STAT.dns, N.res, N.root, N.me, N.ns, LINES.a, LINES.b, LINES.c, LINES.d);

  /* 02 TCP: 11.8 – 15.4 */
  tl.fromTo(LINES.e, { autoAlpha:1, scaleX:0 }, { scaleX:1, duration:.7, ease:IO }, 11.7);
  show(11.9, N.edge, CAP.tcp, STAT.tcp);
  if (V.tcp > .5) { let t = leg(12.5,'you','edge','SYN',.7); t = leg(t,'edge','you','SYN-ACK',.7); t = leg(t,'you','edge','ACK',.7); count(12.5,'tcp',V.tcp,t-12.5); tl.set('#pk',{autoAlpha:0},t); }
  else { tl.fromTo(LINES.e, { backgroundColor:'#2C2830' }, { backgroundColor:'#7DD3B0', duration:.5 }, 12.6); count(12.6,'tcp',0,.3); }
  hide(15.3, CAP.tcp, STAT.tcp);

  /* 03 TLS: 15.6 – 19.2 */
  show(15.6, CAP.tls, STAT.tls);
  tl.set('#lock', { autoAlpha:1 }, 15.8);
  const sh = $('#shackle'), shLen = 220;
  tl.fromTo(sh, { strokeDasharray:shLen, strokeDashoffset:shLen }, { strokeDashoffset:0, duration:.8, ease:IO }, 15.9);
  tl.fromTo('#lbody', { scale:0.6, transformOrigin:'50% 50%', opacity:0 }, { scale:1, opacity:1, duration:.5, ease:'back.out(1.6)' }, 16.4);
  if (V.tls > .5) {
   let t = leg(16.1,'you','edge','hello, here’s what I speak',.65,'#E9C46A');
   t = leg(t,'edge','you','certificate + key',.65,'#E9C46A');
   tl.fromTo('#cert', { autoAlpha:0, rotationY:-80, transformPerspective:900 }, { autoAlpha:1, rotationY:0, duration:.7, ease:OUT }, t - .4);
   t = leg(t,'you','edge','finished',.6,'#E9C46A');
   count(16.1,'tls',V.tls,t-16.1); tl.set('#pk',{autoAlpha:0},t);
  } else count(16.4,'tls',0,.3);
  hide(19.0, CAP.tls, STAT.tls, '#lock', '#cert');

  /* 04 Request: 19.4 – 23.4 */
  show(19.4, CAP.req, STAT.req);
  const get = pill('GET /', POS.you, 'pill');
  get.style.fontSize = '40px';
  tl.fromTo(get, { autoAlpha:0, x:0, y:0 }, { autoAlpha:1, duration:.2 }, 19.8)
    .to(get, { x:POS.edge[0]-POS.you[0], y:POS.edge[1]-POS.you[1], duration:.9, ease:'power3.inOut' }, 19.95)
    .to(get, { autoAlpha:0, scale:.6, duration:.2 }, 20.85);
  glow(20.8,'edge');
  tl.fromTo('#spin', { autoAlpha:0, rotation:0 }, { autoAlpha:1, duration:.3 }, 20.9).to('#spin', { rotation:720, duration:2.2, ease:'none' }, 20.9).to('#spin', { autoAlpha:0, duration:.3 }, 23.0);
  count(20.9,'req',V.wait,2.1);
  hide(23.3, CAP.req, STAT.req);

  /* 05 Response: 23.6 – 27.4 */
  show(23.6, CAP.res, STAT.res);
  const tags = ['<!doctype html>','<html>','<head>','<meta>','<title>','<link>','<style>','</head>','<body>','<header>','<nav>','<main>','<h1>','<p>','<section>','<img>','<footer>','</html>'];
  tags.forEach((g,i) => { const b = pill(g, POS.edge, 'byte'); const t = 23.9 + i*.15; const dy = por ? 0 : ((i%3)-1)*34, dx = por ? ((i%3)-1)*90 : 0;
   tl.fromTo(b, { autoAlpha:0, x:0, y:dy }, { autoAlpha:1, duration:.12 }, t).to(b, { x:POS.you[0]-POS.edge[0]+dx, y:POS.you[1]-POS.edge[1]+dy, duration:1.0, ease:'power2.inOut' }, t).to(b, { autoAlpha:0, duration:.15 }, t+.9); });
  glow(25.0,'you'); glow(26.4,'you');
  count(23.9,'res',V.dl,3.4);
  hide(27.2, CAP.res, STAT.res);

  /* 06 Paint: 27.6 – 31.9 */
  show(27.6, CAP.paint, STAT.paint);
  const win = $('#win'), wx = parseFloat(getComputedStyle(win).left), wy = parseFloat(getComputedStyle(win).top);
  tl.to([N.you, N.edge, LINES.e], { autoAlpha:0, duration:.3 }, 27.7);
  tl.fromTo(win, { autoAlpha:1, x:POS.you[0]-wx, y:POS.you[1]-wy, scale:.06, borderRadius:400 }, { x:0, y:0, scale:1, borderRadius:26, duration:1.0, ease:'expo.inOut' }, 27.8);
  tl.fromTo('#win .nav i', { scaleX:0, transformOrigin:'0 50%' }, { scaleX:1, duration:.45, ease:OUT, stagger:.06 }, 28.8);
  tl.fromTo('#win .hero i', { yPercent:110 }, { yPercent:0, duration:.7, ease:OUT, stagger:.12 }, 29.2);
  count(27.8,'paint',V.paint,2.8);
  tl.to('#cam', { scale:1.04, duration:4, ease:'power1.inOut' }, 27.8);
  hide(31.6, CAP.paint, STAT.paint);
  tl.to(win, { autoAlpha:0, scale:.96, duration:.5, ease:'power2.in' }, 31.7);
  tl.to('#cam', { scale:1, duration:.01 }, 32.3);

  /* 07 Total: 32.3 – 38 */
  tl.fromTo('#tot', { autoAlpha:0, y:30 }, { autoAlpha:1, y:0, duration:.6, ease:OUT }, 32.3);
  tl.fromTo('#totn', { textContent:0 }, { textContent:Math.round(total), duration:1.4, ease:'power2.out', snap:{ textContent:1 } }, 32.4);
  tl.fromTo('#stack', { autoAlpha:1 }, { autoAlpha:1, duration:.01 }, 33.6);
  tl.fromTo(SEG, { scaleX:0 }, { scaleX:1, duration:.6, ease:OUT, stagger:.09 }, 33.6);
  tl.fromTo('#legend', { autoAlpha:0, y:16 }, { autoAlpha:1, y:0, duration:.5 }, 34.3);
  tl.fromTo('#closer', { autoAlpha:0, y:24 }, { autoAlpha:1, y:0, duration:.7, ease:OUT }, 35.0);
  tl.to({}, { duration:.01 }, 37.99);

  /* ---------- live mode: fit, controls, reduced motion ---------- */
  if (!live) return;
  const stage = $('#stage');
  function fit(){ const s = Math.min(innerWidth/W, (innerHeight-72)/H); stage.style.transform = `translate(${(innerWidth-W*s)/2}px,${Math.max(0,(innerHeight-72-H*s)/2)}px) scale(${s})`; }
  fit(); addEventListener('resize', fit);
  const bp = $('#bp'), scrub = $('#scrub');
  tl.eventCallback('onUpdate', () => { scrub.value = Math.round(tl.progress()*1000); });
  // played through: go home; a scrub to the end or reduced motion leaves tl paused, so they stay
  tl.eventCallback('onComplete', () => { bp.textContent = 'Play'; if (!tl.paused()) $('#bx').click(); });
  bp.onclick = () => { if (tl.paused() || tl.progress() === 1) { if (tl.progress() === 1) tl.restart(); else tl.play(); bp.textContent = 'Pause'; } else { tl.pause(); bp.textContent = 'Play'; } };
  scrub.oninput = () => { tl.pause(); bp.textContent = 'Play'; tl.progress(scrub.value/1000); };
  $('#br').onclick = () => { tl.restart(); bp.textContent = 'Pause'; };
  $('#bx').onclick = () => (parent === window ? location.assign('/') : parent.postMessage({ type:'request-film:close' }, location.origin));
  addEventListener('keydown', e => { if (e.key === 'Escape') $('#bx').click(); if (e.key === ' ' && e.target === document.body) { e.preventDefault(); bp.click(); } });
  const ready = () => { if (matchMedia('(prefers-reduced-motion: reduce)').matches) { tl.progress(1); bp.textContent = 'Play'; } else tl.play(); };
  document.fonts.ready.then(ready);
};

// opened straight (no JS on the home page, or a shared link): play this page's own load
const measure = () => setTimeout(() => build(Object.assign(V, loadTimings())), 0);
if (!live || hash) build(V);
else if (document.readyState === 'complete') measure();
else addEventListener('load', measure);
