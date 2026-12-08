import { FC } from "react";
import { SimCollegeBaseball } from "../../../../_constants/constants";
import { useKeyedLoad } from "../../../../_hooks/useKeyedLoad";
import { BaseballService } from "../../../../_services/baseballService";
import {
  SCOUTING_ACTION_COSTS,
  SCOUTING_ACTION_LABELS,
  getHSClassYear,
} from "../../../../_utility/baseballHelpers";
import { headerFromScouting } from "../../../../_utility/baseballPlayer";
import { getLogo } from "../../../../_utility/getLogo";
import {
  ScoutingBudget,
  ScoutingPlayerResponse,
} from "../../../../models/baseball/baseballScoutingModels";
import { SportButton, SportChip } from "../../../Common/SportKit";
import { SportFact } from "../../../Common/SportTable";
import { gradeColor } from "../baseballColorConfig";
import { PlayerHeader } from "../PlayerModal/PlayerHeader";
import {
  PlayerGroupTitle,
  PlayerNote,
  PlayerPanel,
  PrecisionNote,
} from "../PlayerModal/sections/playerPanels";
import { ScoutReport, ScoutedStatLines } from "../PlayerModal/sections/ScoutedStats";
import {
  PITCH_POTENTIAL_GROUPS,
  POS_POTENTIAL_GROUPS,
} from "../PlayerModal/utils/attributeGroups";

// The steps of scouting a high school player, each needing the one before.
const HS_ACTION_PROGRESSION: { action: string; prereq?: string }[] = [
  { action: "hs_report" },
  { action: "recruit_potential_fuzzed", prereq: "hs_report" },
  { action: "recruit_potential_precise", prereq: "recruit_potential_fuzzed" },
];

interface HSScoutingContentProps {
  player: ScoutingPlayerResponse;
  orgId: number;
  leagueYearId: number;
  scoutingBudget: ScoutingBudget | null;
  isUnlocking: boolean;
  onUnlock: (actionType: string) => void;
}

/**
 * A high school player as a college program sees him: who he is, the
 * scouting steps taken and still to take, what they have turned up, and
 * where the program stands in recruiting him.
 */
export const HSScoutingContent: FC<HSScoutingContentProps> = ({
  player,
  orgId,
  leagueYearId,
  scoutingBudget,
  isUnlocking,
  onUnlock,
}) => {
  const bio = player.bio;
  const vis = player.visibility;
  const potentials = player.potentials;
  const isPitcher = bio.ptype === "Pitcher";
  const classYear = getHSClassYear(bio.age);
  const recruiting = useKeyedLoad(
    leagueYearId ? `${bio.id}:${leagueYearId}:${orgId}` : null,
    () => BaseballService.GetRecruitingPlayer(bio.id, leagueYearId, orgId),
    {
      what: "Recruit window: recruiting detail",
      failed: "Where he stands in recruiting could not be loaded.",
    },
  );
  const recruit = recruiting.data;

  const info = headerFromScouting(bio.id, player, "High school");
  info.facts.unshift(["Class", classYear.label]);
  const pitches = [
    bio.pitch1_name,
    bio.pitch2_name,
    bio.pitch3_name,
    bio.pitch4_name,
    bio.pitch5_name,
  ].filter((name): name is string => Boolean(name));
  const groups = (isPitcher ? PITCH_POTENTIAL_GROUPS : POS_POTENTIAL_GROUPS)
    .map((group) => ({
      ...group,
      keys: group.keys.filter((entry) => potentials?.[entry.key] != null),
    }))
    .filter((group) => group.keys.length > 0);

  return (
    <div className="flex flex-col gap-3">
      <PlayerHeader info={info} league={SimCollegeBaseball}>
        {recruit && (
          <p className="text-sm">
            {recruit.star_rating} of 5 stars, ranked {recruit.rank_overall} overall
          </p>
        )}
        {isPitcher && pitches.length > 0 && (
          <div className="flex flex-wrap gap-1">
            {pitches.map((name) => (
              <SportChip key={name}>{name}</SportChip>
            ))}
          </div>
        )}
      </PlayerHeader>

      <PlayerPanel
        title="Scouting"
        aside={
          scoutingBudget
            ? `${scoutingBudget.remaining_points} of ${scoutingBudget.total_points} points left`
            : undefined
        }
      >
        <ol className="flex flex-col gap-1.5">
          {HS_ACTION_PROGRESSION.map(({ action, prereq }) => {
            const done = vis?.unlocked.includes(action) ?? false;
            const open = vis?.available_actions.includes(action) ?? false;
            const cost = SCOUTING_ACTION_COSTS[action] ?? 0;
            const short = scoutingBudget ? scoutingBudget.remaining_points < cost : false;
            return (
              <li
                key={action}
                className={`flex flex-wrap items-center justify-between gap-2 rounded-lg bg-(--sport-surface) px-3 py-2 text-sm ${
                  !done && !open ? "opacity-60" : ""
                }`}
              >
                <span className="font-semibold">{SCOUTING_ACTION_LABELS[action] ?? action}</span>
                {done ? (
                  <SportChip>Done</SportChip>
                ) : open ? (
                  <SportButton
                    size="xs"
                    variant="secondary"
                    disabled={isUnlocking || short}
                    title={short ? "Not enough scouting points left" : undefined}
                    onClick={() => onUnlock(action)}
                  >
                    Scout · {cost} points
                  </SportButton>
                ) : (
                  <span className="text-xs text-(--text-muted)">
                    {cost} points
                    {prereq ? `, after ${SCOUTING_ACTION_LABELS[prereq] ?? prereq}` : ""}
                  </span>
                )}
              </li>
            );
          })}
        </ol>
      </PlayerPanel>

      {player.text_report && <ScoutReport report={player.text_report} />}

      {potentials && groups.length > 0 && (
        <PlayerPanel
          title="Potential"
          aside={
            <PrecisionNote precise={player.visibility_context?.potentials_precise === true} />
          }
        >
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {groups.map((group) => (
              <div key={group.title}>
                <PlayerGroupTitle>{group.title}</PlayerGroupTitle>
                <div className="space-y-0.5">
                  {group.keys.map(({ key, label }) => {
                    const value = potentials[key];
                    return (
                      <div key={key} className="flex justify-between py-0.5 text-xs">
                        <span className="text-(--text-muted)">{label}</span>
                        {!value || value === "?" ? (
                          <span className="text-(--text-muted)" aria-label="Not known">
                            ?
                          </span>
                        ) : (
                          <span className={`font-semibold ${gradeColor(value)}`}>{value}</span>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        </PlayerPanel>
      )}

      {player.generated_stats && (
        <ScoutedStatLines title="High school statistics" stats={player.generated_stats} />
      )}

      {recruiting.error && (
        <PlayerPanel>
          <PlayerNote tone="error">{recruiting.error}</PlayerNote>
        </PlayerPanel>
      )}
      {recruit && (
        <PlayerPanel title="Recruiting">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            <SportFact label="Stars">{recruit.star_rating} of 5</SportFact>
            <SportFact label="Overall rank">{recruit.rank_overall}</SportFact>
            <SportFact label={isPitcher ? "Rank among pitchers" : "Rank among hitters"}>
              {recruit.rank_by_ptype}
            </SportFact>
            <SportFact label="His interest in you">{recruit.interest_gauge}</SportFact>
            <SportFact label="Your points this week">{recruit.your_investment_this_week}</SportFact>
            <SportFact label="Your points in all">{recruit.your_investment}</SportFact>
          </div>
          <div className="mt-3 flex flex-wrap items-center gap-2 text-xs text-(--text-muted)">
            <span>Also recruiting him:</span>
            {recruit.competitor_team_ids?.length > 0 ? (
              recruit.competitor_team_ids.map((teamId) => (
                <img
                  key={teamId}
                  src={getLogo(SimCollegeBaseball, teamId, false)}
                  alt=""
                  className="h-5 w-5 object-contain"
                  onError={(event) => {
                    (event.target as HTMLImageElement).style.display = "none";
                  }}
                />
              ))
            ) : (
              <span>nobody else yet</span>
            )}
          </div>
          {recruit.commitment && (
            <p className="mt-2 text-sm">
              Committed to <span className="font-semibold">{recruit.commitment.org_abbrev}</span>{" "}
              in week {recruit.commitment.week_committed}.
            </p>
          )}
        </PlayerPanel>
      )}
    </div>
  );
};
