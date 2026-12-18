import { FC, useCallback, useMemo, useState } from "react";
import { enqueueSnackbar } from "notistack";
import { PageContainer } from "../../../_design/Container";
import { League, SimMLB } from "../../../_constants/constants";
import { useSimBaseballStore } from "../../../context/SimBaseballContext";
import {
  useBaseballLeagueTrades,
  useBaseballTradeProposals,
  useBaseballTradeRoster,
} from "../../../_hooks/useBaseballTrades";
import { BaseballService } from "../../../_services/baseballService";
import {
  TradeStanding,
  tradeStanding,
  tradeStatusText,
  tradeView,
} from "../../../_utility/baseballTrades";
import {
  TradePlayerSummary,
  TradeProposal,
} from "../../../models/baseball/baseballTradeModels";
import {
  SportBannerSections,
  useSportSectionTab,
} from "../../Common/SportBanner";
import { SportButton, SportPanel } from "../../Common/SportKit";
import { SportEmpty, SportLoad } from "../../Common/SportTable";
import { gameplanError } from "../../Gameplan/BaseballGameplan/gameplanControls";
import { useBaseballOrg } from "../../LandingPage/baseballNav";
import { useBaseballScoutingChange } from "./BaseballPlayerCard";
import { TradeBlock } from "./Trades/TradeBlock";
import { TradeBuilder, TradeSeed } from "./Trades/TradeBuilder";
import { TradeCard, TradePlayers } from "./Trades/TradeProposalCard";

type TradeSection = "proposals" | "build" | "block" | "league";

const GROUPS: [TradeStanding, string][] = [
  ["answer", "Needs your answer"],
  ["waiting", "Waiting on the other club"],
  ["commissioner", "Agreed, waiting for the commissioner"],
  ["done", "Completed"],
  ["dead", "Did not happen"],
];

interface BaseballTradePageProps {
  league: League;
}

/**
 * Trades for an MLB club: the proposals it has made and received, a builder
 * for a new one, and every trade the league has completed.
 */
export const BaseballTradePage: FC<BaseballTradePageProps> = () => {
  const { organizations, seasonContext } = useSimBaseballStore();
  const { org } = useBaseballOrg(SimMLB);
  const orgId = org?.id ?? null;
  const leagueYearId = seasonContext?.current_league_year_id ?? 0;

  const mine = useBaseballTradeProposals(orgId);
  const myRoster = useBaseballTradeRoster(orgId, orgId);
  // Scouting one of the club's own minor leaguers sharpens what it sees of him.
  useBaseballScoutingChange(myRoster.reload);
  const reloadProposals = mine.reload;

  const needAnswer = mine.proposals.filter(
    (proposal) => orgId !== null && tradeStanding(proposal, orgId) === "answer",
  ).length;
  const sections: ReadonlyArray<readonly [TradeSection, string]> = [
    ["proposals", needAnswer > 0 ? `Proposals (${needAnswer})` : "Proposals"],
    ["build", "New trade"],
    ["block", "Trade block"],
    ["league", "League trades"],
  ];
  const [section, setSection] = useSportSectionTab(sections, "proposals");
  const league = useBaseballLeagueTrades(section === "league");

  const clubs = useMemo(
    () => (organizations ?? []).filter((club) => club.league === "mlb"),
    [organizations],
  );
  const abbrevOf = useCallback(
    (clubId: number, sent?: string | null) =>
      sent ?? clubs.find((club) => club.id === clubId)?.org_abbrev ?? `Club ${clubId}`,
    [clubs],
  );

  // An older API sends no player details: names of the viewer's own players
  // can still be filled in from its roster.
  const ownPlayers = useMemo(() => {
    const known: Record<string, TradePlayerSummary> = {};
    myRoster.players.forEach((player) => {
      known[String(player.id)] = {
        player_id: player.id,
        name: `${player.firstname} ${player.lastname}`,
        ptype: player.ptype,
        age: player.age,
        listed_position: player.listed_position,
        level: player.current_level,
        holder_org_id: orgId,
        holder_abbrev: org?.org_abbrev ?? null,
        salary: player.contract?.current_year_detail?.base_salary ?? null,
        years_remaining: player.contract
          ? player.contract.years - player.contract.current_year + 1
          : null,
      };
    });
    return known;
  }, [myRoster.players, orgId, org]);
  const playersOf = (proposal: TradeProposal) => proposal.players ?? ownPlayers;

  const [seed, setSeed] = useState<TradeSeed | null>(null);
  const [busyId, setBusyId] = useState<number | null>(null);
  const act = async (
    proposal: TradeProposal,
    action: "accept" | "reject" | "cancel",
    done: string,
  ) => {
    setBusyId(proposal.id);
    try {
      if (action === "accept") await BaseballService.AcceptProposal(proposal.id);
      else if (action === "reject") await BaseballService.RejectProposal(proposal.id);
      else await BaseballService.CancelProposal(proposal.id);
      enqueueSnackbar(done, { variant: action === "accept" ? "success" : "info" });
    } catch (cause: unknown) {
      console.error(`Baseball trades: ${action} on proposal ${proposal.id} failed`, cause);
      enqueueSnackbar(gameplanError(cause, "That did not go through."), {
        variant: "error",
        autoHideDuration: 7000,
      });
    } finally {
      setBusyId(null);
      reloadProposals();
    }
  };
  const counter = (proposal: TradeProposal) => {
    if (orgId === null) return;
    const view = tradeView(proposal, orgId);
    const retainedPercent: Record<number, number> = {};
    Object.entries(view.retained).forEach(([playerId, share]) => {
      // The builder works in steps of five percent.
      retainedPercent[Number(playerId)] = Math.round((share * 100) / 5) * 5;
    });
    setSeed({
      partnerOrgId: view.partnerOrgId,
      sending: view.sending,
      receiving: view.receiving,
      retainedPercent,
      cashToMe: view.cashToMe,
      counterOf: proposal.id,
    });
    setSection("build");
  };

  if (!org || orgId === null) {
    return (
      <PageContainer>
        <SportPanel>
          <SportEmpty>Trades are for MLB clubs. You do not run one.</SportEmpty>
        </SportPanel>
      </PageContainer>
    );
  }

  return (
    <PageContainer>
      <div className="flex w-full flex-col gap-2 px-2 md:mb-6 md:px-0">
        <SportBannerSections tabs={sections} value={section} onChange={setSection} />

        {section === "proposals" && (
          <SportLoad
            loading={mine.loading && mine.proposals.length === 0}
            error={mine.proposals.length > 0 ? null : mine.error}
            rows={8}
          >
            {mine.proposals.length === 0 ? (
              <SportPanel>
                <SportEmpty>
                  You have no trade proposals.{" "}
                  <SportButton size="xs" variant="secondary" onClick={() => setSection("build")}>
                    Start one
                  </SportButton>
                </SportEmpty>
              </SportPanel>
            ) : (
              GROUPS.map(([standing, heading]) => {
                const group = mine.proposals.filter(
                  (proposal) => tradeStanding(proposal, orgId) === standing,
                );
                if (group.length === 0) return null;
                return (
                  <section key={standing} aria-label={heading} className="flex flex-col gap-2">
                    <h2 className="px-1 pt-1 text-left text-xs font-semibold uppercase tracking-wider text-(--text-muted)">
                      {heading} · {group.length}
                    </h2>
                    <ul className="grid gap-2 xl:grid-cols-2">
                      {group.map((proposal) => {
                        const view = tradeView(proposal, orgId);
                        const partner = abbrevOf(
                          view.partnerOrgId,
                          view.iProposed
                            ? proposal.receiving_org_abbrev
                            : proposal.proposing_org_abbrev,
                        );
                        const busy = busyId === proposal.id;
                        const stale = (proposal.problems?.length ?? 0) > 0;
                        return (
                          <TradeCard
                            key={proposal.id}
                            title={`${view.iProposed ? "To" : "From"} ${partner}`}
                            status={tradeStatusText(proposal, orgId, partner)}
                            attention={standing === "answer"}
                            proposal={proposal}
                            actions={
                              standing === "answer" ? (
                                <>
                                  <SportButton
                                    size="sm"
                                    variant="danger"
                                    disabled={busy}
                                    onClick={() =>
                                      act(proposal, "reject", `You turned down ${partner}'s proposal.`)
                                    }
                                  >
                                    Turn down
                                  </SportButton>
                                  <SportButton
                                    size="sm"
                                    variant="secondary"
                                    disabled={busy}
                                    onClick={() => counter(proposal)}
                                  >
                                    Counter
                                  </SportButton>
                                  <SportButton
                                    size="sm"
                                    variant="success"
                                    disabled={busy || stale}
                                    title={stale ? "It can no longer go through as written" : undefined}
                                    onClick={() =>
                                      act(
                                        proposal,
                                        "accept",
                                        `Accepted. The trade with ${partner} now goes to the commissioner.`,
                                      )
                                    }
                                  >
                                    Accept
                                  </SportButton>
                                </>
                              ) : standing === "waiting" ? (
                                <SportButton
                                  size="sm"
                                  variant="secondary"
                                  disabled={busy}
                                  onClick={() =>
                                    act(proposal, "cancel", `Proposal to ${partner} withdrawn.`)
                                  }
                                >
                                  Withdraw
                                </SportButton>
                              ) : standing === "commissioner" ? (
                                <SportButton
                                  size="sm"
                                  variant="danger"
                                  disabled={busy}
                                  onClick={() =>
                                    act(proposal, "cancel", `Trade with ${partner} called off.`)
                                  }
                                >
                                  Call it off
                                </SportButton>
                              ) : undefined
                            }
                          >
                            <TradePlayers
                              heading="You send"
                              playerIds={view.sending}
                              players={playersOf(proposal)}
                              retained={view.retained}
                              retainer="You"
                              cash={-view.cashToMe}
                            />
                            <TradePlayers
                              heading="You get"
                              playerIds={view.receiving}
                              players={playersOf(proposal)}
                              retained={view.retained}
                              retainer={partner}
                              cash={view.cashToMe}
                            />
                          </TradeCard>
                        );
                      })}
                    </ul>
                  </section>
                );
              })
            )}
          </SportLoad>
        )}

        {section === "build" && (
          <TradeBuilder
            myOrg={org}
            partners={clubs.filter((club) => club.id !== orgId)}
            leagueYearId={leagueYearId}
            mine={myRoster}
            seed={seed}
            onSent={() => {
              setSeed(null);
              reloadProposals();
              setSection("proposals");
            }}
          />
        )}

        {section === "block" && orgId !== null && (
          <TradeBlock
            ownOrgId={orgId}
            onStartTrade={(player) => {
              setSeed({
                partnerOrgId: player.org_id,
                sending: [],
                receiving: [player.player_id],
                retainedPercent: {},
                cashToMe: 0,
                counterOf: null,
              });
              setSection("build");
            }}
          />
        )}

        {section === "league" && (
          <SportLoad loading={league.loading} error={league.error} rows={8}>
            {league.trades.length === 0 ? (
              <SportPanel>
                <SportEmpty>No trades have been completed yet.</SportEmpty>
              </SportPanel>
            ) : (
              <ul className="grid gap-2 xl:grid-cols-2">
                {league.trades.map((trade) => {
                  const first = abbrevOf(trade.proposing_org_id, trade.proposing_org_abbrev);
                  const second = abbrevOf(trade.receiving_org_id, trade.receiving_org_abbrev);
                  const view = tradeView(trade, trade.proposing_org_id);
                  return (
                    <TradeCard
                      key={trade.id}
                      title={`${first} and ${second}`}
                      status="Completed"
                      proposal={trade}
                    >
                      <TradePlayers
                        heading={`${second} got`}
                        playerIds={view.sending}
                        players={trade.players}
                        retained={view.retained}
                        retainer={first}
                        cash={-view.cashToMe}
                      />
                      <TradePlayers
                        heading={`${first} got`}
                        playerIds={view.receiving}
                        players={trade.players}
                        retained={view.retained}
                        retainer={second}
                        cash={view.cashToMe}
                      />
                    </TradeCard>
                  );
                })}
              </ul>
            )}
          </SportLoad>
        )}
      </div>
    </PageContainer>
  );
};
