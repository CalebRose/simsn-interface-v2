import { useCallback, useEffect, useMemo, useState } from "react";
import { PageContainer } from "../../../_design/Container";
import { SimCollegeBaseball, SimMLB } from "../../../_constants/constants";
import { useSimBaseballStore } from "../../../context/SimBaseballContext";
import { useAuthStore } from "../../../context/AuthContext";
import { useBaseballCamp } from "../../../_hooks/useBaseballCamp";
import { useBaseballPractice } from "../../../_hooks/useBaseballPractice";
import { displayLevelFromId, knownSeasons } from "../../../_utility/baseballHelpers";
import { BaseballTeam, Player } from "../../../models/baseball/baseballModels";
import {
  SportBannerSections,
  useSportSectionTab,
} from "../../Common/SportBanner";
import { SportPanel, SportSegmented } from "../../Common/SportKit";
import { SportEmpty, SportLoad } from "../../Common/SportTable";
import { useBaseballOrg } from "../../LandingPage/baseballNav";
import { CampBoard } from "./TrainingCamp/CampBoard";
import { CampResults } from "./TrainingCamp/CampResults";
import { PracticeBoard } from "./TrainingCamp/PracticeBoard";
import { CampFilter, CampKind } from "./TrainingCamp/campShared";

type CampSection = "camp" | "practice" | "results";

const SECTIONS: ReadonlyArray<readonly [CampSection, string]> = [
  ["camp", "Spring Training"],
  ["practice", "Practice"],
  ["results", "Spring Training results"],
];
const DISCARD_PROMPT = "You have unsaved changes. Leave without saving them?";

interface Props {
  league: string;
}

/**
 * How a club develops its players: Spring Training in the preseason (a
 * skill to push and a position to drill), the standing in-season practice
 * orders, and what past Spring Trainings did.
 */
export const BaseballTrainingCampPage = ({ league }: Props) => {
  const { currentUser } = useAuthStore();
  const { seasonContext, allRosters, allTeams, bootstrappedOrgId, loadBootstrapForOrg } =
    useSimBaseballStore();
  const isCollege = league === SimCollegeBaseball;
  const { org } = useBaseballOrg(isCollege ? SimCollegeBaseball : SimMLB);
  const orgId = org?.id ?? null;

  // The roster in the store must be this league's club: ratings and
  // potentials beside each focus skill come from it.
  useEffect(() => {
    if (org && org.id !== bootstrappedOrgId) loadBootstrapForOrg(org.id);
  }, [org, bootstrappedOrgId, loadBootstrapForOrg]);

  const camp = useBaseballCamp(orgId);
  const practice = useBaseballPractice(orgId);
  const reloadCamp = camp.reload;
  const reloadPractice = practice.reload;
  const reloadAll = useCallback(() => {
    reloadCamp();
    reloadPractice();
  }, [reloadCamp, reloadPractice]);

  // Unsaved work is lost on a change of section or page, so each asks first.
  const [dirty, setDirty] = useState(false);
  const [sectionTab, setSectionTab] = useSportSectionTab(SECTIONS, "camp");
  const setSection = (next: CampSection) => {
    if (next === sectionTab) return;
    if (dirty && !window.confirm(DISCARD_PROMPT)) return;
    setDirty(false);
    setSectionTab(next);
  };
  useEffect(() => {
    if (!dirty) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  const [filter, setFilter] = useState<CampFilter>({ level: null, kind: "all" });
  const levels = useMemo(
    () =>
      Array.from(new Set((camp.focus?.players ?? []).map((player) => player.level))).sort(
        (a, b) => b - a,
      ),
    [camp.focus],
  );
  // The league's team list knows each team's level; an organisation's own
  // list of its teams does not always carry it.
  const teamByLevel = useMemo(() => {
    const map = new Map<number, BaseballTeam>();
    (allTeams ?? [])
      .filter(
        (team) => team.org_id === orgId && team.team_level >= 3 && team.team_level <= 9,
      )
      .forEach((team) => map.set(team.team_level, team));
    return map;
  }, [allTeams, orgId]);
  const rosterById = useMemo(() => {
    const map = new Map<number, Player>();
    allRosters
      .find((roster) => roster.org_id === orgId)
      ?.players.forEach((player) => map.set(player.id, player));
    return map;
  }, [allRosters, orgId]);
  const campFocusByPlayer = useMemo(
    () =>
      new Map(
        (camp.focus?.players ?? []).map((player) => [player.player_id, player.focus_attr]),
      ),
    [camp.focus],
  );
  const pitchesByPlayer = useMemo(
    () =>
      new Map(
        (camp.focus?.players ?? []).map((player) => [player.player_id, player.pitches]),
      ),
    [camp.focus],
  );
  const resultSeasons = useMemo(() => knownSeasons(seasonContext), [seasonContext]);

  if (!org || orgId === null) {
    return (
      <PageContainer>
        <SportPanel>
          <SportEmpty>
            Spring Training is for clubs. You do not run{" "}
            {isCollege ? "a college program" : "an MLB organization"}.
          </SportEmpty>
        </SportPanel>
      </PageContainer>
    );
  }

  const practiceReady =
    practice.practice?.installed && camp.practiceOptions ? practice.practice : null;
  const filters = (
    <div className="flex flex-wrap items-center gap-2">
      {!isCollege && levels.length > 1 && (
        <SportSegmented<number>
          label="Level"
          options={[
            [0, "All levels"],
            ...levels.map((level) => [level, displayLevelFromId(level)] as const),
          ]}
          value={filter.level ?? 0}
          onChange={(level) => setFilter({ ...filter, level: level || null })}
        />
      )}
      <SportSegmented<CampKind>
        label="Players shown"
        options={[
          ["all", "Everyone"],
          ["hitters", "Position"],
          ["pitchers", "Pitchers"],
        ]}
        value={filter.kind}
        onChange={(kind) => setFilter({ ...filter, kind })}
      />
    </div>
  );

  return (
    <PageContainer>
      <div className="flex w-full flex-col gap-2 px-2 md:mb-6 md:px-0">
        <SportBannerSections tabs={SECTIONS} value={sectionTab} onChange={setSection} />

        {sectionTab === "camp" && (
          <SportLoad
            loading={camp.loading && !camp.focus}
            error={camp.focus && camp.options ? null : camp.error}
            rows={10}
          >
            {camp.focus && camp.options ? (
              <>
                {filters}
                <CampBoard
                  isCollege={isCollege}
                  orgId={orgId}
                  username={currentUser?.username}
                  options={camp.options}
                  focus={camp.focus}
                  practice={practiceReady}
                  practiceOptions={camp.practiceOptions}
                  rosterById={rosterById}
                  teamByLevel={teamByLevel}
                  levels={levels}
                  filter={filter}
                  onSaved={reloadAll}
                  onDirtyChange={setDirty}
                />
              </>
            ) : null}
          </SportLoad>
        )}

        {sectionTab === "practice" && (
          <SportLoad
            loading={practice.loading && !practice.practice}
            error={practice.practice ? null : practice.error}
            rows={10}
          >
            {practiceReady && camp.practiceOptions ? (
              <>
                {filters}
                <PracticeBoard
                  isCollege={isCollege}
                  orgId={orgId}
                  username={currentUser?.username}
                  practice={practiceReady}
                  options={camp.practiceOptions}
                  pitchesByPlayer={pitchesByPlayer}
                  teamByLevel={teamByLevel}
                  levels={levels}
                  campFocusByPlayer={campFocusByPlayer}
                  filter={filter}
                  onSaved={reloadPractice}
                  onDirtyChange={setDirty}
                />
              </>
            ) : (
              <SportPanel>
                <SportEmpty>
                  {practice.practice && !practice.practice.installed
                    ? "The league has not turned on practice and positional familiarity yet."
                    : "Practice is not available right now."}
                </SportEmpty>
              </SportPanel>
            )}
          </SportLoad>
        )}

        {sectionTab === "results" && (
          <CampResults orgId={orgId} seasons={resultSeasons} />
        )}
      </div>
    </PageContainer>
  );
};
