(() => {
  const $ = (id) => document.getElementById(id);
  const el = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text !== undefined) n.textContent = text; return n; };
  const fmt = (n) => Math.round(n).toLocaleString('en-US');
  const date = (d, opts = { month: 'short', day: 'numeric' }) => d.toLocaleDateString('en-US', opts);
  const hourName = (h) => `${h % 12 || 12} ${h < 12 ? 'AM' : 'PM'}`;
  const dayName = (n) => ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'][n];
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

  const heats = [
    'radial-gradient(closest-side,#2fc4c4 0 20%,#b8f6ff 38%,#ffd04a 52%,#ff4a3d 65%,rgba(47,107,36,.85) 80%,rgba(27,27,27,0) 100%)',
    'radial-gradient(closest-side,#fff2a8 0 20%,#ffd04a 38%,#ff8a1f 52%,#ff3d5a 65%,rgba(122,28,28,.85) 80%,rgba(27,27,27,0) 100%)',
    'radial-gradient(closest-side,#f4ffd0 0 20%,#d6f56a 38%,#35c46a 52%,#2fc4c4 65%,rgba(20,90,80,.85) 80%,rgba(27,27,27,0) 100%)',
  ];
  const spots = [[6,0,-30,92,100,-24],[90,13,28,10,92,16],[10,8,14,92,92,-32],[82,5,-18,15,98,-8],[23,6,-30,85,95,20],[95,4,20,0,100,24],[5,9,-12,97,96,-14],[85,7,12,8,98,-24]];
  const colors = ['#d6f56a', '#a6f4f4', '#ffd04a', '#ff877b'];

  // Each screen carries its own blobs, so colour scrolls behind Safari's bars.
  function background(host, i) {
    const [ax, ay, ar, bx, by, br] = spots[i % spots.length];
    host.style.setProperty('--heat', heats[i % heats.length]);
    const blob = (x, y, angle, side) => {
      const pos = el('div', 'pos'), float = el('div', side === 'b' ? 'float late' : 'float');
      Object.assign(pos.style, { left: x + '%', top: y + '%', transform: `rotate(${angle}deg)` });
      float.append(el('div', 'heat'), el('div', 'dot ' + side)); pos.append(float);
      return pos;
    };
    const layer = host.querySelector(':scope > .bg') || host.insertBefore(el('i', 'bg'), host.firstChild);
    layer.append(blob(ax, ay, ar, 'a'), blob(bx, by, br, 'b'));
  }

  // Big numbers shrink to fit however many digits they have.
  function big(text, max = 28) {
    const n = el('div', 'w big', text);
    n.style.fontSize = Math.min(max, 112 / Math.max(3, text.length)) + 'cqw';
    return n;
  }

  function animate(ms, step) {
    let id; const t0 = performance.now();
    const tick = (now) => { const t = calm ? ms : now - t0; step(Math.min(t, ms)); if (t < ms) id = requestAnimationFrame(tick); };
    id = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(id);
  }

  function countUp(node, value) {
    return animate(2050, (t) => {
      const p = Math.max(0, t - 150) / 1900;
      node.textContent = fmt(value * (p >= 1 ? 1 : 1 - Math.pow(2, -10 * p)));
    });
  }

  const stat = ({ k, value, text, unit, note, max }) => (box) => {
    const number = big(value === undefined ? text : fmt(value), max);
    box.append(el('div', 'w k', k), number);
    if (unit) box.append(el('div', 'w unit', unit));
    if (note) box.append(el('p', 'note', note));
    if (value !== undefined) return () => countUp(number, value);
  };

  // The staged reveal: climb to a milestone, hold, jump to the next.
  const reveal = (s) => (box) => {
    box.classList.add('counting');
    const word = el('div', 'w k'), number = big(fmt(s.videos), 17), unit = el('div', 'w unit'), note = el('p', 'note');
    box.append(word, number, unit, note);
    const stops = [...[500, 2000, 10000, 50000, 100000, 250000, 500000].filter((x) => x < s.videos * 0.85), s.videos];
    const words = ['Cute', 'Warming up', 'Okay then', 'Seriously?', 'Oh no', 'Oh no no', 'Help', 'Uhh, how?'];
    const shades = ['#a6f4f4', '#5fd0d0', '#c8ee66', '#d6f56a', '#ffd04a', '#ffae4a', '#ff9a5a', '#ff877b'];
    const perDay = fmt(s.videos / s.totalDays);
    return () => animate(2800 + stops.length * 1000 + 900, (t) => {
      const time = t - 2800;
      const intro = time < 0;
      number.hidden = intro;
      if (intro) {
        word.textContent = 'You scrolled a lot'; unit.textContent = ''; note.textContent = 'We kept count.';
        box.style.color = '#d6f56a';
        return;
      }
      const i = Math.min(stops.length - 1, Math.floor(time / 1000));
      const last = i === stops.length - 1;
      const q = Math.min(1, (time - i * 1000) / (last ? 1600 : 700));
      const from = i ? stops[i - 1] : 0;
      const tier = last ? words.length - 1 : Math.min(i, words.length - 2);
      const done = time >= (stops.length - 1) * 1000 + 1700;
      number.textContent = fmt(from + (stops[i] - from) * (1 - Math.pow(1 - q, 3)));
      number.style.textShadow = done ? '0 0 28px #ff4a3d' : '';
      word.textContent = words[tier]; unit.textContent = 'videos watched';
      note.textContent = done ? `About ${perDay} a day since ${date(s.start)}.` : '';
      box.style.color = shades[tier];
    });
  };

  function scrollType(byHour) {
    const total = byHour.reduce((a, b) => a + b, 0);
    const share = (...hrs) => hrs.reduce((a, h) => a + byHour[h], 0) / total;
    const range = (a, b) => Array.from({ length: b - a }, (_, i) => a + i);
    const types = [
      { name: 'The Night Shift', line: 'Midnight is when you clock in.', score: share(...range(0, 5)) / (5 / 24) },
      { name: 'The Early Bird', line: 'The feed before breakfast.', score: share(...range(5, 11)) / (6 / 24) },
      { name: 'The Lunch Breaker', line: 'Middle of the day, thumb going.', score: share(...range(11, 17)) / (6 / 24) },
      { name: 'The Prime Timer', line: 'Evenings belong to the feed.', score: share(...range(17, 24)) / (7 / 24) },
    ];
    return types.sort((a, b) => b.score - a.score)[0];
  }

  function slides(s) {
    const peak = s.byHour.indexOf(Math.max(...s.byHour));
    const kind = scrollType(s.byHour);
    const from = `${date(s.start)} to ${date(s.end, { month: 'short', day: 'numeric', year: 'numeric' })}`;
    const topMonth = [...s.months].sort((a, b) => b[1] - a[1])[0];
    const heavy = s.weekAvg[0], light = s.weekAvg[s.weekAvg.length - 1];
    const skipped = s.totalDays - s.activeDays;
    const out = [];
    const add = (why, fill, extra) => out.push({ why, fill, ...extra });

    add('', (b) => { b.append(el('div', 'w k', s.demo ? 'Demo, made-up numbers' : 'Your year in'), el('h1', '', 'Scrolled'), big(String(s.end.getFullYear())), el('p', 'note', 'Swipe up.')); });
    add(`Every entry in your watch history, ${from}.`, reveal(s));
    add('An estimate. Gaps of 5 minutes or less between videos count as watch time.', stat({ k: 'That adds up to roughly', value: s.hours, unit: 'hours', note: `About ${(s.hours / 24).toFixed(1)} full days.` }));
    add('Dates with at least one video, out of every date in your watch history range.', stat({ k: 'Days you skipped', value: undefined, text: fmt(skipped), note: `You showed up ${s.activeDays} of ${s.totalDays} days.` }));
    add('Watch history grouped by month. The first and last months may be partial.', (b) => {
      const rows = el('div', 'rows');
      s.months.forEach(([d, n]) => {
        const row = el('div', 'row'), bar = el('i');
        bar.style.width = (n / topMonth[1]) * 55 + '%';
        row.append(el('b', '', date(d, { month: 'short' })), bar, el('span', '', fmt(n)));
        rows.append(row);
      });
      b.append(el('div', 'w k', 'Your biggest month'), el('div', 'w unit', date(topMonth[0], { month: 'long' })), rows);
    });
    add('The date with the most watch history entries.', stat({ k: `Your biggest day: ${date(s.best[0])}`, value: s.best[1], unit: 'videos', note: `Your longest single run all period was ${s.longest.toFixed(1)} hours.` }));
    add('Average videos for each weekday across the whole period.', stat({ k: `Your heaviest day: ${dayName(heavy.day)}`, value: heavy.avg, unit: 'on average', note: `${dayName(light.day)} is your most restrained, at ${fmt(light.avg)}.` }));
    add('Watch history grouped by hour of day, in your time zone.', (b) => {
      const chart = el('div', 'chart');
      chart.setAttribute('role', 'img'); chart.setAttribute('aria-label', `Videos by hour, peaking at ${hourName(peak)}`);
      s.byHour.forEach((n, h) => { const bar = el('span', h === peak ? 'top' : ''); bar.style.height = (n / s.byHour[peak]) * 100 + '%'; chart.append(bar); });
      b.append(el('div', 'w k', 'Your peak hour'), big(hourName(peak), 18), chart, el('p', 'note', `${fmt(s.byHour[peak])} videos landed there.`));
    });
    add('Watch history from 12:00 AM to 4:59 AM.', stat({ k: 'Between midnight and 5 AM', value: s.night, unit: 'videos', note: `${Math.round((s.night / s.videos) * 100)}% of everything you watched.` }));
    add('Likes, saved videos and comments in the same date range. TikTok may cap how many likes it exports.', stat({ k: 'Tough crowd', value: s.likes, unit: 'likes', note: `${s.likes ? `1 like for every ${fmt(s.videos / s.likes)} videos. ` : ''}You saved ${fmt(s.saved)} and left ${fmt(s.comments)} comments.` }));
    add('Reposts in the same date range as your watch history.', stat({ k: 'You passed it on', value: s.reposts, unit: 'reposts', note: s.reposts ? `1 in every ${fmt(s.videos / s.reposts)} videos.` : 'You keep things to yourself.' }));
    add('Share history, plus a count of messages from everyone in your chats. Message text is never shown.', stat({ k: 'Group chat supplier', value: s.shares, unit: 'shares', note: `Your chats hold ${fmt(s.messages)} messages from this stretch.` }));
    if (s.topSearches.length) add('Exact repeats in your search history. Only you see this unless you show it.', (b) => {
      const rows = el('div', 'rows'), show = el('button', 'btn', 'Reveal my searches');
      show.type = 'button'; rows.hidden = true;
      s.topSearches.forEach(([term, n]) => { const row = el('div', 'row chip'); row.append(el('span', '', term), el('span', '', n + 'x')); rows.append(row); });
      show.onclick = () => { rows.hidden = false; show.hidden = true; };
      b.append(el('div', 'w k', `You searched ${fmt(s.searchCount)} times`), show, rows);
    });
    if (s.videoIds.length) add('A random pick from your reposts and likes. The player is TikTok’s own, so loading it contacts TikTok.', (b) => {
      const holder = el('div'), play = el('button', 'btn', 'Load a video'), again = el('button', 'btn ghost', 'Another one');
      play.type = again.type = 'button'; again.hidden = true;
      const load = () => {
        const frame = el('iframe');
        frame.title = 'TikTok video player'; frame.allow = 'autoplay; encrypted-media; fullscreen';
        frame.src = `https://www.tiktok.com/player/v1/${s.videoIds[Math.floor(Math.random() * s.videoIds.length)]}?music_info=1&description=1&rel=0`;
        holder.replaceChildren(frame); play.hidden = true; again.hidden = false;
      };
      play.onclick = again.onclick = load;
      b.append(el('div', 'w k', 'Remember this one?'), play, holder, again);
    }, { leave: (b) => b.querySelector('iframe')?.remove() });
    add('Compares how packed your mornings, middays, evenings and late nights are.', (b) => {
      b.append(el('div', 'w k', 'Your scroll type'), big(kind.name.replace('The ', ''), 14), el('p', 'note', kind.line));
    });
    add('', (b) => {
      const card = el('div', 'card');
      const line = (label, value, cls = 'w') => card.append(el('p', '', label), el('div', cls, value));
      card.append(el('div', 'w k', `Scrolled ${s.end.getFullYear()}${s.demo ? ' (demo)' : ''}`));
      line('Videos', fmt(s.videos), 'w hero'); line('Hours', fmt(s.hours)); line('Biggest day', `${date(s.best[0])}, ${fmt(s.best[1])}`); line('Scroll type', kind.name);
      const share = el('button', 'btn', 'Share this story'), replay = el('button', 'btn ghost', 'Replay');
      share.type = replay.type = 'button';
      share.onclick = () => shareCard(s, kind.name, share);
      replay.onclick = () => scrollTo({ top: 0, behavior: 'smooth' });
      b.append(card, share, replay);
    });
    return out;
  }

  async function shareCard(s, kind, button) {
    await document.fonts.ready;
    const c = el('canvas'); c.width = 1080; c.height = 1920;
    const g = c.getContext('2d');
    g.fillStyle = '#1b1b1b'; g.fillRect(0, 0, 1080, 1920);
    const blob = (x, y, angle) => {
      g.save(); g.translate(x, y); g.rotate(angle); g.scale(1, 0.36);
      const r = g.createRadialGradient(0, 0, 0, 0, 0, 850);
      [[0, '#2fc4c4'], [0.2, '#2fc4c4'], [0.38, '#b8f6ff'], [0.52, '#ffd04a'], [0.65, '#ff4a3d'], [0.8, 'rgba(47,107,36,.85)'], [1, 'rgba(27,27,27,0)']].forEach(([at, col]) => r.addColorStop(at, col));
      g.fillStyle = r; g.beginPath(); g.arc(0, 0, 850, 0, 7); g.fill(); g.restore();
    };
    blob(150, 80, -0.4); blob(900, 1850, -0.35);
    g.textAlign = 'center';
    const text = (t, y, size, color) => {
      g.fillStyle = color; g.font = `900 ${size}px Anybody, sans-serif`;
      g.fillText(t, 540, y, 940);
    };
    text(`Scrolled ${s.end.getFullYear()}${s.demo ? ' (demo)' : ''}`, 520, 68, '#d6f56a');
    text(fmt(s.videos), 760, 160, '#ff877b'); text('videos watched', 840, 46, '#ff877b');
    text(`${fmt(s.hours)} hours`, 1020, 78, '#a6f4f4');
    text(`${date(s.best[0])}: ${fmt(s.best[1])}`, 1180, 66, '#ffd04a');
    text(kind, 1340, 66, '#d6f56a');
    const png = await new Promise((done) => c.toBlob(done, 'image/png'));
    const file = new File([png], 'scrolled.png', { type: 'image/png' });
    try {
      if (navigator.canShare?.({ files: [file] })) return await navigator.share({ files: [file] });
    } catch (err) { if (err.name === 'AbortError') return; }
    const a = el('a'); a.href = URL.createObjectURL(png); a.download = file.name; a.click();
    button.textContent = 'Saved as image';
  }

  // An original loop made with Web Audio, so there is nothing to license.
  const music = (() => {
    let ctx, timer, step = 0, next = 0;
    const tone = (freq, at, len, type, vol, slide) => {
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.type = type; o.frequency.setValueAtTime(freq, at);
      if (slide) o.frequency.exponentialRampToValueAtTime(slide, at + len);
      g.gain.setValueAtTime(vol, at); g.gain.exponentialRampToValueAtTime(0.001, at + len);
      o.connect(g).connect(ctx.destination); o.start(at); o.stop(at + len);
    };
    const roots = [110, 87.31, 130.81, 98];
    const run = () => {
      while (next < ctx.currentTime + 0.2) {
        const beat = step % 8, root = roots[Math.floor(step / 16) % 4];
        if (beat % 4 === 0) tone(150, next, 0.18, 'sine', 0.35, 45);
        if (beat % 2 === 1) tone(7000, next, 0.03, 'square', 0.012);
        if (beat === 0 || beat === 3 || beat === 6) tone(root, next, 0.3, 'triangle', 0.16);
        tone(root * [4, 6, 5, 8, 6, 5, 4, 6][beat], next, 0.2, 'sine', 0.045);
        step++; next += 0.25;
      }
    };
    return {
      toggle() {
        if (timer) { clearInterval(timer); timer = 0; ctx.suspend(); return false; }
        ctx = ctx || new AudioContext(); ctx.resume(); next = ctx.currentTime + 0.05; timer = setInterval(run, 60); return true;
      },
    };
  })();

  function show(s) {
    const all = slides(s), feed = $('feed');
    const pages = all.map((slide, i) => {
      const page = el('section', 'pg'), box = el('div');
      box.style.color = colors[i % colors.length];
      slide.start = slide.fill(box);
      page.append(box); background(page, i); feed.append(page);
      $('bars').append(el('span'));
      return page;
    });
    let at = -1, stop;
    const go = (i) => {
      if (i === at) return;
      if (at >= 0) { pages[at].classList.remove('on'); all[at].leave?.(pages[at]); }
      stop?.(); at = i;
      pages[i].classList.add('on'); stop = all[i].start?.();
      [...$('bars').children].forEach((bar, n) => bar.classList.toggle('on', n <= i));
      $('sheet').hidden = true;
      $('why').hidden = !all[i].why; $('sheetText').textContent = all[i].why;
      $('next').hidden = i === all.length - 1;
    };
    document.documentElement.classList.add('playing'); $('start').hidden = true; feed.hidden = $('bars').hidden = $('sound').hidden = false;
    window.scrollTo(0, 0);
    const height = () => pages[0].offsetHeight;
    addEventListener('scroll', () => go(Math.max(0, Math.min(all.length - 1, Math.round(scrollY / height())))), { passive: true });
    $('next').onclick = () => scrollTo({ top: (at + 1) * height(), behavior: 'smooth' });
    $('why').onclick = () => { $('sheet').hidden = false; $('close').focus(); };
    $('close').onclick = () => { $('sheet').hidden = true; };
    $('sound').onclick = () => { const on = music.toggle(); $('sound').textContent = on ? 'Sound on' : 'Sound off'; $('sound').setAttribute('aria-pressed', on); };
    addEventListener('orientationchange', () => setTimeout(() => scrollTo(0, at * height()), 300));
    go(0);
  }

  $('file').onchange = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    $('status').textContent = 'Reading your file on this device...';
    try {
      const stats = Stats.build(await Stats.readFile(file));
      $('status').textContent = '';
      show(stats);
    } catch (err) {
      $('status').textContent = err.message || 'Could not read that file.';
      e.target.value = '';
    }
  };
  $('demo').onclick = () => show(Stats.demo());
  background($('start'), 0);
})();
