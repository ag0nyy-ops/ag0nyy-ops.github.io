// Reads a TikTok export in the browser. Nothing here touches the network.
const Stats = (() => {
  async function readFile(file) {
    const buf = new Uint8Array(await file.arrayBuffer());
    if (buf[0] !== 0x50 || buf[1] !== 0x4b) return parse(new TextDecoder().decode(buf));
    const view = new DataView(buf.buffer);
    let end = buf.length - 22;
    while (end >= 0 && view.getUint32(end, true) !== 0x06054b50) end--;
    if (end < 0) throw new Error('That zip looks broken.');
    let at = view.getUint32(end + 16, true);
    for (let n = view.getUint16(end + 10, true); n > 0; n--) {
      const method = view.getUint16(at + 10, true);
      const size = view.getUint32(at + 20, true);
      const nameLen = view.getUint16(at + 28, true);
      const skip = view.getUint16(at + 30, true) + view.getUint16(at + 32, true);
      const local = view.getUint32(at + 42, true);
      const name = new TextDecoder().decode(buf.subarray(at + 46, at + 46 + nameLen));
      if (name.endsWith('.json')) {
        const from = local + 30 + view.getUint16(local + 26, true) + view.getUint16(local + 28, true);
        let bytes = buf.subarray(from, from + size);
        if (method === 8) {
          const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
          bytes = new Uint8Array(await new Response(stream).arrayBuffer());
        }
        return parse(new TextDecoder().decode(bytes));
      }
      at += 46 + nameLen + skip;
    }
    throw new Error('No JSON in that zip. Request your export again and pick JSON, not TXT.');
  }

  function parse(text) {
    try { return JSON.parse(text); } catch { throw new Error('That file is not JSON. Pick the JSON export.'); }
  }

  const list = (root, ...path) => {
    const found = path.reduce((o, k) => (o ? o[k] : undefined), root);
    return Array.isArray(found) ? found : [];
  };
  // Export timestamps are UTC; show them in the viewer's own time zone.
  const when = (x) => new Date(String(x.Date || x.date || '').slice(0, 19).replace(' ', 'T') + 'Z');
  const dayKey = (d) => `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;

  function build(data) {
    const act = data['Your Activity'] || data.Activity || {};
    const likes = data['Likes and Favorites'] || act;
    const watched = list(act, 'Watch History', 'VideoList').map(when).filter((d) => !isNaN(d)).sort((a, b) => a - b);
    if (!watched.length) throw new Error('No watch history found in that file.');
    const start = watched[0];
    const end = watched[watched.length - 1];
    const since = (items) => items.filter((x) => when(x) >= start && when(x) <= new Date(+end + 864e5));

    const hours = Array(24).fill(0);
    const days = new Map();
    const months = new Map();
    let seconds = 0;
    let runStart = start;
    let longest = 0;
    watched.forEach((d, i) => {
      hours[d.getHours()]++;
      days.set(dayKey(d), [d, (days.get(dayKey(d))?.[1] || 0) + 1]);
      const m = `${d.getFullYear()}-${String(d.getMonth()).padStart(2, '0')}`;
      months.set(m, [d, (months.get(m)?.[1] || 0) + 1]);
      if (!i) return;
      const gap = (d - watched[i - 1]) / 1000;
      if (gap <= 300) seconds += gap;
      else runStart = d;
      longest = Math.max(longest, (d - runStart) / 1000);
    });

    // Every calendar date in range, so days with nothing watched still count.
    const span = [];
    for (const d = new Date(start.getFullYear(), start.getMonth(), start.getDate()); d <= end; d.setDate(d.getDate() + 1)) span.push(new Date(d));
    const weekdays = Array(7).fill(0).map(() => [0, 0]);
    span.forEach((d) => { weekdays[d.getDay()][0] += days.get(dayKey(d))?.[1] || 0; weekdays[d.getDay()][1]++; });
    const weekAvg = weekdays.map(([sum, n], day) => ({ day, avg: n ? Math.round(sum / n) : 0 })).filter((x) => weekdays[x.day][1]).sort((a, b) => b.avg - a.avg);

    const searches = new Map();
    const searched = since(list(act, 'Searches', 'SearchList'));
    searched.forEach((x) => { const t = String(x.SearchTerm || '').trim().toLowerCase(); if (t) searches.set(t, (searches.get(t) || 0) + 1); });

    const dms = data['Direct Message'] || data['Direct Messages'] || {};
    const chats = [dms['Direct Messages']?.ChatHistory, dms['Chat History']?.ChatHistory, dms['Group Chat']?.GroupChat];
    let messages = 0;
    chats.forEach((group) => Object.values(group || {}).forEach((m) => { if (Array.isArray(m)) messages += since(m).length; }));

    const liked = list(likes, 'Like List', 'ItemFavoriteList');
    const reposts = since(list(act, 'Reposts', 'RepostList'));
    const videoIds = [...reposts, ...since(liked)].map((x) => String(x.Link || x.link || '').match(/video\/(\d{8,25})/)?.[1]).filter(Boolean);

    return {
      start, end,
      videos: watched.length,
      activeDays: days.size,
      totalDays: span.length,
      hours: Math.round(seconds / 3600),
      longest: longest / 3600,
      best: [...days.values()].sort((a, b) => b[1] - a[1])[0],
      byHour: hours,
      night: hours.slice(0, 5).reduce((a, b) => a + b, 0),
      months: [...months.entries()].sort().map((e) => e[1]).slice(-8),
      weekAvg,
      likes: since(liked).length,
      saved: since(list(likes, 'Favorite Videos', 'FavoriteVideoList')).length,
      comments: since(list(data.Comment || act, 'Comments', 'CommentsList')).length,
      reposts: reposts.length,
      shares: since(list(act, 'Share History', 'ShareHistoryList')).length,
      messages,
      searchCount: searched.length,
      topSearches: [...searches.entries()].sort((a, b) => b[1] - a[1]).slice(0, 3),
      videoIds,
    };
  }

  // Made-up numbers for people who don't have an export yet.
  const demo = () => ({
    demo: true, start: new Date(2026, 5, 1), end: new Date(2026, 10, 30),
    videos: 61204, activeDays: 176, totalDays: 183, hours: 241, longest: 1.8,
    best: [new Date(2026, 6, 18), 1204],
    byHour: [210,140,90,50,30,40,120,260,230,190,200,260,380,330,300,340,420,480,520,610,700,740,620,400],
    night: 5200,
    months: [5, 6, 7, 8, 9, 10].map((m, i) => [new Date(2026, m, 1), [9800, 13900, 11200, 9100, 8700, 8504][i]]),
    weekAvg: [{ day: 6, avg: 455 }, { day: 2, avg: 240 }],
    likes: 2110, saved: 64, comments: 87, reposts: 903, shares: 412, messages: 2380,
    searchCount: 198, topSearches: [['easy pasta', 6], ['desk setup', 4], ['cat doing taxes', 3]],
    videoIds: [],
  });

  return { readFile, build, demo };
})();
