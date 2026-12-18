import { useEffect, useMemo, useState } from "react";
import { enqueueSnackbar } from "notistack";
import { PageContainer } from "../../../_design/Container";
import { SimCollegeBaseball } from "../../../_constants/constants";
import { useBaseballTransferPortal } from "../../../_hooks/useBaseballTransferPortal";
import { BaseballService } from "../../../_services/baseballService";
import {
  clampPortalPoints,
  eligibilityText,
  portalChanges,
  portalPointsBlock,
  portalWeek,
  portalWindowNote,
} from "../../../_utility/baseballTransferPortal";
import { TransferPortalPlayer } from "../../../models/baseball/baseballTransferPortalModels";
import {
  SportBannerSections,
  useSportSectionTab,
} from "../../Common/SportBanner";
import {
  SportButton,
  SportChip,
  SportPanel,
  SportSegmented,
} from "../../Common/SportKit";
import {
  SportEmpty,
  SportFact,
  SportLoad,
  SportPager,
  SportSortHeader,
  sportCell,
  sportHeadClass,
  sportNum,
  sportRowClass,
  sportStickyCell,
  sportTableClass,
  useSportSort,
} from "../../Common/SportTable";
import {
  GameplanSaveBar,
  gameplanError,
} from "../../Gameplan/BaseballGameplan/gameplanControls";
import { Rating } from "../../Gameplan/BaseballGameplan/lineup/lineupDisplay";
import { useBaseballOrg } from "../../LandingPage/baseballNav";
import { BaseballPlayerLink } from "./BaseballPlayerCard";
import { IFAStars } from "./IFA/ifaDisplay";

type PortalSection = "players" | "signed";
type PortalShow = "all" | "targets" | "cut" | "unsigned";
type PortalType = "all" | "Position" | "Pitcher";
type PortalSort = "stars" | "name" | "age" | "class" | "interest" | "mine";

const SECTIONS: ReadonlyArray<readonly [PortalSection, string]> = [
  ["players", "Players"],
  ["signed", "Signed"],
];
const PAGE_SIZE = 50;
const DISCARD_PROMPT = "You have unsaved points. Leave without saving them?";

const playerName = (player: TransferPortalPlayer) =>
  player.bio ? `${player.bio.firstname} ${player.bio.lastname}` : `Player ${player.player_id}`;

/**
 * The offseason transfer portal: college players cut by their programs and
 * high school graduates nobody signed. Programs spend weekly points on them,
 * as in recruiting, over a few weeks.
 */
export const BaseballTransferPortalPage = () => {
  const { org } = useBaseballOrg(SimCollegeBaseball);
  const orgId = org?.id ?? null;
  const portal = useBaseballTransferPortal(orgId);
  const state = portal.pool?.state ?? null;
  const players = useMemo(() => portal.pool?.players ?? [], [portal.pool]);

  // ── This week's points, edited here and saved together ──
  const [drafts, setDrafts] = useState<Record<number, number>>({});
  const [saving, setSaving] = useState(false);
  useEffect(() => {
    setDrafts({});
  }, [portal.pool]);
  const pointsPerWeek =
    portal.pool?.budget?.points_per_week ?? state?.points_per_week ?? 0;
  const maxPerPlayer =
    portal.pool?.budget?.max_per_player ?? state?.max_points_per_player ?? 0;
  const week = portalWeek(pointsPerWeek, players, drafts);
  const changes = portalChanges(players, drafts);
  const dirty = changes.length > 0;
  const setPoints = (player: TransferPortalPlayer, points: number) =>
    setDrafts((current) => ({
      ...current,
      [player.player_id]: clampPortalPoints(points, maxPerPlayer),
    }));

  const [sectionTab, setSectionTab] = useSportSectionTab(SECTIONS, "players");
  const setSection = (next: PortalSection) => {
    if (next === sectionTab) return;
    if (dirty && !window.confirm(DISCARD_PROMPT)) return;
    setDrafts({});
    setSectionTab(next);
  };
  useEffect(() => {
    if (!dirty) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  const reload = portal.reload;
  const save = async () => {
    if (!orgId || !state || changes.length === 0) return;
    setSaving(true);
    try {
      const result = await BaseballService.SubmitTransferPortalPoints({
        org_id: orgId,
        league_year_id: state.league_year_id,
        week: state.current_week,
        investments: changes,
      });
      if (result.errors.length > 0) {
        const names = new Map(players.map((player) => [player.player_id, playerName(player)]));
        enqueueSnackbar(
          `${result.accepted.length} saved, ${result.errors.length} refused: ${result.errors
            .map((refused) => `${names.get(refused.player_id) ?? refused.player_id} (${refused.error})`)
            .join("; ")}`,
          { variant: "warning", autoHideDuration: 9000 },
        );
      } else {
        enqueueSnackbar(`Points saved. ${result.budget_remaining} left this week.`, {
          variant: "success",
        });
      }
      reload();
    } catch (cause: unknown) {
      console.error(`Baseball transfer portal: saving points for org ${orgId} failed`, cause);
      enqueueSnackbar(gameplanError(cause, "Your points could not be saved."), {
        variant: "error",
        autoHideDuration: 6000,
      });
    } finally {
      setSaving(false);
    }
  };

  // ── What is shown ──
  const [show, setShow] = useState<PortalShow>("all");
  const [type, setType] = useState<PortalType>("all");
  const [search, setSearch] = useState("");
  const [offset, setOffset] = useState(0);
  useEffect(() => {
    setOffset(0);
  }, [show, type, search]);
  const available = useMemo(
    () => players.filter((player) => player.status === "available"),
    [players],
  );
  const shown = useMemo(() => {
    const term = search.trim().toLowerCase();
    return available.filter(
      (player) =>
        (show === "all" ||
          (show === "targets"
            ? player.my_points_total > 0 || (drafts[player.player_id] ?? 0) > 0
            : player.source === show)) &&
        (type === "all" || player.bio?.ptype === type) &&
        (term === "" || playerName(player).toLowerCase().includes(term)),
    );
  }, [available, show, type, search, drafts]);
  const sort = useSportSort<TransferPortalPlayer, PortalSort>(
    shown,
    (player, key) => {
      switch (key) {
        case "name":
          return player.bio?.lastname ?? null;
        case "age":
          return player.bio?.age ?? null;
        case "class":
          return player.eligibility_years;
        case "interest":
          return player.programs_interested;
        case "mine":
          return player.my_points_total;
        default:
          return player.star_rating;
      }
    },
    "stars",
    "desc",
  );
  const pageRows = sort.sorted.slice(offset, offset + PAGE_SIZE);

  if (!org || orgId === null) {
    return (
      <PageContainer>
        <SportPanel>
          <SportEmpty>
            The transfer portal is for college programs. You do not run one.
          </SportEmpty>
        </SportPanel>
      </PageContainer>
    );
  }

  const open = state?.status === "active";
  const myTargets = available.filter((player) => player.my_points_total > 0).length;
  const leading = available.filter((player) => player.i_lead).length;
  const signedHere = portal.commitments.filter((signed) => signed.org_id === orgId);

  return (
    <PageContainer>
      <div className="flex w-full flex-col gap-2 px-2 md:mb-6 md:px-0">
        <SportBannerSections tabs={SECTIONS} value={sectionTab} onChange={setSection} />

        <SportLoad loading={portal.loading && !portal.pool} error={portal.pool ? null : portal.error} rows={10}>
          {state && (
            <>
              <SportPanel title="Transfer portal">
                <p className="px-3 pb-2 text-left text-sm">{portalWindowNote(state)}</p>
                {state.installed && state.enabled && (
                  <div className="grid grid-cols-2 gap-3 px-3 pb-3 text-left sm:grid-cols-4">
                    <SportFact label="Players available">{available.length}</SportFact>
                    <SportFact label="Your targets">
                      {myTargets}
                      {leading > 0 && (
                        <span className="ml-1.5 text-xs font-normal text-(--text-muted)">
                          leading {leading}
                        </span>
                      )}
                    </SportFact>
                    <SportFact label="Points left this week">
                      <span className={week.remaining < 0 ? "text-(--accent-error)" : ""}>
                        {open ? week.remaining : "–"}
                      </span>
                      {open && (
                        <span className="ml-1 text-xs font-normal text-(--text-muted)">
                          of {pointsPerWeek}
                        </span>
                      )}
                    </SportFact>
                    <SportFact label="Signed with you">{signedHere.length}</SportFact>
                  </div>
                )}
                {state.installed && state.enabled && state.status !== "complete" && (
                  <p className="px-3 pb-3 text-left text-xs text-(--text-muted)">
                    Each week you have {pointsPerWeek} points, at most{" "}
                    {maxPerPlayer} on one player; points not spent are lost.
                    A player signs once the interest in him is high enough,
                    with the program leading or close behind it. You see how
                    many programs are after a player, never their points. To
                    put one of your own players in the portal, cut him from
                    your roster page.
                  </p>
                )}
              </SportPanel>

              {sectionTab === "players" && state.installed && state.enabled && (
                <>
                  {open && (
                    <GameplanSaveBar
                      dirty={dirty}
                      saving={saving}
                      problem={
                        week.remaining < 0
                          ? `${-week.remaining} points over this week's ${pointsPerWeek}`
                          : null
                      }
                      dirtyLabel={`${changes.length} player${changes.length === 1 ? "" : "s"} with unsaved points · ${week.remaining} left`}
                      saveLabel="Save points"
                      onReset={() => setDrafts({})}
                      onSave={save}
                    />
                  )}
                  <SportPanel title={`Players · ${shown.length}`}>
                    <div className="flex flex-wrap items-center gap-2 px-3 pb-2">
                      <SportSegmented<PortalShow>
                        label="Players shown"
                        options={[
                          ["all", "Everyone"],
                          ["targets", "My targets"],
                          ["cut", "Cut by a program"],
                          ["unsigned", "Graduates"],
                        ]}
                        value={show}
                        onChange={setShow}
                      />
                      <SportSegmented<PortalType>
                        label="Player type"
                        options={[
                          ["all", "All"],
                          ["Position", "Position"],
                          ["Pitcher", "Pitcher"],
                        ]}
                        value={type}
                        onChange={setType}
                      />
                      <input
                        type="search"
                        aria-label="Search by name"
                        placeholder="Search by name"
                        className="h-9 w-full rounded-lg border-0 bg-(--sport-surface-2) px-2 text-sm text-(--text-primary) sm:w-52"
                        value={search}
                        onChange={(event) => setSearch(event.target.value)}
                      />
                    </div>
                    {pageRows.length === 0 ? (
                      <SportEmpty>
                        {available.length === 0
                          ? state.status === "complete"
                            ? "Nobody is left in the portal."
                            : "Nobody is in the portal yet."
                          : "No players match."}
                      </SportEmpty>
                    ) : (
                      <div className="overflow-x-auto">
                        <table data-keep-table className={`${sportTableClass} min-w-[920px]`}>
                          <thead className={sportHeadClass}>
                            <tr>
                              <SportSortHeader label="Player" column="name" sort={sort} />
                              <SportSortHeader label="Stars" column="stars" sort={sort} numeric />
                              <th scope="col" className={sportCell}>Pos</th>
                              <SportSortHeader label="Age" column="age" sort={sort} numeric />
                              <SportSortHeader label="Class" column="class" sort={sort} />
                              <th scope="col" className={sportCell}>From</th>
                              <th scope="col" className={`${sportCell} text-right`} title="Overall, as your staff sees it">Ovr</th>
                              <SportSortHeader
                                label="Interest"
                                column="interest"
                                sort={sort}
                                numeric
                                title="Programs with points on him, and how close he is to signing"
                              />
                              <SportSortHeader
                                label="Your points"
                                column="mine"
                                sort={sort}
                                numeric
                                title="Everything you have spent on him so far"
                              />
                              <th scope="col" className={sportCell}>This week</th>
                            </tr>
                          </thead>
                          <tbody>
                            {pageRows.map((player) => {
                              const name = playerName(player);
                              const block = portalPointsBlock(state, player);
                              const points =
                                drafts[player.player_id] ?? player.my_points_this_week;
                              const edited =
                                player.player_id in drafts &&
                                drafts[player.player_id] !== player.my_points_this_week;
                              return (
                                <tr
                                  key={player.player_id}
                                  className={`${sportRowClass} ${edited ? "bg-(--accent-warning)/10" : ""}`}
                                >
                                  <td className={`${sportCell} ${sportStickyCell}`}>
                                    <BaseballPlayerLink playerId={player.player_id} name={name} />
                                  </td>
                                  <td className={sportNum}>
                                    <IFAStars stars={player.star_rating} />
                                  </td>
                                  <td className={sportCell}>
                                    {player.listed_position ??
                                      player.bio?.listed_position ??
                                      (player.bio?.ptype === "Pitcher" ? "P" : "–")}
                                  </td>
                                  <td className={sportNum}>{player.bio?.age ?? "–"}</td>
                                  <td className={sportCell}>
                                    {eligibilityText(player.class_year, player.eligibility_years)}
                                  </td>
                                  <td className={`${sportCell} text-(--text-muted)`}>
                                    {player.source === "cut"
                                      ? (player.from_org_abbrev ?? "A program")
                                      : "High school"}
                                  </td>
                                  <td className={sportNum}>
                                    <Rating
                                      value={player.displayovr ?? null}
                                      estimated={!player.visibility_context?.attributes_precise}
                                    />
                                  </td>
                                  <td className={sportNum}>
                                    <span className="inline-flex items-center gap-1.5">
                                      {player.interest_stage && player.programs_interested > 0 && (
                                        <SportChip
                                          tone={
                                            player.interest_stage === "Ready to commit"
                                              ? "attention"
                                              : "neutral"
                                          }
                                        >
                                          {player.interest_stage}
                                        </SportChip>
                                      )}
                                      {player.programs_interested || "–"}
                                    </span>
                                  </td>
                                  <td className={sportNum}>
                                    {player.my_points_total > 0 ? player.my_points_total : "–"}
                                    {player.i_lead && (
                                      <span className="ml-1.5">
                                        <SportChip>Leading</SportChip>
                                      </span>
                                    )}
                                  </td>
                                  <td className={sportCell}>
                                    {block === null ? (
                                      <span className="inline-flex items-center gap-1.5">
                                        <input
                                          type="number"
                                          inputMode="numeric"
                                          min={0}
                                          max={maxPerPlayer}
                                          step={1}
                                          aria-label={`Points on ${name} this week`}
                                          disabled={saving}
                                          className="h-8 w-16 rounded-lg border-0 bg-(--sport-surface-2) px-2 text-right text-sm tabular-nums text-(--text-primary)"
                                          value={points}
                                          onChange={(event) =>
                                            setPoints(player, Number(event.target.value))
                                          }
                                        />
                                        <SportButton
                                          size="xs"
                                          variant="secondary"
                                          disabled={saving}
                                          onClick={() =>
                                            setPoints(player, points >= maxPerPlayer ? 0 : maxPerPlayer)
                                          }
                                        >
                                          {points >= maxPerPlayer ? "Clear" : "Max"}
                                        </SportButton>
                                      </span>
                                    ) : player.cut_by_me ? (
                                      <span className="text-xs text-(--text-muted)" title={block}>
                                        You cut him
                                      </span>
                                    ) : (
                                      <span className="text-(--text-muted)" title={block}>
                                        –
                                      </span>
                                    )}
                                  </td>
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      </div>
                    )}
                    <SportPager
                      offset={offset}
                      pageSize={PAGE_SIZE}
                      total={sort.sorted.length}
                      onChange={setOffset}
                    />
                  </SportPanel>
                </>
              )}

              {sectionTab === "signed" && state.installed && state.enabled && (
                <SportPanel title={`Signed · ${portal.commitments.length}`}>
                  {portal.commitments.length === 0 ? (
                    <SportEmpty>Nobody has signed from the portal yet.</SportEmpty>
                  ) : (
                    <div className="overflow-x-auto">
                      <table data-keep-table className={`${sportTableClass} min-w-[620px]`}>
                        <thead className={sportHeadClass}>
                          <tr>
                            <th scope="col" className={sportCell}>Player</th>
                            <th scope="col" className={sportCell}>Stars</th>
                            <th scope="col" className={sportCell}>Type</th>
                            <th scope="col" className={`${sportCell} text-right`}>Age</th>
                            <th scope="col" className={sportCell}>Class</th>
                            <th scope="col" className={sportCell}>From</th>
                            <th scope="col" className={sportCell}>Signed with</th>
                            <th scope="col" className={`${sportCell} text-right`}>Week</th>
                          </tr>
                        </thead>
                        <tbody>
                          {portal.commitments.map((signed) => (
                            <tr
                              key={signed.player_id}
                              className={`${sportRowClass} ${signed.org_id === orgId ? "bg-(--accent-primary)/10" : ""}`}
                            >
                              <td className={sportCell}>
                                <BaseballPlayerLink
                                  playerId={signed.player_id}
                                  name={signed.player_name}
                                />
                              </td>
                              <td className={sportCell}>
                                <IFAStars stars={signed.star_rating} />
                              </td>
                              <td className={`${sportCell} text-(--text-muted)`}>
                                {signed.ptype === "Pitcher" ? "Pitcher" : "Position"}
                              </td>
                              <td className={sportNum}>{signed.age}</td>
                              <td className={sportCell}>{signed.class_year}</td>
                              <td className={`${sportCell} text-(--text-muted)`}>
                                {signed.source === "cut"
                                  ? (signed.from_org_abbrev ?? "A program")
                                  : "High school"}
                              </td>
                              <td className={`${sportCell} font-semibold`}>{signed.org_abbrev}</td>
                              <td className={sportNum}>{signed.week_committed}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </SportPanel>
              )}
            </>
          )}
        </SportLoad>
      </div>
    </PageContainer>
  );
};
