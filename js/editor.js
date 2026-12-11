// Baukasten für eigene Animationen: Start- und Endhaltung mit dem Finger einstellen.
// Eine Animation hat dasselbe Format wie die Bewegungen in anim.js ({ a, b, p, … }), b ist hier immer vollständig.
import { L, moveByKey, moveKeys, moveName, joints, _draw } from './anim.js';

const NAME = { h: 'Hüfte', s: 'Schulter', ha: 'Hand', ha2: 'zweite Hand', f: 'Fuß', f2: 'zweiter Fuß', e: 'Ellbogen', e2: 'zweiter Ellbogen', k: 'Knie', k2: 'zweites Knie' };
// Gelenk → [Endpunkt, Wurzel, Gliedlänge, Teil in joints()]
const LIMB = { e: ['ha', 's', 'arm'], e2: ['ha2', 's', 'arm2'], k: ['f', 'h', 'leg'], k2: ['f2', 'h', 'leg2'] };
const VB = [-15, -22, 130, 122];
const GEAR = [['floor', 'Boden'], ['bar', 'Stange'], ['bars', 'Barren'], ['box', 'Bank'], ['wall', 'Wand'], ['db', 'Kurzhanteln'], ['bb', 'Langhantel'], ['kb', 'Kettlebell'], ['band', 'Band']];
const SPEED = { 0: ['Langsam', 4, 5], 1: ['Normal', 0, 0], 2: ['Schnell', 1.4, 2] };
const r1 = (v) => Math.round(v * 10) / 10;
// Ansichten zum Bearbeiten. Seite = gespeicherte Ebene; vorne/hinten/oben zeigen den seitlichen Abstand (dritte Zahl, Meter) als Breite.
const K = 40, DEF = { h: 0.19, f: 0.09 }, HIP = 0.09, SHO = 0.19;
const VIEWS = [['side', 'Seite'], ['front', 'Vorne'], ['back', 'Hinten'], ['top', 'Oben']];
const HINT = { side: 'Zieh die goldenen Punkte nach vorne, hinten, oben oder unten. Ellbogen und Knie drehen den ganzen Arm bzw. das Bein.', front: 'Von vorne: Hände und Füße nach außen, innen, oben oder unten ziehen.', back: 'Von hinten: Hände und Füße nach außen, innen, oben oder unten ziehen.', top: 'Von oben: Hände und Füße nach außen, innen, vorne oder hinten ziehen.' };
const clean = (m) => JSON.parse(JSON.stringify(m, (k, v) => (k[0] === '_' || k === 'vb' ? undefined : v)));

/** Macht aus einer Bewegung eine bearbeitbare Animation: Start a und Ende b vollständig, zweite Hand/Fuß nur wenn nötig. */
export function fromMove(m0) {
  const m = clean(m0 || moveByKey('stand')), a = { ...m.a }, b = { ...m.a, ...m.b };
  for (const k of ['ha2', 'f2']) {
    const o = k.slice(0, -1);
    if (m.a[k] || m.b[k]) { a[k] = (m.a[k] || m.a[o]).slice(); b[k] = (m.b[k] || m.a[k] || m.b[o] || m.a[o]).slice(); } else { delete a[k]; delete b[k]; }
  }
  const out = { ...m, a, b, p: m.p || [['floor']] };
  rehint(out); sync(out);
  return out;
}
const J0 = (m, P) => joints({ a: P, b: {}, kb: m.kb, eb: m.eb, p: [] }, 0);
/** Richtpunkte für Ellbogen/Knie neu aus der aktuellen Knickrichtung setzen (seitlicher Abstand bleibt). */
function rehint(m) {
  for (const P of [m.a, m.b]) {
    for (const [k, [end]] of Object.entries(LIMB)) if (!P[end]) delete P[k];
    fix(m, P); const J = J0(m, P);
    for (const [k, [end, , part]] of Object.entries(LIMB)) if (P[end] && !P[k]) P[k] = [r1(J[part][0][0]), r1(J[part][0][1])];
  }
}

/** Haltung in sich stimmig machen: Rumpf hat feste Länge, Hände und Füße bleiben in Reichweite. */
function fix(m, P) {
  const floor = m.p.some((x) => x[0] === 'floor');
  const d = Math.hypot(P.s[0] - P.h[0], P.s[1] - P.h[1]) || 1;
  P.s = [r1(P.h[0] + (P.s[0] - P.h[0]) / d * L.torso), r1(P.h[1] + (P.s[1] - P.h[1]) / d * L.torso)];
  P.h = [r1(P.h[0]), r1(P.h[1])];
  for (const [k, o, len] of [['ha', 's', L.arm], ['ha2', 's', L.arm], ['f', 'h', L.leg], ['f2', 'h', L.leg]]) {
    if (!P[k]) continue;
    const q = P[k], c = P[o], dx = q[0] - c[0], dy = q[1] - c[1], r = Math.hypot(dx, dy), mx = len * 2 - 0.4;
    let x = q[0], y = q[1];
    if (r > mx) { x = c[0] + dx / r * mx; y = c[1] + dy / r * mx; }
    if (floor && y > 90) y = 90;
    P[k] = [r1(x), r1(y), ...q.slice(2)];
  }
  // Richtpunkte wandern mit dem Gelenk mit, damit es beim Ziehen nicht umklappt
  if (P.e || P.k) { const J = J0(m, P); for (const [k, [end, , part]] of Object.entries(LIMB)) if (P[k] && P[end]) P[k] = [r1(J[part][0][0]), r1(J[part][0][1]), ...P[k].slice(2)]; }
}
/** Stange und Barren wandern mit den Händen der Starthaltung mit. */
function sync(m) { m.p = m.p.map((x) => (x[0] === 'bar' || x[0] === 'bars' ? [x[0], m.a.ha[0], m.a.ha[1]] : x)); }

/** Baut den Baukasten in host. onChange(anim) wird beim Ziehen und bei jeder Einstellung aufgerufen.
 *  preview = HTML der laufenden Figur; sie bleibt beim Scrollen oben stehen, damit man jede Einstellung sofort sieht. */
export function mountEditor(host, start, onChange, preview = '') {
  let m = fromMove(start), pose = 'a', sel = 'ha', drag = null, last = 0, timer = null;
  const emit = (now) => {
    clearTimeout(timer);
    const go = () => { last = Date.now(); sync(m); onChange(clean(m)); };
    if (now || Date.now() - last > 120) go(); else timer = setTimeout(go, 120);
  };
  let vw = m.view || 'side';
  // Reihenfolge = Zeichenreihenfolge: Hände und Füße liegen oben
  const keys = () => vw === 'side' ? ['h', 's', 'k2', 'e2', 'k', 'e', 'f2', 'ha2', 'f', 'ha'].filter((k) => m[pose][k]) : ['h', 'k2', 'e2', 'k', 'e', 'f2', 'ha2', 'f', 'ha'];
  // Bildschirm-Punkt eines Gelenks in der gewählten Ansicht (ha2/f2 ohne eigene Werte = gespiegelt)
  const side = (k) => (k.endsWith('2') ? -1 : 1), sg = () => (vw === 'back' ? -1 : 1);
  const W = (k) => (k[0] === 'e' || k[0] === 'h' ? SHO : HIP);
  const jlat = (P, k) => { const b = k.replace('2', ''), v = P[k] ? P[k][2] : P[b] && P[b][2]; return v ?? (W(k) + latOf(P, LIMB[k][0])) / 2; };
  const latOf = (P, k) => { const b = k.replace('2', ''), q = P[k] || P[b], v = P[k] ? q[2] : P[b][2]; return v ?? DEF[b[0] === 'h' ? 'h' : 'f']; };
  const proj = (k, P, J = J0(m, P)) => {
    if (LIMB[k]) { const j = J[LIMB[k][2]][0]; if (vw === 'side') return j; const x = 50 + (vw === 'top' ? 1 : sg()) * side(k) * jlat(P, k) * K; return vw === 'top' ? [x, 100 - j[0]] : [x, j[1]]; }
    if (vw === 'side') return P[k];
    const b = k.replace('2', ''), q = P[k] || P[b];
    if (k === 'h' || k === 's') return vw === 'top' ? [50, 100 - q[0]] : [50, q[1]];
    const x = 50 + (vw === 'top' ? 1 : sg()) * side(k) * latOf(P, k) * K;
    return vw === 'top' ? [x, 100 - q[0]] : [x, q[1]];
  };
  const flat = (P) => {
    const F = (p) => p[0].toFixed(1) + ' ' + p[1].toFixed(1), H = proj('h', P), Sh = proj('s', P), d = vw === 'top' ? 1 : sg();
    const jt = (c, w, sd) => [50 + d * sd * w * K, c[1]];
    // Ellbogen/Knie: Höhe bzw. Vorlage aus der Seitenansicht, Breite zwischen Schulter/Hüfte und Hand/Fuß
    const J = J0(m, P), mid = { ha: 'e', ha2: 'e2', f: 'k', f2: 'k2' };
    const limb = (root, w, k, cls) => `<path class="${cls}" d="M${F(root)}L${F(proj(mid[k], P, J))}L${F(proj(k, P))}"/>`;
    const far = limb(jt(Sh, SHO, -1), SHO, 'ha2', 'far') + limb(jt(H, HIP, -1), HIP, 'f2', 'far');
    const near = limb(jt(Sh, SHO, 1), SHO, 'ha', 'near') + limb(jt(H, HIP, 1), HIP, 'f', 'near');
    const up = vw === 'top' ? 0 : (P.s[1] - P.h[1]) / L.torso, head = vw === 'top' ? [50, Sh[1] - 2] : [50, Sh[1] + up * 9.5];
    const torso = `<path class="near" d="M${F(H)}L${F(Sh)}M${F(jt(Sh, SHO, -1))}L${F(jt(Sh, SHO, 1))}M${F(jt(H, HIP, -1))}L${F(jt(H, HIP, 1))}"/>`;
    return vw === 'top' ? far + torso + near + `<circle class="hd" cx="${head[0]}" cy="${head[1].toFixed(1)}" r="6.5"/>` : far + torso + `<circle class="hd" cx="${head[0]}" cy="${head[1].toFixed(1)}" r="6.5"/>` + near;
  };
  const stage = () => {
    const P = m[pose], O = m[pose === 'a' ? 'b' : 'a'], base = { kb: m.kb, eb: m.eb, p: [] }, J = J0(m, P);
    const hd = keys().map((k) => { const q = proj(k, P, J); return `<g class="hn k-${k} ${k === sel ? 'on' : ''} ${LIMB[k] ? 'jt' : ''} ${k.endsWith('2') && !P[k] ? 'mir' : ''}" data-k="${k}" transform="translate(${q[0].toFixed(1)} ${q[1].toFixed(1)})"><circle class="hit" r="${LIMB[k] ? 6 : 8}"/><circle class="dot" r="${k === 'h' || k === 's' ? 3.4 : LIMB[k] ? 2.8 : 3}"/></g>`; }).join('');
    const S = keys().includes(sel) ? proj(sel, P, J) : null, lab = S ? `<text class="lab" x="${Math.min(100, Math.max(-8, S[0] + 6))}" y="${Math.max(-15, S[1] - 7)}">${NAME[sel]}</text>` : '';
    if (vw !== 'side') {
      const fl = vw !== 'top' && m.p.some((x) => x[0] === 'floor') ? `<path class="fl" d="M${VB[0]} 93.5H${VB[0] + VB[2]}"/>` : '';
      const tag = `<text class="lab dim" x="${VB[0] + 3}" y="${VB[1] + 7}">${vw === 'top' ? '↑ vorne' : vw === 'front' ? 'von vorne' : 'von hinten'}</text>`;
      return fl + tag + `<g class="ghost">${flat(O)}</g><g class="bd">${flat(P)}</g>` + hd + lab;
    }
    return _draw.props({ p: m.p }, VB) + `<g class="ghost">${_draw.body({ ...base, a: O, b: {} }, 0)}</g><g class="bd">${_draw.body({ ...base, a: P, b: {} }, 0)}</g>` + hd + lab;
  };
  const seg = (id, opts, cur) => `<div class="seg sm">${opts.map(([v, t]) => `<button data-ed="${id}" data-v="${v}" class="${String(v) === String(cur) ? 'on' : ''}">${t}</button>`).join('')}</div>`;
  const speed = () => (m.dur ? (m.dur >= 4 ? 0 : m.dur <= 2 ? 2 : 1) : 1);
  const lat = () => {
    if (!['ha', 'ha2', 'f', 'f2', 'e', 'e2', 'k', 'k2'].includes(sel) || !m[pose][sel]) return '';
    const v = m[pose][sel][2], cm = v == null ? null : Math.round(v * 100);
    return `<label class="fld">Abstand zur Körpermitte (nach außen): <b id="ed_latv">${cm == null ? 'normal' : cm + ' cm'}</b><input type="range" min="-30" max="80" step="1" value="${cm ?? Math.round((LIMB[sel] ? jlat(m[pose], sel) : latOf(m[pose], sel)) * 100)}" data-ed-r="lat"></label>`;
  };
  const panel = () => `
    ${seg('pose', [['a', '① Start'], ['b', '② Ende']], pose)}
    ${seg('v2', VIEWS, vw)}
    <div class="edwrap"><svg class="figure edstage" viewBox="${VB.join(' ')}">${stage()}</svg></div>
    <p class="hint">${HINT[vw]} Die blasse Figur ist die ${pose === 'a' ? 'Endhaltung' : 'Starthaltung'}. Oben läuft die Bewegung als Vorschau.</p>
    <div class="row"><button class="btn ghost" data-ed="copy">${pose === 'a' ? 'Ende = Start' : 'Start = Ende'}</button><button class="btn ghost" data-ed="swap">Start ↔ Ende</button></div>
    <div id="ed_lat">${lat()}</div>
    <h3>Körper</h3><div class="chips">
      <button class="chip ${m.a.ha2 ? 'on' : ''}" data-ed="two" data-v="ha2">Arme getrennt</button>
      <button class="chip ${m.a.f2 ? 'on' : ''}" data-ed="two" data-v="f2">Beine getrennt</button>
      <button class="chip ${m.kb === 1 ? 'on' : ''}" data-ed="flip" data-v="kb">Knie andersrum</button>
      <button class="chip ${m.eb === -1 ? 'on' : ''}" data-ed="flip" data-v="eb">Ellbogen andersrum</button></div>
    <h3>Geräte</h3><div class="chips">${GEAR.map(([g, t]) => `<button class="chip ${m.p.some((x) => x[0] === g) ? 'on' : ''}" data-ed="gear" data-v="${g}">${t}</button>`).join('')}</div>
    <h3>Ablauf</h3><p class="hint">Ablauf, Tempo und Blickwinkel siehst du oben in der laufenden Figur.</p>${seg('hold', [[0, 'Hin und zurück'], [1, 'Halten']], m.hold ? 1 : 0)}${seg('speed', Object.entries(SPEED).map(([k, v]) => [k, v[0]]), speed())}
    ${seg('view', [['', 'Von der Seite'], ['front', 'Von vorne'], ['back', 'Von hinten']], m.view || '')}
    <label class="fld">Andere Bewegung als Vorlage nehmen<select data-ed-s="tpl"><option value="">Vorlage wählen …</option>${moveKeys().map((k) => [k, moveName(k)]).sort((x, y) => x[1].localeCompare(y[1], 'de')).map(([k, n]) => `<option value="${k}">${n}</option>`).join('')}</select></label>`;
  const svg = () => host.querySelector('.edstage');
  const draw = () => { svg().innerHTML = stage(); host.querySelector('#ed_lat').innerHTML = lat(); };
  host.innerHTML = `${preview ? `<div class="edprev">${preview}</div>` : ''}<div class="edbody"></div>`;
  const body = host.querySelector('.edbody'), full = () => { body.innerHTML = panel(); };
  const pt = (ev) => { const r = svg().getBoundingClientRect(); return [VB[0] + (ev.clientX - r.left) / r.width * VB[2], VB[1] + (ev.clientY - r.top) / r.height * VB[3]]; };
  // zweite Seite (Arm/Bein) beim ersten Anfassen eigenständig machen
  const own = (k) => { if (!k.endsWith('2') || m[pose][k]) return; const [e, j] = k[0] === 'h' || k[0] === 'e' ? ['ha2', 'e2'] : ['f2', 'k2']; for (const P of [m.a, m.b]) { P[e] = P[e.replace('2', '')].slice(); P[j] = P[j.replace('2', '')].slice(); } };
  const move = (k, p) => {
    const P = m[pose];
    if (LIMB[k]) {
      const [end, root] = LIMB[k], J = J0(m, P), [jo, en] = J[LIMB[k][2]];
      if (vw === 'side') {
        const r = P[root], d = Math.atan2(p[1] - r[1], p[0] - r[0]) - Math.atan2(jo[1] - r[1], jo[0] - r[0]), c = Math.cos(d), sn = Math.sin(d);
        const rot = (v, o) => [o[0] + v[0] * c - v[1] * sn, o[1] + v[0] * sn + v[1] * c];
        const nj = rot([jo[0] - r[0], jo[1] - r[1]], r), ne = rot([en[0] - jo[0], en[1] - jo[1]], nj);
        P[end] = [ne[0], ne[1], ...P[end].slice(2)]; P[k] = [nj[0], nj[1], ...P[k].slice(2)];
      } else {
        const lat = Math.round(Math.max(-0.3, Math.min(0.9, (p[0] - 50) / (K * side(k) * (vw === 'top' ? 1 : sg())))) * 100) / 100;
        P[k] = [P[k][0], P[k][1], lat];
      }
      return fix(m, P);
    }
    if (vw !== 'side') {
      const top = vw === 'top';
      if (k === 'h') { const d = top ? (100 - p[1]) - P.h[0] : p[1] - P.h[1], i = top ? 0 : 1; P.h[i] += d; P.s[i] += d; }
      else {
        const lat = Math.round(Math.max(-0.3, Math.min(0.9, (p[0] - 50) / (K * side(k) * (top ? 1 : sg())))) * 100) / 100;
        const q = P[k]; P[k] = top ? [100 - p[1], q[1], lat] : [q[0], p[1], lat];
      }
      return fix(m, P);
    }
    if (k === 'h') { const dx = p[0] - P.h[0], dy = p[1] - P.h[1]; P.h = p; P.s = [P.s[0] + dx, P.s[1] + dy]; }
    else if (k === 's') P.s = p;
    else P[k] = [p[0], p[1], ...P[k].slice(2)];
    fix(m, P);
  };
  host.addEventListener('pointerdown', (ev) => {
    if (!ev.target.closest('.edstage')) return;
    const p = pt(ev), P = m[pose];
    // immer den nächstgelegenen Punkt nehmen (bei Gleichstand Hand/Fuß vor Rumpf)
    let k = null, best = 15; for (const q of keys()) { const c = proj(q, P), d = Math.hypot(c[0] - p[0], c[1] - p[1]) - (LIMB[q] || q === 'h' || q === 's' ? 0 : 0.6); if (d <= best) { best = d; k = q; } }
    if (!k) return;
    if (vw !== 'side') own(k); const c = proj(k, m[pose]); ev.preventDefault(); sel = k; drag = { k, off: [c[0] - p[0], c[1] - p[1]] }; svg().setPointerCapture(ev.pointerId); draw();
  });
  host.addEventListener('pointermove', (ev) => { if (!drag) return; const p = pt(ev); move(drag.k, [p[0] + drag.off[0], p[1] + drag.off[1]]); draw(); emit(); });
  const end = () => { if (drag) { drag = null; emit(true); } };
  host.addEventListener('pointerup', end); host.addEventListener('pointercancel', end);
  host.addEventListener('click', (ev) => {
    const el = ev.target.closest('[data-ed]'); if (!el) return;
    const v = el.dataset.v, o = pose === 'a' ? 'b' : 'a';
    switch (el.dataset.ed) {
      case 'pose': pose = v; break;
      case 'copy': m[o] = JSON.parse(JSON.stringify(m[pose])); break;
      case 'swap': [m.a, m.b] = [m.b, m.a]; break;
      case 'two': {
        const b0 = v.slice(0, -1);
        const j = v === 'ha2' ? 'e2' : 'k2';
        if (m.a[v]) { for (const P of [m.a, m.b]) { delete P[v]; delete P[j]; } if (sel === v || sel === j) sel = b0; }
        else { for (const P of [m.a, m.b]) { P[v] = P[b0].slice(); P[v][0] += b0 === 'f' ? -12 : -8; } rehint(m); }
        break;
      }
      case 'flip': if (v === 'kb') m.kb = m.kb === 1 ? undefined : 1; else m.eb = m.eb === -1 ? undefined : -1; for (const P of [m.a, m.b]) { const bare = { ...P }; for (const q in LIMB) delete bare[q]; const J = J0(m, bare); for (const q of v === 'kb' ? ['k', 'k2'] : ['e', 'e2']) if (P[q]) { const part = LIMB[q][2]; P[q] = [r1(J[part][0][0]), r1(J[part][0][1]), ...P[q].slice(2)]; } } break;
      case 'gear': {
        const i = m.p.findIndex((x) => x[0] === v);
        if (i >= 0) m.p.splice(i, 1);
        else {
          const A = m.a, add = { floor: ['floor'], bar: ['bar', A.ha[0], A.ha[1]], bars: ['bars', A.ha[0], A.ha[1]], box: ['box', r1(A.h[0] - 14), r1(A.h[1] + 4), 28], wall: ['wall', r1(Math.min(A.h[0], A.s[0]) - 10)], db: ['db'], bb: ['bb'], kb: ['kb'], band: ['band'] }[v];
          m.p.push(add);
        }
        fix(m, m.a); fix(m, m.b); break;
      }
      case 'hold': if (+v) { m.hold = 1; m.stay = 1; m.th = 1; } else { delete m.hold; delete m.stay; delete m.th; } if (m.dur) { const d = SPEED[speed()][m.hold ? 2 : 1]; if (d) m.dur = d; else delete m.dur; } break;
      case 'speed': { const d = SPEED[v][m.hold ? 2 : 1]; if (d) m.dur = d; else delete m.dur; break; }
      case 'view': if (v) m.view = v; else delete m.view; vw = v || 'side'; if (vw !== 'side' && sel === 's') sel = 'ha'; break;
      case 'v2': vw = v; if (vw !== 'side' && sel === 's') sel = 'ha'; break;
      default: return;
    }
    ev.preventDefault(); full(); emit(true);
  });
  host.addEventListener('input', (ev) => {
    if (ev.target.dataset.edR !== 'lat') return;
    const cm = +ev.target.value, P = m[pose][sel]; P[2] = cm / 100; P.length = 3;
    host.querySelector('#ed_latv').textContent = cm + ' cm'; emit();
  });
  host.addEventListener('change', (ev) => {
    if (ev.target.dataset.edS !== 'tpl' || !ev.target.value) return;
    load(moveByKey(ev.target.value));
  });
  function load(mv) { m = fromMove(mv); pose = 'a'; sel = 'ha'; vw = m.view || 'side'; full(); emit(true); }
  full(); emit(true);
  return { load, get: () => clean(m) };
}
