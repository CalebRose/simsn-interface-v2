import { FC } from "react";
import { enqueueSnackbar } from "notistack";
import { BaseballStatScope } from "../../../../_hooks/useBaseballStats";
import {
  CsvCell,
  StatColumn,
  StandingBand,
  standingBand,
  standingText,
  statText,
} from "../../../../_utility/baseballStats";
import { exportToCsv } from "../../../../_utility/csvExport";
import { SportButton } from "../../../Common/SportKit";
import { sportCell } from "../../../Common/SportTable";
import { BaseballClubLink } from "../../../Team/baseball/BaseballClubLink";

/** What every tab of the Statistics page is given. */
export interface StatsPageView {
  scope: BaseballStatScope;
  /** "2026 MLB": names the season and level in titles and file names. */
  scopeLabel: string;
  /** The user's own team at the level, when they have one. */
  ownTeamId: number | null;
  teamName: (teamId: number, fallback: string) => string;
  logo: (teamId: number) => string | undefined;
  openGame: (gameId: number) => void;
}

export const TeamMark: FC<{
  view: StatsPageView;
  teamId: number;
  abbrev: string;
  /** The full name in place of the abbreviation. */
  full?: boolean;
}> = ({ view, teamId, abbrev, full = false }) => {
  const logo = view.logo(teamId);
  return (
    <span className="inline-flex min-w-0 items-center gap-1.5">
      {logo && (
        <img
          src={logo}
          alt=""
          className="h-5 w-5 shrink-0 object-contain"
          onError={(event) => {
            (event.target as HTMLImageElement).style.display = "none";
          }}
        />
      )}
      <BaseballClubLink teamId={teamId} classes="truncate">
        {full ? view.teamName(teamId, abbrev) : abbrev}
      </BaseballClubLink>
    </span>
  );
};

/** A plain column heading with its meaning on hover. */
export const StatHead: FC<{ column: StatColumn }> = ({ column }) => (
  <th scope="col" title={column.title} className={`${sportCell} text-right`}>
    {column.label}
  </th>
);

const bandClass: Record<StandingBand, string> = {
  top: "bg-(--accent-success)",
  upper: "bg-(--accent-primary)",
  middle: "bg-(--text-muted)",
  lower: "bg-(--accent-warning)",
};

/**
 * A number with where it stands in the league under it: the bar's length is
 * the share of the league's regulars it is at least as good as.
 */
export const StandingCell: FC<{
  value: string | number | null | undefined;
  column: StatColumn;
  percentile: number | undefined;
  rank: number | undefined;
  pool: number;
  /** Too little playing time for the comparison to mean much. */
  faint?: boolean;
}> = ({ value, column, percentile, rank, pool, faint = false }) => {
  const known = percentile !== undefined && rank !== undefined && pool > 0;
  const standing = known ? standingText(rank, pool, percentile) : undefined;
  return (
    <td
      className={`${sportCell} text-right tabular-nums ${faint ? "text-(--text-muted)" : ""}`}
      title={standing ? `${column.title}: ${standing}` : column.title}
    >
      <div>{statText(value, column)}</div>
      {known && (
        <div
          className="ml-auto mt-0.5 h-1 w-12 overflow-hidden rounded-full bg-(--sport-surface-2)"
          role="img"
          aria-label={standing}
        >
          <div
            className={`h-full rounded-full ${bandClass[standingBand(percentile)]} ${faint ? "opacity-40" : ""}`}
            style={{ width: `${Math.max(4, Math.min(100, percentile))}%` }}
          />
        </div>
      )}
    </td>
  );
};

/** Saves a table as a spreadsheet file, and says so if it could not. */
export const downloadStats = async (
  fileName: string,
  build: () => Promise<{ headers: string[]; rows: CsvCell[][] }>,
): Promise<void> => {
  try {
    const table = await build();
    exportToCsv(fileName, table.headers, table.rows);
  } catch (cause: unknown) {
    console.error(`Baseball stats: download of ${fileName} failed`, cause);
    enqueueSnackbar("The download could not be made. Try again shortly.", {
      variant: "error",
      autoHideDuration: 5000,
    });
  }
};

export const DownloadButton: FC<{
  busy: boolean;
  onClick: () => void;
}> = ({ busy, onClick }) => (
  <SportButton size="xs" variant="secondary" disabled={busy} onClick={onClick}>
    {busy ? "Preparing…" : "Download"}
  </SportButton>
);

/** "2026 MLB batting" as a file name: lower case, dashes for spaces. */
export const fileNameOf = (...parts: string[]): string =>
  parts
    .join(" ")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
