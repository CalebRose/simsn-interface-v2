# League calendar (baseball and volleyball)

**For:** developers changing the calendar page, the "Coming up" panels or the countdown chips.
**Written:** 2026-12-06. The APIs are described in each backend's handoff: baseball `docs/LEAGUE_CALENDAR.md`, volleyball `docs/interface-handoff/02-api-reference.md` section 23.

## Where things are

| Piece | File |
|---|---|
| The site's one event shape | [leagueCalendar.ts](../src/models/leagueCalendar.ts) |
| Raw API types and fetches | `GetCalendar` in [baseballService.tsx](../src/_services/baseballService.tsx), `getCalendar` in [volleyballService.ts](../src/_services/volleyballService.ts) |
| Adapters, time precision, college/pro category lists | [leagueCalendarService.ts](../src/_services/leagueCalendarService.ts) |
| Formatting, day grouping, ordering | [leagueCalendar.ts](../src/_utility/leagueCalendar.ts) |
| Polling hook and per-sport sources | [useLeagueCalendar.ts](../src/_hooks/useLeagueCalendar.ts) |
| Agenda, "Coming up" panel, banner countdown | [LeagueCalendar.tsx](../src/components/Common/LeagueCalendar.tsx) |
| Pages | `/mlb/calendar/`, `/collegebaseball/calendar/`, `/cvb/calendar`, `/pvb/calendar` |
| Tests | `node --test scripts/testLeagueCalendar.cjs` |

Only the adapters read the APIs' field names (snake_case for baseball, PascalCase for volleyball).

## Times are fuzzed on purpose

Recruiting, game simulation, free agency and the other processing steps show only the **part of the day** they run in, never the minute: "Tue evening", not "Tue 7:00 PM" or "in 42 min". This keeps people from waiting until the last minute to make changes before a step runs.

- The parts of the day, in the viewer's zone: early morning (before 5 AM), morning (5 AM to noon), afternoon (noon to 5 PM), evening (5 to 9 PM), night (after 9 PM).
- **Exact:** baseball `draft` and `season`; volleyball `season`, and the `draft` step of `pro_offseason`. The draft is exact so everyone joins at once. Everything else is fuzzed (`timePrecision: "dayPart"`).
- A fuzzed event must not give its time away anywhere: not in text, a `title`, a `<time dateTime>` (it gets the date only), or its place in a list. Within a part of the day, exact events are listed before fuzzed ones for this reason.
- Once a fuzzed event's part of the day is over and it has not run, it shows "Due soon", never "Any minute now".
- The volleyball banner's "Next advance" follows the same rule.

This is a display rule only. The exact times are still in the API responses (and so in the browser's network tab), in the volleyball broadcast air times and in the `.ics` feeds. To make the rule hold everywhere, the APIs would have to send coarse times for these categories. The site offers no subscribe button for that reason.

## Fetching

Every view asks for the same window: from the start of the current hour, 180 days ahead (`CALENDAR_HORIZON_DAYS`). Viewers in the same hour then share the APIs' 60-second caches, and the page narrows the range on the client. Views poll every 3 minutes and when the tab is shown again. An error stays inside its panel; the countdown chip shows nothing.

College pages ask only for college categories: baseball `games`, `postseason`, `recruiting`, `season`; volleyball `college_matches`, `college_postseason`, `recruiting`, `offseason`, `season`. Pro volleyball pages get `pro_matches`, `pro_postseason`, `pro_offseason`, `season`.
