# College recruit finder

The first tab of the college recruiting page (`/collegebaseball/recruiting/`,
"Find recruits"). It replaces the old scouting-pool table. The board ("My
board") is still the only place recruiting points are spent.

## Files

| File | What it holds |
|---|---|
| `src/components/Team/baseball/Recruiting/RecruitFinder.tsx` | The finder: search, results, compare, side panel; board and pass actions |
| `…/Recruiting/RecruitFilters.tsx` | The search controls and the chips for what is applied |
| `…/Recruiting/RecruitTable.tsx` | The results table, sorted on the server |
| `…/Recruiting/RecruitCompare.tsx` | Up to four recruits side by side |
| `…/Recruiting/RecruitSidePanel.tsx` | Roster by position and class; saved searches |
| `…/Recruiting/recruitDisplay.tsx` | Stars, status chip, interest gauge, school logos, position chips |
| `src/_hooks/useBaseballRecruitFinder.ts` | `useRecruitFinder`, `useRosterNeeds`, `useSavedRecruitSearches` |
| `src/_utility/baseballRecruitFinder.ts` | Pure rules: a search to and from the address, the server query, chips, columns, saved searches |
| `src/models/baseball/baseballRecruitFinderModels.ts` | The API's shapes |
| `scripts/testBaseballRecruitFinder.cjs` | `node --test scripts/testBaseballRecruitFinder.cjs` |

The API side is the league server's `docs/recruit_finder.md`.

## How it works

- **The search lives in the address** (`?pos=SS&stars=3&comp=1`), beside the
  page's `?tab=`. That is what makes a search saveable and shareable, and why
  it survives opening the board and coming back.
- **Filters:** position players or pitchers; a position he can play or has
  played; stars; bats and throws; schools on him; on or off your board; home
  area; name; hide signed (on by default); only those you have scouted; the
  ones you passed on.
- **Each row:** add to or take off the board, pass, tick to compare; stars; the
  positions he plays, coloured by readiness for college (defensive
  familiarity); status; the blurred interest gauge; the logos of the schools
  leading on him, the program's own first when it has points on him.
- **Columns** switch between potentials and high-school stats. Every heading
  sorts the whole pool on the server, including familiarity, interest and
  schools.
- **Pass** hides a recruit from the program's searches until he is brought
  back from "Show the ones you passed on". A recruit on the board cannot be
  passed on until he is taken off it.
- **Your roster** (side panel) counts the roster by position and class;
  pressing a position searches for it.
- **Saved searches** are kept in the browser (`localStorage`), per program.

## Fog of war

A recruit's potentials are "?" until the program scouts him (press his name).
The server hides them before it sorts or filters, so a potential sort orders
only scouted recruits. Familiarity is shown as a tier, never a score. Stars,
high-school stats and status are public, as before.
