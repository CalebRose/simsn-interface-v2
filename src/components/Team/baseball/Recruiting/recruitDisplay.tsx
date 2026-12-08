/**
 * How a recruit reads on the finder, the compare panel and wherever else
 * recruits are listed: his stars, where his recruitment stands, the schools
 * on him and the positions he can play.
 */
import { FC } from "react";
import { SimCollegeBaseball } from "../../../../_constants/constants";
import {
  RecruitStatusTone,
  familiarityTitle,
  shownPositions,
  statusTone,
} from "../../../../_utility/baseballRecruitFinder";
import { getLogo } from "../../../../_utility/getLogo";
import { useSimBaseballStore } from "../../../../context/SimBaseballContext";
import {
  FamiliarityTier,
  RecruitFamiliarity,
  RecruitInterest,
  RecruitStatus,
} from "../../../../models/baseball/baseballRecruitFinderModels";

export const RecruitStars: FC<{ rating: number | null | undefined }> = ({ rating }) => {
  if (!rating) return <span className="text-(--text-muted)">–</span>;
  return (
    <span className="whitespace-nowrap" aria-label={`${rating} of 5 stars`}>
      <span aria-hidden className="text-(--accent-warning)">
        {"★".repeat(rating)}
      </span>
      <span aria-hidden className="text-(--text-muted)/40">
        {"★".repeat(5 - rating)}
      </span>
    </span>
  );
};

const chip = "inline-block whitespace-nowrap rounded-md px-1.5 py-0.5 text-xs font-semibold";

const STATUS_CLASS: Record<RecruitStatusTone, string> = {
  signed: "bg-(--sport-surface-2) text-(--text-muted)",
  soon: "bg-(--accent-error)/15 text-(--accent-error)",
  narrowing: "bg-(--accent-warning)/15 text-(--accent-warning)",
  listening: "bg-(--accent-primary)/15 text-(--accent-primary)",
  open: "bg-(--accent-success)/15 text-(--accent-success)",
};

/** "Open", "May Sign Soon", "Signed to ABC". */
export const RecruitStatusChip: FC<{ status: string }> = ({ status }) => (
  <span className={`${chip} ${STATUS_CLASS[statusTone(status)]}`}>{status}</span>
);

const INTEREST_CLASS: Record<RecruitInterest, string> = {
  Low: "text-(--text-muted)",
  Medium: "text-(--text-primary)",
  High: "text-(--accent-warning)",
  "Very High": "text-(--accent-error)",
};
const INTEREST_BARS: Record<RecruitInterest, number> = {
  Low: 1,
  Medium: 2,
  High: 3,
  "Very High": 4,
};

/** All schools' interest in him together, as your staff reads it. */
export const RecruitInterestGauge: FC<{ gauge: RecruitInterest }> = ({ gauge }) => (
  <span
    className={`inline-flex items-center gap-1.5 whitespace-nowrap text-xs font-semibold ${INTEREST_CLASS[gauge]}`}
    title="All schools' interest in him together, as your staff reads it"
  >
    <span aria-hidden className="inline-flex items-end gap-px">
      {[1, 2, 3, 4].map((bar) => (
        <span
          key={bar}
          className={`w-1 rounded-sm ${bar <= INTEREST_BARS[gauge] ? "bg-current" : "bg-(--text-muted)/25"}`}
          style={{ height: `${4 + bar * 2}px` }}
        />
      ))}
    </span>
    {gauge}
  </span>
);

/**
 * The logos of the schools leading on a recruit, the viewer's own first when
 * it has points on him, or the school he signed with.
 */
export const RecruitSchools: FC<{ recruiting: RecruitStatus; ownTeamId?: number }> = ({
  recruiting,
  ownTeamId,
}) => {
  const { allTeams } = useSimBaseballStore();
  const name = (teamId: number) =>
    allTeams.find((team) => team.team_id === teamId)?.team_full_name ?? "A school";
  const logo = (teamId: number, label: string) => (
    <img
      key={teamId}
      src={getLogo(SimCollegeBaseball, teamId, false)}
      alt={label}
      title={label}
      className="h-5 w-5 object-contain"
    />
  );

  const signed = recruiting.committed_to;
  if (signed) {
    return signed.team_id ? (
      <span className="inline-flex items-center gap-1 text-xs text-(--text-muted)">
        {logo(signed.team_id, `Signed with ${name(signed.team_id)}`)}
        <span className="sr-only">Signed with {name(signed.team_id)}</span>
      </span>
    ) : (
      <span className="text-xs text-(--text-muted)">{signed.org_abbrev}</span>
    );
  }
  const mine = recruiting.your_points > 0 && ownTeamId ? [ownTeamId] : [];
  const others = recruiting.competitor_team_ids.filter((teamId) => teamId !== ownTeamId);
  if (mine.length + others.length === 0) {
    return <span className="text-xs text-(--text-muted)">Nobody yet</span>;
  }
  return (
    <span className="inline-flex flex-wrap items-center gap-0.5">
      {mine.map((teamId) => logo(teamId, `You: ${recruiting.your_points} points`))}
      {others.map((teamId) => logo(teamId, name(teamId)))}
    </span>
  );
};

const TIER_CLASS: Record<FamiliarityTier, string> = {
  Proficient: "bg-(--accent-success)/15 text-(--accent-success)",
  Capable: "bg-(--accent-primary)/15 text-(--accent-primary)",
  Learning: "bg-(--accent-warning)/15 text-(--accent-warning)",
  Unfamiliar: "bg-(--sport-surface-2) text-(--text-muted)",
};

/**
 * The positions a recruit can play, most familiar first, coloured by how
 * ready he is there for college. A dotted edge marks one he has not played.
 */
export const RecruitPositions: FC<{ rows: RecruitFamiliarity[]; limit?: number }> = ({
  rows,
  limit = 3,
}) => {
  const shown = shownPositions(rows, limit);
  if (shown.length === 0) return <span className="text-(--text-muted)">–</span>;
  return (
    <span className="inline-flex items-center gap-1">
      {shown.map((row) => (
        <span
          key={row.position}
          title={familiarityTitle(row)}
          className={`${chip} ${TIER_CLASS[row.tier]} ${row.played ? "" : "border border-dashed border-current/50"}`}
        >
          {row.position}
          <span className="sr-only">
            {" "}
            {row.tier.toLowerCase()}
            {row.played ? "" : ", not played"}
          </span>
        </span>
      ))}
    </span>
  );
};

/** What the position colours mean, for under a table. */
export const FamiliarityLegend: FC = () => (
  <span className="inline-flex flex-wrap items-center gap-x-3 gap-y-1">
    <span>Positions, by readiness for college:</span>
    {(["Proficient", "Capable", "Learning", "Unfamiliar"] as const).map((tier) => (
      <span key={tier} className="inline-flex items-center gap-1">
        <span className={`${chip} ${TIER_CLASS[tier]}`}>SS</span>
        {tier}
      </span>
    ))}
    <span className="inline-flex items-center gap-1">
      <span className={`${chip} border border-dashed border-current/50`}>SS</span>
      has not played there
    </span>
  </span>
);
