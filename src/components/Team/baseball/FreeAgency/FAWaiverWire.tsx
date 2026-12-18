import { FC, useCallback, useEffect, useState } from "react";
import { useSnackbar } from "notistack";
import { BaseballService } from "../../../../_services/baseballService";
import {
  FA_TYPE_LABELS,
  WaiverEntry,
} from "../../../../models/baseball/baseballFreeAgencyModels";
import { FA_LEVEL_LABELS } from "../../../../_utility/baseballFreeAgency";
import {
  formatMoney,
  formatMoneyCompact,
} from "../../../../_utility/baseballMoney";
import { SportButton, SportChip, SportPanel } from "../../../Common/SportKit";
import {
  SportEmpty,
  SportLoad,
  sportCell,
  sportHeadClass,
  sportNum,
  sportRowClass,
  sportStickyCell,
  sportTableClass,
} from "../../../Common/SportTable";
import { BaseballPlayerLink } from "../BaseballPlayerCard";
import { ratingColor } from "../baseballColorConfig";

interface FAWaiverWireProps {
  orgId: number;
  leagueYearId: number;
  /** The current game week, to say how soon a claim resolves. */
  currentWeek: number;
  /** Changes when the list should be fetched again (a new round or week). */
  refreshKey: number;
}

const errorMessage = (cause: unknown, fallback: string): string =>
  cause instanceof Error && cause.message ? cause.message : fallback;

/** What the claiming club takes on: the salary of every season left, this one included. */
const remainingObligation = (waiver: WaiverEntry): number | null => {
  if (waiver.contract_salary == null) return null;
  return waiver.contract_salary * ((waiver.contract_years_remaining ?? 0) + 1);
};

/**
 * Players released by their clubs. A claim is not a bid: when the waiver
 * resolves, the claiming club with the worst record gets the player and the
 * rest of his contract.
 */
export const FAWaiverWire: FC<FAWaiverWireProps> = ({
  orgId,
  leagueYearId,
  currentWeek,
  refreshKey,
}) => {
  const { enqueueSnackbar } = useSnackbar();
  const [waivers, setWaivers] = useState<WaiverEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<number | null>(null);
  // A claim takes on a contract, so the first press asks and the second claims.
  const [confirmId, setConfirmId] = useState<number | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    if (!orgId || !leagueYearId) return;
    let current = true;
    setLoading(true);
    setError(null);
    BaseballService.GetWaivers(leagueYearId, orgId)
      .then((response) => {
        if (current) setWaivers(response.waivers ?? []);
      })
      .catch((cause: unknown) => {
        console.error("Free agency: waivers failed to load", cause);
        if (current) setError("Waivers could not be loaded. Try again in a moment.");
      })
      .finally(() => {
        if (current) setLoading(false);
      });
    return () => {
      current = false;
    };
  }, [orgId, leagueYearId, refreshKey, reloadKey]);

  const claim = useCallback(
    async (waiver: WaiverEntry) => {
      setBusyId(waiver.waiver_claim_id);
      try {
        const result = await BaseballService.PlaceWaiverClaim(
          waiver.waiver_claim_id,
          orgId,
        );
        enqueueSnackbar(
          result.already_claimed
            ? `You already have a claim on ${waiver.player_name}.`
            : `Claim placed on ${waiver.player_name}.`,
          { variant: result.already_claimed ? "info" : "success" },
        );
        setReloadKey((key) => key + 1);
      } catch (cause) {
        enqueueSnackbar(errorMessage(cause, "The claim could not be placed."), {
          variant: "error",
        });
      }
      setConfirmId(null);
      setBusyId(null);
    },
    [orgId, enqueueSnackbar],
  );

  const withdraw = useCallback(
    async (waiver: WaiverEntry) => {
      setBusyId(waiver.waiver_claim_id);
      try {
        await BaseballService.WithdrawWaiverClaim(waiver.waiver_claim_id, orgId);
        enqueueSnackbar(`Claim on ${waiver.player_name} withdrawn.`, {
          variant: "success",
        });
        setReloadKey((key) => key + 1);
      } catch (cause) {
        enqueueSnackbar(
          errorMessage(cause, "The claim could not be withdrawn."),
          { variant: "error" },
        );
      }
      setBusyId(null);
    },
    [orgId, enqueueSnackbar],
  );

  return (
    <SportPanel title={`Waivers · ${waivers.length}`}>
      <p className="px-3 pb-2 text-left text-xs text-(--text-muted)">
        A released player sits on waivers for one game week. When it ends, the
        claiming club with the worst record gets him and takes on the rest of
        his contract. Unclaimed players become free agents. Waivers resolve
        when a game week advances, not on a free agency round.
      </p>
      <SportLoad loading={loading} error={error} rows={5}>
        {waivers.length === 0 ? (
          <SportEmpty>No players are on waivers.</SportEmpty>
        ) : (
          <div className="overflow-x-auto">
            <table data-keep-table className={`${sportTableClass} min-w-[860px]`}>
              <thead className={sportHeadClass}>
                <tr>
                  <th scope="col" className={sportCell}>
                    Player
                  </th>
                  <th scope="col" className={sportCell}>
                    Type
                  </th>
                  <th scope="col" className={`${sportCell} text-right`}>
                    Age
                  </th>
                  <th scope="col" className={`${sportCell} text-right`}>
                    OVR
                  </th>
                  <th scope="col" className={sportCell}>
                    Released by
                  </th>
                  <th
                    scope="col"
                    className={`${sportCell} text-right`}
                    title="This season's salary times the seasons left on his contract, this one included. A claim takes the whole contract, so later seasons may differ."
                  >
                    Contract you take on
                  </th>
                  <th scope="col" className={sportCell}>
                    Resolves
                  </th>
                  <th scope="col" className={`${sportCell} text-right`}>
                    Claims
                  </th>
                  <th scope="col" className={`${sportCell} text-right`}>
                    Action
                  </th>
                </tr>
              </thead>
              <tbody>
                {waivers.map((waiver) => {
                  const ownRelease = waiver.releasing_org_id === orgId;
                  const busy = busyId === waiver.waiver_claim_id;
                  const obligation = remainingObligation(waiver);
                  const seasons = (waiver.contract_years_remaining ?? 0) + 1;
                  const ovr = Number(waiver.displayovr);
                  const weeksLeft = waiver.expires_week - currentWeek;
                  return (
                    <tr key={waiver.waiver_claim_id} className={sportRowClass}>
                      <td className={`${sportCell} ${sportStickyCell}`}>
                        <BaseballPlayerLink
                          playerId={waiver.player_id}
                          name={waiver.player_name}
                        />
                      </td>
                      <td className={sportCell}>
                        {waiver.ptype === "Pitcher" ? "Pitcher" : "Position"}
                        <span className="text-(--text-muted)">
                          {" "}
                          · {FA_LEVEL_LABELS[waiver.last_level] ?? `Level ${waiver.last_level}`}
                        </span>
                      </td>
                      <td className={sportNum}>{waiver.age}</td>
                      <td
                        className={`${sportNum} ${Number.isFinite(ovr) && ovr > 0 ? ratingColor(ovr) : ""}`}
                      >
                        {Number.isFinite(ovr) && ovr > 0 ? ovr : "–"}
                      </td>
                      <td className={sportCell}>
                        {waiver.releasing_org_abbrev}
                        <span
                          className="ml-1.5"
                          title="How he signs if nobody claims him"
                        >
                          <SportChip>
                            {FA_TYPE_LABELS[waiver.fa_type] ?? waiver.fa_type}
                          </SportChip>
                        </span>
                      </td>
                      <td
                        className={sportNum}
                        title={
                          obligation === null
                            ? undefined
                            : `${formatMoney(waiver.contract_salary ?? 0)} a season`
                        }
                      >
                        {obligation === null ? (
                          "–"
                        ) : (
                          <>
                            {formatMoneyCompact(obligation)}
                            <span className="text-xs text-(--text-muted)">
                              {" "}
                              over {seasons} {seasons === 1 ? "season" : "seasons"}
                            </span>
                          </>
                        )}
                      </td>
                      <td className={sportCell}>
                        {weeksLeft <= 1
                          ? "At the next week advance"
                          : `After week ${waiver.expires_week - 1}`}
                      </td>
                      <td className={sportNum}>{waiver.bid_count}</td>
                      <td className={`${sportCell} text-right`}>
                        {ownRelease ? (
                          <SportChip>Your release</SportChip>
                        ) : waiver.my_bid ? (
                          <SportButton
                            size="xs"
                            variant="danger"
                            disabled={busy}
                            onClick={() => withdraw(waiver)}
                          >
                            Withdraw claim
                          </SportButton>
                        ) : confirmId === waiver.waiver_claim_id ? (
                          <span className="inline-flex gap-1">
                            <SportButton
                              size="xs"
                              variant="success"
                              disabled={busy}
                              onClick={() => claim(waiver)}
                            >
                              Confirm claim
                            </SportButton>
                            <SportButton
                              size="xs"
                              variant="secondary"
                              disabled={busy}
                              onClick={() => setConfirmId(null)}
                            >
                              Cancel
                            </SportButton>
                          </span>
                        ) : (
                          <SportButton
                            size="xs"
                            variant="primary"
                            onClick={() => setConfirmId(waiver.waiver_claim_id)}
                          >
                            Claim
                          </SportButton>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </SportLoad>
    </SportPanel>
  );
};
