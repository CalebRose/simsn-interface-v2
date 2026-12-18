# Baseball game replay: the viewer for simsn-interface-v2

**For:** whoever builds the replay tab on the baseball game and box score page.

> **In this repository:** the viewer is already installed. The bundle and its
> types are in `src/_vendor/simbb-field-view/`, the fonts in
> `public/simbb/fonts/`, and the component is
> `src/components/Schedule/BaseballSchedule/BaseballGameReplay.tsx` (the
> handoff's `GameReplay.tsx`, restyled with the design-system buttons).
>
> A game has its own page, `BaseballGamePage.tsx`, which replaced the box
> score modal: `/mlb/game/:gameId` (the story of the game), `/box` (the box
> score), `/plays` (every play), `/replay` (every play with the highlight
> reel playing) and `/replay/:matchup` (the replay at one matchup), and the
> same under `/collegebaseball/game/`. Build a link with
> `baseballGamePath(league, gameId, tab, matchup)`. The page is made of
> `game/GameScoreboard.tsx`, `GameStory.tsx`, `GameBoxScore.tsx` and
> `GamePlays.tsx`, fed by `_hooks/useBaseballGame.ts`. The replay sits
> beside the play list in `GamePlays.tsx`; each play has a **Watch** button
> that plays it. A game with no stored replay shows nothing about replays.
>
> To update the viewer: replace the vendor folder and the fonts from a new
> copy of the backend's `docs/interface-handoff/replay-viewer/`. What follows
> is the backend's own document for that folder.

## The short version

Do not draw the field yourself. Use the backend's own drawing code, which is
in this folder as `simbb-field-view.js`, and feed it the backend's own data for
the game from three API routes. Discord clips and your viewer then come from
the same function with the same data, so they look the same.

`GameReplay.tsx` is a complete component: fetch, load, play, pause, scrub,
speed, and three modes (highlights, condensed game, full game).

## What is in this folder

| File | What it is |
|---|---|
| `simbb-field-view.js` | The viewer as one browser ES module (about 380 KB, most of it the faces library). Generated from the backend's `viewer/` package; do not edit it. |
| `simbb-field-view.d.ts`, `types/` | TypeScript declarations. They import one type from `facesjs`, which the interface already has. |
| `fonts/` | The three font files the drawing names, with their licence: Barlow Condensed SemiBold, Bold and ExtraBold (SIL OFL). |
| `GameReplay.tsx` | A complete React component. |
| `reference/` | A sample matchup: the exact input (`view.json`), frames the server drew from it (`frame-*.png`), and `compare.html`, which draws the same frames with the bundle and shows the differences. |

## Setting it up

1. Copy `simbb-field-view.js`, `simbb-field-view.d.ts` and `types/` into
   `src/_vendor/simbb-field-view/`.
2. Copy `fonts/` to `public/simbb/fonts/`. The site then serves them at
   `/simbb/fonts/...`, which is what `GameReplay.tsx` expects.
3. Copy `GameReplay.tsx` into the baseball components folder (for example
   `src/components/Schedule/BaseballSchedule/GameReplay.tsx`). If you put the
   vendor folder elsewhere, fix its two import paths.
4. Add a Replay tab to the game and box score page
   (`BaseballBoxScoreModal.tsx`):

   ```tsx
   <GameReplay gameId={gameId} />                       // opens on the highlight reel
   <GameReplay gameId={gameId} mode="full" />           // the whole game
   <GameReplay gameId={gameId} matchup={n} />           // start at one matchup, by its manifest number
   <GameReplay gameId={gameId} actionId={atBat.seq} />  // start at a v2 play-by-play at-bat
   ```

The component reads `baseballUrl` from `src/_constants/urls`. The bundle is
fetched only when a replay is first opened.

## The API routes

All public: send no `Authorization` header. Responses are cached for five
minutes. Payloads are snake_case, like the rest of the baseball API.

```
GET {baseballUrl}games/:game_id/replay-manifest
GET {baseballUrl}games/:game_id/replay-highlights?limit=12
GET {baseballUrl}games/:game_id/replay/:n/view
```

- **Manifest:** every matchup (one pitcher against one batter) in order, with
  `n`, inning and half, batter, pitcher, `result`, `play` (for example
  "Grounds out, short to first"), `description`, score before and after, and
  tags. Use `n` to link a play-by-play row to its replay.
- **Highlights:** the reel, in game order: every scoring play plus the best
  defensive and high-leverage matchups. Each item is a manifest entry with a
  `rank`.
- **View:** everything the drawing needs for matchup `n`: teams, people with
  jersey numbers and faces, the umpire, the league logo, and each pitch and
  play with positions already worked out. It goes into the drawing code
  unchanged.

A game with no stored replay answers **404 with `error: "not_retained"`** on
all three. Hide the Replay tab, or show the component's message.

### Which games have a replay

- MLB and college games played since the replay engine went live.
- The current season only. At season archive, play-by-play is removed for
  everything except MLB playoff games.
- Minor-league games never have one.

So always handle `not_retained`. A cheap test before showing the tab is a
`HEAD` or `GET` of the manifest.

Do not edit, filter or re-derive anything in a view. The score bug, the call
on each pitch, the play's name and the pitch speeds are the backend's reading
of the game. If something looks wrong, report it to the backend owner; it is
wrong in the clips too.

## Using the bundle without the component

```ts
import { finalCard, gameSequence, loadAssets, loadFonts, playGame, playMatchup } from './simbb-field-view.js';

await loadFonts('/simbb/fonts');                     // once per page load

// One matchup:
const view = await getJson(`games/${id}/replay/${n}/view`);
const assets = await loadAssets(view);               // every face and the three logos, before the first frame
const player = playMatchup(canvas, view, { assets });
player.play(); player.pause(); player.seek(ms); player.setSpeed(2); player.nextBeat();

// A whole game or its highlights:
const manifest = await getJson(`games/${id}/replay-manifest`);
const items = gameSequence(manifest.matchups, manifest.teams, 'full');   // or reel.highlights with 'highlights'
const game = playGame(canvas, { items, loadView: (n) => getJson(`games/${id}/replay/${n}/view`), final: finalCard(manifest.teams, manifest.final) });
game.play(); game.next(); game.previous(); game.goTo(i); game.current?.seek(ms);
```

| Function | What it does |
|---|---|
| `loadFonts(url)` | Registers the three fonts under the names the drawing uses. Await it before drawing, or text falls back to another font and every label shifts. |
| `loadAssets(view)` | Draws every face the matchup shows and loads the team and league logos. A face that is not loaded draws as a jersey number. `playGame` calls this for you. |
| `playMatchup(canvas, view, { assets, speed, onTime, onEnd })` | Sets the canvas to 960 x 540 and plays one matchup against the clock. |
| `gameSequence(entries, teams, mode)` | The matchups to play and the card before each. `full`: every pitch. `condensed`: the deciding pitch or play of every matchup. `highlights`: the reel, deciding pitch or play only. |
| `playGame(canvas, { items, loadView, final, onItem, onTime, onEnd })` | Plays a sequence on one canvas, fetching each view as it arrives and the next ahead of time. |
| `matchupTimeline(view)`, `prepare(view, timeline, assets)`, `drawFrame(ctx, prepared, tMs)` | The underlying pieces, for a custom player. Every frame stands alone, so any time works in any order. |

## Rules that keep it identical

1. **Draw at 960 x 540 and scale with CSS.** The player sets the canvas's
   drawing size; the component scales it with `width: 100%; aspect-ratio: 16 / 9`.
   Do not change `canvas.width` / `height`.
2. **Load the fonts and the faces first.** `loadFonts` once, and `loadAssets`
   (or `playGame`) before the first frame.
3. **Use the bundle's timing.** It sets pitch speed, how long each call stays
   up, and how fast field plays run. A speed control is fine; your own
   schedule will drift from the clips.
4. **Never draw over the canvas or inside it.** Put controls, titles and links
   outside it. The canvas already carries the score bug, the pitch list and the
   league logo.
5. **Do not restyle the drawing.** Colours, fonts, sizes and layout belong to
   the backend. A change to the look is made in the backend's `viewer/`, and
   this folder is rebuilt from it.
6. **One canvas per viewer**, drawn only by the bundle: no React state per
   frame. The component keeps the player in a ref.

## Checking your build

`reference/compare.html` is the test. Serve this folder over HTTP, open
`/reference/compare.html`, and read the summary line:

```
cd replay-viewer && npx serve .
# then open http://localhost:3000/reference/compare.html
```

It draws the reference frames with `simbb-field-view.js` from
`reference/view.json` and compares each with the server's PNG. Under 2% of
pixels differing is a match. A browser and the server antialias the edges of
text and shapes slightly differently, so the difference image shows thin
outlines around lettering and nothing else; nothing is in a different place.
Frames with more text on them differ more. The figures measured when this
folder was built (1.5% at worst, in chromium 158.0.8127.108) are in
`reference/frames.json`.

The reference view has its logo URLs removed, so the page can read the canvas
back; a real view carries them.

## Updates

A view carries `view_version`; the bundle exports `VIEW_VERSION_SUPPORTED` and
`RENDER_VERSION`. The component warns in the console when the API sends a
newer view than the bundle supports. When the backend changes the look or the
payload:

- the version goes up;
- the backend owner sends a new copy of this folder;
- you replace `src/_vendor/simbb-field-view/` and `public/simbb/fonts/`, and
  nothing else changes.

This build is renderer version **2**, for view version
**2**.

## Troubleshooting

| You see | Cause | Fix |
|---|---|---|
| Jersey numbers in circles, no faces | `loadAssets` was not awaited, or ran before the page body existed (faces are drawn in an off-screen element while they load) | Await it after mount, as the component does |
| Text in the wrong font, labels shifted | Fonts not loaded, or served from the wrong path | Check `/simbb/fonts/BarlowCondensed-Bold.ttf` loads, and await `loadFonts` |
| Blurry picture | The canvas's drawing size was changed | Leave it at 960 x 540 and scale with CSS |
| No logos | A logo URL failed to load | Nothing to do; the space is left empty |
| 404 `not_retained` | The game has no stored replay (wrong level, before the replay engine, or pruned at archive) | Hide the tab or show the message; the box score remains |
| Console warns about versions | The bundle is older than the API's view | Ask for the current `replay-viewer` folder |

## For the backend owner

To rebuild this folder after changing the look, from `viewer/` in the backend
repository:

```
npm install
npm run handoff        # bundle, types, fonts, component, reference frames, and the browser comparison
```

Then send the whole `docs/interface-handoff/replay-viewer` folder.
