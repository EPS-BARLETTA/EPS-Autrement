'use strict';
/* Calculs d'une poule : chacun rencontre tous les autres une fois. Aucun affichage ici. */
const Poule = (() => {
  /* Méthode du cercle, puis découpage selon le nombre de terrains. */
  function circle(n, courts) {
    const ids = Array.from({ length: n + n % 2 }, (_, i) => i < n ? i : -1), out = [];
    for (let r = 0; r < ids.length - 1; r++) {
      const pairs = []; for (let i = 0; i < ids.length / 2; i++) { const a = ids[i], b = ids[ids.length - 1 - i]; if (a >= 0 && b >= 0) pairs.push([Math.min(a, b), Math.max(a, b)]); }
      for (let i = 0; i < pairs.length; i += courts) out.push(pairs.slice(i, i + courts));
      ids.splice(1, 0, ids.pop());
    }
    return out;
  }
  /* Remplit chaque rotation avec ceux qui ont le moins joué et attendu le plus longtemps. */
  function greedy(n, courts) {
    let left = circle(n, courts).flat(); const played = Array(n).fill(0), last = Array(n).fill(-1), out = [];
    while (left.length) {
      const busy = new Set(), rot = [], r = out.length, cost = ([a, b]) => (played[a] + played[b]) * 10 + last[a] + last[b];
      for (const p of [...left].sort((x, y) => cost(x) - cost(y))) { if (rot.length === courts) break; if (busy.has(p[0]) || busy.has(p[1])) continue; busy.add(p[0]).add(p[1]); rot.push(p); }
      rot.flat().forEach(i => { played[i]++; last[i] = r; }); left = left.filter(p => !rot.includes(p)); out.push(rot);
    }
    return out;
  }
  function rotations(n, courts) { if (n < 2) return []; const a = circle(n, courts), b = greedy(n, courts); return b.length <= a.length ? b : a; }
  /* Victoire 3 points, nul 2, défaite 1, puis différence, puis points marqués. */
  function table(names, scores) {
    const t = names.map((name, i) => ({ i, name, j: 0, v: 0, pts: 0, diff: 0, pour: 0 }));
    for (const [k, s] of Object.entries(scores)) {
      if (s[0] === null || s[1] === null) continue; const [a, b] = k.split('-').map(Number); if (!t[a] || !t[b]) continue;
      for (const [x, me, him] of [[t[a], s[0], s[1]], [t[b], s[1], s[0]]]) { x.j++; x.pour += me; x.diff += me - him; if (me > him) x.v++; x.pts += me > him ? 3 : me === him ? 2 : 1; }
    }
    return t.sort((x, y) => y.pts - x.pts || y.diff - x.diff || y.pour - x.pour || x.i - y.i);
  }
  return { rotations, table };
})();
if (typeof module !== 'undefined') module.exports = Poule;
