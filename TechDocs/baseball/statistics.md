# Baseball: Statistics page

`src/components/StatsPage/BaseballStats/BaseballStatsPage.tsx`, for MLB (and
each minor league level) and college.

## Tabs (the banner's sections, `?tab=`)

| Tab | What it shows |
|---|---|
| **Club** (opens here) | The club picked, or the user's own: how the team ranks in eight headline numbers, every hitter and pitcher with a bar under each number for where it stands among the league's regulars, and the club's best games. |
| **Leaders** | The top five in each headline stat, WAR, and the season's best single games. "Full table" opens the whole list sorted that way. |
| **Batting / Pitching / Fielding** | The full leaderboards, sorted and paged by the server, one column set at a time (Standard, Advanced, Batted ball...). |
| **Teams** | Rankings (power, Elo, RPI, expected record), and team batting, pitching and fielding as numbers or league ranks. |
| **Splits** | Batting or pitching by month or by opponent: a row for each, or the players in one. Opens on the user's club; "Whole league" is a choice. |

## Filters

One bar holds across the tabs and is kept in the address: `season` (a league
year id), `type=playoff` for the postseason, `level`, and `team`. What only
one table uses (position, role, qualified or everyone, the column set, the
sort) is page state.

"Qualified" is 3.1 plate appearances or one inning for each game a team has
played, from `GET stats/qualifying`. It is the default for the league and
off when one team is picked.

## Where things are

- Columns, column sets, sort names, ranks and wording:
  `src/_utility/baseballStats.ts`, tested by
  `node --test scripts/testBaseballStats.cjs` (which also checks every
  column sorts by a name the server knows).
- Data: `src/_hooks/useBaseballStats.ts`, on `src/_hooks/useKeyedLoad.ts`.
- Tabs: `src/components/StatsPage/BaseballStats/stats/`.
- Server: API repo, `docs/stats_views.md`.

## Formats

The server gives rates as `"0.305"` and shares as fractions (`"0.147"`).
`statText` writes them as `.305` and `14.7%`; a column is a share when its
key is in `PERCENT_KEYS`.

## Before the league server is updated

The Batting, Pitching and Fielding tabs and the team totals work on the older
server. Leaders (except WAR), the club comparison, Splits, the rankings and
the single-game highs say they need the update; the Club tab falls back to
the club's plain tables. The postseason switch has no effect on team totals
until then.

## Not done

Hitting streaks, a side-by-side comparison of two players or teams, and game
logs and career lines in the player card.
