# Baseball: Schedule and Postseason pages

## Schedule

`src/components/Schedule/BaseballSchedule/BaseballScheduleView.tsx`, for MLB
(and each minor league level) and college.

Two choices decide what is shown:

| | Day | Week | Month | Season |
|---|---|---|---|---|
| **Whole league** | every game as a scoreboard card | a row per series, a column per day | every team's record, runs and record by week | every team's record, runs and record by month |
| **One team** | its game | its series as scoreboard cards | totals, then a grid of weeks and days | totals, then every month's grid |

- The span is the banner's section tabs (`?tab=`). The team (or
  `team=all`), `season`, `week`, `day`, `level` and `conf` are in the address
  too, so a view can be linked to and the back button from a game returns
  to it.
- A month is twelve of 4, 4 and 5 weeks; weeks past 52 are "Postseason".
  Only weeks that have games are stops when stepping.
- Totals count the regular season; postseason games are labelled and
  counted apart.
- College league-wide views open on the coach's conference.
- A team's day or week shows both sides' lineups under each game: who
  started a played game (from its box score), and for a game still to come
  the probable starter and lineup from each club's gameplan as it stands
  (`GET team-pages/game/<id>/preview`: the rotation turn the game falls on,
  and the lineup set against the other starter's hand). Until that endpoint
  is deployed the probable lineups say so.
- Rules: `src/_utility/baseballSchedule.ts`, tested by
  `node --test scripts/testBaseballSchedule.cjs`. Data:
  `src/_hooks/useBaseballSchedule.ts`.
- Server: `GET schedule` for lists of games, `GET schedule/summary` for the
  league-wide month and season tables (API repo, `docs/schedule_api.md`).
  Until the summary endpoint is deployed those two views say so; everything
  else works on the older server.

## Postseason

`src/components/SpecialEvents/BaseballEvents/BaseballPostseasonPage.tsx`, one
page per league with sections on the banner (`?tab=`):

- **MLB** (`/mlb/playoffs/`): Playoffs (MLB by league, and each minor
  league), All-Star Game (`?tab=allstar`), World Baseball Classic
  (`?tab=wbc`).
- **College** (`/collegebaseball/playoffs/`): Conference tournaments
  (`?tab=tournaments`) and the National tournament (regionals, super
  regionals, World Series).

`/mlb/allstar/`, `/mlb/wbc/` and `/collegebaseball/tournament/` redirect to
their section.

Each series in a bracket lists its games: a played one opens its game page
(box score, plays, replay), one still to play says its week and day. A
college double-elimination group's games open the same way. The games come
with the bracket (`games` on each series); an older server sends none and
the list is simply not shown.

Everything is read from the API for the season shown (`special-events`,
`playoffs/bracket`, `playoffs/pending-games`, `allstar/<id>/results`,
`wbc/<id>/teams` and `rosters`), not from the bootstrap, which only carries
the current league year. Each section opens on the newest season that has
its event: a WBC is played before a season, the playoffs after one.

Rules: `src/_utility/baseballPostseason.ts`, tested by
`node --test scripts/testBaseballPostseason.cjs`. Data:
`src/_hooks/useBaseballPostseason.ts`.
