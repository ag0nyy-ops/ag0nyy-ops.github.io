// node tools/make-crazygames.js [outDir] [slug ...]
// Builds the CrazyGames upload for each game: a zip with index.html at its root, the game, the shared
// game code, the fonts and nothing else. Default out: crazygames-out/ (git-ignored). Default games: GAMES.
//
// What changes in the CrazyGames build (the GitHub Pages games are untouched):
// - the page is only the game: no site header, no "how it plays" section, no footer, no links out
// - the stage fills the CrazyGames frame instead of sitting in a scrolling page
// - the CrazyGames SDK script is added, which switches on games/shared/cg.js
//   (gameplay start/stop, a midgame ad between matches, mute, straight into a match on a first visit)
// - text can't be selected (no magnifier or context menu on long presses)
// No dependencies: the zip is written with node's own zlib.
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');

const R = path.resolve(__dirname, '..') + '/';
const GAMES = ['slapshot', 'bucket', 'southpaw'];
const args = process.argv.slice(2);
const OUT = path.resolve(args[0] && !GAMES.includes(args[0]) ? args.shift() : R + 'crazygames-out');
const pick = args.length ? args : GAMES;

const SDK = '<script src="https://sdk.crazygames.com/crazygames-sdk-v3.js"></script>';
const SHARED = ['cg.js', 'input.js', 'look.js', 'seed.js', 'settings.js', 'look.css'];
const ASSETS = [
  'favicon.svg', 'img/grain.png',
  'fonts/ibm-plex-mono-400-latin.woff2', 'fonts/ibm-plex-mono-600-latin.woff2',
  'fonts/ibm-plex-sans-latin.woff2', 'fonts/unifrakturmaguntia-400-latin.woff2',
  'fonts/OFL-IBM-Plex.txt', 'fonts/OFL-UnifrakturMaguntia.txt'
];

/* the game fills the frame: board on top, stage in the middle, button bar at the bottom */
const CSS = `<style>
  html, body { height: 100%; overflow: hidden; }
  body { -webkit-user-select: none; -moz-user-select: none; -ms-user-select: none; user-select: none; -webkit-touch-callout: none; }
  .wrap { max-width: none; height: 100%; padding: 6px; gap: 6px; }
  .stage { height: auto; flex: 1 1 auto; min-height: 0; }
  #board strong { font-size: 1.7rem; line-height: 1.35; }
  #clock { font-size: 1.35rem; }
  .tanks { gap: 6px; }
  .gauge { height: 9px; }
  #moves { min-height: 0; padding: 6px 8px; }
  #moves span { padding: 4px 8px; }
  #pad { display: none; }
  @media (max-height: 560px) { #moves small { display: none; } #board strong { font-size: 1.3rem; } .tank span { font-size: .58rem; } }
</style>`;

function page(slug) {
  let h = fs.readFileSync(`${R}games/${slug}/index.html`, 'utf8');
  const cut = (re, what) => { if (!re.test(h)) throw new Error(`${slug}: no ${what} to take out`); h = h.replace(re, ''); };
  cut(/\s*<a class="skip"[^>]*>[^<]*<\/a>/, 'skip link');
  cut(/\s*<header class="top">[\s\S]*?<\/header>/, 'site header');
  cut(/\s*<section[\s\S]*?<\/section>/, 'how it plays section');
  cut(/\s*<footer>[\s\S]*?<\/footer>/, 'footer');
  h = h.replace(/\s*<link rel="canonical"[^>]*>/, '')
    .replace(/\s*<meta (property="og:|name="twitter:)[^>]*>/g, '')
    .replace(/\s*<link rel="preload"[^>]*>/g, '')
    .replace(/<!--[\s\S]*?-->/, '<!-- © 2026 Jay. All rights reserved. -->')
    .replace(/ · jay\.<\/title>| — jay\.<\/title>/, '</title>');
  h = h.split('href="../../assets/').join('href="assets/')
    .split('href="../shared/').join('href="games/shared/')
    .replace(/src="game\.js(\?v=\d+)?"/, `src="games/${slug}/game.js$1"`);
  h = h.replace('</head>', `  ${SDK}\n${CSS}\n</head>`);
  // nothing in the page may lead off the game
  const links = h.match(/<a [^>]*href=/g);
  if (links) throw new Error(`${slug}: links left in the page: ${links.join(' ')}`);
  if (/https?:\/\/(?!sdk\.crazygames\.com)/.test(h)) throw new Error(`${slug}: an outside address is left in the page`);
  return h;
}

function files(slug) {
  const list = [['index.html', Buffer.from(page(slug))]];
  for (const f of ['game.js', 'sim.js']) list.push([`games/${slug}/${f}`, fs.readFileSync(`${R}games/${slug}/${f}`)]);
  for (const f of SHARED) list.push([`games/shared/${f}`, fs.readFileSync(`${R}games/shared/${f}`)]);
  for (const f of ASSETS) list.push([`assets/${f}`, fs.readFileSync(`${R}assets/${f}`)]);
  // the in-game text must not point anywhere either
  for (const [name, buf] of list) {
    if (!name.endsWith('.js')) continue;
    const s = buf.toString('utf8');
    for (const m of s.matchAll(/<a [^>]*href="([^"]*)"/g)) {
      const at = s.lastIndexOf('\n', m.index), line = s.slice(at, s.indexOf('\n', m.index));
      if (!/cg\.on \?/.test(line)) throw new Error(`${slug}: ${name} has a link the CrazyGames build would show: ${m[1]}`);
    }
  }
  return list;
}

/* a plain zip (deflate), enough for any unzipper */
function zip(entries) {
  const parts = [], dir = [];
  let off = 0;
  const d = new Date(), dt = ((d.getFullYear() - 1980) << 9) | ((d.getMonth() + 1) << 5) | d.getDate(),
    tm = (d.getHours() << 11) | (d.getMinutes() << 5) | (d.getSeconds() >> 1);
  for (const [name, data] of entries) {
    const n = Buffer.from(name), z = zlib.deflateRawSync(data, { level: 9 }), crc = zlib.crc32(data);
    const loc = Buffer.alloc(30);
    loc.writeUInt32LE(0x04034b50, 0); loc.writeUInt16LE(20, 4); loc.writeUInt16LE(0x0800, 6); loc.writeUInt16LE(8, 8);
    loc.writeUInt16LE(tm, 10); loc.writeUInt16LE(dt, 12); loc.writeUInt32LE(crc, 14);
    loc.writeUInt32LE(z.length, 18); loc.writeUInt32LE(data.length, 22); loc.writeUInt16LE(n.length, 26);
    const cen = Buffer.alloc(46);
    cen.writeUInt32LE(0x02014b50, 0); cen.writeUInt16LE(20, 4); cen.writeUInt16LE(20, 6); cen.writeUInt16LE(0x0800, 8);
    cen.writeUInt16LE(8, 10); cen.writeUInt16LE(tm, 12); cen.writeUInt16LE(dt, 14); cen.writeUInt32LE(crc, 16);
    cen.writeUInt32LE(z.length, 20); cen.writeUInt32LE(data.length, 24); cen.writeUInt16LE(n.length, 28);
    cen.writeUInt32LE(off, 42);
    parts.push(loc, n, z); dir.push(cen, n);
    off += 30 + n.length + z.length;
  }
  const cd = Buffer.concat(dir), end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0); end.writeUInt16LE(entries.length, 8); end.writeUInt16LE(entries.length, 10);
  end.writeUInt32LE(cd.length, 12); end.writeUInt32LE(off, 16);
  return Buffer.concat([...parts, cd, end]);
}

fs.mkdirSync(OUT, { recursive: true });
for (const slug of pick) {
  const list = files(slug);
  // an unzipped copy too, to try the build locally: serve OUT and open <slug>/?useLocalSdk=true
  for (const [name, data] of list) {
    const f = path.join(OUT, slug, name);
    fs.mkdirSync(path.dirname(f), { recursive: true });
    fs.writeFileSync(f, data);
  }
  const z = zip(list);
  fs.writeFileSync(path.join(OUT, `${slug}.zip`), z);
  const raw = list.reduce((s, [, d]) => s + d.length, 0);
  console.log(`${slug}.zip  ${list.length} files, ${(raw / 1024).toFixed(0)} KB unpacked, ${(z.length / 1024).toFixed(0)} KB zipped`);
}
