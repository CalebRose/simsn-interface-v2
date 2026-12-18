import { FC } from "react";
import {
  DisplayValue,
  Player,
  PlayerRatings,
} from "../../../../models/baseball/baseballModels";
import { PositionCode } from "../../../../models/baseball/baseballGameplanModels";
import {
  FamiliarityPosition,
  FamiliarityTier,
} from "../../../../models/baseball/baseballPracticeModels";
import { resolveDisplayValue } from "../../../../_utility/baseballHelpers";
import { penaltyPercent } from "../../../../_utility/baseballLineupPlan";
import { staminaColor } from "../../../Team/baseball/baseballColorConfig";
import { PositionRatingKey } from "../BaseballGameplanConstants";

// The small read-outs the lineup board repeats on the field, in a depth
// chart and in the list of candidates: a rating, a familiarity marker,
// stamina, a bat hand. All take the theme's colours.

/** A player's rating at a position, as the API sent it (number, grade or hidden). */
export const positionRating = (
  player: Player,
  position: PositionCode,
): DisplayValue => {
  const key = PositionRatingKey[position] as keyof PlayerRatings;
  return (player.ratings?.[key] ?? null) as DisplayValue;
};

/** True when the organisation's scouts have only an estimate of his ratings. */
export const isEstimated = (player: Player): boolean =>
  !player.visibility_context?.attributes_precise;

/**
 * One rating. An estimate is marked with a dotted underline and says so on
 * hover and to screen readers; a hidden value is a dash.
 */
export const Rating: FC<{
  value: DisplayValue;
  estimated?: boolean;
  classes?: string;
}> = ({ value, estimated = false, classes = "" }) => {
  const shown = resolveDisplayValue(value);
  if (value == null) {
    return <span className={`text-(--text-muted) ${classes}`}>–</span>;
  }
  return (
    <span
      className={`tabular-nums ${shown.colorClass} ${estimated ? "underline decoration-dotted decoration-(--text-muted) underline-offset-2" : ""} ${classes}`}
      title={estimated ? "Your scouts' estimate" : undefined}
    >
      {shown.text}
      {estimated && <span className="sr-only"> (estimate)</span>}
    </span>
  );
};

/** The chip colours for each tier, wherever a tier is shown. */
export const TIER_TONE: Record<FamiliarityTier, string> = {
  Proficient: "bg-(--accent-success)/15 text-(--accent-success)",
  Capable: "bg-(--sport-surface-2) text-(--text-primary)",
  Learning: "bg-(--accent-warning)/20 text-(--accent-warning)",
  Unfamiliar: "bg-(--accent-error)/15 text-(--accent-error)",
};

const TIER_DOT: Record<FamiliarityTier, string> = {
  Proficient: "bg-(--accent-success)",
  Capable: "bg-(--text-muted)",
  Learning: "bg-(--accent-warning)",
  Unfamiliar: "bg-(--accent-error)",
};

/** What a familiarity record means, in a sentence, for a tooltip. */
const familiarityTitle = (
  tier: FamiliarityTier,
  familiarity: FamiliarityPosition | null,
  intensity: number,
): string => {
  const parts = [`${tier} here.`];
  if (familiarity?.familiarity != null) {
    parts.push(`Familiarity ${Math.round(familiarity.familiarity)} of 100.`);
  }
  if (familiarity && !familiarity.played) {
    parts.push("Carried over from a related position; he has not played here.");
  }
  const penalty = penaltyPercent(familiarity?.penalty);
  if (penalty) {
    parts.push(`Fields ${penalty}% worse here until he learns it.`);
  } else if (tier !== "Proficient" && intensity === 0) {
    parts.push("The league is not applying familiarity penalties this season.");
  }
  return parts.join(" ");
};

interface FamiliarityMarkProps {
  /**
   * His record at the position: undefined when familiarity is not known for
   * him (nothing is drawn), null when he has none there.
   */
  familiarity: FamiliarityPosition | null | undefined;
  /** How hard the league applies the penalty, 0 to 1. */
  intensity: number;
  /** dot: a coloured dot for the field. chip: the tier and penalty in words. */
  variant?: "dot" | "chip";
}

/** How ready a player is at a position. Nothing for the DH, which has no familiarity. */
export const FamiliarityMark: FC<FamiliarityMarkProps> = ({
  familiarity,
  intensity,
  variant = "chip",
}) => {
  if (familiarity === undefined) return null;
  const tier: FamiliarityTier = familiarity?.tier ?? "Unfamiliar";
  const title = familiarityTitle(tier, familiarity, intensity);
  const penalty = penaltyPercent(familiarity?.penalty);
  if (variant === "dot") {
    return (
      <span
        title={title}
        className={`inline-block h-2 w-2 shrink-0 rounded-full ${TIER_DOT[tier]}`}
      >
        <span className="sr-only">{tier}</span>
      </span>
    );
  }
  return (
    <span
      title={title}
      className={`inline-block whitespace-nowrap rounded px-1.5 py-0.5 text-[0.7rem] font-semibold ${TIER_TONE[tier]}`}
    >
      {tier}
      {penalty ? ` −${penalty}%` : ""}
    </span>
  );
};

/** Stamina as a short bar and a number; 100 when the player has no fatigue record yet. */
export const Stamina: FC<{ player: Player }> = ({ player }) => {
  const stamina = Math.round(player.stamina ?? 100);
  return (
    <span
      className="inline-flex items-center gap-1"
      title={`Stamina ${stamina} of 100`}
    >
      <span className="h-1.5 w-8 overflow-hidden rounded-full bg-(--sport-surface-2)">
        <span
          className="block h-full rounded-full bg-current"
          style={{ width: `${stamina}%` }}
        />
      </span>
      <span className={`tabular-nums text-xs ${staminaColor(stamina)}`}>
        {stamina}
      </span>
    </span>
  );
};

/** "Injured" with the injury and weeks left on hover; nothing for a healthy player. */
export const InjuryMark: FC<{ player: Player }> = ({ player }) => {
  if (!player.is_injured) return null;
  const detail = (player.injury_details ?? [])
    .map(
      (injury) =>
        `${injury.injury_name}, ${injury.weeks_remaining} ${injury.weeks_remaining === 1 ? "week" : "weeks"} left`,
    )
    .join("; ");
  return (
    <span
      title={detail || "Injured"}
      className="inline-block whitespace-nowrap rounded bg-(--accent-error)/15 px-1.5 py-0.5 text-[0.7rem] font-semibold text-(--accent-error)"
    >
      Injured
    </span>
  );
};
