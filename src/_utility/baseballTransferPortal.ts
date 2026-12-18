// College transfer portal rules shared by the baseball Transfer Portal page:
// where the window stands, what a week's points can be spent on, and what a
// save has to send. The API enforces all of this.

export type PortalStatus = "pending" | "active" | "complete";

interface PortalStateLike {
  installed: boolean;
  enabled: boolean;
  status: PortalStatus;
  current_week: number;
  total_weeks: number;
}

/** Where the portal stands, in a sentence. */
export const portalWindowNote = (state: PortalStateLike | null | undefined): string => {
  if (!state) return "";
  if (!state.installed) return "The league has not turned on the transfer portal yet.";
  if (!state.enabled) {
    return "The transfer portal is switched off this year. Players nobody signs are placed as walk-ons when the draft ends.";
  }
  if (state.status === "pending") {
    return "The portal opens once the draft is complete. Players cut before then are already waiting in it, and you can cut players of your own until it closes.";
  }
  if (state.status === "complete") {
    return "The portal has closed. Players nobody recruited were placed as walk-ons or left the game.";
  }
  const left = state.total_weeks - state.current_week;
  return `Week ${state.current_week} of ${state.total_weeks}. ${
    left <= 0
      ? "This is the last week: every player with any interest signs with his leader when it processes."
      : `${left} week${left === 1 ? "" : "s"} after this one. A player commits sooner each week, and in the last week everyone with any interest signs.`
  }`;
};

interface PortalPlayerLike {
  player_id: number;
  status: string;
  cut_by_me: boolean;
  my_points_this_week: number;
}

/** Why a program cannot put points on a player; null when it can. */
export const portalPointsBlock = (
  state: PortalStateLike,
  player: PortalPlayerLike,
): string | null => {
  if (state.status === "pending") return "Points can be spent once the portal opens.";
  if (state.status === "complete") return "The portal has closed.";
  if (player.status !== "available") return "He has already signed.";
  if (player.cut_by_me) return "You cut him, so you cannot recruit him back this year.";
  return null;
};

/** A program's points this week with its unsaved changes counted in. */
export const portalWeek = (
  pointsPerWeek: number,
  players: PortalPlayerLike[],
  drafts: Record<number, number>,
): { spent: number; remaining: number } => {
  const spent = players.reduce(
    (sum, player) => sum + (drafts[player.player_id] ?? player.my_points_this_week),
    0,
  );
  return { spent, remaining: pointsPerWeek - spent };
};

/** Points held to what one player may be given: whole, from 0 to the cap. */
export const clampPortalPoints = (points: number, maxPerPlayer: number): number =>
  Math.min(maxPerPlayer, Math.max(0, Math.round(Number.isFinite(points) ? points : 0)));

/** The players whose points differ from what is saved: what a save sends. */
export const portalChanges = (
  players: PortalPlayerLike[],
  drafts: Record<number, number>,
): { player_id: number; points: number }[] =>
  players
    .filter(
      (player) =>
        player.player_id in drafts &&
        drafts[player.player_id] !== player.my_points_this_week,
    )
    .map((player) => ({
      player_id: player.player_id,
      points: drafts[player.player_id],
    }));

/** "Junior · 3 years left": with five seasons of eligibility, a junior has three. */
export const eligibilityText = (classYear: string, yearsLeft: number): string =>
  `${classYear} · ${yearsLeft} year${yearsLeft === 1 ? "" : "s"} left`;
