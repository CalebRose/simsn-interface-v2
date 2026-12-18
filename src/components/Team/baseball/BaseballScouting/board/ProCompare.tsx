import { FC, ReactNode } from "react";
import { useBaseballProBoardPlayers } from "../../../../../_hooks/useBaseballProBoard";
import { displayLevelFromId } from "../../../../../_utility/baseballHelpers";
import { formatMoney } from "../../../../../_utility/baseballMoney";
import {
  BOARD_BATTING,
  BOARD_PITCHING,
  BOARD_RATINGS,
  BoardType,
  bestOf,
  potentialSort,
  ratingSort,
  shownNumber,
  statText,
} from "../../../../../_utility/baseballScoutingBoard";
import { ProBoardPlayer } from "../../../../../models/baseball/baseballScoutingBoardModels";
import { Rating } from "../../../../Gameplan/BaseballGameplan/lineup/lineupDisplay";
import { SportButton, SportPanel } from "../../../../Common/SportKit";
import {
  SportEmpty,
  SportLoad,
  sportCell,
  sportHeadClass,
  sportNum,
  sportRowClass,
  sportStickyCell,
  sportTableClass,
} from "../../../../Common/SportTable";
import {
  BaseballPlayerLink,
  useBaseballScoutingChange,
} from "../../BaseballPlayerCard";
import { PotentialGrade } from "./boardDisplay";

const LOWER_IS_BETTER = new Set(["era", "whip", "bb9", "hr9"]);

interface RowProps {
  label: string;
  title?: string;
  players: ProBoardPlayer[];
  /** The figure compared, when the row has one. */
  value?: (player: ProBoardPlayer) => number | null;
  lowerIsBetter?: boolean;
  cell: (player: ProBoardPlayer) => ReactNode;
}

/** One line of the comparison; the best figure in it is marked. */
const Row: FC<RowProps> = ({ label, title, players, value, lowerIsBetter, cell }) => {
  const values = value ? players.map(value) : [];
  const best = value ? bestOf(values, lowerIsBetter) : null;
  return (
    <tr className={sportRowClass}>
      <th
        scope="row"
        title={title}
        className={`${sportCell} ${sportStickyCell} text-left font-normal text-(--text-muted)`}
      >
        {label}
      </th>
      {players.map((player, index) => (
        <td
          key={player.player_id}
          className={`${sportNum} ${best !== null && values[index] === best ? "bg-(--accent-primary)/10 font-semibold" : ""}`}
        >
          {cell(player)}
          {best !== null && values[index] === best && <span className="sr-only"> (best)</span>}
        </td>
      ))}
    </tr>
  );
};

const Heading: FC<{ label: string; columns: number }> = ({ label, columns }) => (
  <tr className="bg-(--sport-surface-2)">
    <th
      scope="rowgroup"
      colSpan={columns + 1}
      className="px-2 py-1 text-left text-[0.7rem] uppercase tracking-wider text-(--text-muted)"
    >
      {label}
    </th>
  </tr>
);

interface ProCompareProps {
  orgId: number;
  playerIds: number[];
  statsLeagueYearId: number;
  statsYear: number;
  onRemove: (playerId: number) => void;
  onBrowse: () => void;
}

/**
 * A few players side by side, as this club's scouts see them: who they are,
 * what they cost, their ratings and potentials, and their season.
 */
export const ProCompare: FC<ProCompareProps> = ({
  orgId,
  playerIds,
  statsLeagueYearId,
  statsYear,
  onRemove,
  onBrowse,
}) => {
  const chosen = useBaseballProBoardPlayers(orgId, playerIds, statsLeagueYearId);
  useBaseballScoutingChange(chosen.reload);
  const players = chosen.players;

  if (playerIds.length === 0) {
    return (
      <SportPanel title="Compare">
        <SportEmpty>
          Pick up to four players with the Compare button on the Players
          list.{" "}
          <SportButton size="xs" variant="secondary" onClick={onBrowse}>
            Go to Players
          </SportButton>
        </SportEmpty>
      </SportPanel>
    );
  }

  const types: BoardType[] = (["Position", "Pitcher"] as const).filter((type) =>
    players.some((player) => (player.bio.ptype === "Pitcher") === (type === "Pitcher")),
  );
  const columns = players.length;

  return (
    <SportPanel title={`Compare · ${players.length}`}>
      <SportLoad loading={chosen.loading && players.length === 0} error={chosen.error} rows={10}>
        <div className="overflow-x-auto">
          <table data-keep-table className={`${sportTableClass} min-w-[520px]`}>
            <thead className={sportHeadClass}>
              <tr>
                <th scope="col" className={`${sportCell} ${sportStickyCell}`}>
                  <span className="sr-only">Measure</span>
                </th>
                {players.map((player) => (
                  <th
                    key={player.player_id}
                    scope="col"
                    className={`${sportCell} text-right normal-case tracking-normal`}
                  >
                    <div className="flex flex-col items-end gap-1 text-sm text-(--text-primary)">
                      <BaseballPlayerLink
                        playerId={player.player_id}
                        name={`${player.bio.firstname} ${player.bio.lastname}`}
                        teamId={player.team_id}
                      />
                      <SportButton
                        size="xs"
                        variant="secondary"
                        aria-label={`Remove ${player.bio.firstname} ${player.bio.lastname} from the comparison`}
                        onClick={() => onRemove(player.player_id)}
                      >
                        Remove
                      </SportButton>
                    </div>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              <Heading label="Who" columns={columns} />
              <Row label="Club" players={players} cell={(p) => p.org_abbrev} />
              <Row label="Level" players={players} cell={(p) => displayLevelFromId(p.level)} />
              <Row
                label="Position"
                players={players}
                cell={(p) => p.listed_position ?? (p.bio.ptype === "Pitcher" ? "P" : "–")}
              />
              <Row
                label="Age"
                players={players}
                value={(p) => p.bio.age}
                lowerIsBetter
                cell={(p) => p.bio.age}
              />
              <Row
                label="Bats / throws"
                players={players}
                cell={(p) => `${p.bio.bat_hand}/${p.bio.pitch_hand}`}
              />
              <Row
                label="Overall"
                title="As your scouts see it"
                players={players}
                value={(p) => shownNumber(p.displayovr)}
                cell={(p) => <Rating value={p.displayovr} estimated={!p.scouted.ratings} />}
              />

              <Heading label="Contract" columns={columns} />
              <Row
                label="Salary"
                players={players}
                value={(p) => p.contract.salary}
                lowerIsBetter
                cell={(p) => formatMoney(p.contract.salary)}
              />
              <Row
                label="Seasons left"
                players={players}
                cell={(p) => p.contract.years_remaining ?? "–"}
              />

              {types.map((type) => (
                <CompareType
                  key={type}
                  type={type}
                  players={players}
                  both={types.length > 1}
                  statsYear={statsYear}
                />
              ))}
            </tbody>
          </table>
        </div>
        <p className="px-3 py-2 text-left text-xs text-(--text-muted)">
          The best figure in a row is shaded. A dotted underline is your
          scouts&apos; estimate, so a small gap between two unscouted players
          may not be real.
        </p>
      </SportLoad>
    </SportPanel>
  );
};

/** The ratings, potentials and season rows for one kind of player. */
const CompareType: FC<{
  type: BoardType;
  players: ProBoardPlayer[];
  both: boolean;
  statsYear: number;
}> = ({ type, players, both, statsYear }) => {
  const pitcher = type === "Pitcher";
  const applies = (player: ProBoardPlayer) => (player.bio.ptype === "Pitcher") === pitcher;
  const suffix = both ? (pitcher ? " (pitchers)" : " (position players)") : "";
  const stats = pitcher ? BOARD_PITCHING : BOARD_BATTING;
  const dash = <span className="text-(--text-muted)">–</span>;
  return (
    <>
      <Heading label={`Ratings${suffix}`} columns={players.length} />
      {BOARD_RATINGS[type].map(([attr, , name]) => (
        <Row
          key={attr}
          label={name}
          players={players}
          value={(p) => (applies(p) ? shownNumber(p.ratings[ratingSort(attr)]) : null)}
          cell={(p) =>
            applies(p) ? (
              <Rating value={p.ratings[ratingSort(attr)] ?? null} estimated={!p.scouted.ratings} />
            ) : (
              dash
            )
          }
        />
      ))}
      <Heading label={`Potentials${suffix}`} columns={players.length} />
      {BOARD_RATINGS[type].map(([attr, , name]) => (
        <Row
          key={attr}
          label={name}
          players={players}
          value={(p) => (applies(p) ? shownNumber(p.potentials[potentialSort(attr)]) : null)}
          cell={(p) =>
            applies(p) ? (
              <PotentialGrade
                grade={p.potentials[potentialSort(attr)]}
                estimated={!p.scouted.potentials}
              />
            ) : (
              dash
            )
          }
        />
      ))}
      <Heading label={`${statsYear || "Season"} season${suffix}`} columns={players.length} />
      {stats.map(([stat, , name, decimals]) => {
        const read = (p: ProBoardPlayer) =>
          ((pitcher ? p.pitching : p.batting) as Record<string, number | null> | null)?.[stat] ??
          null;
        return (
          <Row
            key={stat}
            label={name}
            players={players}
            value={(p) => (applies(p) ? read(p) : null)}
            lowerIsBetter={LOWER_IS_BETTER.has(stat)}
            cell={(p) => (applies(p) ? statText(read(p), decimals) : dash)}
          />
        );
      })}
    </>
  );
};
