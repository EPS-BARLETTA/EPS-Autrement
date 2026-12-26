'use strict';
(() => {
const $ = s => document.querySelector(s), esc = s => String(s ?? '').replace(/[&<>"']/g, c => '&#' + c.charCodeAt() + ';');
const main = $('#main'), dlg = $('#dlg');
const ELEVE = document.documentElement.hasAttribute('data-eleve');     // page réservée à l'élève : rien du professeur
const KEY = ELEVE ? 'eps-autrement-eleve' : 'eps-autrement-v2', FORMAT = 'eps-autrement-1', inCarnet = !!(window.Carnet && Carnet.embedded);
const CLASSES = ['6e', '4e', '2de', '2de A', '1re', 'Term ABCDE', 'Term FGHI'];
const MISSIONS = new Map(Object.entries(ACTIVITES).flatMap(([a, x]) => x.missions.map(m => [m.id, Object.assign(m, { act: a, apprend: APPRENDS[m.id] || '', criteres: CRITERES[m.id] || [], cat: Object.keys(CATEGORIES).find(k => CATEGORIES[k].includes(m.id)) || '' })])));
const mission = w => w.def ? expand(w.def) : MISSIONS.get(w.mid), act = w => ACTIVITES[w.def ? w.sport : mission(w).act];
const SPORTS = Object.keys(ACTIVITES).filter(k => !['reporter', 'assistant', 'secret', 'roles'].includes(k));
const FAMILLES = { role: ['Tenir un rôle', 'Arbitrer, gérer la table, coacher, conseiller.'], observer: ['Observer et analyser', 'Relever des faits, en tirer un conseil.'], aider: ['Aider à progresser', 'Expliquer un geste, une règle, une voie.'], concevoir: ['Concevoir', 'Construire une situation que la classe applique.'], organiser: ['Organiser et transmettre', 'Préparer, coordonner, partager l’essentiel.'], perso: ['Mes tâches', 'Celles que tu as écrites.'] };
const terrain = w => SPORTS.includes(mission(w).act) ? mission(w).act : w.sport, live = w => !!mission(w).suivi && !mission(w).tenir;
const uid = () => Array.from(crypto.getRandomValues(new Uint8Array(8)), b => b.toString(16).padStart(2, '0')).join('');
const today = () => { const d = new Date(); return [d.getFullYear(), d.getMonth() + 1, d.getDate()].map(n => String(n).padStart(2, '0')).join('-') };
const frDate = d => d.split('-').reverse().join('/');
const str = (x, n) => typeof x === 'string' ? x.slice(0, n) : '';

/* ---------- Données ---------- */
let S = { v: 2, act: 'escalade', fam: 'observer', classe: '4e', works: [], custom: [] };
let classe = null;                       // contexte reçu du carnet
let view = { page: 'prof' }, tool = 'num', sel = -1, undo = [], outcome = 'g', solo = null, showing = false, sure = !inCarnet;   // sure : l'activité vient de la séance ou a été choisie

const num = (x, a, b) => Number.isFinite(x) ? Math.min(b, Math.max(a, x)) : a;
/* Tâches écrites par le professeur. Les caractères qui feraient du code sont remplacés : ces textes sont affichés tels quels. */
const OUTILS = { textes: 'Répondre à des questions', plan: 'Dessiner sur le terrain', cartes: 'Ranger des étapes' };
const plain = (x, n) => str(x, n).replace(/&/g, 'et').replace(/</g, '‹').replace(/>/g, '›').replace(/"/g, '”').replace(/'/g, '’').trim();
function cleanDef(d) {
  if (!d || !/^moi-[a-f0-9]{16}$/.test(d.id)) return null;
  const t = Number.isFinite(d.t) ? d.t : 0; if (d.del === true) return { id: d.id, t, del: true };
  const arr = (x, n, k) => (Array.isArray(x) ? x : []).map(v => plain(v, k)).filter(Boolean).slice(0, n);
  const q = arr(d.questions, 4, 120), outils = Object.keys(OUTILS).filter(o => Array.isArray(d.outils) && d.outils.includes(o) && (o !== 'textes' || q.length));
  const out = { id: d.id, t, titre: plain(d.titre, 60), role: plain(d.role, 40) || 'Tâche spéciale', cadeau: plain(d.cadeau, 140), apprend: plain(d.apprend, 140), brief: arr(d.brief, 3, 140), outils, questions: outils.includes('textes') ? q : [], essai: plain(d.essai, 160), sport: SPORTS.includes(d.sport) ? d.sport : 'tous', verif: d.verif === true };
  return out.titre && out.cadeau && out.brief.length && outils.length ? out : null;
}
const expanded = new WeakMap();
function expand(d) {
  if (!expanded.has(d)) expanded.set(d, { ...d, act: 'perso', palette: ['num', 'a', 'b', 'cible', 'plot', 'objet', 'fleche', 'passe'], aideNum: 'Ce qu’il faut savoir ici',
    champs: d.questions.map((q, i) => ['q' + (i + 1), q, 'Ta réponse', 3]), cartes: { nom: 'Étape', titre: 'L’étape', exT: 'Donne-lui un nom', detail: 'Ce qu’il faut faire', exD: 'Explique simplement', depart: 3 },
    essai: d.essai || 'Montre ton travail à un ou deux camarades. Qu’ont-ils compris ? Que changeraient-ils ?', lycee: '' });
  return expanded.get(d);
}
const LIB = 'eps-autrement-missions';
/* La bibliothèque est commune aux classes de cet iPad : la version la plus récente de chaque tâche gagne. */
function mergeLib(list) { for (const raw of Array.isArray(list) ? list.slice(0, 80) : []) { const d = cleanDef(raw); if (!d) continue; const i = S.custom.findIndex(x => x.id === d.id); if (i < 0) S.custom.push(d); else if (d.t > S.custom[i].t) S.custom[i] = d; } }
function readLib() { try { mergeLib(JSON.parse(localStorage.getItem(LIB))); } catch { } }
function saveLib() { try { localStorage.setItem(LIB, JSON.stringify(S.custom)); } catch { } save(); }
const mine = () => S.custom.filter(d => !d.del);

/* Tout ce qui vient d'un fichier, d'un lien ou d'une sauvegarde est vérifié ici. */
function clean(w) {
  const def = w?.def ? cleanDef(w.def) : null; if (def?.del || w?.def && !def) return null;
  if (!w || !def && !MISSIONS.has(w.mid) || !/^[a-f0-9]{16}$/.test(w.id)) return null;
  const m = def ? expand(def) : MISSIONS.get(w.mid), KIND = ['num', 'a', 'b', 'cible', 'plot', 'objet', 'fleche', 'passe'];
  const list = (x, n) => Array.isArray(x) ? x.slice(0, n) : [];
  const photo = w.photo && typeof w.photo.src === 'string' && w.photo.src.length < 200000 && /^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(w.photo.src) ? { src: w.photo.src, h: num(w.photo.h, 200, 900) } : null;
  return {
    id: w.id, sid: str(w.sid, 80), name: str(w.name, 40) || 'Élève', cls: str(w.cls, 40), mid: def ? def.id : w.mid, ...(def ? { def } : {}),
    date: /^\d{4}-\d{2}-\d{2}$/.test(w.date) ? w.date : today(), step: num(w.step | 0, 0, 3), done: w.done === true,
    adapt: list(w.adapt, 3).filter(k => Object.hasOwn(AMENAGEMENTS, k)),
    sport: SPORTS.includes(w.sport) ? w.sport : SPORTS.includes(m.act) ? m.act : 'escalade', opts: list(w.opts, 6).filter(k => MISSIONS.has(k)),
    commande: str(w.commande, 160), rdv: str(w.rdv, 60), suite: SUITES.includes(w.suite) ? w.suite : '', suiteMot: str(w.suiteMot, 200),
    rows: list(w.rows, 14).map(x => ({ n: str(x?.n, 60), s: num(x?.s, -1, 2), t: str(x?.t, 200) })),
    f: Object.fromEntries([...(m.champs || []), ...(m.live || [])].map(c => [c[0], str(w.f?.[c[0]], c[4] || 600)])),
    items: list(w.items, 40).filter(i => KIND.includes(i?.k)).map(i => ({ k: i.k, x: num(i.x, 0, 600), y: num(i.y, 0, 900), ...(i.k === 'fleche' || i.k === 'passe' ? { x2: num(i.x2, 0, 600), y2: num(i.y2, 0, 900) } : {}), ...(i.k === 'num' ? { t: str(i.t, 160) } : {}) })),
    hits: list(w.hits, 60).filter(h => ['g', 'p', 'n'].includes(h?.r)).map(h => ({ x: num(h.x, 0, 600), y: num(h.y, 0, 350), r: h.r })),
    cards: list(w.cards, 10).map(c => ({ t: str(c?.t, 120), d: str(c?.d, 300), m: num(c?.m, 1, 15) })), photo,
    accord: w.accord === true, noTry: w.noTry === true, noTryReason: str(w.noTryReason, 400), approvalCode: /^[A-F0-9]{8}$/.test(w.approvalCode) ? w.approvalCode : '', approvalHash: /^[a-f0-9]{64}$/.test(w.approvalHash) ? w.approvalHash : '', approvalProof: /^[A-F0-9]{8}$/.test(w.approvalProof) ? w.approvalProof : '', approved: w.approved === true, correction: str(w.correction, 320), correctionRev: Number.isSafeInteger(w.correctionRev) ? w.correctionRev : 0, who: list(w.who, 40).map(x => str(x, 40)).filter(Boolean),
    plus: str(w.plus, 400), moins: str(w.moins, 400), valid: w.valid === true, t0: Number.isFinite(w.t0) ? w.t0 : 0, t1: Number.isFinite(w.t1) ? w.t1 : 0, question: str(w.question, 300), verdict: ['ok', 'todo'].includes(w.verdict) ? w.verdict : '', auto: list(w.auto, 3).map(x => x === true), crit: list(w.crit, 3).map(x => [0, 1].includes(x) ? x : -1), change: str(w.change, 400), appris: str(w.appris, 400), titre: str(w.titre, 80),
    ...(m.tenir && m.tenir !== 'lignes' ? { jeu: cleanJeu(m.tenir, w.jeu, SPORTS.includes(w.sport) ? w.sport : 'badminton') } : {}),
    forts: list(w.forts, 3).filter(x => FORTS.includes(x)), mot: str(w.mot, 200)
  };
}
function load(raw) {
  if (!raw || !Array.isArray(raw.works)) return;
  S = { v: 2, act: SPORTS.includes(raw.act) ? raw.act : 'escalade', fam: Object.hasOwn(FAMILLES, raw.fam) || raw.fam === 'reporter' ? raw.fam : 'observer', classe: str(raw.classe, 40) || '4e', works: raw.works.map(clean).filter(Boolean), custom: [] };
  mergeLib(raw.custom);
}
let timer = 0, saving = Promise.resolve();
function persist() {
  clearTimeout(timer); timer = 0;
  if (inCarnet) {
    if (!classe) return saving;
    const copy = JSON.parse(JSON.stringify(S));
    saving = saving.catch(() => {}).then(() => Carnet.storage.set(copy)).then(() => net('Travail enregistré dans le carnet'), e => { net('Non enregistré. ' + (/volumineux/.test(e.message) ? 'Retire un ancien travail avec photo.' : e.message), true); throw e; });
    return saving;
  }
  try { localStorage.setItem(KEY, JSON.stringify(S)); } catch { net('Mémoire pleine ou indisponible. Retire un ancien travail avec photo.', true); }
  return Promise.resolve();
}
const save = () => { clearTimeout(timer); timer = setTimeout(() => persist().catch(() => {}), 500); };
function net(text, bad) { const n = $('#net'); n.hidden = !text; n.classList.toggle('bad', !!bad); n.firstElementChild.textContent = text; }
let toastT; function toast(t) { const e = $('#toast'); e.textContent = t; e.hidden = false; clearTimeout(toastT); toastT = setTimeout(() => e.hidden = true, Math.max(3200, t.length * 60)); }
const cur = () => S.works.find(w => w.id === view.id);
const student = w => classe?.students.find(s => s.id === w.sid);

/* ---------- Dessins ---------- */
const L = 'fill="none" stroke="#fff" stroke-width="4" stroke-linejoin="round" stroke-linecap="round"';
const hold = (x, y, r, c) => `<path d="M${x - r} ${y}q${r * .2} ${-r} ${r} ${-r * .9}t${r} ${r}q${-r * .4} ${r * .8} ${-r} ${r * .6}t${-r} ${-r * .7}" fill="${c}"/>`;
const GROUND = {
  escalade: `<path d="M20 350V50L190 0H430L580 80V350Z" fill="#0f7880"/><path d="M190 0 250 350H20V50Z" fill="#0c6a71"/><path d="M430 0 580 80V350H400Z" fill="#083f45"/>` + [[80, 290, 20], [150, 215, 16], [95, 150, 22], [170, 90, 14], [290, 300, 24], [360, 270, 18], [320, 205, 17], [385, 170, 20], [300, 110, 22], [370, 75, 17], [270, 40, 16], [470, 270, 20], [520, 180, 17], [450, 120, 15]].map((h, i) => hold(...h, i % 2 ? '#7fb5b3' : '#ff7a5c')).join(''),
  acro: `<path d="M60 20H540V300H60Z" fill="#0f7880" stroke="#fff" stroke-width="4"/><path d="M220 20V300M380 20V300M60 113H540M60 206H540" stroke="#ffffff40" stroke-width="2"/><path d="M200 318H400V344H200Z" fill="#ff7a5c"/><text x="300" y="337" text-anchor="middle" font-size="18" font-weight="700" fill="#0a2a2e">Public</text>`,
  badminton: `<path d="M20 40H580V310H20Z" fill="#0f7880"/><path d="M20 40H580V310H20ZM20 62H580M20 288H580M50 40V310M550 40V310M215 40V310M385 40V310M20 175H215M385 175H580" ${L}/><path d="M300 18V332" stroke="#ffd02e" stroke-width="7"/>`,
  pickleball: `<path d="M20 40H580V310H20Z" fill="#0f7880"/><path d="M211 40H389V310H211Z" fill="#a8432f"/><path d="M20 40H580V310H20ZM211 40V310M389 40V310M20 175H211M389 175H580" ${L}/><path d="M300 18V332" stroke="#fff" stroke-width="7"/>`,
  reporter: '<path d="M70 60H350V330H70Z" fill="#fff"/><path d="M94 88H326V120H94Z" fill="#0a2a2e"/><path d="M94 140H204V226H94Z" fill="#ff7a5c"/><path d="M222 148H326M222 172H326M222 196H326M222 220H290M94 250H326M94 274H326M94 298H250" stroke="#9dbab8" stroke-width="8"/>',
  ultimate: `<path d="M10 40H590V310H10Z" fill="#0f7880"/><path d="M10 40H115V310H10ZM485 40H590V310H485Z" fill="#083f45"/><path d="M10 40H590V310H10ZM115 40V310M485 40V310" ${L}/>`
};
const OBJ = {
  volant: '<path d="M-13-26H13L6 4H-6Z" fill="#fff" stroke="#0a2a2e" stroke-width="2"/><circle cy="8" r="8" fill="#ff7a5c" stroke="#0a2a2e" stroke-width="2"/>',
  balle: '<circle r="13" fill="#ffd02e" stroke="#0a2a2e" stroke-width="2"/><path d="M-5-4h.1M5-4h.1M0 5h.1" stroke="#0a2a2e" stroke-width="5" stroke-linecap="round"/>',
  disque: '<ellipse rx="22" ry="12" fill="#fff" stroke="#0a2a2e" stroke-width="2"/><ellipse rx="13" ry="6" fill="#ff7a5c"/>'
};
OBJ.prise = OBJ.pyramide = OBJ.balle;
const DECO = {
  reporter: '<g transform="translate(450 120) rotate(24)"><path d="M-26 40H26L15 210H-15Z" fill="#0a2a2e"/><path d="M-32 22H32V48H-32Z" fill="#ffd02e"/><circle cy="-14" r="46" fill="#c9dedb"/><path d="M-40-32H40M-46-12H46M-40 8H40M-20-54V22M0-60V22M20-54V22" stroke="#0b5c63" stroke-width="4"/></g>',
  escalade: '<path d="M345 0C338 90 372 190 350 350" fill="none" stroke="#ffd02e" stroke-width="6"/>',
  acro: '<g fill="none" stroke-linecap="round" stroke-linejoin="round" stroke-width="22"><path stroke="#fff" d="M150 292V228L238 220 245 292M450 292V228L362 220 355 292"/><path stroke="#ffd02e" d="M228 206 268 150 300 120 332 150 372 206M300 120V74M236 52 300 78 364 52"/></g><circle cx="124" cy="214" r="19" fill="#fff"/><circle cx="476" cy="214" r="19" fill="#fff"/><circle cx="300" cy="42" r="20" fill="#ffd02e"/>',
  badminton: '<g transform="translate(455 118) rotate(35) scale(1.9)">' + OBJ.volant + '</g>',
  pickleball: '<g transform="translate(478 112) scale(1.8)">' + OBJ.balle + '</g>',
  ultimate: '<path d="M170 240Q290 70 400 150" fill="none" stroke="#ffd02e" stroke-width="5" stroke-dasharray="3 14" stroke-linecap="round"/><g transform="translate(425 160) rotate(14) scale(2.1)">' + OBJ.disque + '</g>'
};
const scene = a => `<svg viewBox="0 0 600 350" aria-hidden="true">${a === 'acro' ? '<path d="M30 290H570L600 350H0Z" fill="#ff7a5c"/>' : GROUND[a]}${DECO[a]}</svg>`;
function arrow(i, n) {
  const d = Math.hypot(i.x2 - i.x, i.y2 - i.y) || 1, ux = (i.x2 - i.x) / d, uy = (i.y2 - i.y) / d, bx = i.x2 - ux * 18, by = i.y2 - uy * 18, c = i.k === 'passe' ? '#ffd02e' : '#fff';
  const line = `M${i.x} ${i.y}L${bx} ${by}`, head = `M${i.x2} ${i.y2}L${bx - uy * 11} ${by + ux * 11}L${bx + uy * 11} ${by - ux * 11}Z`;
  return `<g class="it" data-i="${n}"><path d="${line}" stroke="#0a2a2e" stroke-width="10" stroke-linecap="round"/><path d="${head}" fill="${c}" stroke="#0a2a2e" stroke-width="3"/><path d="${line}" stroke="${c}" stroke-width="5" stroke-linecap="round" ${i.k === 'passe' ? 'stroke-dasharray="2 11"' : ''}/><path d="${line}" stroke="transparent" stroke-width="34"/></g>`;
}
const MARK = {
  num: (n) => `<circle r="18" fill="#ffd02e" stroke="#0a2a2e" stroke-width="3"/><text y="7" text-anchor="middle" font-size="21" font-weight="700" fill="#0a2a2e">${n}</text>`,
  a: () => '<circle r="17" fill="#fff" stroke="#0a2a2e" stroke-width="3"/><path d="M-6 8q6-10 12 0M0-9h.1" stroke="#0a2a2e" stroke-width="5" stroke-linecap="round" fill="none"/>',
  b: () => '<circle r="17" fill="#ff7a5c" stroke="#0a2a2e" stroke-width="3"/><path d="M-6-6 6 6M6-6-6 6" stroke="#0a2a2e" stroke-width="4" stroke-linecap="round"/>',
  cible: () => '<circle r="26" fill="#ffd02e55" stroke="#ffd02e" stroke-width="5"/><circle r="9" fill="#ffd02e"/>',
  plot: () => '<path d="M0-16 14 13H-14Z" fill="#ffd02e" stroke="#0a2a2e" stroke-width="3" stroke-linejoin="round"/>'
};
function drawBoard(w, edit) {
  const a = terrain(w), H = w.photo ? w.photo.h : 350; let n = 0;
  const items = w.items.map((i, k) => {
    if (i.x2 !== undefined) return arrow(i, k);
    if (i.k === 'num') n++;
    return `<g class="it ${edit && sel === k ? 'sel' : ''}" data-i="${k}" transform="translate(${i.x} ${i.y})">${i.k === 'objet' ? OBJ[ACTIVITES[terrain(w)].objet] : MARK[i.k](n)}</g>`;
  }).join('');
  return `<svg class="board" ${edit ? 'id="board"' : ''} viewBox="0 0 600 ${H}" role="img" aria-label="Dessin">${w.photo ? `<image href="${w.photo.src}" width="600" height="${H}"/>` : GROUND[a]}${items}</svg>`;
}
const HIT = { g: ['#ffd02e', 'Il marque'], n: ['#fff', 'L’échange continue'], p: ['#ff7a5c', 'Il perd le point'] };
function drawHits(w, edit) {
  return `<svg class="board" ${edit ? 'id="hits"' : ''} viewBox="0 0 600 350" role="img" aria-label="Carte des coups">${GROUND[mission(w).act]}<text x="120" y="182" text-anchor="middle" font-size="22" font-weight="700" fill="#fff" stroke="#0b5c63" stroke-width="6" paint-order="stroke">Joueur observé</text>${w.hits.map(h => `<g transform="translate(${h.x} ${h.y})"><circle r="11" fill="${HIT[h.r][0]}" stroke="#0a2a2e" stroke-width="3"/>${h.r === 'p' ? '<path d="M-4-4 4 4M4-4-4 4" stroke="#0a2a2e" stroke-width="3"/>' : ''}</g>`).join('')}</svg>`;
}
function readHits(w) {
  const Z = ['l’avant', 'le milieu', 'le fond'], zone = h => h.x < 389 ? 0 : h.x < 485 ? 1 : 2, all = [0, 0, 0], win = [0, 0, 0];
  w.hits.forEach(h => { all[zone(h)]++; if (h.r === 'g') win[zone(h)]++; });
  const top = all.indexOf(Math.max(...all)), low = all.indexOf(Math.min(...all)), best = win.indexOf(Math.max(...win));
  if (w.hits.length < 6) return `${w.hits.length} coup${w.hits.length > 1 ? 's' : ''} noté${w.hits.length > 1 ? 's' : ''}. À partir de 6, la carte te donne une piste.`;
  return `Sur ${w.hits.length} coups, il vise surtout ${Z[top]} (${all[top]}). ${all[low] !== all[top] ? `Il va peu vers ${Z[low]} (${all[low]}). ` : ''}${win[best] ? `Il marque le plus vers ${Z[best]} (${win[best]}).` : 'Aucun point marqué pour l’instant.'}`;
}

/* ---------- Tenir un rôle : arbitre, table, juge, coach, conseiller ---------- */
const NOMS = { a: 'Joueur A', b: 'Joueur B' };
const names3 = x => [0, 1, 2].map(i => str(Array.isArray(x) ? x[i] : '', 60));
function cleanJeu(kind, j, sport) {
  j = j && typeof j === 'object' ? j : {}; const list = (x, n) => Array.isArray(x) ? x.slice(0, n) : [], seq = (x, re) => str(x, 300).replace(re, ''), pt = x => Number.isFinite(x) ? num(Math.round(x), 0, 99) : null;
  if (kind === 'match') return { a: str(j.a, 40), b: str(j.b, 40), but: [0, 11, 15, 21].includes(j.but) ? j.but : 0, h: seq(j.h, /[^ab]/g), fini: list(j.fini, 40).map(x => ({ a: str(x?.a, 40), b: str(x?.b, 40), pa: pt(x?.pa) || 0, pb: pt(x?.pb) || 0 })) };
  if (kind === 'compte') return { n: str(j.n, 40), cr: Array.isArray(j.cr) ? names3(j.cr) : [...POINTS[sport]], av: seq(j.av, /[^0-5]/g), ap: seq(j.ap, /[^0-5]/g), cs: str(j.cs, 200), noRepeat: j.noRepeat === true, ph: Number.isFinite(j.ph) ? num(j.ph | 0, 0, 3) : j.t === 1 ? 2 : 0, fini: list(j.fini, 8).map(x => ({ n: str(x?.n, 40), cr: names3(x?.cr), av: seq(x?.av, /[^0-5]/g), ap: seq(x?.ap, /[^0-5]/g), cs: str(x?.cs, 200), noRepeat: x?.noRepeat === true })) };
  if (kind === 'poule') { const eq = list(j.eq, 10).map(x => str(x, 40).trim()).filter(Boolean), sc = {}; for (const [k, v] of Object.entries(j.sc && typeof j.sc === 'object' ? j.sc : {}).slice(0, 45)) if (/^\d-\d$/.test(k) && Array.isArray(v)) sc[k] = [pt(v[0]), pt(v[1])];
    const min = num(j.min | 0 || 5, 1, 20); return { eq, ter: num(j.ter | 0 || 2, 1, 6), min, rot: num(j.rot | 0, 0, 44), sc, partial: j.partial === true, fin: Number.isFinite(j.fin) ? j.fin : 0, reste: Number.isFinite(j.reste) ? num(j.reste, 0, min * 60000) : min * 60000 }; }
  return null;
}
const count = (h, c) => h.split(c).length - 1, nb = (n, s) => `${n} ${s}${n > 1 ? 's' : ''}`;
const plural = (n, a, b) => `${n} ${n > 1 ? b : a}`;
const nomA = (j, k) => j[k].trim() || NOMS[k];
const over = j => { const a = count(j.h, 'a'), b = count(j.h, 'b'); return j.but && Math.max(a, b) >= j.but && Math.abs(a - b) >= 2 ? (a > b ? 'a' : 'b') : ''; };
const matchs = j => [...j.fini, ...(j.h ? [{ a: nomA(j, 'a'), b: nomA(j, 'b'), pa: count(j.h, 'a'), pb: count(j.h, 'b') }] : [])];
const played = j => Object.values(j.sc).filter(s => s[0] !== null && s[1] !== null).length;
const totalMatches = j => j.eq.length * (j.eq.length - 1) / 2;
const incompletePoule = j => played(j) < totalMatches(j);
const vus = j => [...j.fini, ...(j.av || j.ap ? [j] : [])];
const taps = (h, i) => [count(h, String(i * 2 + 1)), count(h, String(i * 2))];     // [réussi, à revoir]
const pct = ([o, k]) => o + k ? Math.round(o / (o + k) * 100) : null;
/* Résumé en chiffres : sert au contrôle et au carnet, sans nommer les autres élèves. */
function roleSum(w) {
  const m = mission(w), j = w.jeu;
  if (m.tenir === 'match') return plural(matchs(j).length, 'match arbitré', 'matchs arbitrés');
  if (m.tenir === 'poule') return `${incompletePoule(j) ? (j.partial ? 'Tournoi interrompu · ' : 'Tournoi en cours · ') : 'Tournoi complet · '}${played(j)} match(s) sur ${totalMatches(j)}, ${j.eq.length} joueurs ou équipes`;
  if (m.tenir === 'compte') return `${plural(vus(j).length, 'élève observé', 'élèves observés')}, ${plural(vus(j).reduce((n, x) => n + x.av.length + x.ap.length, 0), 'observation notée', 'observations notées')}`;
  return used(w).length + (m.id === 'rol-coach' ? ' conseils suivis' : ' passages jugés');
}
/* Lignes utiles pour la fiche du carnet. Les camarades n'y sont jamais nommés. */
function roleLines(w) {
  const m = mission(w), j = w.jeu, line = (label, value) => ({ group: 'Résultats', label: label.slice(0, 80), value: String(value).slice(0, 280) });
  if (m.tenir === 'compte') {
    const sum = new Map(); for (const x of vus(j)) x.cr.forEach((c, i) => { if (!c.trim()) return; const t = sum.get(c) || [0, 0, 0, 0], a = taps(x.av, i), b = taps(x.ap, i); sum.set(c, [t[0] + a[0], t[1] + a[1], t[2] + b[0], t[3] + b[1]]); });
    const said = vus(j).map(x => x.cs.trim()).filter(Boolean);
    return [...[...sum].filter(([, t]) => t.some(Boolean)).slice(0, 9).map(([c, t]) => line(c, [t[0] + t[1] ? `${t[0]} sur ${t[0] + t[1]} avant le conseil` : '', t[2] + t[3] ? `${t[2]} sur ${t[2] + t[3]} après` : ''].filter(Boolean).join(', '))), ...said.map((c, i) => line('Conseil' + (said.length > 1 ? ' ' + (i + 1) : ' donné'), c))];
  }
  if (m.tenir === 'lignes') return [line(m.champs[0][1], w.f.objectif || '…'), line(m.id === 'rol-coach' ? 'Effet des conseils' : 'Décisions', m.suivi.etats.map((e, k) => `${e} : ${used(w).filter(x => x.s === k).length}`).join(', '))];
  return [];
}
const inp = (k, label, ph, val, max = 40) => `<label class="t" for="j-${k}">${label}</label><input type="text" id="j-${k}" data-j="${k}" maxlength="${max}" autocomplete="off" placeholder="${esc(ph)}" value="${esc(val)}">`;
const plus = (k, val, unit) => `<div class="mins"><button data-jn="${k},-1" aria-label="Moins">−</button><output>${val} ${unit}</output><button data-jn="${k},1" aria-label="Plus">+</button></div>`;
function prepUI(w) {
  const m = mission(w), j = w.jeu;
  if (m.tenir === 'match') return `<h2>Le premier match</h2>${inp('a', 'Joueur ou équipe A', 'Ex. : Tom', j.a)}${inp('b', 'Joueur ou équipe B', 'Ex. : Zoé', j.b)}<span class="t">Points pour gagner</span><div class="row">${[11, 15, 21, 0].map(n => `<button data-but="${n}" aria-pressed="${j.but === n}">${n || 'Sans limite'}</button>`).join('')}</div>`;
  if (m.tenir === 'compte') return `<h2>Qui et quoi observer</h2>${inp('n', 'L’élève observé, avec son accord', 'Prénom', j.n)}${[0, 1, 2].map(i => inp('cr.' + i, 'Point à observer ' + (i + 1), 'Une action que l’on voit', j.cr[i], 60)).join('')}`;
  if (m.tenir === 'lignes') return `<h2>Avant de commencer</h2>${m.champs.map(c => area('f.' + c[0], c[1], c[2], w.f[c[0]], c[3])).join('')}`;
  const lock = Object.keys(j.sc).length > 0, people = classe ? classe.students.filter(s => s.active) : [];
  return `<h2>La poule</h2><label class="t" for="j-eq">Joueurs ou équipes, un par ligne (3 à 10)</label><textarea id="j-eq" data-j="eq" rows="7" maxlength="420" placeholder="Tom\nZoé\nInès" ${lock ? 'disabled' : ''}>${esc(j.eq.join('\n'))}</textarea>
  ${lock ? '<p class="soft" style="margin-top:8px">Des scores sont déjà notés : la liste est bloquée.</p><button data-jreset>Recommencer la poule</button>' : people.length ? `<details style="margin-top:10px"><summary><b>Choisir dans la classe</b></summary><div class="row" style="margin-top:10px">${people.map(s => `<button data-jeq="${esc(s.name)}" aria-pressed="${j.eq.includes(s.name)}">${esc(s.name)}</button>`).join('')}</div></details>` : ''}
  <div class="twocol"><div><span class="t">Terrains</span>${plus('ter', j.ter, '')}</div><div><span class="t">Durée d’un match</span>${plus('min', j.min, 'min')}</div></div><p class="box gift" id="plan" role="status">${planText(j)}</p>`;
}
function planText(j) { const r = Poule.rotations(j.eq.length, j.ter); return j.eq.length < 3 ? 'Il faut au moins 3 noms.' : `${r.flat().length} matchs en ${r.length} rotations. Compte environ ${r.length * (j.min + 1)} minutes, avec une minute pour changer.`; }
function matchUI(j) {
  const win = over(j), side = k => `<div class="side ${k}"><input type="text" id="j-${k}" data-j="${k}" maxlength="40" autocomplete="off" aria-label="${NOMS[k]}" placeholder="${NOMS[k]}" value="${esc(j[k])}"><output aria-live="polite">${count(j.h, k)}</output><button class="go" data-pt="${k}">+ 1 point</button></div>`;
  return `<div class="score">${side('a')}${side('b')}</div>${win ? `<p class="box gift" role="status"><b>${esc(nomA(j, win))} gagne.</b> Confirme avec les joueurs, puis enregistre.</p>` : ''}<div class="row" style="margin-top:14px"><button data-unpt ${j.h ? '' : 'disabled'}>Annuler le dernier point</button><button class="${win ? 'go' : ''}" data-endmatch ${j.h ? '' : 'disabled'}>Enregistrer et passer au match suivant</button></div>${j.fini.length ? `<h3 style="margin-top:24px">Matchs terminés</h3>${finis(j.fini)}` : ''}`;
}
const finis = l => `<ul class="found">${l.map(x => `<li>${esc(x.a || NOMS.a)} <b>${x.pa} – ${x.pb}</b> ${esc(x.b || NOMS.b)}</li>`).join('')}</ul>`;
const clock = ms => { const s = Math.ceil(ms / 1000); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };
const left = j => j.fin ? Math.max(0, j.fin - Date.now()) : j.reste;
const tableUI = j => `<p class="box ${incompletePoule(j) ? 'press' : 'gift'}"><b>${incompletePoule(j) ? (j.partial ? 'Tournoi interrompu — classement provisoire' : 'Classement provisoire') : 'Classement final'}</b><br>${played(j)} match(s) sur ${totalMatches(j)} enregistré(s).</p><div class="scroll"><table class="rank"><thead><tr><th>Rang</th><th>Nom</th><th>Joués</th><th>Gagnés</th><th>Points</th><th>Écart</th></tr></thead><tbody>${Poule.table(j.eq, j.sc).map((x, i) => `<tr><td>${i + 1}</td><th>${esc(x.name)}</th><td>${x.j}</td><td>${x.v}</td><td><b>${x.pts}</b></td><td>${x.diff > 0 ? '+' : ''}${x.diff}</td></tr>`).join('')}</tbody></table></div><p class="soft">Victoire 3 points, nul 2, défaite 1. À égalité, l’écart de points décide.</p>`;
function pouleUI(j) {
  const R = Poule.rotations(j.eq.length, j.ter); j.rot = Math.min(j.rot, R.length - 1);
  const r = R[j.rot], busy = new Set(r.flat()), rest = j.eq.filter((_, i) => !busy.has(i)), nx = R[j.rot + 1];
  return `<div class="clock"><div><b>Rotation ${j.rot + 1} sur ${R.length}</b><output id="chrono">${clock(left(j))}</output></div><div class="row"><button class="go" data-chrono>${j.fin ? 'Pause' : 'Démarrer'}</button><button data-chrono0>Remettre à ${j.min} min</button></div></div><p class="box press" id="temps" role="alert" ${left(j) ? 'hidden' : ''}><b>Temps écoulé.</b> Note les scores, puis fais changer.</p>
  ${r.map(([a, b], t) => { const k = a + '-' + b, s = j.sc[k] || [null, null], f = (n, side) => `<input type="text" inputmode="numeric" pattern="[0-9]*" maxlength="2" id="s-${k}-${side}" data-sc="${k},${side}" aria-label="Score de ${esc(j.eq[n])}" value="${s[side] ?? ''}">`; return `<div class="duel"><small>Terrain ${t + 1}</small><b>${esc(j.eq[a])}</b>${f(a, 0)}${f(b, 1)}<b>${esc(j.eq[b])}</b></div>`; }).join('')}
  ${rest.length ? `<p class="soft" style="margin-top:10px">Au repos ou à l’arbitrage : ${esc(rest.join(', '))}</p>` : ''}${nx ? `<p class="box gift"><b>Ensuite</b><br>${nx.map(([a, b]) => esc(j.eq[a]) + ' contre ' + esc(j.eq[b])).join(' · ')}</p>` : ''}
  <div class="row" style="margin-top:14px"><button data-rot="-1" ${j.rot ? '' : 'disabled'}>Rotation précédente</button><button data-rot="1" ${nx ? '' : 'disabled'}>Rotation suivante</button></div><h2 style="margin:30px 0 8px">Classement</h2><div id="rank">${tableUI(j)}</div>`;
}
/* Observer et conseiller : un écran, une seule chose à faire. */
const PHASES = ['Observe', 'Conseille', 'Observe encore', 'Résultat'];
const whoName = j => esc(j.n.trim() || 'ton camarade');
const total = (x, k) => x.cr.reduce((t, c, i) => { const a = c.trim() ? taps(x[k], i) : [0, 0]; return [t[0] + a[0], t[1] + a[1]]; }, [0, 0]);
const tapsUI = (j, k) => j.cr.map((c, i) => c.trim() ? `<div class="tap"><b>${esc(c)}</b><button class="yes" data-tap="${i * 2 + 1}">Réussi <span>${taps(j[k], i)[0]}</span></button><button class="no" data-tap="${i * 2}">À revoir <span>${taps(j[k], i)[1]}</span></button></div>` : '').join('') + `<div class="row under"><button data-untap ${j[k] ? '' : 'disabled'}>Annuler la dernière touche</button></div>`;
const gauge = n => `<div class="gauge" id="how" role="status"><b>${n < 5 ? `${n} sur 5 observations` : `${n} observations, c’est assez`}</b><i style="--n:${Math.min(5, n) * 20}%"></i></div>`;
/* Ce que donnent les relevés d'un élève : avant, après, et la conclusion en une phrase. */
function result(x, name) {
  const A = pct(total(x, 'av')), B = pct(total(x, 'ap')), bar = (t, [o, k], cl) => o + k ? `<div class="bar ${cl}"><small>${t}</small><i style="--n:${pct([o, k])}%"></i><b>${o} sur ${o + k}</b></div>` : '';
  const few = x.ap && x.ap.length < 5 ? ' Tu as peu d’observations après : reste prudent.' : '';
  const say = A === null ? 'Pas encore d’observation.' : B === null ? `${A} % de réussite. Tu n’as pas recompté après ton conseil.` : B - A >= 10 ? `Il réussit mieux après ton conseil : ${A} % avant, ${B} % après.${few}` : A - B >= 10 ? `Il réussit moins souvent après : ${A} % avant, ${B} % après. Essaie un autre conseil.${few}` : `Pas de vraie différence : ${A} % avant, ${B} % après.${few}`;
  return `<article class="result"><h3>${name}</h3><p class="say">${say}</p>${x.cr.map((c, i) => c.trim() && (taps(x.av, i)[0] + taps(x.av, i)[1] + taps(x.ap, i)[0] + taps(x.ap, i)[1]) ? `<p class="crn">${esc(c)}</p>${bar('Avant', taps(x.av, i), 'av')}${bar('Après', taps(x.ap, i), 'ap')}` : '').join('')}${x.cs.trim() ? `<p class="tip"><b>Conseil donné :</b> ${esc(x.cs)}</p>` : ''}</article>`;
}
function compteUI(j, sport) {
  const see = { escalade: 'grimper', acro: 'travailler sa figure' }[sport] || 'jouer', who = whoName(j), l = j.cr.map((c, i) => ({ c, t: taps(j.av, i) })).filter(x => x.c.trim() && x.t[0] + x.t[1]).sort((a, b) => pct(a.t) - pct(b.t))[0];
  const now = (t, p) => `<div class="now"><b>${j.ph + 1}. ${t}</b><p>${p}</p></div>`, foot = (back, main1, more = '') => `<div class="row foot">${back === null ? '' : `<button data-ph="${back}">Retour</button>`}${more}${main1}</div>`;
  const nav = `<ol class="dots">${PHASES.map((x, i) => `<li ${i === j.ph ? 'aria-current="step"' : ''} class="${i < j.ph ? 'past' : ''}">${x}</li>`).join('')}</ol>`;
  const html = [
    () => now(`Regarde ${who} ${see}`, 'Quand tu vois une des actions ci-dessous, touche « Réussi » s’il la fait bien, « À revoir » sinon. Recommence à chaque fois que tu la vois.') + (j.n.trim() ? '' : inp('n', 'Qui observes-tu ?', 'Prénom', j.n)) + gauge(j.av.length) + tapsUI(j, 'av') + foot(null, `<button class="${j.av.length < 5 ? '' : 'go'}" data-ph="1">Donner mon conseil</button>`),
    () => now(`Donne un conseil à ${who}`, 'Écris une seule phrase courte. Puis va lui dire, pendant une pause.') + (l && pct(l.t) < 100 ? `<p class="box gift"><b>Tes observations montrent</b><br>${esc(l.c)} : seulement ${l.t[0]} sur ${l.t[0] + l.t[1]}. Commence par là.</p>` : '<p class="box gift">Il réussit tout ce que tu as observé. Aide-le à aller plus loin.</p>') + inp('cs', 'Mon conseil', 'Ex. : regarde ton pied jusqu’à ce qu’il soit posé', j.cs, 200) + foot(0, '<button class="go" data-ph="2">C’est dit, je l’observe encore</button>', '<button data-ph="3">Pas le temps de le revoir</button>'),
    () => now(`Observe encore ${who}`, 'Mêmes actions, même façon de compter. Tu vas voir si ton conseil l’a aidé.') + (j.cs.trim() ? `<p class="box gift"><b>Ton conseil</b><br>${esc(j.cs)}</p>` : '') + gauge(j.ap.length) + tapsUI(j, 'ap') + foot(1, `<button class="${j.ap.length < 5 ? '' : 'go'}" data-ph="3">Voir le résultat</button>`),
    () => now('Voilà ce que ça donne', 'Lis le résultat. Ensuite, observe un autre élève ou touche « J’ai terminé ».') + result(j, who) + foot(j.ap ? 2 : 1, `<button class="go" data-autre ${j.fini.length < 8 ? '' : 'disabled'}>Observer un autre élève</button>`)
  ][j.ph]();
  return nav + html + (j.fini.length ? `<h3 style="margin:30px 0 10px">Déjà observés</h3>${j.fini.map((x, i) => result(x, esc(x.n.trim() || 'Élève ' + (i + 1)))).join('')}` : '');
}
const jeuUI = w => ({ match: matchUI, poule: pouleUI, compte: compteUI })[mission(w).tenir]?.(w.jeu, w.sport) ?? rowsUI(w);
const repaintJeu = (w, focus) => { main.querySelector('[data-part=jeu]').innerHTML = jeuUI(w); if (focus) main.querySelector(focus)?.focus({ preventScroll: true }); };
function roleReady(w, to) {
  const m = mission(w), j = w.jeu;
  if (m.tenir === 'poule' && new Set(j.eq.map(x => x.toLowerCase())).size < j.eq.length) return ['Deux noms sont identiques. Ajoute une initiale.', 0];
  if (m.tenir === 'poule' && j.eq.length < 3) return ['Écris au moins 3 noms, un par ligne.', 0];
  if (m.tenir === 'compte' && !j.cr.some(x => x.trim())) return ['Écris au moins un point à observer.', 0];
  if (m.tenir === 'lignes' && !w.f.objectif.trim()) return ['Remplis d’abord la case.', 0];
  if (to < 2) return null;
  const validObservation = x => x.n.trim() && x.av.length >= 5 && x.cs.trim() && (x.ap.length > 0 || x.noRepeat);
  const obs = m.tenir === 'compte' ? vus(j) : [];
  const why = m.tenir === 'match' ? !matchs(j).length && 'Arbitre au moins un match.' : m.tenir === 'poule' ? !played(j) && 'Note au moins un score.' : m.tenir === 'compte' ? (!obs.length || !obs.every(validObservation)) && 'Termine au moins une observation : cinq relevés, un conseil et un nouvel essai (ou indique que tu ne peux pas revoir l’élève).' : used(w).length < m.suivi.min && `Il te manque des lignes : ${used(w).length} sur ${m.suivi.min}. Écris le nom, choisis un état et précise ta raison ou ton conseil.`;
  return why ? [why, 1] : null;
}
function workRole(w) {
  const m = mission(w), rules = m.tenir === 'match' ? `<div class="box"><b>Les règles à faire respecter</b><ul>${REGLES[w.sport].map(x => `<li>${x}</li>`).join('')}</ul><p class="soft">Si ton professeur a fixé une autre règle, c’est la sienne qui compte.</p></div>` : '';
  const safe = `<p class="box safe"><b>Sécurité.</b> ${ACTIVITES[w.sport].securite}</p>`;
  hero(m.titre, w.name + ', tu vas apprendre à ' + m.apprend + '.', terrain(w), true);
  const nav = `<nav class="steps three noshow" aria-label="Étapes">${[[0, 'Préparer', '5 min'], [1, 'Tenir le rôle', 'pendant la séance'], [3, 'Rendre compte', '5 min']].map(([i, n, d], k) => `<button data-step="${i}" ${i === w.step ? 'aria-current="step"' : ''} class="${i < w.step ? 'past' : ''}"><span>${k + 1}. ${n}<small>${d}</small></span></button>`).join('')}</nav>`;
  const end = t => `<div class="row end noshow">${w.step ? '<button data-prev>Étape précédente</button>' : ELEVE ? '<button data-home>Mes tâches</button>' : solo ? '<span></span>' : '<button data-home>Retour professeur</button>'}<button class="go" data-next>${t}</button></div>`;
  let html;
  if (w.step === 0) html = `<div class="duo"><div class="brief"><h2>Ce que tu vas faire</h2>${todo(m.brief)}${tips(w)}${safe}${more(w)}${contract(w)}</div><div>${prepUI(w)}</div></div>${end('Commencer')}`;
  else if (w.step === 1) html = `<div class="duo tool"><div>${m.now ? `<div class="now"><b>À faire maintenant</b><p>${m.now}</p></div>` : ''}<div data-part="jeu">${jeuUI(w)}</div></div><div class="brief">${m.tenir === 'lignes' ? `<div class="box press"><b>${m.champs[0][1]}</b><p class="cmd">${esc(w.f.objectif)}</p></div>` : ''}${rules}${safe}</div></div>${m.tenir === 'compte' ? end('J’ai terminé').replace('class="go" data-next', 'data-next') : end('J’ai terminé')}`;
  else html = `<div class="now noshow"><b>Dernière étape</b><p>Regarde ton résultat, puis réponds aux deux questions en dessous.</p></div>${fiche(w)}<div class="noshow" style="max-width:760px;margin:28px 0 20px">${area('change', '1. ' + m.reco[0], m.reco[1], w.change, 2)}</div>${learned(w).replace('Ce que j’ai appris, et', '2. Ce que j’ai appris, et')}<div class="row end noshow"><button data-prev>Étape précédente</button><div class="row"><button data-show>Montrer en grand</button>${solo ? '<button class="go" data-give-back>Rendre au professeur</button>' : '<button class="go" data-finish>Terminer</button>'}</div></div>`;
  main.innerHTML = nav + html;
  if (w.step < 3) main.querySelector('.brief').insertAdjacentHTML('beforeend', stuck(w));
}
/* Devant la classe, les élèves observés ne sont pas nommés. */
function ficheRole(w, open) {
  const m = mission(w), j = w.jeu; let l;
  if (m.tenir === 'match') l = finis(matchs(j));
  else if (m.tenir === 'poule') l = tableUI(j);
  else if (m.tenir === 'compte') l = vus(j).map((x, i) => result(x, open ? 'Élève ' + (i + 1) : esc(x.n.trim() || 'Élève ' + (i + 1)))).join('');
  else l = `<ul class="found">${used(w).map((x, i) => `<li><b>${open ? m.suivi.nom + ' ' + (i + 1) : esc(x.n)}</b> <span class="st s${x.s}">${m.suivi.etats[x.s]}</span>${x.t.trim() ? '<br>' + esc(x.t) : ''}</li>`).join('')}</ul>`;
  const dl = [['En bref', roleSum(w)], ...(m.champs || []).filter(c => w.f[c[0]].trim()).map(c => [c[1], w.f[c[0]]]), ...(w.change.trim() ? [[m.reco[0], w.change]] : []), ...(w.appris.trim() ? [['Ce que j’ai appris', w.appris]] : []), ...(w.suite ? [['La réponse du professeur', w.suite + (w.suiteMot.trim() ? '\n' + w.suiteMot.trim() : '')]] : [])];
  return `<article class="fiche"><header><p>${ACTIVITES[terrain(w)].nom} · ${m.role}</p><h2 id="ficheT">${m.titre}</h2></header><div class="body"><div>${l}</div><dl>${dl.map(x => `<dt>${esc(x[0])}</dt><dd>${esc(x[1])}</dd>`).join('')}</dl></div><footer>Travail de ${esc(w.name)}${w.cls ? ' · ' + esc(w.cls) : ''}</footer></article>`;
}
/* Chronomètre : calculé sur l'heure de fin, il reste juste même si l'iPad se met en veille. */
let audio = null, awake = null;
function ring() { try { [0, .35, .7].forEach(t => { const o = audio.createOscillator(), g = audio.createGain(); o.frequency.value = 880; g.gain.value = .35; o.connect(g).connect(audio.destination); o.start(audio.currentTime + t); o.stop(audio.currentTime + t + .22); }); } catch { } }
async function stayOn(on) { try { if (on) awake ||= await navigator.wakeLock.request('screen'); else { await awake?.release(); awake = null; } } catch { } }
document.addEventListener('visibilitychange', () => { if (!document.hidden && cur()?.jeu?.fin) { awake = null; stayOn(true); } });
setInterval(() => {
  const w = cur(), e = $('#chrono'); if (!w?.jeu?.fin || !e) return; const j = w.jeu, r = left(j); e.textContent = clock(r);
  if (!r) { j.fin = 0; j.reste = 0; ring(); stayOn(false); save(); $('#temps').hidden = false; main.querySelector('[data-chrono]').textContent = 'Démarrer'; }
}, 250);
/* Boutons des outils de rôle. Renvoie vrai si le bouton était l'un d'eux. */
function roleClick(w, d, b) {
  const j = w.jeu, has = k => k in d; if (!j) return false;
  const full = j.min * 60000;
  if (has('but')) { j.but = +d.but; b.parentElement.querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', String(x === b))); }
  else if (has('pt')) { if (j.h.length < 198) j.h += d.pt; repaintJeu(w, `[data-pt=${d.pt}]`); }
  else if (has('unpt')) { j.h = j.h.slice(0, -1); repaintJeu(w, '[data-unpt]'); }
  else if (has('endmatch')) { if (j.fini.length >= 40) return toast('40 matchs : la liste est pleine.'), true; j.fini.push(matchs(j).at(-1)); Object.assign(j, { a: '', b: '', h: '' }); repaintJeu(w, '#j-a'); toast('Match enregistré. Écris les noms suivants.'); }
  else if (has('jeq')) { const on = j.eq.includes(d.jeq); if (!on && j.eq.length >= 10) return toast('10 au maximum par poule.'), true; j.eq = on ? j.eq.filter(x => x !== d.jeq) : [...j.eq, d.jeq]; b.setAttribute('aria-pressed', String(!on)); $('#j-eq').value = j.eq.join('\n'); $('#plan').textContent = planText(j); }
  else if (has('jreset')) { if (!confirm('Effacer tous les scores de cette poule ?')) return true; Object.assign(j, { sc: {}, partial: false, rot: 0, fin: 0, reste: full }); work(); }
  else if (has('jn')) { const [k, n] = d.jn.split(','); j[k] = num(j[k] + +n, 1, k === 'ter' ? 6 : 20); if (k === 'min') { j.fin = 0; j.reste = j.min * 60000; } b.parentElement.querySelector('output').textContent = j[k] + (k === 'min' ? ' min' : ''); $('#plan').textContent = planText(j); }
  else if (has('chrono')) { try { audio ||= new (window.AudioContext || window.webkitAudioContext)(); audio.resume(); } catch { } if (j.fin) { j.reste = left(j); j.fin = 0; } else j.fin = Date.now() + (j.reste || full); stayOn(!!j.fin); repaintJeu(w, '[data-chrono]'); }
  else if (has('chrono0')) { j.fin = 0; j.reste = full; stayOn(false); repaintJeu(w, '[data-chrono]'); }
  else if (has('rot')) { const miss = +d.rot > 0 && Poule.rotations(j.eq.length, j.ter)[j.rot].some(p => (j.sc[p.join('-')] || [null]).includes(null)); j.rot += +d.rot; j.fin = 0; j.reste = full; stayOn(false); repaintJeu(w, '[data-chrono]'); main.querySelector('.clock').scrollIntoView({ block: 'start' }); if (miss) toast('Il manque un score dans la rotation précédente.'); }
  else if (has('ph')) {
    const to = +d.ph;
    if (to === 3 && j.ph === 1) j.noRepeat = true;
    if (to === 2) j.noRepeat = false;
    if (to === 1 && j.ph === 0 && j.av.length < 5) return toast(`Encore ${plural(5 - j.av.length, 'observation', 'observations')} : touche « Réussi » ou « À revoir » à chaque action vue.`), true;
    if (to > 1 && j.ph === 1 && !j.cs.trim()) { toast('Écris d’abord ton conseil.'); $('#j-cs').focus(); return true; }
    if (to === 3 && j.ph === 2 && !j.ap) return toast('Observe-le encore : touche « Réussi » ou « À revoir ».'), true;
    j.ph = to; repaintJeu(w); main.querySelector('.dots').scrollIntoView({ block: 'start' });
  }
  else if (has('tap')) { const k = j.ph === 2 ? 'ap' : 'av'; if (j[k].length < 300) j[k] += d.tap; repaintJeu(w, `[data-tap="${d.tap}"]`); }
  else if (has('untap')) { const k = j.ph === 2 ? 'ap' : 'av'; j[k] = j[k].slice(0, -1); repaintJeu(w, '[data-untap]'); }
  else if (has('autre')) { j.fini.push({ n: j.n, cr: [...j.cr], av: j.av, ap: j.ap, cs: j.cs, noRepeat: j.noRepeat }); Object.assign(j, { n: '', av: '', ap: '', cs: '', noRepeat: false, ph: 0 }); repaintJeu(w, '#j-n'); main.querySelector('.dots').scrollIntoView({ block: 'start' }); toast('Résultat gardé. Écris le prénom suivant.'); }
  else return false;
  save(); return true;
}

/* ---------- Page de l'élève : eleve.html ---------- */
function eleve() {
  hero('Ma tâche', 'Scanne le QR code que ton professeur te montre.', S.works[0] ? terrain(S.works[0]) : 'badminton');
  main.innerHTML = `<section class="back"><div><h2>Recevoir ma tâche</h2><p>Scanne une nouvelle mission ou une correction donnée par ton professeur.</p></div><button class="go" data-scan>Scanner ma tâche / correction</button></section>${S.works.length ? `<section><h2>Sur cet iPad</h2><ul class="list">${S.works.map(w => `<li><div><b>${esc(w.name)}</b><br><span class="soft">${esc(w.cls)} · ${frDate(w.date)}</span></div><div>${w.opts.length ? 'Tâche à choisir' : mission(w).titre}<br><span class="${w.done ? 'ok' : 'role'}">${w.done ? 'Terminé, à montrer au professeur' : 'En cours'}</span></div><div class="row"><button class="go" data-open="${w.id}">${w.done ? 'Revoir et rendre' : 'Continuer'}</button></div></li>`).join('')}</ul></section>` : ''}`;
}

/* ---------- Écran professeur ---------- */
const level = c => /^\s*[3-6]/.test(c) ? 'college' : 'lycee';
function hero(title, text, a, mini) { $('#hero').className = 'hero' + (mini ? ' mini' : ''); $('#hero').innerHTML = `<div class="in"><div><small>EPS Autrement</small><h1>${esc(title)}</h1><p>${esc(text)}</p></div>${scene(a)}</div>`; }
const STATE = ['Prépare', 'Applique', 'Ajuste', 'Rend compte'];
const stateOf = w => mission(w).tenir && !w.done ? 'Pas encore rendu · ' + ['prépare', 'tient son rôle', '', 'rend compte'][w.step] : w.done ? (w.verdict === 'ok' ? 'Validé' : w.verdict === 'todo' ? 'À compléter' : 'Rendu, à contrôler') : 'Pas encore rendu · ' + (live(w) ? ['prépare', 'applique', 'conclut', 'rend compte'] : ['prépare', 'applique', 'ajuste', 'rend compte'])[w.step];
function workRow(w) {
  const m = mission(w);
  return `<li><div><b>${esc(w.name)}</b><br><span class="soft">${esc(w.cls)} · ${frDate(w.date)}</span></div><div><b class="sport">${ACTIVITES[terrain(w)].nom}</b><br>${w.opts.length ? 'Tâche au choix de l’élève' : m.titre}${title(w) !== m.titre ? ' : ' + esc(title(w)) : ''}<br><span class="${w.done ? 'ok' : 'role'}">${stateOf(w)}</span>${w.rdv && w.rdv !== RDV[0] && !w.done ? `<br><span class="soft">Point ensemble : ${esc(low(w.rdv))}</span>` : ''}</div><div class="row"><button class="${w.done && !w.verdict ? 'go' : ''}" data-open="${w.id}">${w.done ? (w.verdict ? 'Voir' : 'Contrôler') : 'Ouvrir'}</button>${w.done ? (w.verdict === 'todo' ? `<button data-correction-qr="${w.id}">QR de correction</button>` : '') : `<button data-qr="${w.id}">QR code</button>${canNeedApproval(w) ? `<button data-approval-show="${w.id}">Code professeur</button>` : ''}<button data-change="${w.id}">Changer</button>`}</div></li>`;
}
function prof() {
  const d = classe?.date || today(), a = S.act;
  hero(classe ? classe.class.name + ' : les tâches du jour' : 'Dispensé de pratique, pas de séance', 'Sans lui, il manquerait quelque chose à la séance.', a);
  let who;
  if (classe) {
    const row = s => { const w = S.works.find(x => x.sid === s.id && x.date === d); return w ? workRow(w) : `<li><div><b>${esc(s.name)}</b></div><div class="soft">${esc(s.status)}</div><div class="row"><button class="go" data-pick="${esc(s.id)}">Choisir une tâche</button></div></li>`; };
    const off = classe.students.filter(s => s.excused || s.status === 'Dispensé'), kit = classe.students.filter(s => s.forgot || s.status === 'Oubli'), rest = classe.students.filter(s => s.active && !kit.includes(s));
    who = `<section><h2>Dispensés aujourd’hui</h2><ul class="list">${off.map(row).join('') || '<li class="soft">Aucun dispensé dans l’appel de cette séance.</li>'}</ul></section>
    ${kit.length ? `<section><h2>Sans affaires</h2><ul class="list">${kit.map(row).join('')}</ul></section>` : ''}
    <section><details><summary><b>Confier une tâche à un autre élève</b></summary><ul class="list">${rest.map(row).join('')}</ul></details></section>`;
  } else who = `<section><h2>À qui confier une tâche ?</h2><div class="duo" style="margin-top:4px"><div><label class="t" for="nom">Prénom</label><input type="text" id="nom" maxlength="30" autocomplete="off" placeholder="Prénom seulement"></div><div><span class="t">Classe</span><div class="row">${CLASSES.map(c => `<button data-cls="${c}" aria-pressed="${c === S.classe}">${c}</button>`).join('')}</div></div></div><button class="go" data-new style="margin-top:18px">Choisir une tâche</button><p class="soft" style="margin-top:14px">Avec ton carnet, les dispensés de l’appel arrivent ici tout seuls.</p></section>`;
  const shown = classe ? S.works.filter(w => !(w.date === d && classe.students.some(s => s.id === w.sid))) : S.works;
  const day = S.works.filter(w => w.date === d), wait = day.filter(w => !w.done).length, todo = day.filter(w => w.done && !w.verdict).length;
  main.innerHTML = `<section class="back"><div><h2>Contrôle de fin de séance</h2><p>${day.length ? `${todo} à contrôler, ${wait} pas encore rendu${wait > 1 ? 's' : ''}. ` : ''}L’élève touche « Rendre au professeur ». Touche ici « Scanner son QR code » et vise son écran, un élève après l’autre.</p></div><div class="row"><button class="go" data-scan>Scanner son QR code</button><label class="file">Recevoir un fichier<input type="file" id="recv" accept=".json,application/json"></label></div></section>` + who + `<section><h2>${classe ? 'Travaux des séances passées' : 'Les travaux'}</h2><p class="soft" style="margin-top:4px">Ils peuvent resservir : un échauffement, un jeu ou un guide se partage avec toute la classe.</p><ul class="list">${shown.map(workRow).join('') || '<li class="soft">Rien pour le moment.</li>'}</ul></section><section><h2>Mes tâches</h2><p class="soft" style="margin:4px 0 14px">${mine().length ? mine().length + (mine().length > 1 ? ' tâches écrites' : ' tâche écrite') + ' par toi.' : 'Écris tes propres tâches, pour tes élèves et ta façon de faire cours.'}</p><button data-lib>${mine().length ? 'Voir et modifier' : 'Écrire une tâche'}</button></section>`;
}
function customList(give) {
  const l = mine().filter(d => !give || d.sport === 'tous' || d.sport === S.act);
  return l.map(d => `<article class="miss"><p class="role">${d.role} · ${d.sport === 'tous' ? 'tous les sports' : ACTIVITES[d.sport].nom}</p><h3>${d.titre}</h3><p class="soft">${d.cadeau}${d.apprend ? `<br><b>Il apprend à</b> ${d.apprend}` : ''}</p><div class="row">${give ? `<button class="go" data-give="${d.id}">Confier</button>` : ''}<button data-edit="${d.id}">Modifier</button>${give ? '' : `<button data-dropm="${d.id}">Supprimer</button>`}</div></article>`).join('') + `<div class="miss"><h3>${l.length ? 'Une autre tâche ?' : 'Ta première tâche'}</h3><p class="soft">Un but, une à trois consignes, un outil. C’est tout.</p><button class="${l.length ? '' : 'go'}" data-edit="">Écrire une tâche</button></div>`;
}
function lib() {
  hero('Mes tâches', 'Elles s’ajoutent à celles de l’application, pour toutes tes classes.', S.act, true);
  main.innerHTML = `<section>${customList(false)}</section><div class="row end"><button data-home>Retour</button>${mine().length ? '<button data-share>Partager mes tâches (fichier)</button>' : ''}</div>`;
}
const box = (k, label, ph, val, max) => `<label class="t" for="e-${k}">${label}</label><input type="text" id="e-${k}" data-e="${k}" maxlength="${max}" placeholder="${esc(ph)}" value="${esc(val || '')}">`;
function edit() {
  const d = view.draft, on = o => d.outils.includes(o);
  hero(d.t ? 'Modifier ma tâche' : 'Une nouvelle tâche', 'Un apprentissage clair, une tâche utile à la séance.', S.act, true);
  main.innerHTML = `<div class="duo"><div><h2>La tâche</h2>${box('titre', 'Titre', 'Ex. : Le gardien du temps de jeu', d.titre, 60)}${box('role', 'Son rôle', 'Ex. : Organisateur', d.role, 40)}${box('cadeau', 'À quoi ça sert pour la classe ?', 'Ex. : tout le monde joue autant', d.cadeau, 140)}${box('apprend', 'Il apprend à…', 'Ex. : organiser une rotation équitable', d.apprend, 140)}
  <h2 style="margin-top:32px">Ce qu’il fait</h2>${[0, 1, 2].map(i => box('brief.' + i, 'Consigne ' + (i + 1) + (i ? ' (facultatif)' : ''), ['Ex. : repère qui attend le plus longtemps', 'Ex. : propose une rotation plus juste', 'Ex. : vérifie qu’elle fonctionne'][i], d.brief[i], 140)).join('')}</div>
  <div><h2>Avec quoi il travaille</h2><p class="soft" style="margin:6px 0 10px">Un ou plusieurs outils.</p><div class="row">${Object.entries(OUTILS).map(([k, t]) => `<button data-etool="${k}" aria-pressed="${on(k)}">${t}</button>`).join('')}</div>
  ${on('textes') ? [0, 1, 2, 3].map(i => box('questions.' + i, 'Question ' + (i + 1) + (i ? ' (facultatif)' : ''), ['Ex. : Qu’as-tu vu de surprenant ?', 'Ex. : Que proposes-tu ?', '', ''][i], d.questions[i], 120)).join('') : ''}
  <h2 style="margin-top:32px">À appliquer avec la classe</h2>${box('essai', 'Ce qu’il fait appliquer (facultatif)', 'Ex. : la nouvelle rotation pendant deux matchs', d.essai, 160)}
  <label class="checkline" style="margin-top:12px"><input type="checkbox" data-verif ${d.verif ? 'checked' : ''}><span>Je valide son travail avant qu’il l’applique</span></label>
  <span class="t">Pour quel sport ?</span><div class="row">${[['tous', 'Tous'], ...SPORTS.map(k => [k, ACTIVITES[k].nom])].map(([k, t]) => `<button data-esport="${k}" aria-pressed="${d.sport === k}">${t}</button>`).join('')}</div></div></div>
  <div class="row end"><button data-cancel-edit>Annuler</button><button class="go" data-save-mission>Enregistrer la tâche</button></div>`;
}
const famMissions = () => S.fam === 'reporter' ? ACTIVITES.reporter.missions : [...CATEGORIES[S.fam]].map(k => MISSIONS.get(k)).filter(m => !m.retire && (!m.pour || m.pour.includes(S.act)) && (!SPORTS.includes(m.act) || m.act === S.act)).sort((a, b) => SPORTS.includes(b.act) - SPORTS.includes(a.act));
const freeOnes = () => famMissions().filter(m => !m.commande);
function assign() {
  const p = view.who; hero((p.old ? 'Changer la tâche de ' : 'Une tâche pour ') + p.name, p.old ? 'La nouvelle remplacera l’ancienne. Il devra scanner le nouveau code.' : 'Choisis l’activité, puis la tâche.', S.fam === 'reporter' ? 'reporter' : S.act, true);
  const acts = `<section class="act1"><h2>1. Quelle activité ?</h2><div class="row" role="group" aria-label="Activité">${SPORTS.map(k => `<button data-act="${k}" aria-pressed="${sure && k === S.act}">${ACTIVITES[k].nom}</button>`).join('')}</div></section>`;
  if (!sure) { main.innerHTML = acts + '<p class="soft" style="margin-top:14px">Choisis l’activité de la classe : les tâches s’affichent ensuite.</p><div class="row end"><button data-home>Retour</button></div>'; return; }
  main.innerHTML = `${acts}<h2 class="act2">2. Quelle tâche en ${low(ACTIVITES[S.act].nom)} ?</h2>
  <div class="fams" role="group" aria-label="Type de tâche">${Object.entries(FAMILLES).map(([k, x]) => `<button data-fam="${k}" aria-pressed="${k === S.fam}"><b>${x[0]}</b><span>${x[1]}</span></button>`).join('')}</div>
  <section style="margin-top:8px">${S.fam === 'perso' ? customList(true) : famMissions().map(m => `<article class="miss"><p class="role">${m.role}</p><h3>${m.titre}</h3><p class="soft">${m.cadeau}${m.classe ? `<br><b>Pour la classe :</b> ${m.classe}` : ''}<br><b>Il apprend à</b> ${m.apprend}.</p><button class="go" data-give="${m.id}">${m.commande ? 'Préciser la demande' : 'Confier'}</button></article>`).join('')}
  ${S.fam === 'perso' || freeOnes().length < 2 ? '' : `<div class="miss"><h3>Il choisit lui-même</h3><p class="soft">Il compare ${freeOnes().length} tâches sur son iPad et en retient une.</p><button data-free>Le laisser choisir</button></div>`}</section>
  ${S.fam === 'reporter' ? '' : '<p class="plus">En complément : <button data-fam="reporter">Jeune reporter</button></p>'}
  <section><h2>Pendant la séance</h2><div class="row" style="margin-top:12px"><button data-valid="0" aria-pressed="${p.valid !== true}">En autonomie, je relève à la fin</button><button data-valid="1" aria-pressed="${p.valid === true}">Je valide avant l’application</button></div><p class="soft" style="margin-top:8px">Un code professeur sera demandé avant de commencer les tâches qui nécessitent un contrôle de sécurité, même en autonomie.</p></section>
  <section><h2>Un aménagement ?</h2><p class="soft" style="margin:4px 0 12px">Facultatif. Il adapte les conseils. N’indique jamais de motif médical.</p><div class="row">${Object.entries(AMENAGEMENTS).map(([k, x]) => `<button data-adapt="${k}" aria-pressed="${p.adapt.includes(k)}">${x[0]}</button>`).join('')}</div></section>
  <div class="row end"><button data-home>Retour</button></div>`;
}
/* La commande : dix secondes pour dire de quoi la séance a besoin. */
function order() {
  const m = MISSIONS.get(view.mid), c = COMMANDES[m.commande[1]], ex = [...(c[S.act] || []), ...c.tous];
  hero('Ta demande à ' + view.who.name, m.role + '. ' + m.cadeau, S.act, true);
  main.innerHTML = `<section><h2>${m.commande[0]}</h2><div class="row" style="margin:14px 0">${ex.map(x => `<button data-cmd="${esc(x)}" aria-pressed="${x === view.cmd}">${x}</button>`).join('')}</div><label class="t" for="cmd">Ou avec tes mots</label><input type="text" id="cmd" maxlength="160" value="${esc(view.cmd || '')}" placeholder="Une seule chose, précise"></section>
  <section><h2>Quand faites-vous le point ?</h2><p class="soft" style="margin:4px 0 12px">À la fin, tu relèves son travail sans rien gérer pendant le cours. Choisis plus tôt seulement si tu en as besoin.</p><div class="row">${RDV.map(x => `<button data-rdv="${x}" aria-pressed="${x === view.rdv}">${x}</button>`).join('')}</div></section>
  <div class="row end"><button data-back-assign>Retour</button><button class="go" data-send>Envoyer la demande</button></div>`;
}

/* ---------- Parcours élève ---------- */
const NAMES = ['Préparer', 'Appliquer', 'Ajuster', 'Rendre compte'];
const PAL = { num: 'Point numéroté', a: 'Joueur', b: 'Adversaire', cible: 'Cible', plot: 'Plot', objet: 'Objet', fleche: 'Déplacement', passe: 'Passe' };
function title(w) { const m = mission(w), k = ['nom', 'titre', 'code', 'theme', 'regle', 'but'].find(k => m.champs?.some(c => c[0] === k) && w.f[k].trim()); return w.titre.trim() || (k && !(k === 'regle' && m.id === 'bad-atelier') ? w.f[k].trim() : '') || m.titre; }
const area = (id, label, ph, val, rows = 2, max = 400) => `<label class="t" for="${id}">${label}</label>` + (rows === 1 ? `<input type="text" id="${id}" data-k="${id}" maxlength="120" placeholder="${esc(ph)}" value="${esc(val)}">` : `<textarea id="${id}" data-k="${id}" rows="${rows}" maxlength="${max}" placeholder="${esc(ph)}">${esc(val)}</textarea>`);
function palName(w, k) { const o = ACTIVITES[terrain(w)].objet; return k === 'objet' ? o[0].toUpperCase() + o.slice(1) : k === 'a' && (terrain(w) === 'acro' || mission(w).act === 'assistant') ? 'Élève' : k === 'fleche' && ['badminton', 'pickleball'].includes(terrain(w)) && mission(w).act !== 'assistant' ? 'Trajet' : PAL[k]; }
function boardUI(w) {
  const m = mission(w); if (!m.palette.includes(tool)) tool = m.palette[0];
  let n = 0;
  return `<div class="row pal" role="group" aria-label="Que veux-tu poser ?">${m.palette.map(k => `<button data-tool="${k}" aria-pressed="${k === tool}">${palName(w, k)}</button>`).join('')}</div>
  ${drawBoard(w, true)}<div class="row under"><button data-undo ${undo.length ? '' : 'disabled'}>Annuler</button><button data-rm ${sel >= 0 && w.items[sel] ? '' : 'disabled'}>Supprimer l’élément</button>${ACTIVITES[terrain(w)].photo ? `<label class="file">${w.photo ? 'Changer la photo' : 'Photo du mur'}<input type="file" id="photo" accept="image/*"></label>${w.photo ? '<button data-nophoto>Retirer la photo</button>' : ''}` : ''}</div>
  <p class="soft under">${['fleche', 'passe'].includes(tool) ? 'Glisse ton doigt pour tracer.' : 'Touche le dessin pour poser. Glisse un élément pour le déplacer.'}${ACTIVITES[terrain(w)].photo ? ' Photographie le mur vide : aucun élève dessus.' : ''}</p>
  ${w.items.map((i, k) => i.k !== 'num' ? '' : `<div class="note"><i>${++n}</i><input type="text" id="n${k}" data-n="${k}" maxlength="160" aria-label="Texte du point ${n}" placeholder="${esc(m.aideNum || '')}" value="${esc(i.t)}"></div>`).join('')}`;
}
const hitsUI = w => `<div class="row pal" role="group" aria-label="Résultat du coup">${Object.entries(HIT).map(([k, x]) => `<button data-out="${k}" aria-pressed="${k === outcome}"><svg viewBox="0 0 26 26" aria-hidden="true"><circle cx="13" cy="13" r="9" fill="${x[0]}" stroke="#0a2a2e" stroke-width="3"/></svg>${x[1]}</button>`).join('')}</div>${drawHits(w, true)}<div class="row under"><button data-unhit ${w.hits.length ? '' : 'disabled'}>Annuler le dernier</button></div><p class="box gift" id="hitread" role="status">${readHits(w)}</p>`;
function cardsUI(w) {
  const c = mission(w).cartes, tot = w.cards.reduce((n, x) => n + x.m, 0);
  return `${c.minutes ? `<p class="box gift" id="tot">Durée totale : ${tot} min</p>` : ''}${w.cards.map((x, i) => `<div class="card"><header><h3>${c.nom} ${i + 1}</h3><button data-mv="${i},-1" ${i ? '' : 'disabled'} aria-label="Monter">↑</button><button data-mv="${i},1" ${i < w.cards.length - 1 ? '' : 'disabled'} aria-label="Descendre">↓</button><button data-cdel="${i}" ${w.cards.length > 1 ? '' : 'disabled'}>Retirer</button></header>
  <input type="text" id="ct${i}" data-c="${i},t" maxlength="120" aria-label="${c.titre}" placeholder="${esc(c.exT)}" value="${esc(x.t)}"><textarea id="cd${i}" data-c="${i},d" rows="2" maxlength="300" aria-label="${c.detail}" placeholder="${esc(c.detail + '. ' + c.exD)}">${esc(x.d)}</textarea>
  ${c.minutes ? `<div class="mins"><button data-min="${i},-1" aria-label="Une minute de moins">−</button><output>${x.m} min</output><button data-min="${i},1" aria-label="Une minute de plus">+</button></div>` : ''}</div>`).join('')}<button data-cadd style="margin-top:12px" ${w.cards.length < 10 ? '' : 'disabled'}>Ajouter : ${c.nom.toLowerCase()}</button>`;
}
const toolsUI = w => (mission(w).outils || []).map(o => `<div data-part="${o}" style="margin-bottom:26px">${part(w, o)}</div>`).join('');
const part = (w, o) => o === 'plan' ? boardUI(w) : o === 'impacts' ? hitsUI(w) : o === 'cartes' ? cardsUI(w) : mission(w).champs.map(c => area('f.' + c[0], c[1], c[2], w.f[c[0]], c[3], c[4])).join('');
const repaint = o => { const e = main.querySelector(`[data-part=${o}]`); if (e) e.innerHTML = part(cur(), o); };
const repaintRows = (w, focus) => { if (mission(w).tenir) return repaintJeu(w, focus); main.querySelector('[data-part=suivi]').innerHTML = rowsUI(w); if (focus) main.querySelector(focus)?.focus({ preventScroll: true }); };
// Champs essentiels propres à la mission. Les champs accessoires des reporters restent facultatifs.
const ESSENTIELS = { 'ast-relais': ['fait', 'cle', 'pret'], 'rep-article': ['sport', 'angle', 'titre', 'chapo', 'recit'], 'rep-interview': ['qui', 'titre', 'q1', 'r1', 'q2', 'r2', 'q3', 'r3'], 'rep-radio': ['sport', 'titre', 'accroche', 'info', 'chute'] };
function MISSING(w) {
  const m = mission(w), champs = m.champs || [], outils = m.outils || [];
  if (outils.includes('textes')) {
    const keys = ESSENTIELS[w.mid] || champs.map(c => c[0]), manque = champs.find(c => keys.includes(c[0]) && !w.f[c[0]]?.trim());
    if (manque) return 'Complète la réponse : « ' + manque[1] + ' ».';
    if (champs.filter(c => w.f[c[0]]?.trim()).length < Math.min(m.min || 0, champs.length)) return 'Complète au moins ' + m.min + ' réponses.';
    if (m.journal && (!!w.f.citation?.trim() !== !!w.f.auteurcit?.trim())) return 'Indique à la fois la citation et son auteur, ou laisse les deux vides.';
  }
  if (outils.includes('plan') && w.items.length < 3) return 'Pose au moins 3 éléments sur ton dessin.';
  if (w.mid === 'esc-topo' && w.items.filter(i => i.k === 'num' && i.t?.trim()).length < 3) return 'Annote le départ, le repos et le passage difficile : trois points avec un conseil chacun.';
  if (outils.includes('impacts') && w.hits.length < 6) return 'Note au moins 6 coups sur la carte.';
  const cards = ['esc-defi', 'sec-maitre', 'acr-scenario'].includes(w.mid) ? 3 : 2;
  if (outils.includes('cartes') && w.cards.filter(c => c.t.trim() && c.d.trim()).length < cards) return 'Complète au moins ' + cards + ' ' + m.cartes.nom.toLowerCase() + 's avec leur description.';
  return '';
}
const filled = w => !MISSING(w);
// Le code reste sur l’iPad professeur. Le lien élève contient uniquement son empreinte.
const needsApproval = w => w.valid || !!(mission(w).verif && mission(w).act !== 'reporter');
const canNeedApproval = w => needsApproval(w) || w.opts.some(k => { const m = MISSIONS.get(k); return m?.verif && m.act !== 'reporter'; });
const approvalDigest = async (id, value) => Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(id + ':' + value))), b => b.toString(16).padStart(2, '0')).join('');
async function ensureApproval(w) {
  if (w.approvalCode && w.approvalHash) return;
  const code = uid().slice(0, 8).toUpperCase(), hash = await approvalDigest(w.id, code);
  w.approvalCode = code; w.approvalHash = hash; w.approved = false; w.approvalProof = ''; await persist();
}
function approvalPanel(w) {
  if (!needsApproval(w)) return '';
  if (w.approved) return '<p class="box gift noshow"><b>Préparation autorisée par le professeur.</b></p>';
  return `<section class="box safe noshow"><h2>Validation avant de commencer</h2><p>Montre ta préparation au professeur. Il te communiquera son code après avoir donné son accord.</p>${w.approvalHash ? '<label class="t" for="approvalInput">Code du professeur</label><div class="row"><input type="text" id="approvalInput" maxlength="8" autocapitalize="characters" autocomplete="off" placeholder="8 caractères"><button class="go" data-approval-check>Vérifier le code</button></div>' : '<p>Demande au professeur de régénérer le QR code de ta mission.</p>'}</section>`;
}
async function checkApproval(w) {
  const input = $('#approvalInput'), code = input?.value.trim().toUpperCase();
  const why = mission(w).tenir ? roleReady(w, 1)?.[0] : MISSING(w); if (why) return toast(why);
  if (!code || !/^[A-F0-9]{8}$/.test(code)) return toast('Entre les 8 caractères du code du professeur.');
  try { if (await approvalDigest(w.id, code) !== w.approvalHash) return toast('Code incorrect. Demande à ton professeur.'); } catch { return toast('Vérification indisponible sur cet appareil.'); }
  w.approved = true; w.approvalProof = code; save(); draw(); toast('Accord du professeur enregistré.');
}
async function showApproval(w) {
  if (ELEVE || !w || !canNeedApproval(w)) return;
  try { await ensureApproval(w); } catch { return toast('Code indisponible sur cet appareil.'); }
  modal(`<h2 id="dlgT">Autorisation · ${esc(w.name)}</h2><p>Vérifie la préparation et la sécurité avant de communiquer ce code à l’élève.</p><p class="box gift big" style="font-size:2rem;text-align:center;letter-spacing:0.14em">${esc(w.approvalCode)}</p><p class="soft">Ce code est propre à cette mission. L’élève le saisit sur son iPad.</p><div class="row end"><button class="go" data-close>Fermer</button></div>`);
}

const tips = w => w.adapt.map(k => `<p class="box gift">${AMENAGEMENTS[k][1]}</p>`).join('');
function steps(w) { return `<nav class="steps noshow" aria-label="Étapes">${NAMES.map((n, i) => `<button data-step="${i}" ${i === w.step ? 'aria-current="step"' : ''} class="${i < w.step ? 'past' : ''}"><span>${i + 1}. ${n}<small>${PLAN[i]}</small></span></button>`).join('')}</nav>`; }
const goal = w => mission(w).apprend ? `<p class="box gift"><b>Tu apprends à</b><br>${mission(w).apprend}.</p>` : '';
const PLAN = ['15 min', '15 min', '5 min', '5 min'];
const contract = w => `<p class="auto">Tu travailles en autonomie. Ton travail est relevé et contrôlé à la fin.</p>`;
const stuck = w => `<details class="box stuck" ${w.question ? 'open' : ''}><summary><b>Je suis bloqué</b></summary><ol><li>Relis la consigne et les exemples dans les cases.</li><li>Observe encore cinq minutes, ou demande à un camarade en pause.</li><li>Passe à la suite et écris ta question : le professeur y répondra au contrôle.</li></ol><p>En cas de danger ou si tu ne te sens pas bien, préviens le professeur tout de suite.</p>${area('question', 'Ma question pour le professeur', 'Ex. : comment savoir si le critère est assez précis ?', w.question, 2)}</details>`;
/* Sur chaque écran, une phrase dit quoi faire maintenant. */
const nowBox = t => `<div class="now noshow"><b>À faire maintenant</b><p>${t}</p></div>`;
const DO = { plan: 'complète le dessin', impacts: 'touche le terrain à chaque coup', cartes: 'remplis les étapes', textes: 'remplis les cases' };
const doing = m => (m.outils || []).map(o => DO[o]).join(' et ');
function nowText(w) {
  const m = mission(w), v = m.suivi;
  if (w.step === 3) return 'Relis ta fiche, écris ce que tu as appris, puis touche « ' + (solo ? 'Rendre au professeur' : 'Terminer') + ' ».';
  if (live(w)) return w.step === 0 ? `Lis la demande du professeur et les trois consignes${m.outils ? ', puis ' + doing(m) : ''}.` : w.step === 1 ? `Fais ta tournée. Pour chaque ligne : ${v.anonyme ? '' : 'écris le nom, '}${v.etats ? 'touche une réponse, ' : ''}puis note ${v.etats ? 'une précision' : 'ce que tu as vu'}. Il en faut au moins ${v.min}.` : 'Relis tes relevés, puis écris ta proposition.';
  if (m.pari) return ['Écris trois questions et ce que tu prévois pour chacune.', 'Observe la séance et note ce qui s’est vraiment passé.', 'Compare tes prévisions et la réalité, puis explique ce qui t’a surpris.'][w.step];
  return [`Suis les trois consignes, puis ${doing(m)}.`, 'Va faire essayer ton travail à des camarades. Reviens ensuite noter ce que tu as vu.', 'Choisis une seule chose à améliorer. Écris-la, puis corrige ton travail.'][w.step];
}
const more = w => `<details class="box"><summary><b>Ce que j’apprends et comment réussir</b></summary><p style="margin-top:8px">Tu apprends à ${mission(w).apprend || 'mieux comprendre l’activité'}.</p>${mission(w).criteres?.length ? `<ul>${mission(w).criteres.map(x => `<li>${x}</li>`).join('')}</ul>` : ''}</details>`;
const todo = l => `<ol class="todo">${l.map(b => `<li>${b}</li>`).join('')}</ol>`;
const critGoal = w => mission(w).criteres?.length ? `<div class="box"><b>C’est réussi si…</b><ul>${mission(w).criteres.map(x => `<li>${x}</li>`).join('')}</ul></div>` : '';
const selfCheck = w => mission(w).criteres?.length && !mission(w).tenir ? `<div class="noshow" style="margin-bottom:18px"><h2>Vérifie ton travail</h2><p class="soft">Coche seulement ce que tu as réellement atteint.</p>${mission(w).criteres.map((x, i) => `<label class="checkline"><input type="checkbox" data-auto="${i}" ${w.auto[i] ? 'checked' : ''}><span>${x}</span></label>`).join('')}</div>` : '';
const CRIT = ['En cours', 'Atteint'];
const validate = w => mission(w).criteres?.length ? `<section class="noshow"><h2>Critères de réussite</h2><p class="soft" style="margin:4px 0 12px">Facultatif, pour garder une évaluation précise.</p>${mission(w).criteres.map((x, i) => `<div class="crit"><div>${x}<br><span class="soft">${mission(w).tenir ? '' : w.auto[i] ? 'L’élève pense l’avoir atteint' : 'L’élève ne l’a pas coché'}</span></div><div class="row">${CRIT.map((t, k) => `<button data-crit="${i},${k}" aria-pressed="${w.crit[i] === k}">${t}</button>`).join('')}</div></div>`).join('')}</section>` : '';
const learned = w => selfCheck(w) + `<div class="noshow" style="max-width:760px;margin-bottom:22px">${area('appris', 'Ce que j’ai appris, et qui me servira quand je pratiquerai', ({ escalade: 'Ex. : je chercherai les repos avant de partir', acro: 'Ex. : je soignerai les liaisons entre les pyramides', badminton: 'Ex. : je regarderai où l’adversaire laisse de la place', pickleball: 'Ex. : je laisserai la balle rebondir dans la cuisine', ultimate: 'Ex. : je me démarquerai juste après ma passe' })[terrain(w)], w.appris, 2)}</div>`;
function choose(w) {
  hero(w.name + ', à toi de choisir', 'Prends la tâche qui te ressemble. Une seule.', terrain(w), true);
  main.innerHTML = w.opts.map(k => { const m = MISSIONS.get(k); return `<article class="miss"><p class="role">${m.role}</p><h3>${m.titre}</h3><p class="soft">${m.brief[0]}<br><b>À la fin :</b> ${low(m.cadeau)}</p><button class="go" data-take="${k}">Je prends</button></article>`; }).join('') + (solo ? '' : '<div class="row end"><button data-home>Retour professeur</button></div>');
}
/* Suivi en direct : une ligne par groupe, élève, tâche ou avis. */
function rowsUI(w) {
  const v = mission(w).suivi, people = classe && v.eleves ? classe.students.filter(s => s.active && s.id !== w.sid && !w.rows.some(x => x.n === s.name)) : [];
  return `<p class="box gift" id="radar" role="status">${readRows(w)}</p>${w.rows.map((x, i) => `<div class="card"><header>${v.anonyme ? `<h3>${v.nom} ${i + 1}</h3>` : `<input type="text" id="rn${i}" data-r="${i},n" maxlength="60" aria-label="${v.nom} ${i + 1}" placeholder="${v.nom} ${i + 1}" value="${esc(x.n)}">`}<button data-rdel="${i}" ${w.rows.length > 1 ? '' : 'disabled'}>Retirer</button></header>
  ${v.etats ? `<div class="row states" role="group" aria-label="État">${v.etats.map((t, k) => `<button data-rs="${i},${k}" class="s${k}" aria-pressed="${x.s === k}">${t}</button>`).join('')}</div>` : ''}<input type="text" id="rt${i}" data-r="${i},t" maxlength="200" aria-label="${v.note}" placeholder="${esc(v.note + '. ' + v.ex)}" value="${esc(x.t)}"></div>`).join('')}
  <div class="row" style="margin-top:12px"><button data-radd ${w.rows.length < 14 ? '' : 'disabled'}>Ajouter : ${v.nom.toLowerCase()}</button></div>${people.length ? `<details style="margin-top:12px"><summary><b>Choisir dans la classe</b></summary><div class="row" style="margin-top:10px">${people.map(s => `<button data-rname="${esc(s.name)}">${esc(s.name)}</button>`).join('')}</div></details>` : ''}`;
}
const used = w => { const v = mission(w).suivi; return w.rows.filter(x => v.etats ? x.s >= 0 && (v.anonyme || x.n.trim()) && (!mission(w).tenir || !!x.t.trim()) : x.n.trim() && x.t.trim()); };
function readRows(w) {
  const v = mission(w).suivi, ok = used(w), n = k => ok.filter(x => x.s === k);
  if (ok.length < v.min) return `${ok.length} sur ${v.min} au minimum. Continue ta tournée.`;
  if (mission(w).tenir) return `${ok.length} ${w.mid === 'rol-coach' ? 'conseils suivis' : 'passages jugés'}. ${v.etats[0]} : ${n(0).length}.`;
  if (w.mid === 'ast-radar') { const hot = n(2).length ? n(2) : n(1); return hot.length ? `À regarder d’abord : ${hot.map(x => esc(x.n)).join(', ')}. ${n(0).length} groupe${n(0).length > 1 ? 's avancent' : ' avance'} sans aide.` : 'Tous les groupes avancent seuls. Repasse dans quelques minutes.'; }
  if (w.mid === 'ast-voix') { const c = [0, 1, 2].map(k => n(k).length), top = c.indexOf(Math.max(...c)); return `${ok.length} avis. Réponse la plus fréquente : « ${v.etats[top]} » (${c[top]}).`; }
  if (w.mid === 'ast-regie') return n(0).length === ok.length ? 'Tout est prêt. Préviens le professeur !' : `${n(0).length} tâche${n(0).length > 1 ? 's' : ''} sur ${ok.length} prête${n(0).length > 1 ? 's' : ''}.`;
  if (w.mid === 'ast-sos') return `${ok.length} camarade${ok.length > 1 ? 's' : ''} aidé${ok.length > 1 ? 's' : ''}, ${n(0).length} débloqué${n(0).length > 1 ? 's' : ''}.`;
  return `${ok.length} réussites repérées.`;
}
const answer = w => `<div class="row">${SUITES.map(x => `<button data-suite="${x}" aria-pressed="${w.suite === x}">${x}</button>`).join('')}</div>${area('suiteMot', 'En une phrase', w.suite === SUITES[3] ? 'Ex. : bonne idée, mais il nous manque un terrain' : 'Ex. : j’ai changé les groupes grâce à toi', w.suiteMot, 1)}`;
function workLive(w) {
  const m = mission(w), next = t => `<div class="row end noshow">${w.step ? '<button data-prev>Étape précédente</button>' : ELEVE ? '<button data-home>Mes tâches</button>' : solo ? '<span></span>' : '<button data-home>Retour professeur</button>'}<button class="go" data-next>${t}</button></div>`;
  const cmd = `<div class="box press"><b>La demande du professeur</b><p class="cmd">${esc(w.commande || m.titre)}</p>${w.rdv && w.rdv !== RDV[0] ? `<p>On fait le point : ${esc(low(w.rdv))}.</p>` : ''}</div>`, safe = `<p class="box safe"><b>Sécurité.</b> ${act(w).securite}</p>`;
  hero(m.titre, w.step ? m.classe : w.name + ', le professeur compte sur toi. ' + m.classe, terrain(w), true);
  let html;
  if (w.step === 0) html = `<div class="duo"><div class="brief">${cmd}<h2 style="margin-top:24px">Ce que tu vas faire</h2>${todo(m.brief)}<p class="box gift"><b>C’est toi qui décides</b><br>${m.decide}</p>${tips(w)}${safe}${more(w)}${contract(w)}</div><div>${m.outils ? toolsUI(w) : `<h2>Avant de partir</h2><ol class="go3"><li>Relis la demande : tu sais ce que tu cherches ?</li><li>Repère tes ${m.suivi.nom === 'Groupe' ? 'groupes' : 'camarades'} et ton trajet.</li><li>Une question ? Pose-la maintenant au professeur.</li></ol>`}</div></div>${next('Étape suivante')}`;
  if (w.step === 1) html = `<div class="duo"><div class="brief">${cmd}${tips(w)}${safe}${(m.live || []).map(c => area('f.' + c[0], c[1], c[2], w.f[c[0]], c[3])).join('')}</div><div data-part="suivi">${rowsUI(w)}</div></div>${next('Étape suivante')}`;
  if (w.step === 2) { const meet = w.rdv && w.rdv !== RDV[0]; html = `<div class="duo"><div class="brief"><h2>${meet ? 'Faites le point' : 'Tire tes conclusions'}</h2><p class="box gift" style="margin:12px 0"><b>Tes relevés</b><br>${readRows(w)}</p><p>${meet ? 'Trente secondes suffisent : ce qu’il t’a demandé, ce que tu as vu, ce que tu proposes.' : 'Appuie ta proposition sur ces relevés. Le professeur la lira au contrôle.'}</p></div><div>${area('change', m.reco[0], m.reco[1], w.change, 3)}${meet ? `<div class="box" style="margin-top:26px"><b>La réponse du professeur</b>${answer(w)}</div>` : ''}</div></div>${next('Étape suivante')}`; }
  if (w.step === 3) html = `${ficheLive(w, true)}<div class="noshow" style="margin-top:30px">${learned(w)}</div>
    <details class="box noshow"><summary><b>Si je présente mon travail à la classe</b></summary><p class="soft" style="margin:6px 0 10px">Vingt secondes, avec tes mots.</p><ol class="cues"><li>« Aujourd’hui, le professeur m’a confié une tâche. »</li><li>${w.mid === 'ast-pepites' ? 'Cite les trois réussites, avec un fait précis pour chacune.' : w.mid === 'ast-radar' ? '« J’ai aidé le professeur à voir où aller en premier. » Ne nomme aucun groupe.' : `« J’ai proposé : ${esc(low(w.change))} »`}</li><li>${w.suite ? `« Résultat : ${esc(low(w.suite))}. »` : 'Dis ce qui va changer grâce à toi.'}</li></ol>${w.adapt.includes('discret') ? tips({ ...w, adapt: ['discret'] }) : ''}<button data-show>Montrer ma fiche en grand</button></details>
    <div class="row end noshow"><button data-prev>Étape précédente</button><div class="row">${solo ? '<button class="go" data-give-back>Rendre au professeur</button>' : '<button class="go" data-finish>Terminer</button>'}</div></div>`;
  main.innerHTML = `<nav class="steps noshow" aria-label="Étapes">${['Préparer', 'Appliquer', 'Conclure', 'Rendre compte'].map((n, i) => `<button data-step="${i}" ${i === w.step ? 'aria-current="step"' : ''} class="${i < w.step ? 'past' : ''}"><span>${i + 1}. ${n}<small>${PLAN[i]}</small></span></button>`).join('')}</nav>` + nowBox(nowText(w)) + html;
  if (w.step < 3) main.querySelector('.brief')?.insertAdjacentHTML('beforeend', stuck(w));
}
/* open : version montrée à la classe. Le détail des groupes et des élèves reste au professeur. */
function ficheLive(w, open) {
  const m = mission(w), hide = open && m.prive, v = m.suivi, tot = used(w);
  const rows = hide ? '' : tot.length ? `<ul class="found">${tot.map((x, i) => `<li><b>${v.anonyme ? v.nom + ' ' + (i + 1) : esc(x.n)}</b>${v.etats ? ` <span class="st s${x.s}">${v.etats[x.s]}</span>` : ''}${x.t.trim() ? '<br>' + esc(x.t) : ''}</li>`).join('')}</ul>` : '';
  const dl = [['La tâche', w.commande || m.cadeau], ...(m.champs || []).filter(c => w.f[c[0]].trim()).map(c => [c[1], w.f[c[0]]]), ...(m.live || []).filter(c => w.f[c[0]].trim()).map(c => [c[1], w.f[c[0]]]), ...(open && w.mid === 'ast-radar' ? [['Ce que la classe y gagne', m.classe]] : w.mid === 'ast-pepites' && open ? [] : [[m.reco[0], w.change || '…']]), ...(w.appris.trim() ? [['Ce que j’ai appris', w.appris]] : []), ...(w.suite ? [['La réponse du professeur', w.suite + (w.suiteMot.trim() ? '\n' + w.suiteMot.trim() : '')]] : []), ...(w.forts.length || w.mot.trim() ? [['Ce qu’il a apprécié', [w.forts.join(' · '), w.mot.trim()].filter(Boolean).join('\n')]] : [])];
  const left = (m.outils?.includes('plan') && w.items.length ? drawBoard(w) + (w.items.some(i => i.t?.trim()) ? `<ol style="margin-top:12px">${w.items.filter(i => i.k === 'num').map(i => `<li>${esc(i.t) || '…'}</li>`).join('')}</ol>` : '') : '') + rows;
  return `<article class="fiche"><header><p>${ACTIVITES[terrain(w)].nom} · ${m.role}</p><h2 id="ficheT">${m.titre}</h2></header><div class="body">${left ? `<div>${left}</div>` : ''}<dl>${dl.map(x => `<dt>${esc(x[0])}</dt><dd>${esc(x[1])}</dd>`).join('')}</dl></div><footer>Travail de ${esc(w.name)}${w.cls ? ' · ' + esc(w.cls) : ''}</footer></article>`;
}
function work() {
  const w = cur(); if (!w) { view = { page: 'prof' }; return draw(); }
  const m = mission(w); if (!w.t0 && !w.opts.length) { w.t0 = Date.now(); save(); }
  if (w.opts.length) return choose(w);
  if (w.done && !solo) return view.handed ? handed(w) : finished(w);
  if (!w.done && needsApproval(w) && !w.approved && w.step > 0) { w.step = 0; save(); }
  if (m.tenir) { if (m.tenir === 'poule' && w.jeu.eq.length < 3) w.step = 0; return workRole(w); }
  if (live(w)) return workLive(w);
  hero(m.titre, w.step ? m.cadeau : 'Tâche de ' + w.name + ', ' + m.role.toLowerCase() + '. ' + m.cadeau, m.act, true);
  const next = t => `<div class="row end noshow">${w.step ? '<button data-prev>Étape précédente</button>' : ELEVE ? '<button data-home>Mes tâches</button>' : solo ? '<span></span>' : '<button data-home>Retour professeur</button>'}<button class="go" data-next>${t}</button></div>`;
  const safe = `<p class="box safe"><b>Sécurité.</b> ${act(w).securite}</p>`, M = m.mots || {}, idea = m.idees && IDEES[m.idees];
  let html;
  if (w.step === 0) html = `<div class="duo"><div class="brief"><h2>Ce que tu vas faire</h2>${todo(m.brief)}${w.commande ? `<div class="box press"><b>La demande du professeur</b><p class="cmd">${esc(w.commande)}</p></div>` : ''}${m.aide ? `<div class="box"><b>${m.aide[0]}</b><ul>${m.aide[1].map(x => `<li>${x}</li>`).join('')}</ul></div>` : ''}${idea ? `<div class="box"><b>${idea[0]}</b><ul>${idea[1][terrain(w)].map(x => `<li>${x}</li>`).join('')}</ul></div>` : ''}${m.charte ? `<div class="box press"><b>Carte de presse EPS</b><p>${esc(w.name)} · ${esc(w.cls)}</p><ul>${CHARTE.map(x => `<li>${x}</li>`).join('')}</ul></div>` : ''}${tips(w)}${safe}${more(w)}${contract(w)}${level(w.cls) === 'lycee' && m.lycee ? `<div class="box"><b>Pour aller plus loin</b><br>${m.lycee}</div>` : ''}</div><div>${toolsUI(w)}</div></div>${next(m.pari ? 'Enregistrer mes hypothèses' : 'Étape suivante')}`;
  if (w.step === 1) {
    const people = classe ? classe.students.filter(s => s.active && s.id !== w.sid) : [];
    html = `<div class="duo"><div class="brief"><h2>${M.t1 || 'À appliquer avec la classe'}</h2><p style="margin-top:12px">${m.essai}</p>${tips(w)}${safe}</div><div>
    ${m.pari ? bets(w) + m.live.map(c => area('f.' + c[0], c[1], c[2], w.f[c[0]], 1)).join('') : ''}${m.verif ? `<label class="checkline box safe"><input type="checkbox" data-chk="accord" ${w.accord ? 'checked' : ''}><span>${m.accord || 'J’ai vérifié : c’est sans danger et je ne change aucune règle de sécurité. Si j’ai un doute, je ne le fais pas appliquer.'}</span></label>` : ''}
    <span class="t">${M.qui || 'Avec qui l’as-tu appliqué ?'}</span>${people.length ? `<div class="row">${people.map(s => `<button data-who="${esc(s.name)}" aria-pressed="${w.who.includes(s.name)}">${esc(s.name)}</button>`).join('')}</div>` : `<input type="text" id="who" data-who-text maxlength="200" aria-label="Prénoms de ceux qui ont essayé" placeholder="Ex. : Tom, Zoé" value="${esc(w.who.join(', '))}">`}
    ${area('plus', ...(w.mid === 'esc-avantapres' ? ['Ce qui a changé au deuxième passage', 'Ex. : il a davantage poussé sur les jambes, ou aucun changement observé'] : M.plus || ['Ce qui a bien marché', 'Ex. : ils ont compris tout de suite']), w.plus)}${m.pari ? '' : area('moins', ...(M.moins || ['Ce qui a posé problème', 'Ex. : la cible était trop petite']), w.moins)}
    ${m.pari ? '' : `<label class="checkline" style="margin-top:12px"><input type="checkbox" data-chk="noTry" ${w.noTry ? 'checked' : ''}><span>Pas d’application possible aujourd’hui</span></label><div id="noTryWhy" ${w.noTry ? '' : 'hidden'}>${area('noTryReason', 'Pourquoi n’as-tu pas pu appliquer ton travail ?', 'Ex. : le groupe est passé à un autre atelier', w.noTryReason, 2)}</div>`}</div></div>${next('Étape suivante')}`;
  }
  if (w.step === 2) html = `<div class="duo"><div class="brief"><h2>${M.t2 || 'Change une seule chose'}</h2><p style="margin:12px 0">${w.noTry ? 'Prépare ce que tu feras vérifier la prochaine fois. Tu peux conserver ton idée si tu expliques pourquoi.' : M.p2 || 'Appuie-toi sur ce que l’application a montré.'}</p>${w.moins.trim() && !m.secret ? `<p class="box gift"><b>Le problème repéré</b><br>${esc(w.moins)}</p>` : ''}${area('change', ...(M.change || ['Ce que je change, et pourquoi', 'Ex. : j’agrandis la cible pour que ce soit plus facile']), w.change, 3)}</div><div>${m.pari ? bets(w) : toolsUI(w)}</div></div>${next('Étape suivante')}`;
  if (w.step === 3) html = `${fiche(w)}<div class="noshow" style="margin-top:30px">${learned(w)}</div>
    <details class="box noshow"><summary><b>Changer le titre de ma fiche</b></summary>${area('titre', 'Le titre de ta fiche', m.titre, title(w) === m.titre ? w.titre : title(w), 1)}</details>
    <details class="box noshow"><summary><b>Si je présente mon travail à la classe</b></summary><p class="soft" style="margin:6px 0 10px">Une minute suffit. Ces trois phrases peuvent t’aider.</p><ol class="cues">${cues(w)}</ol>${w.adapt.includes('discret') ? tips({ ...w, adapt: ['discret'] }) : ''}<button data-show>Montrer ma fiche en grand</button></details>
    <div class="row end noshow"><button data-prev>Étape précédente</button><div class="row">${solo ? '<button class="go" data-give-back>Rendre au professeur</button>' : '<button class="go" data-finish>Terminer</button>'}</div></div>`;
  main.innerHTML = steps(w) + nowBox(nowText(w)) + html;
  if (w.step < 3) main.querySelector('.brief')?.insertAdjacentHTML('beforeend', stuck(w));
}
const bets = w => `<div class="bets">${[1, 2, 3].filter(i => w.f['q' + i].trim()).map(i => `<div><b>${esc(w.f['q' + i])}</b><p>Hypothèse : <strong>${esc(w.f['p' + i] || '…')}</strong></p>${w.step > 1 ? `<p>Réalité : <strong>${esc(w.f['r' + i] || '…')}</strong></p>` : ''}</div>`).join('')}</div>`;
function cues(w) {
  const m = mission(w);
  if (m.journal) return [m.journal === 'radio' ? 'Pose ton iPad, respire, puis lance ta chronique en souriant.' : '« Voici ce que j’ai choisi de vous raconter… »', m.journal === 'interview' ? 'Lis une question et sa réponse, celle qui t’a le plus surpris.' : 'Lis ton titre, puis tes deux premières phrases.', 'Termine en remerciant la personne qui t’a aidé.'].map(x => `<li>${x}</li>`).join('');
  return [`« Ma tâche : ${esc(low(title(w)))}. J’ai appris à ${m.apprend || 'mieux comprendre l’activité'}. »`, w.noTry || !w.who.length ? '« Nous pourrons l’appliquer à la prochaine séance. »' : `« ${esc(joinNames(w.who))} ${w.who.length > 1 ? 'l’ont appliqué' : 'l’a appliqué'}. ${w.plus.trim() ? 'Ce qui a marché : ' + esc(low(w.plus)) : ''} »`, w.change.trim() ? `« Ensuite, j’ai ajusté une chose : ${esc(low(w.change))} »` : '« Voici ce que j’aimerais encore améliorer… »'].map(x => `<li>${x}</li>`).join(''); }
const low = s => { s = s.trim(); return !s ? '' : s[0].toLowerCase() + s.slice(1); }, joinNames = a => a.length > 1 ? a.slice(0, -1).join(', ') + ' et ' + a.at(-1) : a[0] || '';
/* Mise en page de journal pour les reporters. */
function journal(w) {
  const m = mission(w), f = Object.fromEntries(Object.entries(w.f).map(([k, v]) => [k, esc(v.trim())])), quote = f.citation ? `<blockquote>« ${f.citation.replace(/^[«"“\s]+|[»"”\s]+$/g, '')} »${f.auteurcit ? `<cite>${f.auteurcit}</cite>` : ''}</blockquote>` : '';
  const body = m.journal === 'interview' ? `${f.qui ? `<p class="chapo">Rencontre avec ${f.qui}</p>` : ''}<div class="cols">${[1, 2, 3].filter(i => f['q' + i] || f['r' + i]).map(i => `<div class="qa"><b>${f['q' + i]}</b><p>${f['r' + i]}</p></div>`).join('')}</div>` : m.journal === 'radio' ? `<p class="chapo">${f.accroche}</p><div class="cols"><p>${f.info}</p></div>${quote}<p class="chapo">${f.chute}</p>` : `<p class="chapo">${f.chapo}</p>${quote}<div class="cols"><p>${f.recit}</p></div>`;
  const prof = [w.suite, w.suiteMot.trim(), w.forts.join(' · '), w.mot.trim()].filter(Boolean).join('. ');
  return `<article class="fiche une"><header><p>${m.journal === 'radio' ? 'À l’antenne' : 'Le journal'} · ${esc(w.cls)}</p><p>${f.sport || 'EPS'} · ${frDate(w.date)}</p></header><div class="une-in"><h2 id="ficheT">${esc(title(w))}</h2>${body}${w.appris.trim() && !showing ? `<p class="box gift noshow"><b>Ce que j’ai appris</b><br>${esc(w.appris)}</p>` : ''}${prof ? `<p class="box gift"><b>Le mot de la rédaction</b><br>${esc(prof)}</p>` : ''}</div><footer>${m.journal === 'interview' ? 'Propos recueillis par' : m.journal === 'radio' ? 'Une chronique de' : 'Reportage de'} ${esc(w.name)}, jeune reporter${!w.noTry && w.who.length ? ' · relecture : ' + esc(joinNames(w.who)) : ''}</footer></article>`;
}
function fiche(w) {
  if (mission(w).tenir) return ficheRole(w, showing || solo);
  if (live(w)) return ficheLive(w, showing || solo);
  if (mission(w).journal) return journal(w);
  const m = mission(w), notes = w.items.filter(i => i.k === 'num'), cards = w.cards.filter(c => c.t.trim() || c.d.trim());
  const left = [m.pari ? bets({ ...w, step: 3 }) : '', m.outils?.includes('plan') && w.items.length ? drawBoard(w) : '', m.outils?.includes('impacts') && w.hits.length ? drawHits(w) + `<p style="margin-top:8px">${readHits(w)}</p>` : '', notes.some(n => n.t.trim()) ? `<ol style="margin-top:14px">${notes.map(n => `<li>${esc(n.t) || '…'}</li>`).join('')}</ol>` : '', m.outils?.includes('cartes') && cards.length ? `<ol>${cards.map(c => `<li><b>${esc(c.t)}</b>${m.cartes.minutes ? ` (${c.m} min)` : ''}${c.d.trim() ? '<br>' + esc(c.d) : ''}</li>`).join('')}</ol>` : ''].join('');
  const M = m.mots || {}, dl = [...(m.pari ? [] : m.champs || []).filter(c => w.f[c[0]].trim() && w.f[c[0]].trim() !== title(w)).map(c => [c[1], w.f[c[0]]]), ...(!w.noTry && w.plus.trim() ? [[M.plus?.[0] || 'Ce qui a fonctionné', w.plus]] : []), ...(m.secret && M.moins && w.moins.trim() ? [[M.moins[0], w.moins]] : []), ...(w.change.trim() ? [[M.change?.[0] || 'Ce que j’ai ajusté', w.change]] : []), ...(w.appris.trim() ? [['Ce que j’ai appris', w.appris]] : []), ...(w.suite ? [['La réponse du professeur', w.suite + (w.suiteMot.trim() ? '\n' + w.suiteMot.trim() : '')]] : []), ...(w.forts.length || w.mot.trim() ? [['Ce qu’il a apprécié', [w.forts.join(' · '), w.mot.trim()].filter(Boolean).join('\n')]] : [])];
  return `<article class="fiche"><header><p>${ACTIVITES[terrain(w)].nom} · ${m.role}</p><h2 id="ficheT">${esc(title(w))}</h2></header><div class="body">${left ? `<div>${left}</div>` : ''}${dl.length ? `<dl>${dl.map(x => `<dt>${esc(x[0])}</dt><dd>${esc(x[1])}</dd>`).join('')}</dl>` : ''}</div><footer>Travail de ${esc(w.name)}${w.cls ? ' · ' + esc(w.cls) : ''}${!w.noTry && w.who.length ? ' · appliqué avec ' + esc(joinNames(w.who)) : ''}</footer></article>`;
}
function sendable(w) { const s = student(w); return !!s && !classe.test && (s.active || classe.excusedResults === true); }
/* L'élève s'arrête ici : le contrôle s'ouvre côté professeur. */
function handed(w) {
  hero('Travail remis', w.name + ', ta tâche est terminée.', mission(w).act === 'reporter' ? 'reporter' : terrain(w), true);
  main.innerHTML = `<div class="box gift"><b>Rends l’iPad au professeur</b><p>Il va contrôler ton travail. Tu pourras lui expliquer ce que tu as appris.</p></div><div class="row end noshow"><button data-resume>Corriger mon travail</button><button data-control>Contrôle du professeur</button></div>`;
}
/* Contrôle de fin : l'essentiel d'abord, pour décider vite. */
const others = w => S.works.filter(x => x !== w && x.date === w.date && x.done && !x.verdict);
function trace(w, card) {
  const m = mission(w), min = w.t0 && w.t1 > w.t0 ? Math.round((w.t1 - w.t0) / 60000) : 0, bits = [];
  if (min && min < 240) bits.push(min + ' min entre l’ouverture et la remise');
  if (card && m.tenir) return bits.join('');
  const all = [...(m.champs || []), ...(m.live || [])]; if (all.length) bits.push(all.filter(c => w.f[c[0]].trim()).length + (all.filter(c => w.f[c[0]].trim()).length > 1 ? ' réponses sur ' : ' réponse sur ') + all.length);
  if (w.items.length) bits.push(w.items.length + ' éléments sur le schéma'); if (w.hits.length) bits.push(w.hits.length + ' coups relevés'); if (live(w)) bits.push(used(w).length + ' observations'); if (m.tenir) bits.push(roleSum(w));
  if (needsApproval(w)) bits.push(w.approved && w.approvalProof ? 'accord préalable enregistré' : 'accord préalable non vérifié');
  bits.push(w.noTry ? 'pas appliqué avec la classe' + (w.noTryReason ? ' : ' + w.noTryReason : '') : w.who.length ? 'appliqué avec ' + w.who.length + ' camarade' + (w.who.length > 1 ? 's' : '') : ''); return bits.filter(Boolean).join(' · ');
}
const control = w => `<section class="control noshow"><h2>Contrôle</h2><p class="soft">${trace(w)}</p><p class="big">« ${esc(w.appris.trim() || 'Rien d’écrit')} »</p><p class="soft">Ce qu’il dit avoir appris</p>${w.question.trim() ? `<p class="box gift"><b>Sa question</b><br>${esc(w.question)}</p>` : ''}<div class="row"><button class="${w.verdict ? '' : 'go'}" data-verdict="ok" aria-pressed="${w.verdict === 'ok'}">${others(w).length && !w.verdict ? 'Valider et passer au suivant' : 'Valider le travail'}</button><button data-verdict="todo" aria-pressed="${w.verdict === 'todo'}">À compléter</button>${w.verdict === 'todo' ? `<button data-correction-qr="${w.id}">QR de correction</button>` : ''}<button data-scan>Scanner l’élève suivant</button></div></section>`;
function finished(w) {
  hero(w.name + ' a terminé', 'Lis l’essentiel et décide. Le détail est en dessous, si tu en as besoin.', mission(w).act === 'reporter' ? 'reporter' : terrain(w), true);
  main.innerHTML = `${control(w)}${w.correction ? `<p class="box gift noshow"><b>Correction demandée :</b> ${esc(w.correction)}</p>` : ''}${fiche(w)}${validate(w)}<section class="noshow"><h2>Ta réponse</h2><p class="soft" style="margin:4px 0 12px">Facultatif. Elle s’ajoute à sa fiche.</p>${answer(w)}</section>
  ${classe && student(w) ? `<p class="box gift" id="sent">${sendable(w) ? 'Le bilan part dans la fiche de l’élève, dans ton carnet.' : 'Le travail est gardé avec la classe dans ton carnet. Le carnet n’accepte pas encore de bilan dans la fiche d’un élève dispensé.'}</p>` : ''}</section>
  <div class="row end noshow"><button data-home>Retour à la liste</button><div class="row"><button data-del>Supprimer</button><button data-reopen>Reprendre le travail</button><button data-print>Imprimer / PDF</button><button class="go" data-show>Montrer en grand</button></div></div>`;
}
function report(w) {
  if (!inCarnet || !w.done || !sendable(w)) return;
  const m = mission(w), n = w.noTry ? 0 : w.who.length;
  Carnet.result(w.sid, title(w) === m.titre ? m.titre : `${m.titre} : ${title(w)}`, { badges: [w.verdict === 'ok' ? 'Travail validé' : w.verdict === 'todo' ? 'À compléter' : 'À contrôler', m.role, ...(w.suite ? [w.suite === SUITES[3] ? 'Réponse donnée' : w.suite] : []), ...(n ? [`Appliqué avec ${n} camarade${n > 1 ? 's' : ''}`] : []), ...w.forts],
    details: [{ group: 'Tâche', label: 'Activité', value: ACTIVITES[terrain(w)].nom }, ...(w.commande ? [{ group: 'Tâche', label: 'Demande', value: w.commande }] : []), ...(m.tenir ? [{ group: 'Tâche', label: 'Rôle tenu', value: roleSum(w) }, ...roleLines(w)] : []), ...(live(w) ? [{ group: 'Tâche', label: 'Constat', value: `${used(w).length} relevés` }] : []), ...(m.tenir ? [] : m.champs || []).filter(c => w.f[c[0]].trim()).map(c => ({ group: 'Création', label: c[1].slice(0, 80), value: w.f[c[0]].slice(0, 280) })), ...w.cards.filter(c => c.t.trim()).map((c, i) => ({ group: 'Création', label: m.cartes.nom + ' ' + (i + 1), value: (c.t + (c.d ? ' : ' + c.d : '')).slice(0, 280) })), ...(w.change.trim() ? [{ group: 'Démarche', label: m.tenir ? 'Bilan' : live(w) ? 'Proposition' : 'Amélioration', value: w.change.slice(0, 280) }] : []), ...(m.criteres || []).flatMap((x, i) => w.crit[i] >= 0 ? [{ group: 'Critères', label: x.slice(0, 80), value: CRIT[w.crit[i]] }] : []), ...(trace(w, true) ? [{ group: 'Travail', label: m.tenir ? 'Durée' : 'Trace', value: trace(w, true).slice(0, 280) }] : []), ...(w.question.trim() ? [{ group: 'Travail', label: 'Question de l’élève', value: w.question.slice(0, 280) }] : []), ...(m.apprend ? [{ group: 'Apprentissage', label: 'Objectif', value: m.apprend }] : []), ...(w.appris.trim() ? [{ group: 'Apprentissage', label: 'Ce que l’élève a appris', value: w.appris.slice(0, 280) }] : []), ...(w.correction.trim() ? [{ group: 'Professeur', label: 'Demande de correction', value: w.correction.slice(0, 280) }] : []), ...(w.suiteMot.trim() ? [{ group: 'Professeur', label: 'Réponse', value: w.suiteMot }] : []), ...(w.mot.trim() ? [{ group: 'Professeur', label: 'Avis', value: w.mot }] : [])] });
}

/* ---------- Passage sur un autre iPad ---------- */
const b64 = s => btoa(String.fromCharCode(...new TextEncoder().encode(s))).replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, '');
const b64raw = u => { let t = ''; for (const c of u) t += String.fromCharCode(c); return btoa(t).replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, ''); };
const unb64raw = s => Uint8Array.from(atob(s.replaceAll('-', '+').replaceAll('_', '/')), c => c.charCodeAt());
const unb64 = s => new TextDecoder().decode(Uint8Array.from(atob(s.replaceAll('-', '+').replaceAll('_', '/')), c => c.charCodeAt()));
async function link(w) {
  if (canNeedApproval(w)) await ensureApproval(w);
  const base = new URL('eleve.html', location.href.split(/[?#]/)[0]).href, data = [w.id, w.mid, w.name, w.cls, w.date, w.adapt, w.sport, w.commande, w.rdv, w.opts, live(w) ? w.rows.map(x => x.n) : [], w.def || null, w.valid, w.approvalHash || ''];
  if (!w.def) return base + '#m=' + b64(JSON.stringify(data));
  return base + '#z=' + b64raw(await squeeze(new TextEncoder().encode(JSON.stringify(data)), CompressionStream));
}
let lastLink = '';
function modal(html) { dlg.innerHTML = html; if (!dlg.open) dlg.showModal(); }
const recap = w => `<p class="box press" id="recap"><b>${ACTIVITES[terrain(w)].nom}</b><br>${w.opts.length ? 'Tâche au choix de l’élève' : mission(w).titre}</p>`;
async function qr(w) {
  const here = `<button data-open="${w.id}">Utiliser cet iPad</button>`;
  try { lastLink = await link(w); } catch { return modal(`<h2 id="dlgT">La tâche de ${esc(w.name)}</h2>${recap(w)}<p style="margin:10px 0 18px">Cet iPad est trop ancien pour partager par QR code une tâche écrite par toi.</p><div class="row">${here}<button data-close>Plus tard</button></div>`); }
  modal(`<h2 id="dlgT">${esc(w.name)} scanne sa tâche</h2>${recap(w)}<p style="margin-top:8px">Avec l’appareil photo de son iPad. Sa page s’ouvre, et il n’a pas accès à la tienne.</p><canvas id="qrc" aria-label="QR code de la tâche"></canvas><p class="soft">Tu peux ensuite lancer une autre application pour la classe. À la fin, il touche « Rendre au professeur » : rouvre EPS Autrement et scanne son écran.</p><div class="row end"><div class="row">${here}<button data-change="${w.id}">Changer</button><button data-copy="${w.id}">Copier le lien</button>${canNeedApproval(w) ? `<button data-approval-show="${w.id}">Code professeur</button>` : ''}</div><button class="go" data-close>Fermer</button></div>`);
  try { cycleQR($('#qrc'), lastLink); } catch { $('#qrc').replaceWith('QR code indisponible. Copie le lien.'); }
}
function correctionDialog(w) {
  if (ELEVE || !w) return;
  modal(`<h2 id="dlgT">À compléter · ${esc(w.name)}</h2><label class="t" for="correctionText">Que doit-il compléter ? (sans information médicale)</label><textarea id="correctionText" rows="3" maxlength="320" placeholder="Ex. : précise ton conseil et observe le deuxième passage.">${esc(w.correction || '')}</textarea><div class="row end"><button data-close>Annuler</button><button class="go" data-correction-confirm="${w.id}">Créer le QR de correction</button></div>`);
}
function correctionQR(w, message) {
  if (ELEVE || !w) return;
  const note = message.trim().slice(0, 320); if (!note) return toast('Précise ce que l’élève doit compléter.');
  if (w.verdict !== 'todo' || note !== w.correction || !w.correctionRev) w.correctionRev = Date.now();
  w.correction = note; w.verdict = 'todo'; report(w); save();
  const url = new URL('eleve.html', location.href.split(/[?#]/)[0]).href + '#c=' + b64(JSON.stringify([w.id, w.correctionRev, note]));
  lastLink = url;
  modal(`<h2 id="dlgT">Correction pour ${esc(w.name)}</h2><p class="box press">${esc(note)}</p><p>L’élève scanne ce code sur l’iPad qui contient son travail : il est rouvert avec ta demande. Il conserve ses réponses. À faire avant l’effacement automatique du lendemain.</p><canvas id="qrc" aria-label="QR code de correction"></canvas><div class="row end"><button data-copy>Copier le lien</button><button data-correction-here="${w.id}">Corriger sur cet iPad</button><button class="go" data-correction-close>Fermer</button></div>`);
  try { cycleQR($('#qrc'), url); } catch { $('#qrc').replaceWith('QR code indisponible. Copie le lien.'); }
}
function openCorrection() {
  try {
    const [id, rev, note] = JSON.parse(unb64(location.hash.slice(3))), w = S.works.find(x => x.id === id);
    if (!ELEVE || !w || !Number.isSafeInteger(rev) || typeof note !== 'string' || !note.trim()) throw Error('Travail introuvable sur cet iPad.');
    if (rev < w.correctionRev) throw Error('Cette correction est ancienne.');
    if (rev > w.correctionRev) { w.correction = note.slice(0, 320); w.correctionRev = rev; w.done = false; w.verdict = ''; w.step = mission(w).pari ? 1 : 0; w.t1 = 0; }
    history.replaceState(null, '', location.pathname); solo = w.id; view = { page: 'work', id: w.id }; save(); return true;
  } catch (e) { net('Impossible d’ouvrir cette correction. Scanne-la sur l’iPad qui contient le travail original.', true); return false; }
}
/* Retour par QR code : le travail est compressé puis découpé en plusieurs codes qui défilent. */
const squeeze = async (bytes, S) => new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(new S('deflate-raw'))).arrayBuffer());
const ONE = 520;
async function pack(w) {
  const { photo, sid, forts, mot, approvalCode, approvalHash, ...rest } = w, small = { ...rest, items: photo ? w.items.map(i => ({ ...i, y: Math.round(i.y * 350 / photo.h), ...(i.y2 !== undefined ? { y2: Math.round(i.y2 * 350 / photo.h) } : {}) })) : w.items, hasPhoto: !!photo };
  // Les cases vides ne sont pas envoyées : le travail tient le plus souvent dans un seul code fixe.
  const empty = v => v === '' || v === false || v === null || v === 0 || Array.isArray(v) && !v.length;
  for (const k of Object.keys(small)) if (empty(small[k])) delete small[k];
  if (small.f) { small.f = Object.fromEntries(Object.entries(small.f).filter(([, v]) => v)); if (!Object.keys(small.f).length) delete small.f; }
  const data = b64raw(await squeeze(new TextEncoder().encode(JSON.stringify(small)), CompressionStream)), size = data.length <= ONE ? ONE : 380, n = Math.ceil(data.length / size);
  return Array.from({ length: n }, (_, i) => ['EA1', w.id, i, n, data.slice(i * size, i * size + size)].join('|'));
}
async function unpack(parts) {
  const bytes = unb64raw(parts.join('')), out = await squeeze(bytes, DecompressionStream);
  if (out.length > 200000) throw Error('trop long');
  return JSON.parse(new TextDecoder().decode(out));
}
let stopDlg = null;
dlg.addEventListener('close', () => { stopDlg?.(); stopDlg = null; });
async function handIn(w) {
  w.done = true; w.t1 = Date.now(); save();
  modal(`<h2 id="dlgT">Rends ton travail</h2><p class="box press"><b>Professeur :</b> dans EPS Autrement, touche «&nbsp;Scanner son QR code&nbsp;» et vise cet écran.</p><canvas id="qrc" aria-label="QR code du travail"></canvas><p id="qrn" class="soft" style="text-align:center"></p>${w.photo ? '<p class="box gift">La photo ne passe pas par le QR code. Pour la garder, envoie le fichier.</p>' : ''}<div class="row end"><button data-send-file>Envoyer le fichier (AirDrop)</button><button class="go" data-close>Fermer</button></div>`);
  try {
    const codes = await pack(w); let i = 0;
    const show = () => { const c = $('#qrc'); if (!c) return; cycleQR(c, codes[i]); $('#qrn').textContent = codes.length > 1 ? `C’est normal que le code change : ${codes.length} parties défilent en boucle. Vise l’écran jusqu’à la fin.` : 'Un seul code, il ne bouge pas.'; i = (i + 1) % codes.length; };
    show(); if (codes.length > 1) { const t = setInterval(show, 900); stopDlg = () => clearInterval(t); }
  } catch { $('#qrc')?.replaceWith('QR code indisponible sur cet iPad. Envoie le fichier.'); }
}
async function scan() {
  modal('<h2 id="dlgT">' + (ELEVE ? 'Scanne ta tâche' : 'Scanne le travail de l’élève') + '</h2><p id="scanMsg" role="status" style="margin:8px 0 12px">Ouverture de la caméra…</p><video id="cam" playsinline muted style="width:100%;border-radius:12px;background:#071f22;aspect-ratio:4/3;object-fit:cover"></video><ul id="scanList" class="got"></ul><div class="row end"><span></span><button class="go" data-close id="scanEnd">Annuler</button></div>');
  let live = true, stream = null; const got = []; stopDlg = () => { live = false; stream?.getTracks().forEach(t => t.stop()); if (got.length) go(got.length === 1 ? { page: 'work', id: got[0] } : { page: 'prof' }); };
  const say = t => { const m = $('#scanMsg'); if (m) m.textContent = t; };
  try {
    if (!window.jsQR) await new Promise((ok, no) => document.head.append(Object.assign(document.createElement('script'), { src: 'jsQR.js', onload: ok, onerror: no })));
    stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment', width: { ideal: 1280 } } });
    if (!live) return stream.getTracks().forEach(t => t.stop());
    const v = $('#cam'); v.srcObject = stream; await v.play(); say(ELEVE ? 'Place le QR code du professeur dans l’image.' : 'Place le QR code de l’élève dans l’image.');
    const c = document.createElement('canvas'), x = c.getContext('2d', { willReadFrequently: true }); let id = '', parts = [], turn = 0; const seen = new Map();
    while (live) {
      await new Promise(r => setTimeout(r, 60));
      if (!live || !v.videoWidth) continue;
      // Une image entière, puis le centre agrandi, puis une image réduite : un code dense passe mieux à l'une ou à l'autre.
      const V = v.videoWidth, Hh = v.videoHeight, [zone, wide] = [[1, 1280], [.7, 1100], [1, 800], [.7, 1500]][turn++ % 4], sw = V * zone, sh = Hh * zone;
      c.width = Math.round(Math.min(wide, V * 1.5)); c.height = Math.round(c.width * sh / sw); x.drawImage(v, (V - sw) / 2, (Hh - sh) / 2, sw, sh, 0, 0, c.width, c.height);
      const code = jsQR(x.getImageData(0, 0, c.width, c.height).data, c.width, c.height, { inversionAttempts: 'dontInvert' });
      if (ELEVE) { if (!code?.data) continue; const t = /#[mzc]=[A-Za-z0-9_-]+$/.exec(code.data); if (t) { dlg.close(); history.replaceState(null, '', location.pathname + t[0]); if (await openLink()) { draw(); scrollTo(0, 0); } return; } say('Ce QR code n’est pas une tâche. Demande le bon code à ton professeur.'); continue; }
      const m = code && /^EA1\|([a-f0-9]{16})\|(\d{1,2})\|(\d{1,2})\|([A-Za-z0-9_-]{1,900})$/.exec(code.data);
      if (!m) { if (code?.data) say('Ce QR code n’est pas un travail rendu. L’élève doit toucher « Rendre au professeur ».'); continue; }
      const n = +m[3], old = seen.get(m[1]);
      if (old && old.length === n && old[+m[2]] === m[4]) { say(`✓ Travail de ${old.nom} reçu. Vise l’écran de l’élève suivant, ou touche « Terminer ».`); continue; }
      if (m[1] !== id || parts.length !== n) { id = m[1]; parts = Array(n).fill(''); }
      if (+m[2] >= n) continue;
      parts[+m[2]] = m[4]; const here = parts.filter(Boolean).length; say(`Partie ${here} sur ${n} reçue. Garde l’image stable.`);
      if (here < n) continue;
      const d = await unpack(parts), w = accept(d, d.hasPhoto, true); id = ''; if (!w) continue;
      const copy = [...parts]; copy.nom = w.name + (d.hasPhoto ? ' (sans la photo)' : ''); seen.set(w.id, copy); if (!got.includes(w.id)) got.push(w.id);
      $('#scanList').innerHTML = got.map(k => `<li>✓ ${esc(S.works.find(x => x.id === k).name)}</li>`).join(''); $('#scanEnd').textContent = 'Terminer (' + nb(got.length, 'travail').replace('travails', 'travaux') + ')'; navigator.vibrate?.(80);
    }
  } catch (e) { if (live) say(e?.name === 'NotAllowedError' ? 'Caméra refusée. Autorise-la dans les réglages, ou ' + (ELEVE ? 'utilise l’appareil photo de l’iPad.' : 'demande le fichier à l’élève.') : ELEVE ? 'Lecture impossible ici. Utilise l’appareil photo de l’iPad.' : 'Lecture impossible ici. Demande le fichier à l’élève par AirDrop.'); }
}
async function sendFile(label, data, done) {
  const name = label.replace(/[^\p{L}\p{N} _-]/gu, '') + '.json', blob = new Blob([JSON.stringify(data)], { type: 'application/json' }), file = new File([blob], name, { type: 'application/json' });
  try { if (navigator.canShare?.({ files: [file] })) { await navigator.share({ files: [file] }); return toast(done); } } catch (e) { if (e.name === 'AbortError') return toast('Envoi annulé. Rien n’est perdu.'); }
  const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(blob), download: name }); a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 60000);
  toast('Fichier téléchargé.');
}
function giveBack(w) { w.done = true; save(); const { approvalCode, approvalHash, ...work } = w; return sendFile('EPS-Autrement ' + w.name + ' ' + frDate(w.date).replaceAll('/', '-'), { format: FORMAT, work }, 'Vérifie que ton professeur l’a bien reçu.'); }
function accept(raw, lostPhoto, chain) {
  const w = clean(raw); if (!w) throw Error('invalide');
  const old = S.works.find(x => x.id === w.id), same = old?.done && old.t1 === w.t1;
  if (old?.verdict === 'todo' && w.correctionRev < old.correctionRev) { toast('Ancien travail : l’élève doit scanner le QR de correction.'); return old; }
  if (old) { w.approvalCode = old.approvalCode; w.approvalHash = old.approvalHash; w.valid = old.valid; w.approved = !!(old.approvalCode && old.approvalCode === w.approvalProof); w.correction = old.correction || w.correction; w.correctionRev = Math.max(old.correctionRev, w.correctionRev); } else { w.approvalCode = ''; w.approved = false; }
  if (same && chain) return old;
  if (old?.done && !same && old.verdict === 'ok' && !confirm('Tu as déjà validé ce travail de ' + old.name + '. Le remplacer par la nouvelle version ?')) return chain ? old : null;
  if (old) Object.assign(w, { sid: old.sid, name: old.name, cls: old.cls, forts: old.forts, mot: old.mot, crit: old.crit, verdict: same ? old.verdict : '', suite: w.suite || old.suite, suiteMot: w.suiteMot || old.suiteMot });
  else { w.forts = []; w.mot = ''; if (classe && !classe.students.some(s => s.id === w.sid)) w.sid = ''; }
  w.done = true; w.step = 3;
  if (old) S.works[S.works.indexOf(old)] = w; else S.works.unshift(w);
  report(w); save(); if (chain) return w;
  go({ page: 'work', id: w.id });
  toast(lostPhoto ? 'Travail de ' + w.name + ' reçu, sans la photo.' : 'Travail de ' + w.name + ' reçu.');
}
async function receive(file) {
  try {
    if (file.size > 1e6) throw 0;
    const d = JSON.parse(await file.text());
    if (d?.format === LIBFORMAT) { const n = mine().length; mergeLib(d.missions); saveLib(); go({ page: 'lib' }); return toast(mine().length - n + ' tâche(s) ajoutée(s).'); }
    if (d?.format !== FORMAT) throw 0;
    accept(d.work);
  } catch { toast('Ce fichier ne vient pas d’EPS Autrement.'); }
}
async function takePhoto(file) {
  const w = cur();
  try {
    const img = await createImageBitmap(file, { imageOrientation: 'from-image' }), ratio = Math.min(1.5, Math.max(1 / 3, img.height / img.width)), c = document.createElement('canvas');
    let W = 800, q = .62, src;
    do { c.width = W; c.height = Math.round(W * ratio); const k = Math.max(c.width / img.width, c.height / img.height); c.getContext('2d').drawImage(img, (c.width - img.width * k) / 2, (c.height - img.height * k) / 2, img.width * k, img.height * k); src = c.toDataURL('image/jpeg', q); W -= 80; q -= .05; } while (src.length > 90000 && W > 400);
    if (!S.works.includes(w)) return;
    const h = Math.round(600 * ratio), old = w.photo?.h || 350;
    w.items.forEach(i => { i.y = i.y * h / old; if (i.y2 !== undefined) i.y2 = i.y2 * h / old; });
    w.photo = { src, h }; undo = []; save(); repaint('plan');
  } catch { toast('Photo illisible. Essaie une autre image.'); }
}

/* ---------- Navigation et actions ---------- */
function draw() { if (ELEVE && !(view.page === 'work' && cur())) { solo = null; view = { page: 'eleve' }; return eleve(); } document.body.classList.toggle('show', showing); view.page === 'work' && cur() ? work() : view.page === 'assign' ? assign() : view.page === 'order' ? order() : view.page === 'lib' ? lib() : view.page === 'edit' ? edit() : (view = { page: 'prof' }, prof()); if (view.page === 'work' && cur() && !showing) { const w = cur(); if ((!w.done || solo) && !w.opts.length) { if (w.correction) main.insertAdjacentHTML('afterbegin', `<p class="box press noshow"><b>À compléter — demande du professeur :</b> ${esc(w.correction)}</p>`); if (w.step === 0 && !w.done) main.querySelector('.end')?.insertAdjacentHTML('beforebegin', approvalPanel(w)); if (ELEVE && w.step === 3) main.querySelector('.end')?.insertAdjacentHTML('beforebegin', '<div class="row noshow"><button data-home>Mes tâches / Scanner une correction</button></div>'); } } if (showing) main.insertAdjacentHTML('beforeend', '<div class="row end"><span></span><button class="go" data-hide>Fermer la présentation</button></div>'); }
function go(v) { if (v.page === 'assign' && S.fam === 'reporter') S.fam = 'observer'; if (v.page === 'edit') v.first = JSON.stringify(v.draft); $('#toast').hidden = true; view = v; sel = -1; undo = []; showing = false; if (ELEVE) { solo = v.page === 'work' ? v.id : null; if (!solo && location.hash) history.replaceState(null, '', location.pathname); } draw(); scrollTo(0, 0); }
function setStep(w, i) { $('#toast').hidden = true; w.step = i; sel = -1; undo = []; save(); draw(); scrollTo(0, 0); }
/* Le message reste affiché au-dessus du bouton, et la première case vide est mise en évidence. */
function missing(t) {
  main.querySelector('#why')?.remove(); main.querySelector('.end').insertAdjacentHTML('beforebegin', `<p class="box safe" id="why" role="alert"><b>Il manque quelque chose.</b> ${esc(t)}</p>`);
  const e = [...main.querySelectorAll('.duo input[type=text], .duo textarea')].find(x => !x.value.trim() && x.offsetParent && x.id !== 'question' && !('n' in x.dataset)); if (e && !/dessin|observation|conseil|match|score|coup/i.test(t)) { e.classList.add('empty'); e.scrollIntoView({ block: 'center' }); e.focus({ preventScroll: true }); }
}
function advance(w, to) {
  const m = mission(w);
  if (to > 0 && !w.done && needsApproval(w) && !w.approved) { if (w.step !== 0) setStep(w, 0); toast('Obtiens le code du professeur avant de commencer.'); return false; }
  if (m.tenir) {
    const why = to > 0 && roleReady(w, to); if (why) { if (w.step !== why[1]) setStep(w, why[1]); toast(why[0]); return false; }
    if (m.tenir === 'poule' && to > 1 && incompletePoule(w.jeu) && !w.jeu.partial) { if (!confirm(`Il reste ${totalMatches(w.jeu) - played(w.jeu)} match(s) sans résultat. Interrompre le tournoi et garder un classement provisoire ?`)) { toast('Le tournoi reste en cours.'); return false; } w.jeu.partial = true; save(); }
    return true;
  }
  if (live(w)) {
    const why = to > 0 && !filled(w) ? [MISSING(w), 0] : to > 1 && used(w).length < mission(w).suivi.min ? ['Il te manque des observations : ' + used(w).length + ' sur ' + mission(w).suivi.min + '.', 1] : to > 2 && !w.change.trim() ? ['Propose quelque chose : c’est ta tâche.', 2] : null;
    if (why) { if (w.step !== why[1]) setStep(w, why[1]); toast(why[0]); }
    return !why;
  }
  if (to > 0 && !filled(w)) { if (w.step !== 0) setStep(w, 0); toast(MISSING(w)); return false; }
  if (to > 1 && w.noTry && !m.pari && !w.noTryReason.trim()) { if (w.step !== 1) setStep(w, 1); toast('Explique pourquoi l’application n’était pas possible.'); return false; }
  if (to > 1 && (!w.noTry || m.pari)) {
    const why = mission(w).pari && [1, 2, 3].some(i => !w.f['r' + i].trim()) ? 'Note la réalité pour tes trois hypothèses.' : m.verif && !w.accord ? 'Fais d’abord la vérification, puis coche la case.' : !w.who.length ? 'Indique avec qui, ou coche « Pas d’application possible ».' : w.mid === 'esc-avantapres' && !w.plus.trim() ? 'Note le changement observé lors du deuxième passage, même si rien n’a changé.' : !(w.plus.trim() || w.moins.trim()) ? 'Note ce que l’essai t’a appris.' : '';
    if (why) { if (w.step !== 1) setStep(w, 1); toast(why); return false; }
  }
  if (to > 2 && !w.change.trim()) { if (w.step !== 2) setStep(w, 2); toast('Écris ce que tu ajustes, ou ce que tu gardes et pourquoi.'); return false; }
  return true;
}
function blank(mid, sport, def) {
  const m = def ? expand(def) : MISSIONS.get(mid), v = m?.suivi, g = v?.groupes && classe?.groups?.length ? classe.groups.slice(0, 14).map(x => x.name) : null;
  return { cards: Array.from({ length: m?.cartes?.depart || 0 }, () => ({ m: 2 })), rows: v ? (g || Array.from({ length: v.depart }, (_, i) => v.groupes ? 'Groupe ' + (i + 1) : '')).map(n => ({ n, s: -1 })) : [], f: m?.journal ? { sport: ACTIVITES[sport]?.nom } : {} };
}
function start(who, mid, more = {}) {
  const def = mine().find(d => d.id === mid);
  const w = clean({ id: uid(), sid: who.sid, name: who.name, cls: who.cls, mid, date: classe?.date || today(), adapt: who.adapt, sport: S.act, valid: who.valid ?? def?.verif ?? false, ...(def ? { def } : {}), ...blank(mid, S.act, def), ...more });
  if (who.old) S.works = S.works.filter(x => x.id !== who.old);
  S.works.unshift(w); save(); view = { page: 'prof' }; draw(); scrollTo(0, 0);
  qr(w);
}
const LIBFORMAT = 'eps-autrement-missions-1';
const draftOf = d => ({ id: 'moi-' + uid(), t: 0, titre: '', role: '', cadeau: '', apprend: '', brief: [], questions: [], essai: '', outils: ['textes'], sport: 'tous', verif: false, ...(d ? structuredClone(d) : {}) });
document.addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return; const d = b.dataset, w = cur();
  const has = k => k in d;
  if (has('close')) return dlg.close();
  if (has('approvalShow')) return showApproval(S.works.find(x => x.id === d.approvalShow));
  if (has('approvalCheck') && w) return checkApproval(w);
  if (has('correctionQr')) return correctionDialog(S.works.find(x => x.id === d.correctionQr));
  if (has('correctionConfirm')) return correctionQR(S.works.find(x => x.id === d.correctionConfirm), $('#correctionText').value);
  if (has('correctionClose')) { dlg.close(); return go({ page: 'prof' }); }
  if (has('correctionHere') && !ELEVE) { const x = S.works.find(y => y.id === d.correctionHere); if (!x) return; x.done = false; x.verdict = ''; x.step = mission(x).pari ? 1 : 0; x.t1 = 0; save(); dlg.close(); return go({ page: 'work', id: x.id }); }
  if (has('qr')) return qr(S.works.find(x => x.id === d.qr));
  if (has('copy')) return navigator.clipboard.writeText(lastLink).then(() => { b.textContent = 'Lien copié ✓'; }, () => { b.textContent = 'Copie refusée'; });
  if (has('open')) { if (dlg.open) dlg.close(); return go({ page: 'work', id: d.open }); }
  if (has('change')) { const x = S.works.find(y => y.id === d.change); if (dlg.open) dlg.close(); S.act = terrain(x); sure = true; return go({ page: 'assign', who: { sid: x.sid, name: x.name, cls: x.cls, adapt: [...x.adapt], valid: x.valid, old: x.id } }); }
  if (has('home')) return go({ page: 'prof' });
  if (has('scan')) return scan();
  if (has('lib')) return mine().length ? go({ page: 'lib' }) : go({ page: 'edit', from: { page: 'prof' }, draft: draftOf() });
  if (has('edit')) return go({ page: 'edit', from: view.page === 'assign' ? { page: 'assign', who: view.who } : { page: 'lib' }, draft: draftOf(mine().find(x => x.id === d.edit)) });
  if (has('dropm')) { const x = mine().find(y => y.id === d.dropm); if (confirm('Supprimer la tâche « ' + x.titre + ' » ? Les travaux déjà faits sont gardés.')) { S.custom[S.custom.indexOf(x)] = { id: x.id, t: Date.now(), del: true }; saveLib(); draw(); } return; }
  if (has('share')) return sendFile('EPS-Autrement mes taches', { format: LIBFORMAT, missions: mine() }, 'Fichier prêt.');
  if (view.page === 'edit') {
    const x = view.draft;
    if (has('etool')) { x.outils = x.outils.includes(d.etool) ? x.outils.filter(o => o !== d.etool) : [...x.outils, d.etool]; edit(); return main.querySelector(`[data-etool=${d.etool}]`).focus({ preventScroll: true }); }
    if (has('esport')) { x.sport = d.esport; edit(); return main.querySelector(`[data-esport=${d.esport}]`).focus({ preventScroll: true }); }
    if (has('cancelEdit')) return JSON.stringify(x) === view.first || confirm('Quitter sans enregistrer cette tâche ?') ? go(view.from) : undefined;
    if (has('saveMission')) {
      const why = !x.titre.trim() ? ['titre', 'Donne un titre à ta tâche.'] : !x.cadeau.trim() ? ['cadeau', 'Dis à quoi elle sert pour la classe.'] : !x.apprend?.trim() ? ['apprend', 'Dis ce que l’élève va apprendre. Sans cela, c’est une occupation.'] : !x.brief.some(b => b?.trim()) ? ['brief.0', 'Écris au moins une consigne.'] : !x.outils.length ? ['', 'Choisis au moins un outil.'] : x.outils.includes('textes') && !x.questions.some(q => q?.trim()) ? ['questions.0', 'Écris au moins une question.'] : null;
      if (why) { toast(why[1]); if (why[0]) document.getElementById('e-' + why[0]).focus(); return; }
      const clean = cleanDef({ ...x, t: Date.now() }), i = S.custom.findIndex(y => y.id === x.id); if (i < 0) S.custom.unshift(clean); else S.custom[i] = clean;
      const back = view.from.page === 'prof' ? { page: 'lib' } : view.from; if (back.page === 'assign') S.fam = 'perso';
      saveLib(); go(back); return toast('Tâche enregistrée.');
    }
  }
  if (has('cls')) { S.classe = d.cls; const n = $('#nom').value; save(); draw(); $('#nom').value = n; return main.querySelector('[data-cls][aria-pressed=true]').focus(); }
  if (has('new')) { const n = $('#nom').value.trim(); if (!n) { toast('Écris d’abord le prénom.'); return $('#nom').focus(); } return go({ page: 'assign', who: { sid: '', name: n, cls: S.classe, adapt: [] } }); }
  if (has('pick')) { const s = classe.students.find(x => x.id === d.pick); return go({ page: 'assign', who: { sid: s.id, name: s.name, cls: classe.class.name, adapt: [] } }); }
  if (has('act')) { S.act = d.act; sure = true; save(); draw(); return main.querySelector('[data-act][aria-pressed=true]').focus(); }
  if (has('valid')) { view.who.valid = d.valid === '1'; return main.querySelectorAll('[data-valid]').forEach(x => x.setAttribute('aria-pressed', String((x.dataset.valid === '1') === view.who.valid))); }
  if (has('adapt')) { const a = view.who.adapt; view.who.adapt = a.includes(d.adapt) ? a.filter(x => x !== d.adapt) : [...a, d.adapt]; return b.setAttribute('aria-pressed', String(!a.includes(d.adapt))); }
  if (has('fam')) { S.fam = d.fam; save(); draw(); return (main.querySelector('.fams [aria-pressed=true]') || main).focus?.(); }
  if (has('give')) return MISSIONS.get(d.give)?.commande ? go({ page: 'order', who: view.who, mid: d.give, cmd: '', rdv: RDV[0] }) : start(view.who, d.give);
  if (has('free')) { const o = freeOnes().map(m => m.id); return start(view.who, o[0], { opts: o }); }
  if (has('backAssign')) return go({ page: 'assign', who: view.who });
  if (has('cmd') || has('rdv')) { if (has('cmd')) view.cmd = d.cmd; else { view.rdv = d.rdv; view.cmd = $('#cmd').value; } return order(); }
  if (has('send')) { const c = $('#cmd').value.trim(); if (!c) { toast('Dis-lui ce dont tu as besoin.'); return $('#cmd').focus(); } return start(view.who, view.mid, { commande: c, rdv: view.rdv }); }
  if (has('hide')) { showing = false; draw(); return scrollTo(0, 0); }
  if (!w) return;
  if (mission(w).pari && w.step > 0 && ((has('step') && d.step === '0') || (has('prev') && w.step === 1))) return toast('Tes hypothèses sont enregistrées, elles ne changent plus.');
  if (roleClick(w, d, b)) return;
  if (has('step')) { const to = +d.step; if (to <= w.step || advance(w, to)) setStep(w, to); }
  else if (has('next')) { const to = mission(w).tenir && w.step ? 3 : w.step + 1; if (advance(w, to)) setStep(w, to); else missing($('#toast').textContent); }
  else if (has('prev')) setStep(w, mission(w).tenir && w.step === 3 ? 1 : w.step - 1);
  else if (has('show')) { showing = true; draw(); scrollTo(0, 0); }
  else if (has('print')) window.print();
  else if ((has('finish') || has('giveBack')) && !advance(w, 3)) return;
  else if ((has('finish') || has('giveBack')) && mission(w).tenir && !w.change.trim()) { toast('Réponds aussi à la première question du bilan.'); $('#change')?.focus(); return; }
  else if ((has('finish') || has('giveBack')) && !w.appris.trim()) { toast('Dernière étape : écris ce que tu as appris.'); $('#appris').classList.add('empty'); $('#appris').scrollIntoView({ block: 'center' }); $('#appris').focus({ preventScroll: true }); }
  else if (has('finish')) { w.done = true; w.t1 = Date.now(); w.verdict = ''; view.handed = true; report(w); save(); draw(); scrollTo(0, 0); }
  else if (has('control')) { view.handed = false; draw(); scrollTo(0, 0); }
  else if (has('resume')) { w.done = false; view.handed = false; report(w); save(); draw(); scrollTo(0, 0); }
  else if (has('giveBack')) handIn(w);
  else if (has('sendFile')) giveBack(w);
  else if (has('verdict') && d.verdict === 'todo') return correctionDialog(w);
  else if (has('verdict')) { const nx = !w.verdict && others(w)[0]; w.verdict = d.verdict; report(w); save(); go(nx ? { page: 'work', id: nx.id } : { page: 'prof' }); toast(d.verdict === 'ok' ? 'Travail de ' + w.name + ' validé.' : w.name + ' devra compléter son travail.'); }
  else if (has('reopen')) { w.done = false; w.verdict = ''; setStep(w, mission(w).tenir ? 1 : 2); }
  else if (has('del')) { if (confirm('Supprimer définitivement ce travail de ' + w.name + ' ?')) { S.works = S.works.filter(x => x !== w); save(); go({ page: 'prof' }); } }
  else if (has('take')) { Object.assign(w, clean({ ...w, mid: d.take, opts: [], step: 0, ...blank(d.take, w.sport) })); save(); draw(); scrollTo(0, 0); }
  else if (has('crit')) { const [i, k] = d.crit.split(',').map(Number); while (w.crit.length < 3) w.crit.push(-1); w.crit[i] = w.crit[i] === k ? -1 : k; b.parentElement.querySelectorAll('button').forEach((x, n) => x.setAttribute('aria-pressed', String(w.crit[i] === n))); report(w); save(); }
  else if (has('suite')) { w.suite = w.suite === d.suite ? '' : d.suite; const mot = w.suiteMot; if (w.done && !solo) { finished(w); report(w); } else work(); w.suiteMot = mot; save(); main.querySelector(`[data-suite="${d.suite}"]`).focus({ preventScroll: true }); }
  else if (has('rs')) { const [i, k] = d.rs.split(',').map(Number); w.rows[i].s = w.rows[i].s === k ? -1 : k; save(); repaintRows(w, `[data-rs="${d.rs}"]`); }
  else if (has('radd')) { w.rows.push({ n: '', s: -1, t: '' }); save(); repaintRows(w, `#r${mission(w).suivi.anonyme ? 't' : 'n'}${w.rows.length - 1}`); }
  else if (has('rname')) { const e = w.rows.find(x => !x.n.trim() && !x.t.trim()); if (e) e.n = d.rname; else if (w.rows.length < 14) w.rows.push({ n: d.rname, s: -1, t: '' }); save(); repaintRows(w); }
  else if (has('rdel')) { const x = w.rows[+d.rdel]; if ((x.t.trim() || x.s >= 0) && !confirm('Retirer cette ligne ?')) return; w.rows.splice(+d.rdel, 1); save(); repaintRows(w); }
  else if (has('fort')) { const on = w.forts.includes(d.fort); if (!on && w.forts.length === 3) return toast('Trois points forts au maximum.'); w.forts = on ? w.forts.filter(x => x !== d.fort) : [...w.forts, d.fort]; b.setAttribute('aria-pressed', String(!on)); main.querySelector('.fiche').outerHTML = fiche(w); report(w); save(); }
  else if (has('who')) { const on = w.who.includes(d.who); w.who = on ? w.who.filter(x => x !== d.who) : [...w.who, d.who]; b.setAttribute('aria-pressed', String(!on)); save(); }
  else if (has('tool')) { tool = d.tool; sel = -1; repaint('plan'); main.querySelector(`[data-tool=${tool}]`).focus(); }
  else if (has('undo')) { w.items = JSON.parse(undo.pop()); sel = -1; save(); repaint('plan'); }
  else if (has('rm')) { remember(w); w.items.splice(sel, 1); sel = -1; save(); repaint('plan'); }
  else if (has('nophoto')) { const h = w.photo.h; w.photo = null; w.items.forEach(i => { i.y = i.y * 350 / h; if (i.y2 !== undefined) i.y2 = i.y2 * 350 / h; }); undo = []; save(); repaint('plan'); }
  else if (has('out')) { outcome = d.out; repaint('impacts'); main.querySelector(`[data-out=${outcome}]`).focus(); }
  else if (has('unhit')) { w.hits.pop(); save(); repaint('impacts'); }
  else if (has('cadd')) { w.cards.push({ t: '', d: '', m: 2 }); save(); repaint('cartes'); $('#ct' + (w.cards.length - 1)).focus(); }
  else if (has('cdel')) { const c = w.cards[+d.cdel]; if ((c.t || c.d) && !confirm('Retirer « ' + (c.t || c.d) + ' » ?')) return; w.cards.splice(+d.cdel, 1); save(); repaint('cartes'); }
  else if (has('mv')) { const [i, k] = d.mv.split(',').map(Number); [w.cards[i], w.cards[i + k]] = [w.cards[i + k], w.cards[i]]; save(); repaint('cartes'); }
  else if (has('min')) { const [i, k] = d.min.split(',').map(Number); w.cards[i].m = num(w.cards[i].m + k, 1, 15); save(); repaint('cartes'); main.querySelector(`[data-min="${d.min}"]`).focus(); }
});
document.addEventListener('input', e => {
  const t = e.target, d = t.dataset, w = cur();
  if (d.e && view.page === 'edit') { const [k, i] = d.e.split('.'); if (i) view.draft[k][i] = t.value; else view.draft[k] = t.value; return; }
  if (!w) return;
  if (d.k) { d.k.startsWith('f.') ? w.f[d.k.slice(2)] = t.value : w[d.k] = t.value; if (d.k === 'titre') { $('#ficheT').textContent = title(w); main.querySelector('.cues').innerHTML = cues(w); } if (d.k === 'mot' || d.k === 'suiteMot') report(w); }
  else if (d.j) { const j = w.jeu, [k, i] = d.j.split('.'); if (k === 'eq') { j.eq = t.value.split('\n').map(x => x.trim().slice(0, 40)).filter(Boolean).slice(0, 10); j.rot = 0; $('#plan').textContent = planText(j); } else if (i) j[k][i] = t.value; else j[k] = t.value; }
  else if (d.sc) { const [k, i] = d.sc.split(','), j = w.jeu; t.value = t.value.replace(/\D/g, ''); j.sc[k] ||= [null, null]; j.sc[k][i] = t.value === '' ? null : +t.value; j.partial = false; if (j.sc[k][0] === null && j.sc[k][1] === null) delete j.sc[k]; $('#rank').innerHTML = tableUI(j); }
  else if (d.r) { const [i, k] = d.r.split(','); w.rows[i][k] = t.value; $('#radar').innerHTML = readRows(w); }
  else if (d.n) w.items[d.n].t = t.value;
  else if (d.c) { const [i, k] = d.c.split(','); w.cards[i][k] = t.value; }
  else if ('whoText' in d) w.who = t.value.split(/,|;|\bet\b/).map(x => x.trim()).filter(Boolean);
  else return;
  t.classList.remove('empty'); save();
});
document.addEventListener('change', e => {
  const t = e.target, f = t.files?.[0];
  if ('verif' in t.dataset) view.draft.verif = t.checked;
  else if (t.dataset.auto) { const w = cur(); while (w.auto.length < 3) w.auto.push(false); w.auto[+t.dataset.auto] = t.checked; save(); }
  else if (t.dataset.chk) { cur()[t.dataset.chk] = t.checked; if (t.dataset.chk === 'noTry') $('#noTryWhy').hidden = !t.checked; save(); }
  else if (t.id === 'photo' && f) { takePhoto(f); t.value = ''; } else if (t.id === 'recv' && f) { receive(f); t.value = ''; }
});
dlg.addEventListener('click', e => { if (e.target === dlg) dlg.close(); });

/* Dessin au doigt */
const remember = w => { undo.push(JSON.stringify(w.items)); if (undo.length > 40) undo.shift(); };
function point(svg, e) { const r = svg.getBoundingClientRect(), v = svg.viewBox.baseVal; return { x: Math.round(num((e.clientX - r.left) / r.width * v.width, 4, v.width - 4)), y: Math.round(num((e.clientY - r.top) / r.height * v.height, 4, v.height - 4)) }; }
let drag = null;
const redraw = () => { const w = cur(), t = document.createElement('template'); t.innerHTML = drawBoard(w, true); $('#board').innerHTML = t.content.firstChild.innerHTML; };
main.addEventListener('pointerdown', e => {
  const w = cur(); if (!w || !e.isPrimary) return;
  const hits = e.target.closest('#hits');
  if (hits) {
    e.preventDefault(); const p = point(hits, e);
    if (p.x < 304) return toast('Le joueur est à gauche. Pose le point de l’autre côté du filet.');
    if (w.hits.length >= 60) return toast('La carte est pleine.');
    w.hits.push({ ...p, r: outcome }); save(); return repaint('impacts');
  }
  const svg = e.target.closest('#board'); if (!svg) return;
  e.preventDefault(); document.activeElement?.blur?.();
  const p = point(svg, e), it = e.target.closest('.it');
  if (it) { sel = +it.dataset.i; drag = { p, before: JSON.stringify(w.items), o: { ...w.items[sel] } }; }
  else {
    if (w.items.length >= 40) return toast('Le dessin est plein. Supprime un élément.');
    remember(w); const line = ['fleche', 'passe'].includes(tool);
    w.items.push({ k: tool, ...p, ...(line ? { x2: p.x, y2: p.y } : {}), ...(tool === 'num' ? { t: '' } : {}) }); sel = w.items.length - 1; drag = line ? { line } : { p, o: { ...w.items[sel] }, fresh: true };
  }
  svg.setPointerCapture(e.pointerId); redraw();
});
main.addEventListener('pointermove', e => {
  if (!drag) return; const w = cur(), svg = $('#board'); if (!w || !svg) return drag = null;
  const p = point(svg, e), i = w.items[sel];
  if (drag.line) { i.x2 = p.x; i.y2 = p.y; }
  else { const v = svg.viewBox.baseVal, X = [drag.o.x, drag.o.x2 ?? drag.o.x], Y = [drag.o.y, drag.o.y2 ?? drag.o.y], dx = num(p.x - drag.p.x, -Math.min(...X), v.width - Math.max(...X)), dy = num(p.y - drag.p.y, -Math.min(...Y), v.height - Math.max(...Y)); i.x = drag.o.x + dx; i.y = drag.o.y + dy; if (i.x2 !== undefined) { i.x2 = drag.o.x2 + dx; i.y2 = drag.o.y2 + dy; } }
  redraw();
});
const drop = () => {
  if (!drag) return; const w = cur(), i = w?.items[sel];
  if (drag.line && i && Math.hypot(i.x2 - i.x, i.y2 - i.y) < 28) { w.items.pop(); undo.pop(); sel = -1; toast('Glisse ton doigt pour tracer une flèche.'); }
  if (drag.before && drag.before !== JSON.stringify(w.items)) undo.push(drag.before);
  drag = null; save(); repaint('plan');
};
main.addEventListener('pointerup', drop); main.addEventListener('pointercancel', drop);

/* ---------- Démarrage ---------- */
async function openLink() {
  const kind = location.hash.slice(0, 3); if (inCarnet) return false; if (kind === '#c=') return openCorrection(); if (!['#m=', '#z='].includes(kind)) return false;
  try {
    const [id, mid, name, cls, date, adapt, sport, commande, rdv, opts, rows, def, valid, approvalHash] = JSON.parse(kind === '#m=' ? unb64(location.hash.slice(3)) : new TextDecoder().decode(await squeeze(unb64raw(location.hash.slice(3)), DecompressionStream)));
    let w = S.works.find(x => x.id === id);
    if (w && ELEVE) { w.name = str(name, 40) || w.name; if (/^[a-f0-9]{64}$/.test(approvalHash) && w.approvalHash !== approvalHash) { w.approvalHash = approvalHash; w.approved = false; w.approvalProof = ''; } w.valid = valid === true; }
    if (!w) { w = clean({ id, mid, name, cls, date, adapt, sport, commande, rdv, opts, valid, approvalHash, ...(def ? { def } : {}), ...blank(mid, sport, def ? cleanDef(def) : null), ...(rows?.length ? { rows: rows.map(n => ({ n, s: -1 })) } : {}) }); if (!w) throw 0; S.works.unshift(w); }
    solo = w.id; view = { page: 'work', id: w.id }; save(); return true;
  } catch { net('Ce lien de tâche est incomplet. Scanne à nouveau le QR code.', true); return false; }
}
addEventListener('hashchange', () => location.reload());
addEventListener('pagehide', () => { if (timer) persist().catch(() => {}); });
if (inCarnet) {
  net('Connexion au carnet…'); hero('EPS Autrement', 'Je récupère ta classe.', S.act);
  Carnet.onStatus(s => net(s.error ? s.text + '. ' + s.error.message : s.text, !!s.error));
  Carnet.onClose(() => persist());
  Carnet.start(c => {
    load(c.state); classe = c; readLib(); saveLib();
    const a = SPORTS.find(k => String(c.activity || '').toLowerCase().includes(ACTIVITES[k].nom.toLowerCase())); if (a) { S.act = a; sure = true; }
    net(`Connecté au carnet · ${c.class.name} · ${frDate(c.date)}`); draw();
    // Travaux du jour déjà terminés : leur bilan rejoint la fiche si le carnet ne l'avait pas encore.
    S.works.filter(w => w.done && w.date === c.date).forEach(report);
  }).catch(e => { net('Le carnet ne répond pas. Ferme puis rouvre l’application. ' + e.message, true); main.innerHTML = ''; });
} else {
  try { load(JSON.parse(localStorage.getItem(KEY))); } catch { }
  if (ELEVE) { const old = Date.now() - 14 * 864e5; S.works = S.works.filter(w => w.done ? w.date === today() : Date.parse(w.date) > old); save(); } else readLib();
  draw(); openLink().then(ok => ok && draw());
  if ('serviceWorker' in navigator && location.protocol === 'https:') addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));
}
})();
