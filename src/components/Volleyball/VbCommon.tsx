import { FC, ReactNode } from "react";
import { useNavigate } from "react-router-dom";
import { Logo } from "../../_design/Logo";
import { SkeletonRows } from "../../_design/SkeletonRows";
import { useSimVBStore } from "../../context/SimVBContext";
import { SportPanel } from "../Common/SportKit";
import { SportBannerAside, SportBannerPicker } from "../Common/SportBanner";
import { SportPlayerFace } from "../Common/SportPlayerFace";
import {
  SportEmpty,
  SportPager,
  SportSortHeader,
  sportCell,
  sportGroupHead,
  sportHeadClass,
  sportLinkClass,
  sportLinkProps,
  sportNum,
  sportRowClass,
  sportStickyCell,
  sportTableClass,
  useSportSort,
} from "../Common/SportTable";
import { FaceDataResponse } from "../../models/footballModels";
import {
  VbApiError,
  VbFaceData,
  VbLeagueKind,
  VbTeam,
} from "../../_services/volleyballService";
import { vbPaths, vbTeamLogo } from "./vbFormatting";

/**
 * A page's season, picked on the banner's right. Every volleyball page that
 * shows one season at a time uses this one.
 */
export const VbBannerSeason: FC<{
  seasons: number[];
  season: number;
  onChange: (season: number) => void;
}> = ({ seasons, season, onChange }) => {
  const options = seasons.map((year) => ({
    value: String(year),
    label: String(year),
  }));
  return (
    <SportBannerAside>
      <SportBannerPicker
        compact
        aria-label="Season"
        options={options}
        value={options.find((option) => option.value === String(season)) ?? null}
        onChange={(option) => option && onChange(Number(option.value))}
      />
    </SportBannerAside>
  );
};

// The link, table, pager and sort pieces are the sports' shared ones
// (Common/SportTable); volleyball keeps its own names for them.
export const vbLinkProps = sportLinkProps;
export const vbLinkClass = sportLinkClass;

interface VbTeamLinkProps {
  kind: VbLeagueKind;
  teamId: number;
  /** The name the response carried, shown as is. */
  name: string;
  seed?: number | null;
  showLogo?: boolean;
}

/** A team's logo and name, linking to its team page. */
export const VbTeamLink: FC<VbTeamLinkProps> = ({
  kind,
  teamId,
  name,
  seed,
  showLogo = true,
}) => {
  const navigate = useNavigate();
  const { vbTeamsById, vbLeagues } = useSimVBStore();
  return (
    <div className="flex min-w-0 items-center gap-2">
      {showLogo && (
        <Logo
          url={vbTeamLogo(vbTeamsById[teamId], kind, vbLeagues[kind])}
          variant="tiny"
          containerClass="shrink-0"
        />
      )}
      <span
        {...vbLinkProps(() => navigate(vbPaths(kind).team(teamId)))}
        // No weight of its own, so a table can bold the winner's name.
        className="cursor-pointer truncate transition-colors hover:text-(--accent-primary)"
      >
        {seed ? (
          <span className="mr-1 font-normal text-(--text-muted)">{seed}</span>
        ) : null}
        {name}
      </span>
    </div>
  );
};

interface VbPlayerFaceProps {
  face?: VbFaceData | null;
  team?: Pick<VbTeam, "ColorOne" | "ColorTwo" | "ColorThree"> | null;
  /** Tailwind size classes for the box. */
  classes?: string;
  /**
   * portrait: the whole face in a box (cards, the player page). avatar: a
   * round crop of the head, for a name in a row.
   */
  variant?: "portrait" | "avatar";
}

/** A player's face, drawn the same way the Discord clips draw it. */
export const VbPlayerFace: FC<VbPlayerFaceProps> = ({
  face,
  team,
  classes,
  variant,
}) => (
  <SportPlayerFace
    // The volleyball API sends the shared flat face shape under its own name.
    face={face as unknown as FaceDataResponse | null | undefined}
    colors={
      team
        ? { one: team.ColorOne, two: team.ColorTwo, three: team.ColorThree }
        : null
    }
    classes={classes}
    variant={variant}
  />
);

interface VbLoadProps {
  loading: boolean;
  error: VbApiError | null;
  /** Shown instead of the error for a match that has not been played. */
  notPublished?: string;
  rows?: number;
  children: ReactNode;
}

/** Skeleton while loading, a plain message on failure, else the content. */
export const VbLoad: FC<VbLoadProps> = ({
  loading,
  error,
  notPublished = "This match has not been played yet.",
  rows = 6,
  children,
}) => {
  if (error) {
    const quiet = error.code === "NOT_PUBLISHED";
    return (
      <VbEmpty tone={quiet ? "muted" : "error"}>
        {quiet ? notPublished : error.message}
      </VbEmpty>
    );
  }
  if (loading) return <SkeletonRows count={rows} classes="p-2" />;
  return <>{children}</>;
};

export const VbEmpty = SportEmpty;

/** A bordered panel for a table; scrolls sideways instead of squeezing. */
/**
 * A section of a volleyball page: the sports' filled surface with a label
 * line (SportPanel). `color` is the team colour strip on the user's own
 * team's panels; `actions` sit on the right of the label.
 */
export const VbPanel: FC<{
  children: ReactNode;
  title?: string;
  color?: string;
  classes?: string;
  actions?: ReactNode;
}> = ({ children, title, color, classes = "", actions }) => (
  <SportPanel title={title} accent={color} actions={actions} classes={classes}>
    {children}
  </SportPanel>
);

// Every volleyball table carries data-keep-table: without it a global rule
// turns tables into stacked cards below 900px.
export const vbTableClass = sportTableClass;
export const vbHeadClass = sportHeadClass;
export const vbRowClass = sportRowClass;
export const vbCell = sportCell;
export const vbNum = sportNum;
export const vbStickyCell = sportStickyCell;
export const vbGroupHead = sportGroupHead;

export const VbPager = SportPager;
export const useVbSort = useSportSort;
export const VbSortHeader = SportSortHeader;
