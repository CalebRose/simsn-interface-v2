import { FC, useState } from "react";
import { useBaseballTradeBlock } from "../../../../_hooks/useBaseballMovement";
import { formatMoneyCompact } from "../../../../_utility/baseballMoney";
import { movementLevelLabel, overallNumber } from "../../../../_utility/baseballMovement";
import { TradeBlockPlayer } from "../../../../models/baseball/baseballMovementModels";
import { SportButton, SportPanel, SportSegmented } from "../../../Common/SportKit";
import {
  SportEmpty,
  SportLoad,
  SportSortHeader,
  sportCell,
  sportHeadClass,
  sportNum,
  sportRowClass,
  sportStickyCell,
  sportTableClass,
  useSportSort,
} from "../../../Common/SportTable";
import { BaseballPlayerLink, useBaseballScoutingChange } from "../BaseballPlayerCard";
import { BaseballClubLink } from "../BaseballClubLink";

type BlockSort = "player" | "club" | "position" | "age" | "overall" | "level" | "salary";
type BlockKind = "all" | "Pitcher" | "Position";

const KINDS: ReadonlyArray<readonly [BlockKind, string]> = [
  ["all", "Everyone"],
  ["Pitcher", "Pitchers"],
  ["Position", "Position players"],
];

const BlockTable: FC<{
  players: TradeBlockPlayer[];
  ownOrgId: number;
  onStartTrade: (player: TradeBlockPlayer) => void;
}> = ({ players, ownOrgId, onStartTrade }) => {
  // Sorted by what the viewer's own scouts see, like every list of players.
  const sort = useSportSort<TradeBlockPlayer, BlockSort>(
    players,
    (player, key) => {
      switch (key) {
        case "player":
          return player.name;
        case "club":
          return player.org_abbrev;
        case "position":
          return player.position ?? "";
        case "age":
          return player.age;
        case "overall":
          return overallNumber(player.overall) < 0 ? null : overallNumber(player.overall);
        case "level":
          return player.level_id;
        case "salary":
          return player.salary;
      }
    },
    "overall",
    "desc",
  );
  return (
    <table data-keep-table className={sportTableClass}>
      <thead className={sportHeadClass}>
        <tr>
          <SportSortHeader label="Player" column="player" sort={sort} />
          <SportSortHeader label="Club" column="club" sort={sort} />
          <SportSortHeader label="Pos" column="position" sort={sort} />
          <SportSortHeader label="Age" column="age" sort={sort} numeric />
          <SportSortHeader label="Ovr" column="overall" sort={sort} numeric title="Overall, as your scouts see him" />
          <SportSortHeader label="Level" column="level" sort={sort} numeric />
          <SportSortHeader label="Salary" column="salary" sort={sort} numeric title="This season, and the years on his contract" />
          <th scope="col" className={sportCell}>
            What they say
          </th>
          <th scope="col" className={sportCell}>
            <span className="sr-only">Trade</span>
          </th>
        </tr>
      </thead>
      <tbody>
        {sort.sorted.map((player) => (
          <tr key={player.player_id} className={sportRowClass}>
            <th scope="row" className={`${sportCell} ${sportStickyCell} font-normal`}>
              <BaseballPlayerLink playerId={player.player_id} name={player.name} />
            </th>
            <td className={sportCell}>
              <BaseballClubLink orgId={player.org_id}>{player.org_abbrev}</BaseballClubLink>
            </td>
            <td className={sportCell}>{player.position ?? (player.ptype === "Pitcher" ? "P" : "–")}</td>
            <td className={sportNum}>{player.age ?? "–"}</td>
            <td className={`${sportNum} font-semibold`}>{player.overall ?? "–"}</td>
            <td className={sportNum}>{movementLevelLabel(player.level_id)}</td>
            <td className={sportNum}>
              {player.salary != null ? formatMoneyCompact(player.salary) : "–"}
              {player.contract_year != null && player.contract_years != null && (
                <span className="ml-1 text-xs text-(--text-muted)">
                  yr {player.contract_year}/{player.contract_years}
                </span>
              )}
            </td>
            <td className={`${sportCell} max-w-xs whitespace-normal text-(--text-muted)`}>
              {player.note ?? ""}
            </td>
            <td className={sportCell}>
              {player.org_id === ownOrgId ? (
                <span className="text-xs text-(--text-muted)">Yours</span>
              ) : (
                <SportButton size="xs" variant="secondary" onClick={() => onStartTrade(player)}>
                  Start a trade
                </SportButton>
              )}
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
};

/**
 * The league's trade block: every player a club has said it will move, as
 * the viewer's own scouts see him, and what each club is looking for.
 */
export const TradeBlock: FC<{
  ownOrgId: number;
  onStartTrade: (player: TradeBlockPlayer) => void;
}> = ({ ownOrgId, onStartTrade }) => {
  const [version, setVersion] = useState(0);
  const [kind, setKind] = useState<BlockKind>("all");
  const block = useBaseballTradeBlock(ownOrgId, version);
  // Scouting a listed player changes what is shown of him.
  useBaseballScoutingChange(() => setVersion((count) => count + 1));
  const players = (block.data?.players ?? []).filter(
    (player) => kind === "all" || player.ptype === kind,
  );
  const needs = block.data?.needs ?? [];

  return (
    <SportLoad loading={block.loading && !block.data} error={block.error} rows={8}>
      {block.data && !block.data.installed ? (
        <SportPanel>
          <SportEmpty>The trade block is not turned on for the league yet.</SportEmpty>
        </SportPanel>
      ) : (
        <>
          <SportPanel
            title={`On the block · ${players.length}`}
            actions={<SportSegmented options={KINDS} value={kind} onChange={setKind} label="Show" />}
          >
            {players.length === 0 ? (
              <SportEmpty>Nobody is on the block.</SportEmpty>
            ) : (
              <BlockTable players={players} ownOrgId={ownOrgId} onStartTrade={onStartTrade} />
            )}
            <p className="border-t border-(--sport-divider) px-3 py-2 text-left text-xs text-(--text-muted)">
              Overalls are your own scouts&apos; view. Put your players on the block, and say
              what you want back, from Player Movement.
            </p>
          </SportPanel>
          <SportPanel title="What clubs are looking for">
            {needs.length === 0 ? (
              <SportEmpty>No club has said what it is looking for.</SportEmpty>
            ) : (
              <ul className="flex flex-col">
                {needs.map((club) => (
                  <li
                    key={club.org_id}
                    className="flex flex-wrap items-baseline gap-2 border-t border-(--sport-divider) px-3 py-1.5 text-left text-sm first:border-t-0"
                  >
                    <span className="w-12 shrink-0">
                      <BaseballClubLink orgId={club.org_id}>{club.org_abbrev}</BaseballClubLink>
                    </span>
                    <span>{club.positions.join(", ")}</span>
                    {club.note && <span className="text-(--text-muted)">{club.note}</span>}
                  </li>
                ))}
              </ul>
            )}
          </SportPanel>
        </>
      )}
    </SportLoad>
  );
};
