import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Text } from "../../../_design/Typography";
import { PageContainer } from "../../../_design/Container";
import {
  SportBannerRows,
  SportBannerSections,
  useSportBannerContent,
  useSportSectionTab,
} from "../../Common/SportBanner";
import { useBaseballPractice } from "../../../_hooks/useBaseballPractice";
import {
  BaseballLevelTabs,
  useBaseballOrg,
} from "../../LandingPage/baseballNav";
import { SimCollegeBaseball, SimMLB } from "../../../_constants/constants";
import { getLogo } from "../../../_utility/getLogo";
import { useSimBaseballStore } from "../../../context/SimBaseballContext";
import { useAuthStore } from "../../../context/AuthContext";
import { displayLevel, LEVEL_ORDER } from "../../../_utility/baseballHelpers";
import { BaseballService } from "../../../_services/baseballService";
import { Player, PlayerRatings } from "../../../models/baseball/baseballModels";
import { LineupBoard } from "./lineup/LineupBoard";
import { PitchingStaffBoard } from "./pitching/PitchingStaffBoard";
import { PlayerTacticsBoard } from "./tactics/PlayerTacticsBoard";
import { TeamTacticsBoard } from "./tactics/TeamTacticsBoard";

interface BaseballGameplanPageProps {
  league: string;
}

type GameplanSection = "lineup" | "pitching" | "tactics";

// The gameplan's sections, on the banner: what changes week to week first,
// what is set once and left last.
const SECTIONS: ReadonlyArray<readonly [GameplanSection, string]> = [
  ["lineup", "Lineup & defense"],
  ["pitching", "Pitching staff"],
  ["tactics", "Tactics"],
];

const DISCARD_PROMPT =
  "You have unsaved gameplan changes. Leave and discard them?";

export const BaseballGameplanPage = ({ league }: BaseballGameplanPageProps) => {
  const { currentUser } = useAuthStore();
  const { mlbOrganization, collegeOrganization, rosterMap, seasonContext, loadBootstrapForOrg } =
    useSimBaseballStore();

  const isCollege = league === SimCollegeBaseball;
  const organization =
    league === SimMLB ? mlbOrganization : collegeOrganization;

  // Ensure the correct org's bootstrap data is loaded
  useEffect(() => {
    if (organization?.id) {
      loadBootstrapForOrg(organization.id);
    }
  }, [organization?.id, loadBootstrapForOrg]);

  const [section, setSectionTab] = useSportSectionTab(SECTIONS, "lineup");
  const [selectedLevel, setSelectedLevel] = useState<string | null>(null);

  // The open section holds unsaved work; changing section or level, or
  // leaving the site, would lose it, so each asks first. Tactics shows two
  // boards at once, each with its own save, so each reports on its own.
  const [lineupDirty, setLineupDirty] = useState(false);
  const [teamTacticsDirty, setTeamTacticsDirty] = useState(false);
  const [playerTacticsDirty, setPlayerTacticsDirty] = useState(false);
  const dirty = lineupDirty || teamTacticsDirty || playerTacticsDirty;
  const mayLeaveLineup = () => !dirty || window.confirm(DISCARD_PROMPT);
  const setSection = (next: GameplanSection) => {
    if (next !== section && mayLeaveLineup()) setSectionTab(next);
  };
  useEffect(() => {
    if (!dirty) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  // Default to highest available level
  const activeLevel = useMemo(() => {
    if (selectedLevel) return selectedLevel;
    if (!organization?.teams) return isCollege ? "college" : "mlb";
    if (isCollege) return organization.teams["college"] ? "college" : Object.keys(organization.teams)[0] ?? "college";
    for (const level of LEVEL_ORDER) {
      if (organization.teams[level]) return level;
    }
    return "mlb";
  }, [selectedLevel, organization, isCollege]);

  const activeTeam = useMemo(() => {
    return organization?.teams?.[activeLevel] ?? null;
  }, [organization, activeLevel]);

  const activeTeamId = activeTeam?.team_id ?? null;

  const allPlayers = useMemo(() => {
    return Object.values(rosterMap).flat();
  }, [rosterMap]);

  // Players for the active level only (used to scope scouting fetches)
  const activeLevelPlayers = useMemo(() => {
    return allPlayers.filter((p) => p.league_level === activeLevel);
  }, [allPlayers, activeLevel]);

  // ── Scouting overlay ──
  interface ScoutingOverlayEntry {
    letterGrades: Record<string, string>;
    attributes: Record<string, number>;
    potentials: Record<string, string | null>;
    potentialsPrecise: boolean;
    attributesPrecise: boolean;
    displayFormat?: string;
    displayovr?: string | null;
  }
  const [scoutingOverlay, setScoutingOverlay] = useState<
    Map<number, ScoutingOverlayEntry>
  >(new Map());
  const scoutingLoadedLevels = useRef<Set<string>>(new Set());
  const scoutingLoadedForOrg = useRef<number | null>(null);

  const orgId = organization?.id ?? 0;
  const leagueYearId = seasonContext?.current_league_year_id ?? 0;
  // Positional familiarity for the organisation's own players.
  const practice = useBaseballPractice(orgId || null);

  const isPotentialsPrecise = (data: any): boolean => {
    if (data.visibility_context?.potentials_precise) return true;
    const unlocked: string[] = data.visibility?.unlocked ?? [];
    return (
      unlocked.includes("college_potential_precise") ||
      unlocked.includes("pro_potential_precise")
    );
  };

  const isAttributesPrecise = (data: any): boolean => {
    if (data.visibility_context?.attributes_precise) return true;
    if (data.display_format === "20-80") return true;
    const unlocked: string[] = data.visibility?.unlocked ?? [];
    return unlocked.includes("pro_attrs_precise");
  };

  const fetchScoutingOverlay = useCallback(
    async (players: Player[], oId: number, lyId: number) => {
      if (!oId || !lyId || players.length === 0) return;
      try {
        const playerIds = players.map((p) => p.id);
        const results = await BaseballService.GetScoutedPlayersBatch(
          playerIds,
          oId,
          lyId,
        );
        const entries: [number, ScoutingOverlayEntry][] = [];
        for (const [idStr, data] of Object.entries(results)) {
          entries.push([
            Number(idStr),
            {
              letterGrades: data.letter_grades ?? {},
              attributes: data.attributes ?? {},
              potentials: data.potentials ?? {},
              potentialsPrecise: isPotentialsPrecise(data),
              attributesPrecise: isAttributesPrecise(data),
              displayFormat: data.display_format,
              displayovr: data.displayovr,
            },
          ]);
        }
        if (entries.length > 0) {
          setScoutingOverlay((prev) => {
            const next = new Map(prev);
            for (const [id, entry] of entries) next.set(id, entry);
            return next;
          });
        }
      } catch (err) {
        console.error("[fetchScoutingOverlay] batch scouting fetch failed:", err);
      }
    },
    [],
  );

  useEffect(() => {
    if (!orgId || !leagueYearId) return;
    if (activeLevelPlayers.length === 0) return;
    // Reset tracking when org changes
    if (scoutingLoadedForOrg.current !== orgId) {
      scoutingLoadedForOrg.current = orgId;
      scoutingLoadedLevels.current = new Set();
      setScoutingOverlay(new Map());
    }
    // Only fetch for levels we haven't loaded yet
    if (scoutingLoadedLevels.current.has(activeLevel)) return;
    scoutingLoadedLevels.current.add(activeLevel);
    fetchScoutingOverlay(activeLevelPlayers, orgId, leagueYearId);
  }, [
    orgId,
    leagueYearId,
    activeLevel,
    activeLevelPlayers,
    fetchScoutingOverlay,
  ]);

  const applyScoutingOverlay = useCallback(
    (players: Player[]): Player[] => {
      return players.map((p) => {
        const entry = scoutingOverlay.get(p.id);
        if (!entry) {
          return {
            ...p,
            visibility_context: p.visibility_context ?? {
              context: isCollege
                ? ("college_roster" as const)
                : ("pro_roster" as const),
              display_format: isCollege
                ? ("letter_grade" as const)
                : ("20-80" as const),
              attributes_precise: false,
              potentials_precise: false,
            },
          };
        }
        const newRatings = { ...p.ratings };

        if (isCollege) {
          for (const [key, grade] of Object.entries(entry.letterGrades)) {
            const displayKey = `${key}_display` as keyof PlayerRatings;
            if (displayKey in newRatings) {
              (newRatings as any)[displayKey] = grade;
            }
          }
        } else {
          // MLB: overlay attributes from scouting endpoint (fuzzed or precise 20-80 values)
          // Keys from scouting endpoint already include _display suffix (e.g. "contact_display")
          for (const [key, val] of Object.entries(entry.attributes)) {
            if (key in newRatings) {
              (newRatings as any)[key] = val;
            }
          }
        }

        const newPotentials = { ...p.potentials };
        for (const [key, val] of Object.entries(entry.potentials)) {
          if (key in newPotentials) {
            (newPotentials as any)[key] = val;
          }
        }

        return {
          ...p,
          ratings: newRatings,
          potentials: newPotentials,
          ...(entry.displayovr !== undefined && { displayovr: entry.displayovr }),
          visibility_context: {
            context: isCollege
              ? ("college_roster" as const)
              : ("pro_roster" as const),
            display_format: isCollege
              ? ("letter_grade" as const)
              : ("20-80" as const),
            attributes_precise: entry.attributesPrecise,
            potentials_precise: entry.potentialsPrecise,
          },
        };
      });
    },
    [isCollege, scoutingOverlay],
  );

  const levelPlayers = useMemo(() => {
    // Bootstrap data is now visibility-aware (fuzzed by the backend),
    // so players are safe to show immediately. The scouting overlay only
    // upgrades fuzzed → precise after a scouting action.
    const raw = allPlayers.filter((p) => p.league_level === activeLevel);
    return applyScoutingOverlay(raw);
  }, [allPlayers, activeLevel, applyScoutingOverlay]);

  const logo = useMemo(() => {
    if (!activeTeam) return "";
    return getLogo(
      league === SimMLB ? SimMLB : SimCollegeBaseball,
      activeTeam.team_id,
      currentUser?.IsRetro,
    );
  }, [activeTeam, league, currentUser?.IsRetro]);

  const pageTitle = useMemo(() => {
    if (!organization) return "";
    if (selectedLevel) {
      const team = organization.teams?.[selectedLevel];
      if (team?.team_full_name) return team.team_full_name;
      return `${organization.org_abbrev} ${displayLevel(selectedLevel)}`;
    }
    const mlbTeam = organization.teams?.["mlb"];
    if (mlbTeam?.team_full_name) return `${mlbTeam.team_full_name}`;
    return organization.org_abbrev;
  }, [organization, selectedLevel]);

  // The team on screen is the banner's; its levels are the banner's row.
  useSportBannerContent(
    organization ? { title: pageTitle, logo: logo || undefined } : null,
  );
  const bannerColors = useBaseballOrg(league);

  if (!organization) {
    return (
      <PageContainer>
        <Text variant="h4">No organization found.</Text>
      </PageContainer>
    );
  }

  return (
    <PageContainer>
      <div className="flex w-full flex-col gap-2 px-2 md:mb-6 md:px-0">
        <SportBannerRows>
          <BaseballLevelTabs
            league={league}
            org={organization}
            activeLevel={activeLevel}
            onSelect={(level) => {
              const next = level === "mlb" ? null : level;
              if (next !== selectedLevel && mayLeaveLineup()) {
                setSelectedLevel(next);
              }
            }}
            color={bannerColors.color}
            accent={bannerColors.accent}
          />
        </SportBannerRows>
        <SportBannerSections
          tabs={SECTIONS}
          value={section}
          onChange={setSection}
        />

        {section === "lineup" && activeTeamId && (
          <LineupBoard
            // A level is its own team with its own plan.
            key={activeTeamId}
            teamId={activeTeamId}
            players={levelPlayers}
            practice={practice}
            onDirtyChange={setLineupDirty}
          />
        )}
        {section === "pitching" && activeTeamId && (
          <PitchingStaffBoard
            key={activeTeamId}
            teamId={activeTeamId}
            players={levelPlayers}
            onDirtyChange={setLineupDirty}
          />
        )}
        {section === "tactics" && (
          // The team's few defaults first, then each player's own settings.
          <div className="flex flex-col gap-4">
            {activeTeamId && (
              <section aria-labelledby="gameplan-team-tactics" className="flex flex-col gap-2">
                <h2
                  id="gameplan-team-tactics"
                  className="px-1 text-left text-base font-semibold text-(--text-primary)"
                >
                  Team tactics
                </h2>
                <TeamTacticsBoard
                  key={activeTeamId}
                  teamId={activeTeamId}
                  onDirtyChange={setTeamTacticsDirty}
                />
              </section>
            )}
            <section aria-labelledby="gameplan-player-tactics" className="flex flex-col gap-2">
              <h2
                id="gameplan-player-tactics"
                className="px-1 text-left text-base font-semibold text-(--text-primary)"
              >
                Player tactics
              </h2>
              {/* Tactics belong to the organisation, so edits to one level's
                  players are not lost by looking at another's; the level
                  switch still asks, because the list changes under them. */}
              <PlayerTacticsBoard
                orgId={organization.id}
                players={levelPlayers}
                levelLabel={activeLevel}
                onDirtyChange={setPlayerTacticsDirty}
              />
            </section>
          </div>
        )}
      </div>
    </PageContainer>
  );
};
