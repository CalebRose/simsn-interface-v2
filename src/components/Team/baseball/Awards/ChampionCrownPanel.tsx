import { FC, useState } from "react";
import { enqueueSnackbar } from "notistack";
import { ToggleSwitch } from "../../../../_design/Inputs";
import { ApiError } from "../../../../_helper/fetchHelper";
import {
  setBaseballCrownDisplay,
  useBaseballCrown,
} from "../../../../_hooks/useBaseballCrown";
import { BaseballService } from "../../../../_services/baseballService";
import { useSimBaseballStore } from "../../../../context/SimBaseballContext";
import { SportPanel } from "../../../Common/SportKit";

/**
 * The reigning World Series champions' crown: the artwork, whose it is, and,
 * for the champion club only, the switch that puts it on its players. The
 * league server refuses the switch from any other club.
 */
export const ChampionCrownPanel: FC = () => {
  const { mlbOrganization } = useSimBaseballStore();
  const { status, crown } = useBaseballCrown();
  const [saving, setSaving] = useState(false);

  if (status === "failed") {
    return (
      <SportPanel title="The champions' crown">
        <p className="px-3 pb-3 text-left text-sm text-(--text-muted)">
          The crown could not be loaded. Try again shortly.
        </p>
      </SportPanel>
    );
  }
  if (!crown) return null;

  const club = crown.team_abbrev ?? "the champions";
  const isChampion = mlbOrganization?.id === crown.org_id;
  const wearers = crown.player_ids.length;

  const setDisplay = async (enabled: boolean) => {
    setSaving(true);
    try {
      await setBaseballCrownDisplay(crown.org_id, enabled);
      enqueueSnackbar(
        enabled ? "Your players are wearing the crown." : "The crown is off your players.",
        { variant: "success", autoHideDuration: 3000 },
      );
    } catch (cause: unknown) {
      console.error(`Baseball crown: could not switch it for org ${crown.org_id}`, cause);
      const refused = cause instanceof ApiError && cause.status < 500 && cause.message;
      enqueueSnackbar(refused || "The crown could not be changed. Try again shortly.", {
        variant: "error",
        autoHideDuration: 7000,
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <SportPanel title="The champions' crown">
      <div className="flex flex-col items-start gap-3 px-3 pb-3 text-left sm:flex-row sm:items-center">
        {crown.image && (
          <img
            src={BaseballService.ChampionCrownImageUrl(crown.image.path)}
            alt={`The champions' crown, ${crown.image.league_year} version`}
            className="h-24 w-24 shrink-0 object-contain"
          />
        )}
        <div className="flex min-w-0 flex-col gap-2">
          <p className="text-sm">
            Held by <span className="font-semibold">{club}</span>, {crown.league_year} World
            Series champions. Each champion adds one item to it.
          </p>
          {!crown.image && (
            <p className="text-sm text-(--text-muted)">The artwork has not been uploaded yet.</p>
          )}
          {isChampion && (
            <div className="flex flex-col gap-1">
              <div className="flex items-center gap-2">
                <ToggleSwitch
                  checked={crown.enabled}
                  onChange={setDisplay}
                  disabled={saving}
                  aria-label="Show the crown on our players"
                  className="shrink-0"
                />
                <span className="text-sm font-semibold">Show the crown on our players</span>
              </div>
              <p className="text-sm text-(--text-muted)">
                {wearers === 0
                  ? "Nobody wears it right now: it goes on players who won the ring and are still on your MLB roster."
                  : `Worn by the ${wearers} ${wearers === 1 ? "player" : "players"} who won the ring and ${wearers === 1 ? "is" : "are"} still on your MLB roster, on the player window and player page.`}
              </p>
            </div>
          )}
        </div>
      </div>
    </SportPanel>
  );
};
