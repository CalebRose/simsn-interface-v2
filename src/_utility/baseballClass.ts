// College classes under five seasons of eligibility ("5 for 5"): FR, SO, JR,
// SR, GR, with no redshirt. Pure, so scripts/testBaseballClass.cjs can check it.
//
// A player's class comes from the seasons he has left, not from his contract
// year: a transfer signs a new, shorter contract, so a player with two
// seasons left is a senior whether his contract reads year 4 of 5 or 1 of 2.
// The league server uses the same rule (services/college_classes.py).

export const COLLEGE_SEASONS = 5;

/** Class abbreviations, youngest first: the order classes are listed in. */
export const COLLEGE_CLASSES = ["FR", "SO", "JR", "SR", "GR"] as const;
export type CollegeClass = (typeof COLLEGE_CLASSES)[number];

export const COLLEGE_CLASS_NAMES: Record<CollegeClass, string> = {
  FR: "Freshman",
  SO: "Sophomore",
  JR: "Junior",
  SR: "Senior",
  GR: "Graduate",
};

export const COLLEGE_CLASS_PLURALS: Record<CollegeClass, string> = {
  FR: "Freshmen",
  SO: "Sophomores",
  JR: "Juniors",
  SR: "Seniors",
  GR: "Graduates",
};

/** Seasons a contract still covers, this one included. */
export const seasonsLeft = (years: number, currentYear: number): number =>
  Math.max(0, years - currentYear + 1);

/** A college player's class from his contract's length and the year it is in. */
export const collegeClass = (years: number, currentYear: number): CollegeClass => {
  const left = Math.min(COLLEGE_SEASONS, Math.max(1, seasonsLeft(years, currentYear)));
  return COLLEGE_CLASSES[COLLEGE_SEASONS - left];
};
