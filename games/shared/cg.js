/* jay. — © 2026 Jay — source viewable, not reusable by others (LICENSE)
   CrazyGames bridge. Every call here does nothing unless the CrazyGames SDK script is on the page,
   and only the CrazyGames build (games/crazygames/build.mjs) adds it. On GitHub Pages the games run
   exactly as before.

   What the games call:
   - cg.on              true when the SDK is up (on CrazyGames, or ?useLocalSdk=true for testing)
   - cg.playing(bool)   once a frame: true while the player is actually playing. Sends gameplayStart / Stop
                        on the change, so menus, pauses, breaks between rounds and CPU vs CPU all count as stopped.
   - cg.done()          a match the player played has ended. The next cg.between() may show an ad.
   - cg.between(go)     run go() now, or after a midgame ad if a match has ended since the last one.
                        The game is already in a menu here, and input is blocked until the ad is over.
   - cg.busy()          true while an ad is up: skip the game's update so nothing moves underneath it.
   - cg.quiet()         true when sound must be off (the site's mute setting, or an ad playing).
   - cg.happy()         a big win (beating the hardest computer level). Use rarely.
   - cg.fresh()         first visit on CrazyGames: drop the player straight into a match. */

const SDK = () => (window.CrazyGames && window.CrazyGames.SDK) || null;

let on = false, playing = false, owed = false, busy = false, sdkMute = false, adMute = false, fresh = false;

async function init() {
  const S = SDK();
  if (!S) return;
  try {
    // never hold the game up for long if the SDK is slow to answer
    await Promise.race([S.init(), new Promise((_, no) => setTimeout(() => no(new Error('sdk timeout')), 6000))]);
    if (S.environment !== 'crazygames' && S.environment !== 'local') return;   // 'disabled': any other site
    on = true;
    sdkMute = !!(S.game.settings && S.game.settings.muteAudio);
    S.game.addSettingsChangeListener((s) => { sdkMute = !!(s && s.muteAudio); });
    try { fresh = !localStorage.getItem('jay.cg.seen'); localStorage.setItem('jay.cg.seen', '1'); } catch (e) { fresh = false; }
  } catch (e) { on = false; }
}
await init();

/* while an ad is up nothing reaches the game: keys are stopped before the game's own listeners see them,
   and a clear sheet over the page takes the clicks */
let sheet = null;
addEventListener('keydown', (e) => { if (busy) { e.stopImmediatePropagation(); e.preventDefault(); } }, true);
addEventListener('keyup', (e) => { if (busy) e.stopImmediatePropagation(); }, true);
function block(b) {
  busy = b;
  if (b && !sheet) { sheet = document.createElement('div'); sheet.style.cssText = 'position:fixed;inset:0;z-index:2147483646;background:transparent'; }
  if (b) document.body.appendChild(sheet); else if (sheet) sheet.remove();
}

export const cg = {
  get on() { return on; },
  playing(now) {
    if (!on || now === playing) return;
    playing = now;
    try { now ? SDK().game.gameplayStart() : SDK().game.gameplayStop(); } catch (e) {}
  },
  done() { if (on) owed = true; },
  between(go) {
    if (!on || !owed || busy) return go();
    owed = false;
    cg.playing(false);
    block(true);
    let left = false;
    const back = () => { if (left) return; left = true; adMute = false; block(false); go(); };
    try {
      SDK().ad.requestAd('midgame', {
        adStarted: () => { adMute = true; },
        adFinished: back,
        adError: back   // unfilled, cooldown, ads off in Basic Launch, adblock: carry on
      });
    } catch (e) { back(); }
  },
  busy() { return busy; },
  quiet() { return on && (sdkMute || adMute); },
  happy() { if (!on) return; try { SDK().game.happytime(); } catch (e) {} },
  fresh() { return on && fresh; }
};
