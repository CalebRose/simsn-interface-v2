import { FC, useCallback, useEffect, useMemo, useState } from "react";
import { useSnackbar } from "notistack";
import { BaseballService } from "../../../../_services/baseballService";
import { Player } from "../../../../models/baseball/baseballModels";
import {
  DefenseAssignment,
  PositionCode,
} from "../../../../models/baseball/baseballGameplanModels";
import { BaseballPractice } from "../../../../_hooks/useBaseballPractice";
import {
  addToDepth,
  bookings,
  moveInDepth,
  planIssues,
  planSignature,
  removeFromDepth,
  updateInDepth,
} from "../../../../_utility/baseballLineupPlan";
import { SportButton, SportPanel } from "../../../Common/SportKit";
import { SportEmpty } from "../../../Common/SportTable";
import { SkeletonRows } from "../../../../_design/SkeletonRows";
import { PositionDisplayMap } from "../BaseballGameplanConstants";
import { LineupField } from "./LineupField";
import { LineupPositionPanel } from "./LineupPositionPanel";
import { LineupPreview } from "./LineupPreview";

interface LineupBoardProps {
  teamId: number;
  /** The level's roster, as the organisation's scouts see it. */
  players: Player[];
  practice: BaseballPractice;
  /** Tells the page whether leaving would lose work. */
  onDirtyChange: (dirty: boolean) => void;
}

const errorMessage = (cause: unknown, fallback: string): string =>
  cause instanceof Error && cause.message ? cause.message : fallback;

/**
 * Lineup and defense for one team: the field, the selected position's depth
 * chart and candidates, and the lineups the plan projects. One plan, saved
 * whole.
 */
export const LineupBoard: FC<LineupBoardProps> = ({
  teamId,
  players,
  practice,
  onDirtyChange,
}) => {
  const { enqueueSnackbar } = useSnackbar();
  const [plan, setPlan] = useState<DefenseAssignment[]>([]);
  const [saved, setSaved] = useState<DefenseAssignment[]>([]);
  const [loading, setLoading] = useState(true);
  // A plan that failed to load must not be edited: saving replaces the
  // team's whole plan, so an empty board would wipe the real one.
  const [loadError, setLoadError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [confirmClear, setConfirmClear] = useState(false);
  const [selected, setSelected] = useState<PositionCode>("c");
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let current = true;
    setLoading(true);
    setLoadError(null);
    BaseballService.GetDefensePlan(teamId)
      .then((response) => {
        if (!current) return;
        const rows = response.assignments ?? [];
        setPlan(rows);
        setSaved(rows);
      })
      .catch((cause: unknown) => {
        console.error(`Gameplan: defense plan for team ${teamId} failed to load`, cause);
        if (current) {
          setLoadError("The lineup could not be loaded. Nothing has been changed.");
        }
      })
      .finally(() => {
        if (current) setLoading(false);
      });
    return () => {
      current = false;
    };
  }, [teamId, reloadKey]);

  const dirty = useMemo(
    () => planSignature(plan) !== planSignature(saved),
    [plan, saved],
  );
  useEffect(() => {
    onDirtyChange(dirty);
  }, [dirty, onDirtyChange]);
  // Leaving the board (another section, another level) clears the flag.
  useEffect(() => () => onDirtyChange(false), [onDirtyChange]);

  const playersById = useMemo(
    () => new Map(players.map((player) => [player.id, player])),
    [players],
  );
  const booked = useMemo(() => bookings(plan), [plan]);
  const issues = useMemo(() => planIssues(plan), [plan]);
  const flagged = useMemo(
    () => new Set(issues.map((issue) => issue.position)),
    [issues],
  );
  const intensity = practice.practice?.intensity ?? 0;

  const save = useCallback(async () => {
    if (issues.length > 0) return;
    setSaving(true);
    try {
      const response = await BaseballService.SaveDefensePlan(teamId, {
        assignments: plan,
      });
      const rows = response.assignments ?? plan;
      setPlan(rows);
      setSaved(rows);
      enqueueSnackbar("Lineup saved.", { variant: "success" });
    } catch (cause) {
      console.error(`Gameplan: defense plan for team ${teamId} failed to save`, cause);
      enqueueSnackbar(
        errorMessage(cause, "The lineup could not be saved."),
        { variant: "error", autoHideDuration: 8000 },
      );
    }
    setSaving(false);
  }, [issues.length, teamId, plan, enqueueSnackbar]);

  if (loading) {
    return (
      <SportPanel>
        <SkeletonRows count={8} classes="p-2" />
      </SportPanel>
    );
  }
  if (loadError) {
    return (
      <SportPanel>
        <SportEmpty tone="error">
          {loadError}
          <div className="mt-3">
            <SportButton
              size="sm"
              variant="secondary"
              onClick={() => setReloadKey((key) => key + 1)}
            >
              Try again
            </SportButton>
          </div>
        </SportEmpty>
      </SportPanel>
    );
  }

  return (
    <div className="flex flex-col gap-2">
      {/* One save for the whole plan, always in reach. */}
      <div className="sticky top-0 z-[5]">
        <SportPanel>
          <div className="flex flex-wrap items-center gap-2 px-3 py-2">
            <span
              className={`text-sm font-semibold ${dirty ? "text-(--accent-warning)" : "text-(--text-muted)"}`}
              role="status"
            >
              {dirty ? "Unsaved changes" : "All changes saved"}
            </span>
            {issues.length > 0 && (
              <span className="text-sm text-(--accent-error)">
                {issues.length === 1
                  ? `Fix 1 problem at ${PositionDisplayMap[issues[0].position]} to save`
                  : `Fix ${issues.length} problems to save (positions outlined in red)`}
              </span>
            )}
            <span className="ml-auto inline-flex flex-wrap items-center gap-1.5">
              {confirmClear ? (
                <>
                  <SportButton
                    size="sm"
                    variant="danger"
                    onClick={() => {
                      setPlan([]);
                      setConfirmClear(false);
                    }}
                  >
                    Clear every position
                  </SportButton>
                  <SportButton
                    size="sm"
                    variant="secondary"
                    onClick={() => setConfirmClear(false)}
                  >
                    Keep
                  </SportButton>
                </>
              ) : (
                <SportButton
                  size="sm"
                  variant="danger"
                  disabled={plan.length === 0}
                  title="Empties every depth chart, leaving the lineup to the engine. Nothing is saved until you press Save."
                  onClick={() => setConfirmClear(true)}
                >
                  Clear all
                </SportButton>
              )}
              <SportButton
                size="sm"
                variant="secondary"
                disabled={!dirty || saving}
                title="Back to the last saved lineup"
                onClick={() => setPlan(saved)}
              >
                Reset
              </SportButton>
              <SportButton
                size="sm"
                variant="success"
                disabled={!dirty || saving || issues.length > 0}
                onClick={save}
              >
                {saving ? "Saving…" : "Save lineup"}
              </SportButton>
            </span>
          </div>
        </SportPanel>
      </div>

      {/* Field and projection on the left, the selected position on the
          right; on a phone they follow one another in that order of use:
          field, position, projection. */}
      <div className="grid items-start gap-2 lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)] lg:grid-rows-[auto_1fr]">
        <SportPanel title="Defensive alignment">
          <p className="px-3 pb-2 text-left text-xs text-(--text-muted)">
            Select a position to set who plays there. The dot beside a name
            is how familiar he is with the position
            {intensity === 0 && practice.practice?.installed
              ? "; the league is not applying familiarity penalties this season."
              : "."}
            {practice.error ? ` ${practice.error}` : ""}
          </p>
          <div className="px-2 pb-3">
            <LineupField
              plan={plan}
              playersById={playersById}
              selected={selected}
              onSelect={setSelected}
              flagged={flagged}
              familiarityAt={practice.familiarityAt}
              intensity={intensity}
            />
          </div>
        </SportPanel>
        <div className="min-w-0 lg:col-start-2 lg:row-span-2 lg:row-start-1">
          <LineupPositionPanel
            // A new position starts with its own filters and closed details.
            key={selected}
            position={selected}
            plan={plan}
            players={players}
            playersById={playersById}
            booked={booked}
            issues={issues}
            familiarityAt={practice.familiarityAt}
            intensity={intensity}
            onAdd={(playerId) => setPlan(addToDepth(plan, selected, playerId))}
            onRemove={(index) => setPlan(removeFromDepth(plan, selected, index))}
            onMove={(index, direction) =>
              setPlan(moveInDepth(plan, selected, index, direction))
            }
            onUpdate={(index, patch) =>
              setPlan(updateInDepth(plan, selected, index, patch))
            }
          />
        </div>
        <div className="min-w-0 lg:col-start-1 lg:row-start-2">
          <LineupPreview players={players} plan={plan} />
        </div>
      </div>
    </div>
  );
};
