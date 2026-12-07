/* jay. — © 2026 Jay — source viewable, not reusable by others (LICENSE)
   Sprint: 100 m in the browser. Alternate the triggers to stride, set your lean with the left
   stick, dip at the line. Training drills grade your starts, rhythm and lean, and your best grade
   in each builds your athlete, so getting better means training well, not training a lot.
   The other lanes are seeded dummies (see sim.js). CPU vs CPU fills all eight lanes with them and
   runs race after race on its own, with new seeds each time. The 9.6s is different: five real runs
   replayed as ghosts, led by Bolt's 9.58. */

import { Input } from '../shared/input.js';
import { loadSettings, palette, reducedMotion } from '../shared/settings.js';
import * as look from '../shared/look.js';
import { dummyLabel } from '../shared/seed.js';
import { Runner, CpuRunner, GhostRunner, rollDummy, athlete, idealLean, LEVELS, DIST } from './sim.js?v=2';

const SAVE = 'jay.sprint.v1';
const DRILLS = [
  { id: 'blocks', name: 'Starts', blurb: 'Five gun starts. Graded on reaction and your first strides.', dist: 10, reps: 5 },
  { id: 'cadence', name: 'Rhythm', blurb: 'Sixty metres. Graded on stride rhythm and full trigger pulls.', dist: 60, reps: 1 },
  { id: 'lean', name: 'Lean', blurb: 'Forty metres of drive phase. Graded on holding the right lean.', dist: 40, reps: 1 }
];

const input = new Input({
  LT: ['KeyF'], RT: ['KeyJ'], A: ['Space', 'Enter'], B: ['Escape', 'Backspace'], START: ['KeyP'],
  UP: ['KeyW', 'ArrowUp'], DOWN: ['KeyS', 'ArrowDown'], LEFT: ['ArrowLeft', 'KeyA'], RIGHT: ['ArrowRight', 'KeyD']
});

/* ---------------- save data (this browser only) ---------------- */
function load() {
  let d = {}; try { d = JSON.parse(localStorage.getItem(SAVE)) || {}; } catch (e) {}
  return { best: { blocks: 0, cadence: 0, lean: 0, ...(d.best || {}) }, pb: { ...(d.pb || {}) } };
}
const data = load();
const persist = () => { try { localStorage.setItem(SAVE, JSON.stringify(data)); } catch (e) {} };
// a drill score of 0.4 builds nothing, 0.95 builds everything
const gradeToStat = (s) => Math.max(0, Math.min(1, (s - 0.4) / 0.55));
const stats = () => ({ blocks: gradeToStat(data.best.blocks), cadence: gradeToStat(data.best.cadence), lean: gradeToStat(data.best.lean) });
const letter = (s) => (s >= 0.93 ? 'S' : s >= 0.85 ? 'A' : s >= 0.74 ? 'B' : s >= 0.6 ? 'C' : s > 0 ? 'D' : '–');

/* ---------------- sound: tiny synth, no files ---------------- */
let ac = null;
function audio() {
  if (!ac) { try { ac = new AudioContext(); } catch (e) { return null; } }
  if (ac.state === 'suspended') ac.resume();
  return ac;
}
function beep(freq, len = 0.08, type = 'square', vol = 0.25) {
  const a = audio(); const v = loadSettings().volume * vol; if (!a || v <= 0) return;
  const o = a.createOscillator(), g = a.createGain();
  o.type = type; o.frequency.value = freq; g.gain.setValueAtTime(v, a.currentTime);
  g.gain.exponentialRampToValueAtTime(0.0001, a.currentTime + len);
  o.connect(g).connect(a.destination); o.start(); o.stop(a.currentTime + len);
}
function gun() {
  const a = audio(); const v = loadSettings().volume * 0.6; if (!a || v <= 0) return;
  const n = a.sampleRate * 0.25, buf = a.createBuffer(1, n, a.sampleRate), ch = buf.getChannelData(0);
  for (let i = 0; i < n; i++) ch[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 3);
  const s = a.createBufferSource(), g = a.createGain(); s.buffer = buf; g.gain.value = v;
  s.connect(g).connect(a.destination); s.start();
}

/* ---------------- screens (DOM overlay, driven by controller or keyboard) ---------------- */
const $ = (sel) => document.querySelector(sel);
const overlay = $('#overlay');
let menuItems = [], menuIndex = 0;
const backLink = document.querySelector('.back');
function show(html, focusFirst = true) {
  overlay.innerHTML = `<div class="panel">${html}</div>`; overlay.hidden = false; if (backLink) backLink.hidden = false;
  menuItems = [...overlay.querySelectorAll('button')];
  menuIndex = 0;
  if (focusFirst && menuItems[0]) menuItems[0].focus();
  menuItems.forEach((b, i) => b.addEventListener('focus', () => { menuIndex = i; }));
}
function hide() { overlay.hidden = true; overlay.innerHTML = ''; menuItems = []; if (backLink) backLink.hidden = true; }
overlay.addEventListener('click', (e) => { const b = e.target.closest('button[data-go]'); if (b) go(b.dataset.go, b.dataset.arg); });

function statBars() {
  const s = stats();
  const row = (k, name) => `<li><span>${name}</span><span class="bar"><i style="width:${Math.round(s[k] * 100)}%"></i></span><b>${letter(data.best[k])}</b></li>`;
  return `<ul class="stats">${row('blocks', 'Starts')}${row('cadence', 'Top speed')}${row('lean', 'Drive')}</ul>`;
}

function mainMenu() {
  mode = 'menu';
  const lv = LEVELS.map((l) => `<button class="btn" data-go="race" data-arg="${l.id}">${l.name}${data.pb[l.id] ? ` <small>PB ${data.pb[l.id].toFixed(2)}</small>` : ''}</button>`).join('');
  show(`<p class="label">Game file / Track / 100 m</p><h1 class="title">Sprint</h1>
    <div class="menu">${lv}<button class="btn" data-go="watch">CPU vs CPU</button><button class="btn" data-go="train">Training</button><button class="btn" data-go="controls">Controls</button></div>
    <h2 class="label">Your athlete</h2>${statBars()}
    <p class="hint">Train to fill the bars. Only your best grade in each drill counts, so there is nothing to grind.</p>`);
}
function watchMenu() {
  mode = 'menu';
  const lv = LEVELS.map((l) => `<button class="btn" data-go="watchgo" data-arg="${l.id}">${l.name}</button>`).join('');
  show(`<p class="label">CPU vs CPU</p><h1 class="title">Watch</h1>
    <div class="menu">${lv}<button class="btn" data-go="menu">Back</button></div>
    <p class="hint">Eight seeded dummies, Dummy A to Dummy H, race on their own. Each one is rolled from a new seed every race. The 9.6s replays the five fastest legal 100 m runs ever. Options / P pauses.</p>`);
}
function trainMenu() {
  mode = 'menu';
  const b = DRILLS.map((d) => `<button class="btn" data-go="drill" data-arg="${d.id}">${d.name} <small>best ${letter(data.best[d.id])}${data.best[d.id] ? ' · ' + Math.round(data.best[d.id] * 100) : ''}</small></button>`).join('');
  show(`<p class="label">Training</p><h1 class="title">Drills</h1>
    <div class="menu">${b}<button class="btn" data-go="menu">Back</button></div>
    <ul class="blurbs">${DRILLS.map((d) => `<li><b>${d.name}:</b> ${d.blurb}</li>`).join('')}</ul>`);
}
function controls() {
  mode = 'menu';
  show(`<p class="label">Controls</p><h1 class="title">How to run</h1>
    <table class="keys"><thead><tr><th></th><th>Controller</th><th>Keyboard</th></tr></thead><tbody>
    <tr><td>Stride</td><td>L2 and R2, one after the other</td><td>F and J, one after the other</td></tr>
    <tr><td>Lean</td><td>Left stick up to lean forward</td><td>W forward, S back</td></tr>
    <tr><td>Dip at the line</td><td>Cross / A</td><td>Space</td></tr>
    <tr><td>Pause</td><td>Options / Start</td><td>P or Esc</td></tr></tbody></table>
    <ul class="blurbs">
      <li>Strides have a rhythm. It starts long out of the blocks and gets quicker as you speed up. Mashing is off rhythm and gets you nowhere.</li>
      <li>Pull the triggers all the way. Half pulls are half strides.</li>
      <li>Lean forward hard out of the blocks and come up gradually. By about 40 m you should be tall.</li>
      <li>Two strides on the same trigger is a stumble.</li>
      <li>Stride before the gun and it's a false start.</li>
      <li>Dip just before the line. Dip early and you lose speed.</li>
    </ul>
    <p class="hint">Stick drifting? Raise the deadzone in the games settings on the <a href="../">games page</a>.</p>
    <div class="menu"><button class="btn" data-go="menu">Back</button></div>`);
}

/* ---------------- race state ---------------- */
let mode = 'menu';          // menu | race | paused | results
let race = null;
let watchT = 0;             // time on the CPU vs CPU results screen before the next race
const canvas = $('#c'), ctx = canvas.getContext('2d');

function newRace(kind, arg) {
  const watch = kind === 'watch';
  const me = watch ? null : new Runner(athlete(stats()));
  const drill = kind === 'drill' ? DRILLS.find((d) => d.id === arg) : null;
  const level = kind === 'race' || watch ? LEVELS.find((l) => l.id === arg) : null;
  const ghosts = level && level.ghosts;
  const times = level && !ghosts ? level.field.slice() : [];
  if (watch && !ghosts) times.push((times[0] + times[times.length - 1]) / 2);   // eight lanes of dummies
  shuffle(times);
  const myLane = watch ? null : 4;
  const lanes = [1, 2, 3, 4, 5, 6, 7, 8].filter((l) => l !== myLane);
  // every computer runner is a fresh seeded dummy; the level only sets its target time.
  // the 9.6s are real runs instead, each in its own lane
  const cpus = ghosts ? ghosts.map((g) => ({ c: new GhostRunner(g), d: { ghost: true, style: g.where, tag: `wind ${g.wind}` }, lane: g.lane, name: g.name })) : times.map((t, i) => {
    const d = rollDummy();
    return { c: new CpuRunner(d, t + d.rand(-0.06, 0.06)), d, lane: lanes[i], name: watch ? `Dummy ${'ABCDEFGH'[i]}` : `Lane ${lanes[i]}` };
  });
  race = {
    kind, watch, drill, level, me, myLane, rep: 0, reps: drill ? drill.reps : 1, repResults: [], cpus,
    phase: 'marks', phaseT: 0, gunAt: 0, t: -10, falseStarts: 0, reaction: null, msg: 'On your marks',
    trig: { L: arm(), R: arm() }, lean: 0.5, lastGrade: null, ticks: []
  };
  startRep();
  mode = 'race'; hide();
}
function startRep() {
  const r = race; r.ticks = []; r.phase = 'marks'; r.phaseT = 0; r.reaction = null;
  if (r.me) r.me.reset();
  r.setFor = 1.2 + rand(0.6, 1.8); r.msg = 'On your marks'; r.t = -10; r.lean = 0.85;
  r.cpus.forEach(({ c }) => c.prepStart());
}
const arm = () => ({ armed: true, pressing: false, start: 0, max: 0 });
// who is in a lane: a dummy by its style and seed, a ghost by the run it is replaying
const label = (x) => (x.d.ghost ? `${x.name.toLowerCase()}: ${x.c.g.time.toFixed(2)}, ${x.d.style.toLowerCase()}` : dummyLabel(x.name.toLowerCase(), x.d));

function go(what, arg) {
  audio();
  if (what === 'menu') mainMenu();
  else if (what === 'train') trainMenu();
  else if (what === 'controls') controls();
  else if (what === 'race') newRace('race', arg);
  else if (what === 'drill') newRace('drill', arg);
  else if (what === 'watch') watchMenu();
  else if (what === 'watchgo') newRace('watch', arg);
  else if (what === 'again') newRace(race.kind, race.drill ? race.drill.id : race.level.id);
  else if (what === 'resume') { mode = 'race'; hide(); }
}

/* trigger handling: a stride fires on a full pull, or 70 ms into a partial one */
function readTrigger(tr, value, now) {
  if (tr.armed && value >= 0.35) { tr.armed = false; tr.pressing = true; tr.start = now; tr.max = value; }
  if (tr.pressing) {
    tr.max = Math.max(tr.max, value);
    if (value >= 0.95 || now - tr.start >= 0.07) { tr.pressing = false; return tr.max; }
  }
  if (!tr.armed && !tr.pressing && value < 0.15) tr.armed = true;
  return null;
}

function update(dt) {
  input.poll();
  // CPU vs CPU: show the result for a few seconds, then the next race with new seeds
  if (mode === 'results' && race && race.watch && (watchT += dt) > 5) return newRace('watch', race.level.id);
  if (mode === 'menu' || mode === 'results' || mode === 'paused') return menuInput();
  if (mode !== 'race') return;
  const r = race, me = r.me;
  if (input.pressed('START') || input.pressed('B')) { pause(); return; }
  r.phaseT += dt;

  // lean: controller sets it directly, keyboard nudges it and it stays (ignored when watching)
  const s = input.state;
  if (me) {
    if (input.lastDevice === 'controller') r.lean += ((0.5 - s.ly * 0.5) - r.lean) * Math.min(1, dt * 14);
    else if (s.ly) r.lean = Math.max(0, Math.min(1, r.lean - s.ly * dt * 1.4));
    me.lean = r.lean;
  }

  if (r.phase === 'marks' && r.phaseT > 1.2) { r.phase = 'set'; r.phaseT = 0; r.msg = 'Set'; beep(440, 0.06, 'sine', 0.15); }
  if (r.phase === 'set' && r.phaseT > r.setFor) { r.phase = 'run'; r.phaseT = 0; r.t = 0; r.msg = ''; gun(); }
  const now = r.phase === 'run' ? r.t : -1;

  const L = me ? readTrigger(r.trig.L, s.lt, performance.now() / 1000) : null;
  const R = me ? readTrigger(r.trig.R, s.rt, performance.now() / 1000) : null;
  for (const [side, depth] of [[-1, L], [1, R]]) {
    if (depth == null) continue;
    if (r.phase === 'marks' || r.phase === 'set') { if (r.phase === 'set') return falseStart(); continue; }
    if (r.phase !== 'run' || me.finish != null) continue;
    if (r.reaction == null) {
      r.reaction = now;
      if (now < 0.1) return falseStart();   // under 0.1 s is a guess, same as the real rule
    }
    const g = me.stride(side, depth, now);
    if (g) { r.ticks.push(g.stumble ? -1 : g.total); if (r.ticks.length > 10) r.ticks.shift(); beep(g.stumble ? 120 : 180 + 140 * (g.total || 0), 0.03, 'triangle', 0.12); }
  }
  if (me && r.phase === 'run' && input.pressed('A')) me.dip(now);

  if (r.phase === 'run') {
    r.t += dt;
    if (me) me.step(dt, r.t);
    r.cpus.forEach(({ c }) => c.step(dt, r.t));
    // a dummy that guessed the gun is caught by the blocks 0.1 s after it: recall the field
    if (r.t >= 0.1) { const fs = r.cpus.find(({ c }) => c.falseStart); if (fs) return cpuFalseStart(fs); }
    const goal = r.drill ? r.drill.dist : DIST;
    const done = r.drill ? me.x >= goal : (!me || me.finish != null) && r.cpus.every(({ c }) => c.finish != null);
    if (r.drill && me.x >= goal && me.finish == null) me.finish = r.t;
    if (done && r.phase === 'run') { r.phase = 'after'; r.phaseT = 0; }
  }
  if (r.phase === 'after') {
    if (me) me.step(dt, r.t + r.phaseT);
    r.cpus.forEach(({ c }) => c.step(dt, r.t + r.phaseT));
    if (r.phaseT > 1.1) finishRep();
  }
}
function falseStart() {
  const r = race; r.falseStarts++; beep(140, 0.25, 'sawtooth', 0.2);
  if (r.drill) { r.repResults.push({ reaction: null, score: 0, note: 'False start' }); r.rep++; return r.rep >= r.reps ? drillDone() : (r.flash = 'False start', startRep()); }
  if (r.falseStarts >= 2) { mode = 'results'; return show(`<p class="label">Disqualified</p><h1 class="title">False start</h1><p class="hint">Two false starts and you're out. Wait for the gun.</p><div class="menu"><button class="btn btn--solid" data-go="again">Run it again</button><button class="btn" data-go="menu">Menu</button></div>`); }
  r.flash = 'False start. One more and you are out.'; startRep();
}
function cpuFalseStart(fs) {
  const r = race; fs.c.warned = true; beep(140, 0.25, 'sawtooth', 0.2);
  r.flash = `False start, ${r.watch ? fs.name : `lane ${fs.lane}`}. Recall.`;
  startRep();
}
function finishRep() {
  const r = race;
  if (!r.drill) return raceDone();
  const me = r.me, gs = me.grades;
  const mean = (arr) => (arr.length ? arr.reduce((a, b) => a + b, 0) / arr.length : 0);
  let score = 0, note = '';
  if (r.drill.id === 'blocks') {
    const react = Math.max(0, Math.min(1, (0.35 - r.reaction) / 0.23));
    score = 0.6 * react + 0.4 * mean(gs.slice(0, 4).map((g) => g.total || 0));
    note = `Reaction ${r.reaction.toFixed(3)} s`;
  } else if (r.drill.id === 'cadence') {
    score = mean(gs.slice(4).map((g) => (g.rhythm || 0) * (0.6 + 0.4 * (g.depth || 0))));
    note = `${gs.length} strides`;
  } else {
    score = mean(gs.map((g) => g.lean || 0));
    note = `${gs.length} strides`;
  }
  r.repResults.push({ reaction: r.reaction, score, note });
  r.rep++;
  if (r.rep < r.reps) { r.flash = `Rep ${r.rep}: ${Math.round(score * 100)}. ${note}`; return startRep(); }
  drillDone();
}
function drillDone() {
  const r = race, id = r.drill.id;
  const score = r.repResults.reduce((a, b) => a + b.score, 0) / r.repResults.length;
  const before = data.best[id], better = score > before;
  if (better) { data.best[id] = score; persist(); }
  mode = 'results';
  const reps = r.reps > 1 ? `<ol class="reps">${r.repResults.map((x) => `<li>${Math.round(x.score * 100)} <small>${x.note}</small></li>`).join('')}</ol>` : '';
  show(`<p class="label">Drill / ${r.drill.name}</p><h1 class="title">${letter(score)} <small>${Math.round(score * 100)}</small></h1>
    ${reps}<p class="hint">${better ? (before ? `New best, up from ${Math.round(before * 100)}.` : 'First grade on the board.') : `Your best is still ${Math.round(before * 100)}.`} ${tip(id, r)}</p>
    ${statBars()}
    <div class="menu"><button class="btn btn--solid" data-go="again">Again</button><button class="btn" data-go="train">Drills</button><button class="btn" data-go="menu">Menu</button></div>`);
}
function tip(id, r) {
  const gs = r.me.grades; if (!gs.length) return '';
  const avg = (k) => gs.reduce((a, g) => a + (g[k] || 0), 0) / gs.length;
  if (id === 'lean') return avg('lean') < 0.7 ? 'Push the stick further forward at the start and ease it back by 40 m.' : '';
  if (avg('depth') < 0.8) return 'Pull the triggers all the way down.';
  if (avg('rhythm') < 0.75) return 'Find the beat. Slower out of the blocks, quicker once you are moving.';
  return '';
}
function watchDone() {
  const r = race; mode = 'results'; watchT = 0;
  const res = r.cpus.slice().sort((a, b) => a.c.finish - b.c.finish);
  const rows = res.map((x, i) => `<tr><td>${i + 1}</td><td>${x.name} <small>lane ${x.lane} · ${x.d.style} · ${x.d.tag}</small></td><td>${x.c.finish.toFixed(2)}</td></tr>`).join('');
  show(`<p class="label">CPU vs CPU / ${r.level.name}</p><h1 class="title">${res[0].name} <small>${res[0].c.finish.toFixed(2)}</small></h1>
    <p class="hint">${r.level.ghosts ? 'Same five runs every time. Again in a few seconds.' : 'Next race in a few seconds, with new seeds.'}</p>
    <table class="board"><tbody>${rows}</tbody></table>
    <div class="menu"><button class="btn btn--solid" data-go="again">Next race</button><button class="btn" data-go="menu">Quit to menu</button></div>`);
}
function raceDone() {
  const r = race, me = r.me;
  if (r.watch) return watchDone();
  const results = [{ who: 'You', lane: r.myLane, time: me.finish, me: true }, ...r.cpus.map(({ c, d, lane, name }) => ({ who: `${d.ghost ? name : `Lane ${lane}`} <small>${d.style} · ${d.tag}</small>`, lane, time: c.finish }))]
    .sort((a, b) => a.time - b.time);
  const place = results.findIndex((x) => x.me) + 1;
  const id = r.level.id, pb = data.pb[id], newPb = !pb || me.finish < pb;
  if (newPb) { data.pb[id] = me.finish; persist(); }
  mode = 'results';
  const rows = results.map((x, i) => `<tr${x.me ? ' class="me"' : ''}><td>${i + 1}</td><td>${x.who}</td><td>${x.time.toFixed(2)}</td></tr>`).join('');
  show(`<p class="label">${r.level.name} / 100 m final</p><h1 class="title">${ordinal(place)} <small>${me.finish.toFixed(2)}</small></h1>
    <p class="hint">Reaction ${r.reaction.toFixed(3)} s · top speed ${me.topV.toFixed(1)} m/s${newPb ? ' · new personal best' : ` · PB ${pb.toFixed(2)}`}</p>
    <table class="board"><tbody>${rows}</tbody></table>
    <div class="menu"><button class="btn btn--solid" data-go="again">Run it again</button><button class="btn" data-go="train">Training</button><button class="btn" data-go="menu">Menu</button></div>`);
}
function pause() {
  mode = 'paused';
  const r = race;
  const field = r.cpus.length ? `<ul class="blurbs">${r.cpus.slice().sort((a, b) => a.lane - b.lane).map((x) => `<li>${label(x)}</li>`).join('')}</ul>` : '';
  show(`<p class="label">${r.watch ? 'Paused / CPU vs CPU' : 'Paused'}</p><div class="menu"><button class="btn btn--solid" data-go="resume">Resume</button><button class="btn" data-go="again">${r.watch ? (r.level.ghosts ? 'Run it back' : 'New seeds') : 'Restart'}</button><button class="btn" data-go="menu">Quit to menu</button></div>${field}`);
}
function menuInput() {
  if (!menuItems.length) return;
  const n = input.nav();
  if (n.y || n.x) { menuIndex = (menuIndex + (n.y || n.x) + menuItems.length) % menuItems.length; menuItems[menuIndex].focus(); }
  // the input layer swallows Space/Enter, so A (or those keys) clicks the focused button here
  if (input.pressed('A')) { const b = menuItems[menuIndex]; b && b.click(); }
  if (input.pressed('B') && mode === 'paused') go('resume');
}

/* ---------------- drawing ---------------- */
let W = 0, H = 0, dpr = 1;
function resize() { ({ W, H, dpr } = look.fit(canvas)); }
look.watch(canvas, resize); resize();

const FG = '#ececec', BG = '#060606', MUTED = 'rgba(236,236,236,.55)', LINE = look.FLOOR.inner, EDGE = look.INK.strong;
const mono = look.mono;
const HUD = look.hud();
let seenRace = null, seenFlash = '', seenFinish = null, seenGun = false;
const flashKey = (r) => (r.flash ? `${r.flash}|${r.rep}|${r.falseStarts}` : '');

/* the track's geometry on this stage: crowd above, eight lanes, the stride panel below */
function layout() {
  const ph = Math.max(60, Math.min(84, H * 0.13)), y0 = H - ph - 10;
  const top = Math.max(54, H * 0.22), bottom = y0 - 16;
  return { top, bottom, laneH: (bottom - top) / 8, y0, ph };
}

function draw(dt) {
  HUD.tick(dt, input);
  const L = layout();
  look.arena(ctx, W, H, { horizon: L.top - 6, dt });
  if (!race || mode === 'menu') { drawIdle(L); board(null); menuBar(); return; }
  const r = race, me = r.me;
  const { top, bottom, laneH } = L;
  let ppm = Math.max(26, Math.min(64, W / 26));                 // pixels per metre
  let camX, lead = null;
  if (me) camX = me.x - (W * 0.3) / ppm;
  else {
    // watching: keep the whole field on screen, zooming out as it spreads
    lead = r.cpus.reduce((a, b) => (b.c.x > a.c.x ? b : a));
    const xs = r.cpus.map(({ c }) => c.x), hi = Math.max(...xs), lo = Math.min(...xs);
    ppm = Math.max(8, Math.min(ppm, (W * 0.7) / (hi - lo + 4)));
    camX = (hi + lo) / 2 - (W * 0.5) / ppm;
  }
  const sx = (x) => (x - camX) * ppm;
  const goal = r.drill ? r.drill.dist : DIST;

  surface(L, sx(me ? me.x : lead.c.x), top + ((me ? r.myLane : lead.lane) - 0.5) * laneH);
  // distance marks every 10 m, start and finish lines
  ctx.font = mono(11, 400); ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
  for (let m = 0; m <= goal; m += 10) {
    const x = sx(m); if (x < -40 || x > W + 40) continue;
    const isEnd = m === 0 || m === goal;
    // the finish line brightens, slowly, as you close on it
    const near = m === goal && (me ? me.finish == null && goal - me.x < 15 : lead.c.finish == null && goal - lead.c.x < 15);
    ctx.globalAlpha = near ? look.pulse(r.t) : 1;
    ctx.strokeStyle = near ? look.FLOOR.hot : isEnd ? look.FLOOR.line : LINE; ctx.lineWidth = isEnd ? 3 : 1;
    ctx.beginPath(); ctx.moveTo(x, top); ctx.lineTo(x, bottom); ctx.stroke();
    ctx.globalAlpha = 1;
    if (isEnd) look.tag(ctx, x, top - 14, m === goal && !r.drill ? 'finish' : `${m} m`, { size: 10, pad: 4 });
    else { ctx.fillStyle = look.FLOOR.mark; ctx.fillText(`${m} m`, x, top - 8); }
  }
  // lane numbers on the left
  ctx.textAlign = 'left'; ctx.font = mono(12, 400);
  for (let i = 0; i < 8; i++) { ctx.fillStyle = i + 1 === r.myLane ? FG : look.FLOOR.mark; ctx.fillText(String(i + 1), 10, top + i * laneH + laneH * 0.6); }

  // runners: the field dark with a light rim, you light. In CPU vs CPU every dummy runs light, lettered
  const clock = r.phase === 'after' ? r.t + r.phaseT : r.t;
  const set = setAmount(r);
  // a name tag sits behind its runner, further back while the runner is folded into the blocks
  const behind = (dist) => Math.max(22, Math.min(laneH * 0.82, 70) * (1.0 - 0.58 * outOfBlocks(dist)));
  for (const { lane } of r.cpus) blocks(sx(0), top + (lane - 0.15) * laneH, laneH);
  if (me) blocks(sx(0), top + (r.myLane - 0.15) * laneH, laneH);
  for (const { c, lane, name } of r.cpus) {
    const x = sx(c.x), y = top + (lane - 0.15) * laneH;
    figure(x, y, laneH, c.ph, c.lean, r.watch ? 0 : 1, false, c.dipping(clock), false, c.x, set);
    const ghost = r.level && r.level.ghosts;
    if (r.watch || ghost) look.tag(ctx, x - behind(c.x), top + (lane - 0.55) * laneH, ghost ? name : name.slice(-1), { size: 10, pad: 4, align: 'right' });
  }
  if (me) {
    const myX = sx(me.x), myY = top + (r.myLane - 0.15) * laneH;
    figure(myX, myY, laneH, me.x * 1.35, r.lean, 0, true, me.dipAt != null && r.t - me.dipAt < 0.45, me.stumble > 0, me.x, set);
    look.tag(ctx, myX - behind(me.x), top + (r.myLane - 0.55) * laneH, 'you', { size: 10, pad: 4, align: 'right' });
  }

  if (me) hud(r, me, L); else watchHud(r, L);
  if (mode !== 'race') menuBar();
}
/* the track: a dark run-off, the lanes on it, and a pool of light where you are */
function surface({ top, bottom, laneH }, x, y) {
  ctx.fillStyle = look.FLOOR.edge; ctx.fillRect(0, top - 6, W, bottom - top + 12);
  ctx.fillStyle = look.FLOOR.base; ctx.fillRect(0, top, W, bottom - top);
  look.spot(ctx, x, y, Math.max(160, W * 0.32), Math.max(40, laneH * 2.6));
  ctx.lineWidth = 1;
  for (let i = 0; i <= 8; i++) {
    const yy = Math.round(top + i * laneH) + 0.5;
    ctx.strokeStyle = i === 0 || i === 8 ? look.FLOOR.line : LINE;
    ctx.beginPath(); ctx.moveTo(0, yy); ctx.lineTo(W, yy); ctx.stroke();
  }
}
/* a runner side-on: thigh and shin, upper arm and forearm, posed from three shapes (on the marks, set,
   sprinting). A pose is a handful of points in units of the runner's height, x forward, y up from the
   track, so two poses blend by sliding each point from one to the other. */
const THIGH = 0.25, SHIN = 0.26, TRUNK = 0.36, UPPER = 0.18, FORE = 0.175, BACK = 0.25;
// where a foot goes over one full cycle (two steps), relative to the hip, in leg lengths
const FOOT = [[0, 0.2, 0], [0.12, -0.1, 0], [0.24, -0.5, 0.07], [0.38, -0.62, 0.4], [0.52, -0.2, 0.55], [0.66, 0.28, 0.46], [0.8, 0.52, 0.25], [0.92, 0.4, 0.07]];
function footAt(u) {
  const n = FOOT.length, at = (i) => { const k = FOOT[(i + n) % n]; return [k[0] + Math.floor(i / n), k[1], k[2]]; };
  let i = 0; while (i < n - 1 && u >= FOOT[i + 1][0]) i++;
  const p0 = at(i - 1), p1 = at(i), p2 = at(i + 1), p3 = at(i + 2), t = (u - p1[0]) / (p2[0] - p1[0]), t2 = t * t, t3 = t2 * t;
  return [1, 2].map((j) => 0.5 * (2 * p1[j] + (p2[j] - p0[j]) * t + (2 * p0[j] - 5 * p1[j] + 4 * p2[j] - p3[j]) * t2 + (3 * p1[j] - p0[j] - 3 * p2[j] + p3[j]) * t3));
}
const polar = (o, a, len) => [o[0] + Math.sin(a) * len, o[1] - Math.cos(a) * len];     // angle 0 points down, forward is positive
// the knee for a hip and a foot: it always bends forward
function knee(hip, foot) {
  const dx = foot[0] - hip[0], dy = hip[1] - foot[1];
  const d = Math.max(0.02, Math.min(THIGH + SHIN - 0.001, Math.hypot(dx, dy)));
  const off = Math.acos(Math.max(-1, Math.min(1, (THIGH * THIGH + d * d - SHIN * SHIN) / (2 * THIGH * d))));
  return polar(hip, Math.atan2(dx, dy) + off, THIGH);
}
function sprintPose(phase, lean, dipping, stumble) {
  const tilt = dipping ? 0.95 : 0.1 + Math.max(0, lean - 0.25) * 1.05 + (stumble ? 0.35 : 0);
  const u = (((phase / (Math.PI * 2)) % 1) + 1) % 1;
  const hip = [0, 0.47 - 0.07 * Math.min(1, tilt) - 0.022 * Math.cos(4 * Math.PI * (u - 0.12))];
  const sh = [hip[0] + Math.sin(tilt) * TRUNK * 0.9, hip[1] + Math.cos(tilt) * TRUNK * 0.9];
  const head = [hip[0] + Math.sin(tilt) * (TRUNK + 0.1) + 0.015, hip[1] + Math.cos(tilt) * (TRUNK + 0.1)];
  const legs = [0, 0.5].map((off) => {
    const v = (u + off) % 1, [fx, fy] = footAt(v), L = THIGH + SHIN;
    const foot = [fx * L - tilt * 0.17, Math.max(0.025, fy * L + 0.025)];
    const toe = v < 0.2 ? 1.5 : v < 0.55 ? 0.35 : v < 0.85 ? 1.35 : 1.1;
    return { knee: knee(hip, foot), foot, toe };
  });
  const arms = [0, 0.5].map((off) => {
    const swing = dipping ? -1 : -Math.cos(2 * Math.PI * (u + off - 0.76));         // opposite the leg on the same side
    const a = swing * 1.05 - tilt * 0.3, elbow = polar(sh, a, UPPER);
    return { elbow, hand: polar(elbow, a + (dipping ? 0.35 : 1.45 + 0.35 * swing), FORE) };
  });
  return { hip, sh, head, legs, arms };
}
function blockPose(set, lean) {
  const mix = (a, b) => [a[0] + (b[0] - a[0]) * set, a[1] + (b[1] - a[1]) * set];
  const l = (lean - 0.5) * 0.1;
  const hip = mix([-0.32, 0.27], [-0.24, 0.46]), sh = mix([0.01, 0.32], [0.09 + l, 0.33 - l * 0.5]);
  const head = mix([0.13, 0.36], [0.22 + l, 0.32 - l * 0.7]);
  const front = [-0.2, 0.05], rear = mix([-0.62, 0.04], [-0.57, 0.08]);
  const legs = [
    { knee: mix([-0.04, 0.17], knee([-0.24, 0.46], front)), foot: front, toe: 1.05 },
    { knee: mix([-0.37, 0.04], knee([-0.24, 0.46], [-0.57, 0.08])), foot: rear, toe: 0.7 }
  ];
  const arms = [0.13, 0.07].map((x) => { const hand = [x, 0.015]; return { elbow: [(sh[0] + hand[0]) / 2 - 0.012, (sh[1] + hand[1]) / 2], hand }; });
  return { hip, sh, head, legs, arms };
}
function blendPose(a, b, k) {
  const p = (u, v) => [u[0] + (v[0] - u[0]) * k, u[1] + (v[1] - u[1]) * k];
  return {
    hip: p(a.hip, b.hip), sh: p(a.sh, b.sh), head: p(a.head, b.head),
    legs: a.legs.map((l, i) => ({ knee: p(l.knee, b.legs[i].knee), foot: p(l.foot, b.legs[i].foot), toe: l.toe + (b.legs[i].toe - l.toe) * k })),
    arms: a.arms.map((m, i) => ({ elbow: p(m.elbow, b.arms[i].elbow), hand: p(m.hand, b.arms[i].hand) }))
  };
}
// how far out of the blocks a runner is, 0 = still in them, 1 = fully sprinting (over the first 1.6 m)
const outOfBlocks = (dist) => { const k = Math.max(0, Math.min(1, dist / 1.6)); return k * k * (3 - 2 * k); };
// 0 = on the marks, 1 = set
const setAmount = (r) => (r.phase === 'marks' ? 0 : r.phase === 'set' ? Math.min(1, r.phaseT / 0.45) ** 0.6 : 1);

// the blocks stay on the start line after the runner leaves them
function blocks(x, footY, laneH) {
  if (x < -W || x > 2 * W) return;
  const h = Math.min(laneH * 0.82, 70), P = (px, py) => [x + (px - BACK) * h, footY - py * h];
  ctx.save(); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  ctx.strokeStyle = look.FLOOR.inner; ctx.lineWidth = Math.max(1.5, h * 0.035);
  ctx.beginPath(); ctx.moveTo(...P(-0.74, 0.008)); ctx.lineTo(...P(-0.14, 0.008)); ctx.stroke();
  ctx.fillStyle = look.FLOOR.mark;
  for (const bx of [-0.2, -0.58]) { ctx.beginPath(); ctx.moveTo(...P(bx - 0.1, 0)); ctx.lineTo(...P(bx - 0.07, 0.12)); ctx.lineTo(...P(bx + 0.05, 0)); ctx.closePath(); ctx.fill(); }
  ctx.restore();
}

function figure(x, footY, laneH, phase, lean, side, isMe, dipping = false, stumble = false, dist = 100, set = 1) {
  if (x < -60 || x > W + 60) return;
  const T = look.team(side);
  const h = Math.min(laneH * 0.82, 70);
  const k = outOfBlocks(dist);
  const run = k > 0 ? sprintPose(phase, lean, dipping, stumble) : null;
  const q = k >= 1 ? run : k <= 0 ? blockPose(set, lean) : blendPose(blockPose(set, lean), run, k);
  const back = BACK * (1 - k);                                                       // folded in behind the line
  const P = (p) => [(p[0] - back) * h, -p[1] * h];
  ctx.save(); ctx.translate(x, footY);
  ctx.fillStyle = 'rgba(0,0,0,.45)'; ctx.beginPath(); ctx.ellipse(-(0.14 + BACK) * h * (1 - k), 0, h * (0.34 + 0.2 * (1 - k)), h * 0.055, 0, 0, Math.PI * 2); ctx.fill();
  if (isMe) look.ring(ctx, -(0.14 + BACK) * h * (1 - k), 0, h * (0.42 + 0.18 * (1 - k)), Math.max(3, h * 0.09));
  // two segments of different weight, with one shared rim so no seam shows at the joint
  const limb = (a, b, c, w1, w2, tone) => {
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    const seg = (u, v, w) => { ctx.lineWidth = w; ctx.beginPath(); ctx.moveTo(...u); ctx.lineTo(...v); ctx.stroke(); };
    if (T.rim) { ctx.strokeStyle = T.rim; seg(a, b, w1 + 2); seg(b, c, w2 + 2); }
    ctx.strokeStyle = tone[1]; seg(a, b, w1); seg(b, c, w2);
  };
  const thighW = Math.max(3, h * 0.12), shinW = Math.max(2.5, h * 0.078), upperW = Math.max(2.5, h * 0.075), foreW = Math.max(2, h * 0.056);
  const bandR = Math.max(1.6, h * 0.038);
  const far = (tone) => [tone[1], tone[2], tone[2]];
  const hip = P(q.hip), sh = P(q.sh);
  const leg = (i, suit) => {
    const l = q.legs[i], kn = P(l.knee), ft = P(l.foot), toe = P(polar(l.foot, l.toe, 0.085));
    limb(hip, kn, ft, thighW, shinW, suit);
    look.strokeLimb(ctx, () => { ctx.moveTo(...ft); ctx.lineTo(...toe); }, Math.max(2, h * 0.055), T, suit);
    look.band(ctx, ft[0] * 0.86 + kn[0] * 0.14, ft[1] * 0.86 + kn[1] * 0.14, bandR, T);
  };
  const arm = (i, skin) => limb(sh, P(q.arms[i].elbow), P(q.arms[i].hand), upperW, foreW, skin);
  // far arm and leg first, then torso, then near side
  arm(1, far(T.skin)); leg(1, far(T.suit));
  const dx = sh[0] - hip[0], dy = sh[1] - hip[1], len = Math.hypot(dx, dy) || 1, nx = -dy / len, ny = dx / len;
  const top = [sh[0] + (dx / len) * h * 0.04, sh[1] + (dy / len) * h * 0.04], wHip = Math.max(2.5, h * 0.07), wTop = Math.max(3, h * 0.095);
  const torso = () => {
    ctx.moveTo(hip[0] - nx * wHip, hip[1] - ny * wHip);
    ctx.quadraticCurveTo((hip[0] + top[0]) / 2 - nx * wHip * 0.75, (hip[1] + top[1]) / 2 - ny * wHip * 0.75, top[0] - nx * wTop, top[1] - ny * wTop);
    ctx.quadraticCurveTo(top[0] + (dx / len) * h * 0.05, top[1] + (dy / len) * h * 0.05, top[0] + nx * wTop, top[1] + ny * wTop);
    ctx.quadraticCurveTo((hip[0] + top[0]) / 2 + nx * wTop * 1.15, (hip[1] + top[1]) / 2 + ny * wTop * 1.15, hip[0] + nx * wHip, hip[1] + ny * wHip);
    ctx.closePath();
  };
  look.fillBody(ctx, torso, T, T.suit, [top[0] - wTop, top[1], hip[0] + wTop, hip[1]]);
  leg(0, T.suit);
  const hd = P(q.head);
  look.strokeLimb(ctx, () => { ctx.moveTo(...sh); ctx.lineTo(...hd); }, foreW, T, T.skin);
  look.ball(ctx, hd[0], hd[1], Math.max(3, h * 0.082), T, T.skin);
  arm(0, T.skin);
  ctx.restore();
}
function place(r) {
  const me = r.me;
  if (me.finish != null) return 1 + r.cpus.filter(({ c }) => c.finish != null && c.finish < me.finish).length;
  return 1 + r.cpus.filter(({ c }) => c.x > me.x).length;
}

/* on your marks / set stay up as the status stamp; a false start or a rep grade is stamped once */
function stamps(r) {
  if (seenRace !== r || (r.phase === 'marks' && r.phaseT < 0.05)) { seenRace = r; seenFinish = null; seenGun = false; }
  HUD.msg(r.phase === 'marks' || r.phase === 'set' ? r.msg : '');
  if (r.flash && flashKey(r) !== seenFlash && (r.phase === 'marks' || r.phase === 'set')) HUD.call(r.flash.startsWith('False') ? 'False start' : r.flash.split('.')[0], r.flash.startsWith('False') ? r.flash.replace(/^False start\.?\s*/, '') : r.flash.split('. ').slice(1).join('. '));
  seenFlash = flashKey(r);
  if (r.flash && r.phase !== 'marks' && r.phase !== 'set') r.flash = '';
  if (r.phase === 'run' && !seenGun) { seenGun = true; look.cheer(0.4); }
}
/* CPU vs CPU: the winner stamped once, and one tag per dummy with its style and seed */
function watchHud(r, L) {
  board(r);
  stamps(r);
  const fin = r.cpus.filter(({ c }) => c.finish != null);
  if (fin.length && seenFinish == null) {
    const w = fin.reduce((a, b) => (b.c.finish < a.c.finish ? b : a));
    seenFinish = w.c.finish; HUD.call(`${w.name} wins`, `${w.c.finish.toFixed(2)} s`, true); look.cheer(0.8);
  }
  const list = r.cpus.slice().sort((a, b) => a.lane - b.lane);
  const cols = Math.max(1, Math.min(4, Math.floor((W - 24) / 270))), rows = Math.ceil(list.length / cols), lh = Math.min(20, L.ph / rows);
  list.forEach((x, i) => look.tag(ctx, 16 + Math.floor(i / rows) * 270, L.y0 + lh * 0.5 + (i % rows) * lh, label(x), { size: 9, pad: 4, align: 'left' }));
  const pad = input.lastDevice === 'controller';
  HUD.bar('watching', [{ k: pad ? 'options' : 'P / esc', t: 'pause', open: true }], `cpu vs cpu · ${r.level.name}. the next race starts by itself`);
}
/* ---------------- HUD: the scoreboard, calls and button bar live on the page, around the stage ---------------- */
function board(r) {
  if (!r) { HUD.board({ a: { name: 'you', sub: look.bandWord(0), score: '0.0' }, b: { name: 'field', sub: look.bandWord(1), score: '0.0' }, clock: '0.00' }); return; }
  const live = r.phase !== 'marks' && r.phase !== 'set';
  if (!r.me) {
    // CPU vs CPU: the leader against the runner-up, speed in the boxes
    const [a, b] = r.cpus.slice().sort((p, q) => q.c.x - p.c.x);
    const done = r.cpus.map(({ c }) => c.finish).filter((f) => f != null);
    const t = r.phase === 'run' || r.phase === 'after' ? (done.length ? Math.min(...done) : r.t) : 0;
    HUD.board({
      a: { name: a.name.toLowerCase(), sub: `lane ${a.lane} · m/s`, score: a.c.v.toFixed(1), has: live },
      b: { name: b.name.toLowerCase(), sub: `lane ${b.lane} · m/s`, score: b.c.v.toFixed(1) },
      clock: t.toFixed(2)
    });
    return;
  }
  const me = r.me, t = r.phase === 'run' || r.phase === 'after' ? (me.finish ?? r.t) : 0;
  const togo = Math.max(0, (r.drill ? r.drill.dist : DIST) - me.x).toFixed(0);
  if (r.drill || !r.cpus.length) {
    HUD.board({
      a: { name: 'you', sub: `${look.bandWord(0)} · m/s`, score: me.v.toFixed(1) },
      b: { name: r.drill ? `${r.drill.name} drill` : 'to go', sub: r.drill && r.reps > 1 ? `rep ${Math.min(r.rep + 1, r.reps)}/${r.reps} · m to go` : 'm to go', score: togo },
      clock: t.toFixed(2)
    });
    return;
  }
  // you against whoever leads the field, speed in the boxes, a dot on whoever is in front
  const lead = r.cpus.reduce((a, b) => (b.c.x > a.c.x ? b : a));
  const ahead = me.x >= lead.c.x;
  HUD.board({
    a: { name: 'you', sub: `${look.bandWord(0)} · m/s`, score: me.v.toFixed(1), has: live && ahead },
    b: { name: lead.d.ghost ? lead.name.toLowerCase() : `lane ${lead.lane}`, sub: `${look.bandWord(1)} · m/s`, score: lead.c.v.toFixed(1), has: live && !ahead },
    clock: t.toFixed(2)
  });
}
function menuBar() {
  const pad = input.lastDevice === 'controller';
  HUD.bar(mode === 'paused' ? 'paused' : mode === 'results' ? 'results' : 'menu', pad ? [{ k: '↕', t: 'pick' }, { k: '✕', t: 'choose', open: true }, { k: '○', t: 'back' }] : [{ k: '↕', t: 'pick' }, { k: 'enter', t: 'choose', open: true }, { k: 'esc', t: 'back' }]);
}
function hud(r, me, L) {
  board(r);
  stamps(r);
  if (!r.drill && me.finish != null && seenFinish !== me.finish) {
    seenFinish = me.finish; const pl = place(r);
    HUD.call(ordinal(pl), `${me.finish.toFixed(2)} s`, true); look.cheer(pl === 1 ? 0.9 : 0.6);
  }

  // on the canvas: trigger pads, lean gauge, last strides
  const s = input.state, pad = input.lastDevice === 'controller';
  const { y0, ph } = L, pw = Math.min(110, Math.max(64, W * 0.11));
  const nextL = me.lastSide === 1 || me.lastSide === 0, nextR = me.lastSide === -1 || me.lastSide === 0;
  trigPad(16, y0, pw, ph, pad ? 'L2' : 'F', s.lt, nextL);
  trigPad(24 + pw, y0, pw, ph, pad ? 'R2' : 'J', s.rt, nextR);
  const gx = 40 + pw * 2, gw = Math.min(160, Math.max(110, W * 0.15));
  leanGauge(gx, y0, gw, ph, r.lean, idealLean(me.x));
  strides(gx + gw + 16, y0, ph, r.ticks);

  // what the buttons do right now
  const c = (k, t, open) => ({ k, t, open });
  const running = r.phase === 'run' && me.finish == null, goal = r.drill ? r.drill.dist : DIST;
  const nearLine = running && !r.drill && goal - me.x < 8 && me.dipAt == null;
  const chips = pad
    ? [c('L2', 'stride', running && nextL), c('R2', 'stride', running && nextR), c('L↕', 'lean'), c('✕', 'dip', nearLine)]
    : [c('F', 'stride', running && nextL), c('J', 'stride', running && nextR), c('W S', 'lean'), c('space', 'dip', nearLine)];
  const togo = Math.max(0, goal - me.x).toFixed(0);
  let label, note;
  if (r.phase === 'marks' || r.phase === 'set') { label = r.phase === 'set' ? 'set' : 'on your marks'; note = 'wait for the gun. set your lean low and forward'; }
  else if (running) { label = r.drill ? `${r.drill.name} drill` : r.level.name; note = r.drill ? `${togo} m to go` : `${ordinal(place(r))} · ${togo} m to go${goal - me.x < 8 ? ' · dip just before the line' : ''}`; }
  else { label = 'finished'; note = me.finish != null ? `${me.finish.toFixed(2)} s` : ''; }
  HUD.bar(label, chips, note);
}
/* a black panel with its name in a tag, the on-canvas meter style */
function panel(x, y, w, h, name) {
  ctx.fillStyle = BG; ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = EDGE; ctx.lineWidth = 1; ctx.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
  if (name) look.tag(ctx, x + 6, y, name, { size: 9, pad: 4, align: 'left' });
}
function trigPad(x, y, w, h, name, v, next) {
  panel(x, y, w, h);
  ctx.fillStyle = 'rgba(236,236,236,.16)'; ctx.fillRect(x + 1, y + h - 1 - (h - 2) * v, w - 2, (h - 2) * v);
  // the trigger that strides next gets the bright frame
  if (next) { ctx.strokeStyle = FG; ctx.lineWidth = 2; ctx.strokeRect(x + 1, y + 1, w - 2, h - 2); }
  ctx.fillStyle = next ? FG : MUTED; ctx.font = mono(16, 600); ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(name, x + w / 2, y + h / 2 + 2); ctx.textBaseline = 'alphabetic';
}
function leanGauge(x, y, w, h, lean, ideal) {
  panel(x, y, w, h, 'lean');
  const bx = x + 14, bw = w - 28, by = y + h * 0.52;
  ctx.strokeStyle = LINE; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(bx, by); ctx.lineTo(bx + bw, by); ctx.stroke();
  // ideal: a hollow box, you: a filled block, so it reads without colour
  ctx.strokeStyle = FG; ctx.lineWidth = 1.5; ctx.strokeRect(bx + ideal * bw - 7, by - 11, 14, 22);
  ctx.fillStyle = '#ffffff'; ctx.fillRect(bx + lean * bw - 3, by - 15, 6, 30);
  ctx.font = mono(10, 400); ctx.fillStyle = MUTED; ctx.textAlign = 'left'; ctx.fillText('tall', bx, y + h - 7);
  ctx.textAlign = 'right'; ctx.fillText('low', bx + bw, y + h - 7);
}
function strides(x, y, h, ticks) {
  const w = 200; if (x + w > W - 12) return;
  panel(x, y, w, h, 'last strides');
  const base = y + h - 10, tall = h - 30;
  ticks.forEach((q, i) => {
    const cx = x + 18 + i * 18, bh = q < 0 ? 6 : 6 + tall * q;
    if (q < 0) { ctx.fillStyle = FG; ctx.font = mono(14, 600); ctx.textAlign = 'center'; ctx.fillText('×', cx, base); return; }
    ctx.fillStyle = q > 0.85 ? FG : '#8f8f8f'; ctx.fillRect(cx - 5, base - bh, 10, bh);
  });
}
function drawIdle(L) {
  // a quiet, empty track behind the menus
  surface(L, W * 0.5, L.top + 4.5 * L.laneH);
}

/* ---------------- loop ---------------- */
let last = performance.now();
function frame(now) {
  const dt = Math.min(1 / 30, (now - last) / 1000); last = now;
  update(dt); draw(dt);
  requestAnimationFrame(frame);
}
document.documentElement.classList.toggle('calm', reducedMotion());
addEventListener('gamepadconnected', () => { input.lastDevice = 'controller'; });
mainMenu();
requestAnimationFrame(frame);

function rand(a, b) { return a + Math.random() * (b - a); }
function shuffle(a) { for (let i = a.length - 1; i > 0; i--) { const j = (Math.random() * (i + 1)) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; }
function ordinal(n) { return n + (['th', 'st', 'nd', 'rd'][(n % 100 > 10 && n % 100 < 14) ? 0 : n % 10] || 'th'); }
