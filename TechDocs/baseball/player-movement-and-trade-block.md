# Baseball: Player Movement and the trade block

## Player Movement (`/mlb/movement/`)

`src/components/Team/baseball/BaseballMovementPage.tsx`. One page for moves
inside an MLB organization: every player at every level (MLB to unassigned),
with the injured list under each level.

- **A row** shows position, name (opens the player window), age, the club's
  own scouts' overall, his season in a line, salary and contract year, and
  chips for an injury, an injured-list term, the trade block and a forced
  move.
- **Move** opens a row: every other level, the injured list, a trade block
  note, and release (two presses). A row can also be dragged onto a level.
  Every move is made as it is pressed, through the existing transaction
  endpoints, and the page reads the organization again.
- **The top panel** lists what needs attention: forced moves to acknowledge,
  levels over or under a limit (naming who would be moved), hurt players on
  an active roster, and healthy players free to leave the injured list.
- **"What you are looking for"** at the bottom is the club's trade block
  needs.

The Roster page shows a notice (`Movement/ForcedMoveNotice.tsx`) while the
club has a forced move it has not put right.

## The rules (enforced by the league server)

| Rule | |
|---|---|
| Roster limits | In season, a level over its limit when games are simulated loses its lowest-rated surplus, by the club's own scouts' overall, to the unassigned level. Each move is recorded and shown until acknowledged or the player is moved again. |
| Offseason | A level may hold any number. |
| Unassigned | No limit; a warning over 40. |
| Injured list | Does not count against a limit. In season only a hurt player may be placed, and he stays a minimum term (two weeks by default) from when he was placed. |

`src/_utility/baseballMovement.ts` explains the same rules before a move is
tried (which buttons are disabled and why, who a limit would cost), and is
tested by `node --test scripts/testBaseballMovement.cjs`. The server is the
authority: a refused move shows the server's reason.

## Trade block

A tab on the Trades page (`Trades/TradeBlock.tsx`): every listed player in
the league as the viewer's own scouts see him, sortable, with the club's
note and a "Start a trade" button that opens a new trade with him in it;
and what each club says it is looking for.

## Where things are

- Data: `src/_hooks/useBaseballMovement.ts`
  (`GET transactions/movement/<org>`, `GET trade-block`).
- Models: `src/models/baseball/baseballMovementModels.ts`.
- Server: API repo `services/roster_rules.py`, `docs/roster_rules.md`,
  `migrations/season2_roster_rules.sql`.

## Before the league server is updated

The page says it needs the update. Once the server is updated but the
migration has not run, the page works with limits as warnings only, no
injured-list terms, and no trade block.
