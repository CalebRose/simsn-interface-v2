import { FC, ReactNode } from "react";
import { enqueueSnackbar } from "notistack";
import { League, SimCollegeBaseball, SimMLB } from "../../../../_constants/constants";
import { Logo } from "../../../../_design/Logo";
import { useBaseballCrownFor } from "../../../../_hooks/useBaseballCrown";
import { useBaseballFace } from "../../../../_hooks/useBaseballFaces";
import { useBaseballBlockListings } from "../../../../_hooks/useBaseballMovement";
import { seasonsLeft } from "../../../../_utility/baseballClass";
import { getClassYear } from "../../../../_utility/baseballHelpers";
import { formatMoney } from "../../../../_utility/baseballMoney";
import {
  PlayerHeaderInfo,
  currentInjuries,
  injuryLine,
  roleText,
} from "../../../../_utility/baseballPlayer";
import { getLogo } from "../../../../_utility/getLogo";
import { useAuthStore } from "../../../../context/AuthContext";
import { useSimBaseballStore } from "../../../../context/SimBaseballContext";
import { PlayerContract } from "../../../../models/baseball/baseballModels";
import { PlayerInjuryHistoryEvent } from "../../../../models/baseball/baseballStatsModels";
import { SportChip } from "../../../Common/SportKit";
import { SportPlayerFace } from "../../../Common/SportPlayerFace";
import { SportFact } from "../../../Common/SportTable";
import { BaseballClubLink } from "../BaseballClubLink";

/** "3 seasons of eligibility left, this one included". */
const seasonsLeftText = (years: number, currentYear: number): string => {
  const left = seasonsLeft(years, currentYear);
  return left === 1
    ? "in his last season of eligibility"
    : `${left} seasons of eligibility left, this one included`;
};

/**
 * A player's id, written out and one press from the clipboard. It is how a
 * player is named to the commissioner and in his page's address.
 */
export const PlayerIdChip: FC<{ playerId: number }> = ({ playerId }) => {
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(String(playerId));
      enqueueSnackbar(`Player id ${playerId} copied.`, {
        variant: "success",
        autoHideDuration: 2000,
      });
    } catch (cause: unknown) {
      console.error(`Baseball player: copying id ${playerId} failed`, cause);
      enqueueSnackbar("The id could not be copied. Select it and copy it by hand.", {
        variant: "error",
        autoHideDuration: 4000,
      });
    }
  };
  return (
    <span className="inline-flex items-center gap-1 rounded-lg bg-(--sport-surface-2) py-0.5 pl-2 pr-0.5 text-sm">
      <span className="text-xs uppercase text-(--text-muted)">Player ID</span>
      <span className="select-all font-semibold tabular-nums">{playerId}</span>
      <button
        type="button"
        onClick={copy}
        aria-label={`Copy player id ${playerId}`}
        className="rounded-md border-0 bg-transparent px-1.5 py-0.5 text-xs font-semibold text-(--accent-primary) hover:border-0 hover:bg-(--text-primary)/10"
      >
        Copy
      </button>
    </span>
  );
};

/**
 * The top of every baseball player view: the window, the free agency and
 * international windows, the recruit's window and the player page. His face
 * and club, his id, where he plays, the viewer's scouts' overall, the facts
 * about him, and whether he is hurt.
 */
export const PlayerHeader: FC<{
  info: PlayerHeaderInfo;
  league: string;
  /** The page says his name here; a window has it in its title bar. */
  showName?: boolean;
  contract?: PlayerContract | null;
  /** His injury history, once loaded: the ones he has now are named. */
  injuries?: PlayerInjuryHistoryEvent[] | null;
  /** More lines under the facts: a slot value, an asking price. */
  children?: ReactNode;
}> = ({ info, league, showName = false, contract, injuries, children }) => {
  const { allTeams, mlbOrganization } = useSimBaseballStore();
  const { currentUser } = useAuthStore();
  const face = useBaseballFace(info.playerId);
  const college = league === SimCollegeBaseball;
  // The champions' crown, when his club shows it and he is one who wears it.
  const crownUrl = useBaseballCrownFor(college ? null : info.playerId);
  // Only MLB clubs have a trade block, and only a club can read it.
  const listing = useBaseballBlockListings(
    college ? null : (mlbOrganization?.id ?? null),
  ).get(info.playerId);

  // An organisation has a club at every level: his is the one his contract
  // puts him at, else its top club.
  const clubs = info.orgId ? (allTeams ?? []).filter((team) => team.org_id === info.orgId) : [];
  const team =
    clubs.find((club) => club.team_level === contract?.current_level) ??
    [...clubs].sort((a, b) => b.team_level - a.team_level)[0];
  const role = roleText(info.ptype, info.position);
  const hurt = currentInjuries(injuries ?? []);
  const salary = contract?.current_year_detail?.base_salary;

  return (
    <div className="flex flex-col gap-3 text-left sm:flex-row sm:gap-4">
      <div className="flex shrink-0 flex-row items-center gap-3 sm:flex-col sm:gap-1">
        <SportPlayerFace
          face={face}
          colors={
            team ? { one: team.color_one, two: team.color_two, three: team.color_three } : null
          }
          classes="h-24 w-24 sm:h-28 sm:w-28"
          headwearUrl={crownUrl}
        />
        {team ? (
          <div className="flex flex-col items-center gap-0.5 text-xs text-(--text-muted)">
            <Logo
              url={getLogo(
                (college ? SimCollegeBaseball : SimMLB) as League,
                team.team_id,
                currentUser?.IsRetro,
              )}
              label={team.team_abbrev ?? ""}
              variant="small"
            />
            <BaseballClubLink teamId={team.team_id} classes="text-center">
              {team.team_full_name}
            </BaseballClubLink>
          </div>
        ) : (
          <span className="text-xs text-(--text-muted)">{info.status ?? "No club"}</span>
        )}
      </div>

      <div className="flex min-w-0 flex-1 flex-col gap-2">
        {showName && <h1 className="text-2xl font-bold leading-tight">{info.name}</h1>}
        <div className="flex flex-wrap items-center gap-2">
          <PlayerIdChip playerId={info.playerId} />
          {role && <SportChip>{role}</SportChip>}
          {contract?.on_ir && <SportChip tone="attention">Injured list</SportChip>}
          {listing && <SportChip>On the trade block</SportChip>}
        </div>
        <div className="flex items-start gap-3">
          <div className="grid flex-1 grid-cols-2 gap-x-4 gap-y-2 sm:grid-cols-3">
            {info.facts.map(([label, value]) => (
              <SportFact key={label} label={label}>
                {value}
              </SportFact>
            ))}
          </div>
          {info.overall != null && info.overall !== "" && (
            <div
              className="flex shrink-0 flex-col items-center rounded-lg bg-(--sport-surface-2) px-3 py-2"
              title="His overall as your scouts see it"
            >
              <div className="text-xs uppercase text-(--text-muted)">Overall</div>
              <div className="text-3xl font-bold tabular-nums">{info.overall}</div>
            </div>
          )}
        </div>
        {hurt.length > 0 && (
          <ul className="text-sm text-(--accent-error)">
            {hurt.map((event) => (
              <li key={event.event_id}>Hurt: {injuryLine(event)}</li>
            ))}
          </ul>
        )}
        {listing && (
          <p className="text-xs text-(--text-muted)">
            {listing.orgAbbrev} have him on the trade block
            {listing.note ? `: “${listing.note}”` : "."}
          </p>
        )}
        {contract && (
          <p className="text-xs text-(--text-muted)">
            {college
              ? `${getClassYear(contract).label || "–"}, ${seasonsLeftText(contract.years, contract.current_year)}`
              : `Contract: year ${contract.current_year} of ${contract.years}${salary != null ? `, ${formatMoney(salary)} this year` : ""}`}
          </p>
        )}
        {children}
      </div>
    </div>
  );
};
