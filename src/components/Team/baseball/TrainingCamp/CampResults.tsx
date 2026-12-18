import { FC, useEffect, useState } from "react";
import { BaseballService } from "../../../../_services/baseballService";
import { TrainingCampResult } from "../../../../models/baseball/baseballTrainingCampModels";
import { SportChip, SportPanel, SportSegmented } from "../../../Common/SportKit";
import {
  SportEmpty,
  SportLoad,
  sportCell,
  sportHeadClass,
  sportRowClass,
  sportStickyCell,
  sportTableClass,
} from "../../../Common/SportTable";
import { BaseballPlayerLink } from "../BaseballPlayerCard";

const INTENSITY_LABEL: Record<string, string> = {
  regular: "Regular",
  intense: "Intense",
  max: "Max",
};

interface CampResultsProps {
  orgId: number;
  /** The seasons to offer, newest first: league year id and the year shown. */
  seasons: { id: number; year: number }[];
}

/** What each player trained in a camp that has been run, and how it went. */
export const CampResults: FC<CampResultsProps> = ({ orgId, seasons }) => {
  // Until one is picked, the newest season; the list can arrive after the page.
  const [pickedSeasonId, setSeasonId] = useState<number | null>(null);
  const seasonId = pickedSeasonId ?? seasons[0]?.id ?? 0;
  const [results, setResults] = useState<TrainingCampResult[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!orgId || seasonId <= 0) return;
    let current = true;
    setLoading(true);
    setError(null);
    BaseballService.GetTrainingCampResults(orgId, seasonId)
      .then((answer) => {
        if (current) setResults(answer.results);
      })
      .catch((cause: unknown) => {
        console.error(
          `Baseball training camp: results for org ${orgId}, league year ${seasonId} failed`,
          cause,
        );
        if (current) {
          setResults([]);
          setError("Spring Training results could not be loaded. Try again shortly.");
        }
      })
      .finally(() => {
        if (current) setLoading(false);
      });
    return () => {
      current = false;
    };
  }, [orgId, seasonId]);

  const sorted = [...results].sort((a, b) => a.name.localeCompare(b.name));
  const backfired = results.filter((result) => result.backfired).length;

  return (
    <SportPanel
      title={
        results.length > 0
          ? `Spring Training results · ${results.length - backfired} worked, ${backfired} backfired`
          : "Spring Training results"
      }
      actions={
        seasons.length > 1 ? (
          <SportSegmented<number>
            label="Season"
            options={seasons.map((season) => [season.id, String(season.year)] as const)}
            value={seasonId}
            onChange={setSeasonId}
          />
        ) : undefined
      }
    >
      <SportLoad loading={loading} error={error} rows={6}>
        {sorted.length === 0 ? (
          <SportEmpty>
            Spring Training has not been run for this season yet. Results
            appear once the league runs it in the preseason.
          </SportEmpty>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table data-keep-table className={`${sportTableClass} min-w-[520px]`}>
                <thead className={sportHeadClass}>
                  <tr>
                    <th scope="col" className={`${sportCell} ${sportStickyCell}`}>Player</th>
                    <th scope="col" className={sportCell}>Skill</th>
                    <th scope="col" className={sportCell}>Intensity</th>
                    <th scope="col" className={sportCell}>Outcome</th>
                  </tr>
                </thead>
                <tbody>
                  {sorted.map((result) => (
                    <tr key={result.player_id} className={sportRowClass}>
                      <td className={`${sportCell} ${sportStickyCell}`}>
                        <BaseballPlayerLink playerId={result.player_id} name={result.name} />
                      </td>
                      <td className={sportCell}>{result.label}</td>
                      <td className={`${sportCell} text-(--text-muted)`}>
                        {INTENSITY_LABEL[result.intensity] ?? result.intensity}
                      </td>
                      <td className={sportCell}>
                        {result.backfired ? (
                          <SportChip tone="attention">
                            Backfired: {Math.abs(result.steps)} grade
                            {Math.abs(result.steps) === 1 ? "" : "s"} worse
                          </SportChip>
                        ) : (
                          <span>
                            Worked: {Math.abs(result.steps)} grade
                            {Math.abs(result.steps) === 1 ? "" : "s"} better
                          </span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="px-3 py-2 text-left text-xs text-(--text-muted)">
              The grades are how the skill developed this year, not a change
              to the player&apos;s potential. What it did to his rating shows
              on his player card.
            </p>
          </>
        )}
      </SportLoad>
    </SportPanel>
  );
};
