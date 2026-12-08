# Baseball: the player window and the player page

Two views of one player, built from the same pieces
(`src/components/Team/baseball/PlayerModal/`).

| | Player window | Player page |
|---|---|---|
| **What for** | A quick check, opened from a player's name anywhere | Everything about him in one place, at an address that can be shared |
| **Where** | `PlayerModal.tsx`, held for every page by `BaseballPlayerCardProvider` | `BaseballPlayerPage.tsx`, at `/mlb/player/<id>` and `/collegebaseball/player/<id>` |
| **Header** | Face, club, **player id with a copy control**, position, scouts' overall, facts, current injury, contract line | The same, with his name and "Copy link to this page" |
| **Ratings and potential** | His own role, positions and familiarity; ratings outside his role folded away | All of it laid out, ratings beside potential |
| **Statistics** | His latest season's lines | Career by season, postseason, fielding, a season's game log (each game opens its page), and splits by month, opponent, and home or away |
| **Injuries, awards, contract** | Yes | Yes |
| **Scouting actions** | Yes | Yes |

The window's "Visit player page" button goes to the page.

## Who sees what

A link names the player, not a view of him. The page asks for the player as
the viewer's own organisation (`GET scouting/player/<id>?org_id=`), so
ratings and potentials are that club's scouts' view, estimated or precise by
what it has unlocked, and a scouting action on the page spends its own
points. Nothing about another club's view is in the address. A signed-in
user with no club in the league sees a message and no player.

## The other windows

The same `PlayerModal` serves free agency (`context="freeAgency"`: what he is
asking, the auction, an offer button), international signings
(`context="ifa"`: the auction) and recruiting (a high school player, drawn by
`BaseballScouting/HSScoutingContent.tsx`). All use `PlayerHeader`, so all
show the player id and the page button.

## Where things are

- Rules (the page's address, what the header shows, injuries, which season
  leads): `src/_utility/baseballPlayer.ts`, tested by
  `node --test scripts/testBaseballPlayer.cjs`.
- Data beyond the scouting view (injuries, awards, season totals, career,
  game log, splits): `src/_hooks/useBaseballPlayer.ts`.
- Shared pieces: `PlayerHeader.tsx`, `sections/playerPanels.tsx`,
  `sections/PlayerStatTables.tsx`, `sections/ScoutedStats.tsx`, the `tabs/`.
- Splits by month and pitching by opponent come from
  `GET stats/player/<id>/splits` (API repo); an older server leaves them out
  and the page says so.

## Details worth knowing

- League year ids do not run in step with years. A season is labelled from
  the calendar's known seasons, then the awards record, never worked out.
- The position comes from the response's own `listed_position`; the bio's
  copy is often empty.
- Stamina is shown only when the bio says there is a fatigue record.
- "Precise" follows what the club has unlocked as well as the server's
  `visibility_context`, which is not always sent.
