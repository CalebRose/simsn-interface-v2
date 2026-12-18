# Baseball club pages

One page per organization: `/mlb/club/<org id>` and `/collegebaseball/club/<org id>`.
For an MLB organization the MLB club stands for it and its affiliates are
listed briefly; a college program is its college club. Every team or club name
in the baseball pages leads here.

## Files

| File | What it holds |
|---|---|
| `src/components/Team/baseball/BaseballClubPage.tsx` | The route component: header, sections, this week's games |
| `src/components/Team/baseball/Club/ClubOverview.tsx` | Season and affiliates, projected lineup, last week's moves, MLB trades, trade block |
| `src/components/Team/baseball/Club/ClubHistory.tsx` | Seasons, award winners, staff history, franchise leaders, draft classes |
| `src/components/Team/baseball/BaseballClubLink.tsx` | `BaseballClubLink` and `useBaseballClubPath`: a team's name as a link to its club page |
| `src/_hooks/useBaseballClub.ts` | `useBaseballClubPage`, `useBaseballClubActivity`, `useBaseballProjectedLineup` |
| `src/_utility/baseballClub.ts` | Pure rules: the page's address, which club a team is, how seasons, terms and moves read |
| `src/models/baseball/baseballTeamPageModels.ts` | The API's shapes |
| `scripts/testBaseballClub.cjs` | Tests for the pure rules: `node --test scripts/testBaseballClub.cjs` |

The API side is described in the league server's `docs/team_pages.md`.

## Sections

**Header** (always shown): name, level, division, ballpark, the staff seats as
they are now, payroll this season (MLB), the all-time record, titles, links to
the club's roster (`/mlb/team/?org=<id>`), schedule and statistics, and "Copy
link to this page".

**Overview**

- The season shown on results pages (the one under way, or the one just played
  in the offseason): record, standing, run differential, postseason. Below it,
  each affiliate's line from its level's latest season.
- This week's games, while the season is under way.
- Projected lineup and rotation: the rotation in the order its turns come, and what the game engine would field today from the club's
  gameplan, with its next starter. The viewer's own club links to its gameplan.
- Moves in the last week: promotions, demotions and injured-list moves (MLB).
- Trades this season in which a player went on or came off the MLB roster.
- Trade block: the club's listed players and what it is looking for, read as
  the viewer's scouts see them. Shown to viewers with an MLB club.

**History**: every season (each links to that season's schedule), award
winners, who has run the club season by season, franchise leaders (top five,
regular season, with the main club) and draft classes.

## What is shown to whom

Any signed-in user can open any club's page. Nothing on it is a true rating:
the only overalls are on the trade block, from the viewer's own scouts, as on
the Trades page.

## Links to club pages

`BaseballClubLink` takes a `teamId` (any of the organization's teams) or an
`orgId`. It is a real link, so it opens in a new tab. It stops a click from
reaching a row that does something itself. A team that is no organization's
club (a national or All-Star team, level 99 and up, though filed under an
organization) renders as plain text.

Where a team's name already does something, its club page is one step away
instead:

- Schedule league table: the name filters the schedule to that team; the logo
  leads to the club page. With a team chosen, the toolbar links to its club page.
- Schedule and landing game cards open the game, so their names are not links;
  the game page's scoreboard links both clubs.

Linked today: stats team marks (every Statistics tab), stat highs, the game
scoreboard, postseason brackets, the awards page, the trade block, the injury
pages, the player header and the team column of a player's season lines,
draft results, the landing page's standings and next game.

Player names on the club page and the finance contract and service-time tables
open the player window, which links to the player page.

## Staff history

Seats are recorded by the league server from 2027 on; 2026 was filled once from
the seats as they stood and corrected by hand where known (admin panel, Data →
Staff History). The page says when the league is not recording yet.
