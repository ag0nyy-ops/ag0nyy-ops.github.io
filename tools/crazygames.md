# CrazyGames builds

Slapshot, Bucket and Southpaw, packaged for [CrazyGames](https://docs.crazygames.com/). The GitHub Pages games are unchanged: `games/shared/cg.js` only switches on when the CrazyGames SDK script is on the page, and only the build adds it.

## Build

```
node tools/make-crazygames.js
```

Writes `crazygames-out/<game>.zip` (upload these) plus an unzipped copy of each. To try one locally, serve `crazygames-out/` (`python3 -m http.server 8123`) and open `http://localhost:8123/slapshot/?useLocalSdk=true`. The SDK then runs in local mode: ads show as a grey placeholder and every SDK call is logged in the console.

## What the CrazyGames build does

- **Only the game.** No site header, no how-it-plays section, no footer, no links out. The board, stage and button bar fill the frame.
- **Gameplay start / stop.** Start when a match you play is running; stop on pause, menus, results, between rounds and in CPU vs CPU.
- **Midgame ads only between matches.** After a match you played ends, the next Play, Rematch or Run it back asks for a midgame ad first. Input is blocked and sound is off while it runs. Unfilled ads, ads off in Basic Launch and adblock all just carry on. CrazyGames' own cooldown (one every 3 minutes) does the pacing. No rewarded ads and no banners.
- **Mute.** The site's mute setting turns all game sound off.
- **Straight into play on a first visit.** Slapshot starts a Rookie game, Bucket a 1 on 1 against the Rookie CPU, Southpaw a fight with Rook. The button bar under the stage shows the keys for what's happening right now.
- **Happy time** fires once on a win against the hardest computer level (All-Star, Legend, The Clerk).
- **No text selection,** so long presses don't open a magnifier or menu.

## Submission form

All three: desktop only (mouse and keyboard, controller optional), landscape, English, no multiplayer, no account, no in-game purchases. Covers are in `/mnt/project-files/crazygames/covers/` (not in the repo).

### Slapshot

- **Title:** Slapshot
- **Category:** Sports (hockey)
- **Tags:** hockey, ice hockey, sports, arcade, 2d
- **Short description:** 3 on 3 arcade hockey. Skate, stickhandle, snipe, and drop the gloves when a big hit gets personal.
- **Description:**
  Slapshot is fast 3 on 3 arcade hockey against computer teams. Every skater is the same, so there is nothing to grind: you win on how you skate, handle the puck and shoot.

  Hold your stick back and flick it forward to shoot. A quick wind-up is a wrist shot the goalie reads late. Keep holding for a slapshot that hits harder but gives the goalie time. Pass across the crease, wind up early and fire a one-timer before the goalie slides over.

  Hits build anger. Take a big one while you're already heated and you can drop the gloves: your hands throw the punches, lean away to dodge, one fight a game.

  Three levels (Rookie, Pro, All-Star), periods from 1 to 4 minutes, sudden-death overtime, and a practice rink with just you and a goalie. Every computer team is rolled from a seed with its own style, so no two games play alike. Plays great with a controller too.
- **Controls:**
  - WASD: skate
  - Arrow keys or mouse: move your stick
  - Shoot: hold an arrow and tap the opposite one, or hold the mouse button and let go
  - E: pass, R: saucer pass
  - Q: body check
  - Space: switch player
  - Shift: hard stop
  - Fights: Shift + R to accept, Q jab, E heavy, A or D to lean away
  - P: pause
  - Controller: left stick skate, right stick stickhandle and shoot, R1 pass, L1 check

### Bucket

- **Title:** Bucket
- **Category:** Sports (basketball)
- **Tags:** basketball, sports, arcade, 1v1, street basketball
- **Short description:** Half-court street basketball where you aim every shot with both hands. No timing meter.
- **Description:**
  Bucket is half-court arcade basketball, street rules: make it, take it back past the arc after a steal, twos and threes, game to 11, 15 or 21.

  Shooting has no timing meter. Hold shoot and rise, and the view drops into your eyes, looking at the rim while the world slows down. Your guide hand and shooting hand each have a circle: line both up inside the ring on the rim and let go. A hand in your face shrinks the ring, so wait the defender out or get it off first.

  Break ankles with crossovers, step-backs and hesis, call a screen, and lock up on defense with hands up, blocks and steals.

  Play 1 on 1, 2 on 2 or 3 on 3 against three CPU levels, or shoot around with no defense. Every CPU player is rolled from a seed with its own style (shooter, slasher, lockdown, glass cleaner, floor general), so no two games go the same. Plays great with a controller too.
- **Controls:**
  - WASD: move
  - Arrow keys: dribble moves (crossover, step-back, hesi)
  - Space: hold to rise, let go to shoot
  - In the air: WASD guide hand, arrows or mouse shooting hand
  - E: pass (on defense: steal)
  - Q: call a screen (on defense: switch player)
  - Up arrow: hands up on defense
  - Space on defense: jump and block
  - P: pause
  - Controller: left stick move, right stick dribble moves, square / L2 / R2 shoot

### Southpaw

- **Title:** Southpaw
- **Category:** Sports (boxing) or Fighting
- **Tags:** boxing, fighting, sports, arcade, single player
- **Short description:** Side-on arcade boxing. Hold longer for power, slip and counter, three rounds, ten point must.
- **Description:**
  Southpaw is side-on arcade boxing that's all about the hands. F throws your left, J your right: tap for a quick shot, hold longer for a heavy one that costs stamina and leaves you open if it misses.

  The arrow keys pick the punch as you throw: straight, hook or uppercut. Hold S to go to the body. High guard and low guard block, and a well-timed slip turns your next punch into a counter that lands harder.

  Three rounds of 75 seconds scored ten point must, knockdowns from real damage, and three knockdowns stops it. Work your way through five opponents, each with its own style, from Rook to The Clerk. Every computer fighter is rolled from a seed, so no two bouts go the same way. Practice against a partner who never punches, or sit back and watch two computer fighters go at it. Plays great with a controller too.
- **Controls:**
  - F / J: left hand / right hand (hold longer for power)
  - Arrow keys while throwing: left or right hook, down uppercut, none for a straight
  - S while throwing: to the body
  - A / D: step back / step in
  - E / U: high guard / low guard (both: shell)
  - Space: slip
  - Q: switch stance
  - P: pause
  - Controller: L2 / R2 punch (pull depth is power), right stick picks the punch

## Your part on CrazyGames

1. Make a developer account at developer.crazygames.com (personal email, not school).
2. Add each game: upload the zip, fill the form from above, upload the three covers (landscape 1920x1080, portrait 800x1200, square 800x800), mark desktop only.
3. Preview it in their QA tool, then submit. Each game goes through QA, then a Basic Launch (7 to 21 days, at least 500 plays) with ads off. Strong numbers there move it to Full Launch, which is when ads and revenue start.
4. Before the first payout: Account, Billing in the developer portal (address, tax form through Tipalti, PayPal or bank). Payouts start once earnings pass €100.
