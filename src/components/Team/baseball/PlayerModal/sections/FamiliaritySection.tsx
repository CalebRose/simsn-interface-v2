import { FC, useEffect, useState } from "react";
import { BaseballService } from "../../../../../_services/baseballService";
import {
  FamiliarityPosition,
  FamiliarityTier,
  PlayerFamiliarityResponse,
} from "../../../../../models/baseball/baseballPracticeModels";
import { penaltyPercent } from "../../../../../_utility/baseballLineupPlan";
import { ratingColor, gradeColor } from "../../baseballColorConfig";

// The position ratings a player window shows, with the familiarity code
// each one is paired with. DH has a rating and no familiarity.
const POSITIONS: Array<{ code: string; label: string; ratingKey: string }> = [
  { code: "c", label: "C", ratingKey: "c_rating" },
  { code: "fb", label: "1B", ratingKey: "fb_rating" },
  { code: "sb", label: "2B", ratingKey: "sb_rating" },
  { code: "tb", label: "3B", ratingKey: "tb_rating" },
  { code: "ss", label: "SS", ratingKey: "ss_rating" },
  { code: "lf", label: "LF", ratingKey: "lf_rating" },
  { code: "cf", label: "CF", ratingKey: "cf_rating" },
  { code: "rf", label: "RF", ratingKey: "rf_rating" },
  { code: "p", label: "P", ratingKey: "sp_rating" },
];

const TIER_TONE: Record<FamiliarityTier, string> = {
  Proficient: "bg-(--accent-success)/15 text-(--accent-success)",
  Capable: "bg-(--sport-surface-2) text-(--text-primary)",
  Learning: "bg-(--accent-warning)/20 text-(--accent-warning)",
  Unfamiliar: "bg-(--accent-error)/15 text-(--accent-error)",
};

interface FamiliaritySectionProps {
  playerId: number;
  /** The viewing organisation: it sees scores for its own players, tiers for others. */
  orgId: number;
  /** Numeric ratings by key, when the viewer has them. */
  attributes?: Record<string, number>;
  /** Letter grades by key, for college views. */
  letterGrades?: Record<string, string>;
}

/**
 * How ready a player is to field each position: his tier everywhere he has
 * any experience, with the score and current penalty for the organisation
 * that holds him. Shown with his attributes, beside each position's rating.
 */
export const FamiliaritySection: FC<FamiliaritySectionProps> = ({
  playerId,
  orgId,
  attributes,
  letterGrades,
}) => {
  const [data, setData] = useState<PlayerFamiliarityResponse | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (!playerId) return;
    let current = true;
    setData(null);
    setFailed(false);
    BaseballService.GetPlayerFamiliarity(playerId, orgId || undefined)
      .then((response) => {
        if (current) setData(response);
      })
      .catch((cause: unknown) => {
        console.error(`Player window: familiarity for player ${playerId} failed`, cause);
        if (current) setFailed(true);
      });
    return () => {
      current = false;
    };
  }, [playerId, orgId]);

  if (failed) {
    return (
      <section className="rounded-xl bg-(--sport-surface-2)/50 p-3 text-left text-xs text-(--accent-error)">
        Positional familiarity could not be loaded.
      </section>
    );
  }
  // Nothing to show until the league has familiarity installed.
  if (!data || !data.installed) return null;

  const byCode = new Map<string, FamiliarityPosition>(
    data.positions.map((position) => [position.position_code, position]),
  );
  const rows = POSITIONS.filter(
    (position) =>
      byCode.has(position.code) ||
      attributes?.[position.ratingKey] != null ||
      letterGrades?.[position.ratingKey] != null,
  );
  if (rows.length === 0) return null;

  return (
    <section className="rounded-xl bg-(--sport-surface-2)/50 p-3 text-left">
      <h3 className="text-sm font-semibold text-(--text-primary)">
        Positions and familiarity
      </h3>
      <p className="mb-2 text-xs text-(--text-muted)">
        {data.exact
          ? "A player fielding a position he is not ready for at his level plays it worse until he learns it. Proficient means no penalty."
          : "How ready he is at each position. Only his own organisation sees the exact score."}
        {data.intensity === 0
          ? " The league is not applying familiarity penalties this season."
          : ""}
      </p>
      <ul className="grid grid-cols-2 gap-1.5 sm:grid-cols-3">
        {rows.map((position) => {
          const familiarity = byCode.get(position.code);
          const tier: FamiliarityTier = familiarity?.tier ?? "Unfamiliar";
          const number = attributes?.[position.ratingKey];
          const grade = letterGrades?.[position.ratingKey];
          const penalty = penaltyPercent(familiarity?.penalty);
          return (
            <li
              key={position.code}
              className="flex items-center gap-2 rounded-lg bg-(--sport-surface) px-2 py-1 text-sm"
              title={
                familiarity && !familiarity.played
                  ? "Carried over from a related position; he has not played here."
                  : undefined
              }
            >
              <span className="w-7 font-semibold">{position.label}</span>
              <span className="w-7 text-right tabular-nums">
                {number != null ? (
                  <span className={ratingColor(number)}>{Math.round(number)}</span>
                ) : grade ? (
                  <span className={gradeColor(grade)}>{grade}</span>
                ) : (
                  <span className="text-(--text-muted)">–</span>
                )}
              </span>
              <span
                className={`ml-auto whitespace-nowrap rounded px-1.5 py-0.5 text-[0.7rem] font-semibold ${TIER_TONE[tier]}`}
              >
                {tier}
                {penalty ? ` −${penalty}%` : ""}
              </span>
              {familiarity?.familiarity != null && (
                <span
                  className="w-7 text-right text-xs tabular-nums text-(--text-muted)"
                  title="Familiarity, 0 to 100"
                >
                  {Math.round(familiarity.familiarity)}
                </span>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
};
