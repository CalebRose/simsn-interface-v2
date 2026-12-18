/**
 * The recruit finder: the program's way through a pool of thousands. A
 * search (kept in the address) narrows the pool by what a recruit plays, how
 * good and how contested he is; each row can go on the board, be passed on
 * for good, or be set beside others to choose between. The roster beside it
 * says where the program is thin. Points are spent on the board, not here.
 */
import { FC, useEffect, useState } from "react";
import { enqueueSnackbar } from "notistack";
import { useSearchParams } from "react-router-dom";
import {
  useRecruitFinder,
  useRosterNeeds,
  useSavedRecruitSearches,
} from "../../../../_hooks/useBaseballRecruitFinder";
import { BaseballService } from "../../../../_services/baseballService";
import {
  DEFAULT_FINDER_FILTERS,
  FINDER_PAGE_SIZE,
  FinderFilters,
  filtersForNeed,
  filtersFromSearch,
  filtersToSearch,
  finderQuery,
  sortBy,
  toggleCompare,
  withFilters,
} from "../../../../_utility/baseballRecruitFinder";
import { FinderRecruit } from "../../../../models/baseball/baseballRecruitFinderModels";
import { SportPanel, SportSegmented } from "../../../Common/SportKit";
import { SportEmpty, SportLoad, SportPager } from "../../../Common/SportTable";
import { RecruitCompare } from "./RecruitCompare";
import { FamiliarityLegend } from "./recruitDisplay";
import { RecruitFilters } from "./RecruitFilters";
import { RosterNeedsPanel, SavedSearchesPanel } from "./RecruitSidePanel";
import { RecruitTable } from "./RecruitTable";

const refusal = (cause: unknown, fallback: string): string =>
  cause instanceof Error && cause.message ? cause.message : fallback;

export const RecruitFinder: FC<{
  orgId: number;
  leagueYearId: number;
  /** The program's own team, for its logo among the schools on a recruit. */
  ownTeamId?: number;
  username?: string;
  /** Changes when something outside (a scouting action) may have changed the rows. */
  refreshKey: number;
  onOpenPlayer: (playerId: number) => void;
  /** The program's board changed: the board tab should read it again. */
  onBoardChanged: () => void;
}> = ({ orgId, leagueYearId, ownTeamId, username, refreshKey, onOpenPlayer, onBoardChanged }) => {
  const [search, setSearch] = useSearchParams();
  const filters = filtersFromSearch(search);
  const setFilters = (next: FinderFilters) =>
    setSearch(filtersToSearch(next, search), { replace: true });
  const change = (changes: Partial<FinderFilters>) => setFilters(withFilters(filters, changes));

  const [version, setVersion] = useState(0);
  const [busy, setBusy] = useState(false);
  const finder = useRecruitFinder(
    orgId,
    leagueYearId,
    finderQuery(filters),
    version + refreshKey,
  );
  const needs = useRosterNeeds(orgId, leagueYearId);
  const saved = useSavedRecruitSearches(orgId);
  const data = finder.data;
  const recruits = data?.players ?? [];
  const passInstalled = data?.pass_installed ?? needs.data?.pass_installed ?? false;

  // Those being compared stay through other pages and searches; a fresh row replaces a stale one.
  const [compared, setCompared] = useState<FinderRecruit[]>([]);
  useEffect(() => {
    if (!data) return;
    setCompared((current) =>
      current.map((kept) => data.players.find((row) => row.id === kept.id) ?? kept),
    );
  }, [data]);
  const comparedIds = compared.map((recruit) => recruit.id);
  const compare = (recruit: FinderRecruit) => {
    const ids = toggleCompare(comparedIds, recruit.id);
    setCompared([...compared, recruit].filter(
      (row, index, all) => ids.includes(row.id) && all.findIndex((r) => r.id === row.id) === index,
    ));
  };

  /** Runs one change for the program, says how it went, then reads the rows again. */
  const act = async (work: () => Promise<unknown>, done: string, failed: string) => {
    setBusy(true);
    try {
      await work();
      enqueueSnackbar(done, { variant: "success", autoHideDuration: 2500 });
    } catch (cause: unknown) {
      console.error(`Baseball recruit finder: ${failed}`, cause);
      enqueueSnackbar(refusal(cause, failed), { variant: "error", autoHideDuration: 5000 });
    } finally {
      setBusy(false);
      setVersion((count) => count + 1);
    }
  };

  const board = (recruit: FinderRecruit) => {
    const name = `${recruit.firstname} ${recruit.lastname}`;
    const ids = { org_id: orgId, league_year_id: leagueYearId, player_id: recruit.id };
    void act(
      recruit.recruiting.on_board
        ? () => BaseballService.RemoveFromBoard(ids)
        : () => BaseballService.AddToBoard(ids),
      recruit.recruiting.on_board ? `${name} is off your board.` : `${name} is on your board.`,
      "Your board could not be changed.",
    ).then(onBoardChanged);
  };
  const pass = (recruit: FinderRecruit) => {
    const name = `${recruit.firstname} ${recruit.lastname}`;
    void act(
      recruit.recruiting.passed
        ? () => BaseballService.TakeBackRecruitPass(orgId, leagueYearId, recruit.id)
        : () =>
            BaseballService.PassOnRecruit({
              org_id: orgId,
              league_year_id: leagueYearId,
              player_id: recruit.id,
              created_by: username,
            }),
      recruit.recruiting.passed
        ? `${name} is back in your searches.`
        : `Passed on ${name}. Tick “Show the ones you passed on” to bring him back.`,
      "That could not be saved.",
    );
  };

  return (
    <div className="grid items-start gap-2 lg:grid-cols-[minmax(0,1fr)_19rem]">
      <div className="flex min-w-0 flex-col gap-2">
        <RecruitFilters
          filters={filters}
          areas={data?.areas ?? []}
          passInstalled={passInstalled}
          onChange={change}
          onReset={() =>
            setFilters({
              ...DEFAULT_FINDER_FILTERS,
              type: filters.type,
              columns: filters.columns,
            })
          }
        />

        <RecruitCompare
          recruits={compared}
          ownTeamId={ownTeamId}
          onOpen={(recruit) => onOpenPlayer(recruit.id)}
          onRemove={compare}
          onClear={() => setCompared([])}
        />

        <SportPanel
          title={
            data
              ? `${data.total.toLocaleString("en-US")} ${data.total === 1 ? "recruit" : "recruits"}${finder.loading ? " · updating…" : ""}`
              : "Recruits"
          }
          actions={
            <SportSegmented
              options={[
                ["potentials", "Potentials"],
                ["stats", "High-school stats"],
              ]}
              value={filters.columns}
              onChange={(columns) => change({ columns })}
              label="Columns"
            />
          }
        >
          <SportLoad loading={finder.loading && !data} error={data ? null : finder.error} rows={14}>
            {recruits.length === 0 ? (
              <SportEmpty>
                No recruits match this search. Remove a filter above to widen it.
              </SportEmpty>
            ) : (
              <RecruitTable
                recruits={recruits}
                filters={filters}
                ownTeamId={ownTeamId}
                comparedIds={comparedIds}
                busy={busy}
                passInstalled={passInstalled}
                onSort={(key) => setFilters(sortBy(filters, key))}
                onOpen={(recruit) => onOpenPlayer(recruit.id)}
                onBoard={board}
                onPass={pass}
                onCompare={compare}
              />
            )}
            {finder.error && data && (
              <p className="px-3 py-2 text-left text-sm text-(--accent-error)">{finder.error}</p>
            )}
          </SportLoad>
          {data && (
            <SportPager
              offset={(filters.page - 1) * FINDER_PAGE_SIZE}
              pageSize={FINDER_PAGE_SIZE}
              total={data.total}
              onChange={(offset) => change({ page: Math.floor(offset / FINDER_PAGE_SIZE) + 1 })}
            />
          )}
          <p className="border-t border-(--sport-divider) px-3 py-2 text-left text-xs text-(--text-muted)">
            <FamiliarityLegend />
            <span className="mt-1 block">
              A &ldquo;?&rdquo; is a potential you have not scouted: press a name to scout him.
              Potentials sort only among recruits you have scouted. Recruiting points are spent
              on your board.
            </span>
          </p>
        </SportPanel>
      </div>

      <div className="flex min-w-0 flex-col gap-2">
        <RosterNeedsPanel
          needs={needs}
          activePosition={filters.type === "Pitcher" ? "P" : filters.position}
          onPick={(position) => setFilters(filtersForNeed(filters, position))}
        />
        <SavedSearchesPanel
          searches={saved.searches}
          onOpen={(item) =>
            setFilters(filtersFromSearch(new URLSearchParams(item.query)))
          }
          onSave={(name) => {
            if (saved.save(name, filters)) {
              enqueueSnackbar(`Saved “${name.trim()}”.`, { variant: "success", autoHideDuration: 2000 });
            } else {
              enqueueSnackbar("This browser would not keep the search.", {
                variant: "error",
                autoHideDuration: 4000,
              });
            }
          }}
          onRemove={saved.remove}
        />
      </div>
    </div>
  );
};
