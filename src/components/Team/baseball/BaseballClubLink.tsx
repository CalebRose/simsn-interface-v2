/**
 * A team's name that leads to its organization's page. Any of an
 * organization's teams (MLB, an affiliate, a college club) leads to the one
 * page. It is a real link, so it opens in a new tab and can be copied.
 */
import { FC, ReactNode } from "react";
import { Link } from "react-router-dom";
import { League, SimCollegeBaseball, SimMLB } from "../../../_constants/constants";
import { baseballClubPath, orgIdOfTeam } from "../../../_utility/baseballClub";
import { getLogo } from "../../../_utility/getLogo";
import { useAuthStore } from "../../../context/AuthContext";
import { useSimBaseballStore } from "../../../context/SimBaseballContext";
import { sportLinkClass } from "../../Common/SportTable";

const COLLEGE_LEVEL = 3;

/** The page an organization's team leads to, or null when it is not known. */
export const useBaseballClubPath = (
  ids: { teamId?: number | null; orgId?: number | null },
): string | null => {
  const { allTeams, organizations } = useSimBaseballStore();
  const orgId = ids.orgId ?? orgIdOfTeam(allTeams, ids.teamId);
  if (orgId == null) return null;
  const team =
    ids.teamId != null
      ? allTeams.find((candidate) => candidate.team_id === ids.teamId)
      : undefined;
  const college = team
    ? team.team_level === COLLEGE_LEVEL
    : organizations?.find((org) => org.id === orgId)?.league === "college";
  return baseballClubPath(college ? SimCollegeBaseball : SimMLB, orgId);
};

export const BaseballClubLink: FC<{
  /** A team at any level of the organization. */
  teamId?: number | null;
  /** Or the organization itself. */
  orgId?: number | null;
  children: ReactNode;
  classes?: string;
  /** The team's logo before the name. Needs teamId. */
  logo?: boolean;
  title?: string;
  /** The link's name when its content is only a logo. */
  label?: string;
}> = ({ teamId, orgId, children, classes = "", logo = false, title, label }) => {
  const { currentUser } = useAuthStore();
  const { allTeams } = useSimBaseballStore();
  const path = useBaseballClubPath({ teamId, orgId });
  const team =
    logo && teamId != null
      ? allTeams.find((candidate) => candidate.team_id === teamId)
      : undefined;
  const logoUrl = team
    ? getLogo(
        (team.team_level === COLLEGE_LEVEL ? SimCollegeBaseball : SimMLB) as League,
        team.team_id,
        currentUser?.IsRetro,
      )
    : undefined;
  const mark = logoUrl ? (
    <img src={logoUrl} alt="" className="h-5 w-5 shrink-0 object-contain" />
  ) : null;

  if (!path) {
    return (
      <span className={`inline-flex min-w-0 items-center gap-1.5 ${classes}`}>
        {mark}
        {children}
      </span>
    );
  }
  return (
    <Link
      to={path}
      title={title ?? "Club page"}
      aria-label={label}
      // A row that does something when pressed keeps doing it elsewhere in the row.
      onClick={(event) => event.stopPropagation()}
      // Coloured like the text around it, as a player's name is, until pointed at.
      className={`inline-flex min-w-0 items-center gap-1.5 text-inherit ${sportLinkClass} ${classes}`}
    >
      {mark}
      {children}
    </Link>
  );
};
