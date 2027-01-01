// Lists every spoken line in story.ts as {id, who, text}, most important first.
import { build } from 'esbuild';
import { writeFileSync } from 'fs';
await build({ entryPoints: ['src/game/story.ts'], bundle: true, format: 'esm', outfile: '/tmp/story.mjs', logLevel: 'error' });
const S = await import('/tmp/story.mjs');
export const hash = (s) => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return (h >>> 0).toString(36); };
const out = new Map(), late = [];
const add = (who, text, low) => { if (!text || text.startsWith('(')) return; const id = hash(who + '|' + text); if (low) late.push({ id, who, text }); else if (!out.has(id)) out.set(id, { id, who, text }); };
const beats = (b, fall) => { let last = fall; for (const x of b) { if (x.pick) for (const c of x.pick) { add('veer', c.text, true); if (c.reply) add(c.by ?? last, c.reply); } else { if (x.who !== 'veer') last = x.who; add(x.who, x.text); } } };
beats(S.PROLOGUE, 'rohan');
for (const c of Object.values(S.CHAPTERS)) { beats(c.intro, c.who); beats(c.mid ?? [], c.who); beats(c.outro, c.who); }
for (const l of Object.values(S.CHATTER)) for (const [w, t] of l) add(w, t);
for (const [id, d] of Object.entries(S.DEBUT)) { beats(d.intro, id); beats(d.outro, id); }
beats(S.ROOF, 'aaji');
for (const [w, l] of Object.entries(S.SMALLTALK)) l.forEach((t) => add(w, t));
for (const p of Object.values(S.PEOPLE)) { add(p.id, p.shut); p.idle.forEach((t) => add(p.id, t)); }
for (const p of Object.values(S.PEOPLE)) for (const e of p.eps) { beats(e.beats, p.id); (e.lines ?? []).forEach(([w, t]) => add(w, t)); }
for (const [id, g] of Object.entries(S.GLOW_SAYS)) [g.yes, g.unsure, g.wait, g.push, ...g.after].forEach((t) => add(id, t));
for (const p of Object.values(S.PEOPLE)) { beats(p.ask, p.id); [p.yes, p.no, p.taken, p.goodbye, p.gift].forEach((t) => add(p.id, t)); p.flirts.forEach((f) => { add(p.id, f.reply); add('veer', f.text, true); }); }
for (const [id, l] of Object.entries(S.LAST_WORDS)) { add(id, l.close); add(id, l.far); }
for (const l of S.LOCALS) { l.lines.forEach(([, t]) => add(l.id, t)); if (l.favour) { add(l.id, l.favour.ask); add(l.id, l.favour.done); } }
for (const s of S.STREET) { s.m.forEach((t) => add('manm', t)); s.f.forEach((t) => add('manf', t)); }
for (const r of S.RIDERS) [...r.lines, r.good, r.bad].forEach((t) => add(r.fem ? 'riderf' : 'riderm', t));
for (const l of late) if (!out.has(l.id)) out.set(l.id, l);
writeFileSync('/tmp/tts/lines.json', JSON.stringify([...out.values()]));
console.log(out.size, 'lines', [...out.values()].reduce((a, l) => a + l.text.length, 0), 'chars; choices', late.length);
