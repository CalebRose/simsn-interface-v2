import { FC, useCallback, useEffect, useState } from "react";
import { useSnackbar } from "notistack";
import { BaseballService } from "../../../../_services/baseballService";
import {
  BullpenPriorityType,
  InfieldSpacing,
  OutfieldSpacing,
  TeamStrategy,
} from "../../../../models/baseball/baseballGameplanModels";
import { SkeletonRows } from "../../../../_design/SkeletonRows";
import { SportButton, SportPanel } from "../../../Common/SportKit";
import { SportEmpty } from "../../../Common/SportTable";
import {
  BullpenPriorityOptions,
  InfieldSpacingOptions,
  OutfieldSpacingOptions,
} from "../BaseballGameplanConstants";
import {
  GameplanChoice,
  GameplanField,
  GameplanNumber,
  GameplanSaveBar,
  gameplanError,
} from "../gameplanControls";

// The five settings this section edits. The emergency pitcher lives on the
// same API record but is chosen with the pitching staff.
type Tactics = Pick<
  TeamStrategy,
  | "outfield_spacing"
  | "infield_spacing"
  | "bullpen_cutoff"
  | "bullpen_priority"
  | "intentional_walk_list"
>;

const CUTOFF_MIN = 1;
const CUTOFF_MAX = 200;
const CUTOFF_DEFAULT = 100;

const pick = (strategy: TeamStrategy): Tactics => ({
  outfield_spacing: strategy.outfield_spacing ?? "normal",
  infield_spacing: strategy.infield_spacing ?? "normal",
  bullpen_cutoff: strategy.bullpen_cutoff || CUTOFF_DEFAULT,
  bullpen_priority: strategy.bullpen_priority ?? "rest",
  intentional_walk_list: strategy.intentional_walk_list ?? [],
});

interface TeamTacticsBoardProps {
  teamId: number;
  onDirtyChange: (dirty: boolean) => void;
}

/**
 * How the whole team plays: where the fielders stand by default, when a
 * starter comes out, how relievers are chosen, and who is walked on purpose.
 */
export const TeamTacticsBoard: FC<TeamTacticsBoardProps> = ({
  teamId,
  onDirtyChange,
}) => {
  const { enqueueSnackbar } = useSnackbar();
  const [tactics, setTactics] = useState<Tactics | null>(null);
  const [saved, setSaved] = useState<Tactics | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [walkInput, setWalkInput] = useState("");
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let current = true;
    setLoading(true);
    setLoadError(null);
    BaseballService.GetTeamStrategy(teamId)
      .then((strategy) => {
        if (!current) return;
        setTactics(pick(strategy));
        setSaved(pick(strategy));
      })
      .catch((cause: unknown) => {
        console.error(`Gameplan: team tactics for team ${teamId} failed to load`, cause);
        if (current) {
          setLoadError("The team's tactics could not be loaded. Nothing has been changed.");
        }
      })
      .finally(() => {
        if (current) setLoading(false);
      });
    return () => {
      current = false;
    };
  }, [teamId, reloadKey]);

  const dirty = Boolean(
    tactics && saved && JSON.stringify(tactics) !== JSON.stringify(saved),
  );
  useEffect(() => {
    onDirtyChange(dirty);
  }, [dirty, onDirtyChange]);
  useEffect(() => () => onDirtyChange(false), [onDirtyChange]);

  const save = useCallback(async () => {
    if (!tactics) return;
    setSaving(true);
    try {
      const response = await BaseballService.SaveTeamStrategy(teamId, tactics);
      setTactics(pick(response));
      setSaved(pick(response));
      enqueueSnackbar("Team tactics saved.", { variant: "success" });
    } catch (cause) {
      console.error(`Gameplan: team tactics for team ${teamId} failed to save`, cause);
      enqueueSnackbar(gameplanError(cause, "The team's tactics could not be saved."), {
        variant: "error",
        autoHideDuration: 8000,
      });
    }
    setSaving(false);
  }, [tactics, teamId, enqueueSnackbar]);

  if (loading) {
    return (
      <SportPanel>
        <SkeletonRows count={5} classes="p-2" />
      </SportPanel>
    );
  }
  if (loadError || !tactics || !saved) {
    return (
      <SportPanel>
        <SportEmpty tone="error">
          {loadError ?? "The team's tactics could not be loaded."}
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

  const update = (patch: Partial<Tactics>) => setTactics({ ...tactics, ...patch });
  const walkId = Number(walkInput);
  const canAddWalk =
    walkInput.trim() !== "" &&
    Number.isInteger(walkId) &&
    walkId > 0 &&
    !tactics.intentional_walk_list.includes(walkId);
  const addWalk = () => {
    if (!canAddWalk) return;
    update({ intentional_walk_list: [...tactics.intentional_walk_list, walkId] });
    setWalkInput("");
  };

  return (
    <div className="flex flex-col gap-2">
      <GameplanSaveBar
        dirty={dirty}
        saving={saving}
        saveLabel="Save team tactics"
        onReset={() => setTactics(saved)}
        onSave={save}
      />
      <div className="grid items-start gap-2 lg:grid-cols-2">
        <SportPanel title="In the field">
          <div className="flex flex-col gap-4 px-3 pb-3">
            <GameplanChoice<OutfieldSpacing>
              label="Outfield positioning"
              help="Where the outfielders stand by default. Deep plays back for power hitters; Shallow plays in for weak contact. A shift overloads one side."
              options={OutfieldSpacingOptions}
              value={tactics.outfield_spacing}
              onChange={(value) => update({ outfield_spacing: value })}
            />
            <GameplanChoice<InfieldSpacing>
              label="Infield positioning"
              help="Where the infielders stand by default. In brings them closer for plays at the plate; Double Play sets up to turn two. A shift overloads one side."
              options={InfieldSpacingOptions}
              value={tactics.infield_spacing}
              onChange={(value) => update({ infield_spacing: value })}
            />
          </div>
        </SportPanel>

        <SportPanel title="Managing pitchers">
          <div className="flex flex-col gap-4 px-3 pb-3">
            <GameplanNumber
              label="Starter's pitch count"
              help="The pitch count at which the engine considers pulling the starter. Lower protects arms; higher rides a hot pitcher longer. A pitcher's own setting in Player tactics overrides it."
              value={tactics.bullpen_cutoff}
              min={CUTOFF_MIN}
              max={CUTOFF_MAX}
              step={5}
              presets={[
                { label: "80", value: 80 },
                { label: "100", value: 100 },
                { label: "120", value: 120 },
              ]}
              onChange={(value) => update({ bullpen_cutoff: Math.round(value) })}
            />
            <GameplanChoice<BullpenPriorityType>
              label="Choosing a reliever"
              help="Rest favours the most rested arm, Matchup the handedness advantage, Best Available the highest rating."
              options={BullpenPriorityOptions}
              value={tactics.bullpen_priority}
              onChange={(value) => update({ bullpen_priority: value })}
            />
          </div>
        </SportPanel>

        <SportPanel title="Intentional walks">
          <div className="flex flex-col gap-2 px-3 pb-3">
            <GameplanField
              label="Hitters to walk on purpose"
              help="Opposing hitters your team walks intentionally in high-leverage at-bats. Add each by his player ID, which is shown in the title of his player window."
            >
              {tactics.intentional_walk_list.length === 0 ? (
                <span className="text-sm text-(--text-muted)">Nobody listed.</span>
              ) : (
                <ul className="flex flex-wrap gap-1.5">
                  {tactics.intentional_walk_list.map((id) => (
                    <li
                      key={id}
                      className="inline-flex items-center gap-1 rounded-lg bg-(--sport-surface-2) py-0.5 pl-2 pr-0.5 text-sm tabular-nums"
                    >
                      #{id}
                      <SportButton
                        size="xs"
                        variant="danger"
                        aria-label={`Stop walking player ${id}`}
                        onClick={() =>
                          update({
                            intentional_walk_list:
                              tactics.intentional_walk_list.filter(
                                (listed) => listed !== id,
                              ),
                          })
                        }
                      >
                        ✕
                      </SportButton>
                    </li>
                  ))}
                </ul>
              )}
              <form
                className="flex items-center gap-1.5"
                onSubmit={(event) => {
                  event.preventDefault();
                  addWalk();
                }}
              >
                <input
                  type="number"
                  min={1}
                  step={1}
                  value={walkInput}
                  onChange={(event) => setWalkInput(event.target.value)}
                  placeholder="Player ID"
                  aria-label="Player ID to walk intentionally"
                  className="h-8 w-32 rounded-lg border-0 bg-(--sport-surface-2) px-2 text-sm tabular-nums text-(--text-primary) placeholder:text-(--text-muted)"
                />
                <SportButton
                  size="sm"
                  variant="secondary"
                  type="submit"
                  disabled={!canAddWalk}
                >
                  Add
                </SportButton>
              </form>
            </GameplanField>
          </div>
        </SportPanel>
      </div>
    </div>
  );
};
