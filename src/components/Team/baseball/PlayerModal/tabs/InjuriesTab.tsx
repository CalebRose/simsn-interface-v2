import { FC } from "react";
import { KeyedLoad } from "../../../../../_hooks/useKeyedLoad";
import {
  currentInjuries,
  injuryLengthText,
  injuryLine,
} from "../../../../../_utility/baseballPlayer";
import type { PlayerInjuryHistoryEvent } from "../../../../../models/baseball/baseballStatsModels";
import { SportChip } from "../../../../Common/SportKit";
import { SportLoad } from "../../../../Common/SportTable";
import { PlayerNote, PlayerPanel } from "../sections/playerPanels";
import { LineColumn, LineTable } from "../sections/PlayerStatTables";
import { formatEffectsSummary } from "../utils/playerModalUtils";

const COLUMNS: LineColumn<PlayerInjuryHistoryEvent>[] = [
  { label: "Injury", text: true, value: (event) => event.injury_name },
  {
    label: "Status",
    text: true,
    value: (event) =>
      event.status === "active" ? (
        <SportChip tone="attention">Hurt now</SportChip>
      ) : (
        <span className="text-(--text-muted)">Healed</span>
      ),
  },
  { label: "Length", text: true, value: (event) => injuryLengthText(event) },
  {
    label: "When",
    text: true,
    title: "The week and day it happened, and whether before or during a game",
    value: (event) =>
      `Week ${event.season_week}${event.season_subweek ? ` ${event.season_subweek.toUpperCase()}` : ""}, ${event.source === "pregame" ? "before a game" : "in a game"}`,
  },
  {
    label: "Effect",
    text: true,
    title: "What it takes off his ratings while he has it",
    value: (event) => formatEffectsSummary(event.effects) || "–",
  },
  {
    label: "Date",
    text: true,
    value: (event) => event.created_at?.split("T")[0] ?? "–",
  },
];

/** What he is hurt with now, then every injury on his record. */
export const InjuriesTab: FC<{ injuries: KeyedLoad<PlayerInjuryHistoryEvent[]> }> = ({
  injuries,
}) => {
  const events = injuries.data ?? [];
  const hurt = currentInjuries(events);
  return (
    <SportLoad loading={injuries.loading && !injuries.data} error={injuries.error} rows={3}>
      <div className="flex flex-col gap-3">
        <PlayerPanel title="Now">
          {hurt.length === 0 ? (
            <PlayerNote>He is not hurt.</PlayerNote>
          ) : (
            <ul className="text-sm text-(--accent-error)">
              {hurt.map((event) => (
                <li key={event.event_id}>
                  {injuryLine(event)}
                  {formatEffectsSummary(event.effects) && (
                    <span className="text-(--text-muted)">
                      {" "}
                      ({formatEffectsSummary(event.effects)})
                    </span>
                  )}
                </li>
              ))}
            </ul>
          )}
        </PlayerPanel>
        <PlayerPanel title="Injury record" aside={events.length ? `${events.length} in all` : undefined}>
          {events.length === 0 ? (
            <PlayerNote>He has never been hurt.</PlayerNote>
          ) : (
            <LineTable
              caption="Injury record"
              columns={COLUMNS}
              rows={events}
              rowKey={(event) => event.event_id}
            />
          )}
        </PlayerPanel>
      </div>
    </SportLoad>
  );
};
