# College five-for-five

College baseball is five seasons of eligibility for every player, with no
redshirt. Classes are FR, SO, JR, SR, GR.

- The rule is in `src/_utility/baseballClass.ts` (`collegeClass`,
  `seasonsLeft`), tested by `scripts/testBaseballClass.cjs`. A class is the
  seasons a player has left out of five, not his contract year, so a transfer
  on a shorter contract reads correctly. `getClassYear` in
  `_utility/baseballHelpers.ts` uses it.
- The Redshirt button, its confirmation window and the `RedshirtPlayer`
  service call are gone. The league server refuses a redshirt.
- The college roster breakdown has five class buckets and no RS column. The
  player window and page say how many seasons of eligibility are left. The
  recruit finder's roster panel counts Fr/So/Jr/Sr/Gr.
- `contract.is_extension` no longer means "redshirt" on a college contract.

The league server's side, and the one-time conversion of existing contracts,
are in its `docs/college_five_for_five.md`. The interface and that conversion
should go out together: before the conversion, a four-year senior reads as GR.
