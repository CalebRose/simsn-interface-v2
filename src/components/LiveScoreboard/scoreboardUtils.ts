// /components/LiveScoreboard/scoreboardUtils.ts

export const formatClock = (seconds: number | string): string => {
    if (typeof seconds === 'string') {
        if (seconds.includes(':')) return seconds;
        seconds = parseInt(seconds, 10);
    }
    if (isNaN(seconds as number)) return "20:00";
    
    const m = Math.floor((seconds as number) / 60);
    const s = (seconds as number) % 60;
    return `${m}:${s.toString().padStart(2, '0')}`;
};

export const getPeriodName = (p: number, isSO: boolean = false): string => {
    if (isSO || p === 5) return "SO";
    if (p === 4) return "OT";
    if (p === 0) return "1st"; 
    if (p === 1) return "1st";
    if (p === 2) return "2nd";
    if (p === 3) return "3rd";
    return `P${p}`;
};

export const getQuarterName = (q: number): string => {
    if (q > 4) return `OT${q - 4}`;
    if (q === 0 || q === 1) return "1st";
    if (q === 2) return "2nd";
    if (q === 3) return "3rd";
    if (q === 4) return "4th";
    return `Q${q}`;
};

export const parseYardLine = (losStr: string, homeAbbr: string): number => {
    if (!losStr || losStr === "50") return 50;
    const parts = losStr.split(" ");
    if (parts.length < 2) return 50;
    const team = parts[0];
    const yard = parseInt(parts[1], 10);
    return team === homeAbbr ? yard : 100 - yard;
};

export interface LiveHockeyPlayerStat {
    playerId: number;
    name: string;
    position: string;
    goals: number;
    assists: number;
    shots: number;
    pim: number;
}

export interface LiveHockeyGoalEvent {
    period: number;
    time: string;
    team: "home" | "away";
    scorerName: string;
    assistName?: string;
}

export interface LiveHockeyPowerPlay {
    team: "home" | "away" | null;
    label: string;
}

export interface LiveHockeyTeamStats {
    ShotsOnGoal: number;
    Hits: number;
    FaceoffsWon: number;
    PenaltyMinutes: number;
    PowerplayGoals: number;
    Players?: LiveHockeyPlayerStat[];
}

const parseClockSeconds = (clock: string | number): number => {
    if (typeof clock === "number") return isNaN(clock) ? 1200 : clock;
    if (!clock || typeof clock !== "string") return 1200;
    if (clock.includes(":")) {
        const [mStr, sStr] = clock.split(":");
        const m = parseInt(mStr, 10) || 0;
        const s = parseInt(sStr, 10) || 0;
        return m * 60 + s;
    }
    const n = parseInt(clock, 10);
    return isNaN(n) ? 1200 : n;
};

const getElapsedGameSeconds = (period: number, clock: string | number): number => {
    const p = Math.max(1, period || 1);
    const periodLen = p >= 4 ? 300 : 1200;
    const rem = Math.min(periodLen, Math.max(0, parseClockSeconds(clock)));
    if (p <= 3) return (p - 1) * 1200 + (1200 - rem);
    return 3600 + (p - 4) * 300 + (300 - rem);
};

export const computeLiveHockeyStats = (
    plays: any[],
    homeTeamID: number,
    awayTeamID: number,
    playerMap?: Record<number, any>,
): {
    HomeStats: LiveHockeyTeamStats;
    AwayStats: LiveHockeyTeamStats;
    activePowerPlay: LiveHockeyPowerPlay;
    goals: LiveHockeyGoalEvent[];
} => {
    const homePlayers: Record<number, LiveHockeyPlayerStat> = {};
    const awayPlayers: Record<number, LiveHockeyPlayerStat> = {};
    const goals: LiveHockeyGoalEvent[] = [];

    const getPlayerName = (id: number): { name: string; pos: string } => {
        if (!id || !playerMap?.[id]) return { name: `#${id}`, pos: "" };
        const p = playerMap[id];
        const first = p.FirstName ? `${p.FirstName[0]}. ` : "";
        const last = p.LastName || "";
        return {
            name: `${first}${last}`.trim() || `#${id}`,
            pos: p.Position || "",
        };
    };

    const ensurePlayer = (
        bucket: Record<number, LiveHockeyPlayerStat>,
        id: number,
    ): LiveHockeyPlayerStat | null => {
        if (!id) return null;
        if (!bucket[id]) {
            const info = getPlayerName(id);
            bucket[id] = {
                playerId: id,
                name: info.name,
                position: info.pos,
                goals: 0,
                assists: 0,
                shots: 0,
                pim: 0,
            };
        }
        return bucket[id];
    };

    const home: LiveHockeyTeamStats = {
        ShotsOnGoal: 0,
        Hits: 0,
        FaceoffsWon: 0,
        PenaltyMinutes: 0,
        PowerplayGoals: 0,
    };
    const away: LiveHockeyTeamStats = {
        ShotsOnGoal: 0,
        Hits: 0,
        FaceoffsWon: 0,
        PenaltyMinutes: 0,
        PowerplayGoals: 0,
    };

    // Active penalty expiration timestamps (in elapsed game seconds)
    let homePenalties: { expiresAt: number; isMinor: boolean }[] = [];
    let awayPenalties: { expiresAt: number; isMinor: boolean }[] = [];
    let lastElapsed = 0;

    let prevHomeScore = 0;
    let prevAwayScore = 0;

    for (const play of plays) {
        if (!play) continue;
        const event = String(play.Event || "");
        const outcome = String(play.Outcome || "");
        const teamId = Number(play.TeamID || 0);
        const severity = String(play.Severity || "");
        const period = Number(play.Period || 1);
        const curElapsed = getElapsedGameSeconds(period, play.TimeOnClock);
        lastElapsed = Math.max(lastElapsed, curElapsed);

        // Expire completed penalties
        homePenalties = homePenalties.filter((p) => p.expiresAt > curElapsed);
        awayPenalties = awayPenalties.filter((p) => p.expiresAt > curElapsed);

        const text = Array.isArray(play.StreamResult)
            ? play.StreamResult.join(" ")
            : String(play.Result || play.PlayText || "");
        const textLower = text.toLowerCase();

        const curHomeScore = Number(play.HomeTeamScore ?? prevHomeScore);
        const curAwayScore = Number(play.AwayTeamScore ?? prevAwayScore);
        const isGoalOutcome = outcome === "Shot on Goal" && !play.IsShootout;
        const homeScored = isGoalOutcome && teamId === homeTeamID;
        const awayScored = isGoalOutcome && teamId === awayTeamID;

        // Faceoffs
        if (outcome === "Home Faceoff Win") {
            home.FaceoffsWon += 1;
        } else if (outcome === "Away Faceoff Win") {
            away.FaceoffsWon += 1;
        }

        // Shots on Goal (saves, rebounds, holds, explicit SOG, or goal scored)
        const isShotOnGoal =
            outcome === "Shot on Goal" ||
            outcome === "Goalie Save" ||
            outcome === "Goalie Rebound" ||
            outcome === "Goalie Hold" ||
            homeScored ||
            awayScored;

        const shooterId = Number(play.PuckCarrierID || 0);
        const assistId = Number(play.AssistingPlayerID || 0);

        if (isShotOnGoal && !play.IsShootout) {
            if (homeScored) {
                home.ShotsOnGoal += 1;
                const ps = ensurePlayer(homePlayers, shooterId);
                if (ps) ps.shots += 1;
            } else if (awayScored) {
                away.ShotsOnGoal += 1;
                const ps = ensurePlayer(awayPlayers, shooterId);
                if (ps) ps.shots += 1;
            } else if (teamId === homeTeamID) {
                home.ShotsOnGoal += 1;
                const ps = ensurePlayer(homePlayers, shooterId);
                if (ps) ps.shots += 1;
            } else if (teamId === awayTeamID) {
                away.ShotsOnGoal += 1;
                const ps = ensurePlayer(awayPlayers, shooterId);
                if (ps) ps.shots += 1;
            }
        }

        // Goals + Assists + Powerplay Goal tracking
        if ((homeScored || awayScored) && !play.IsShootout) {
            const scoringTeam = homeScored ? "home" : "away";
            const bucket = homeScored ? homePlayers : awayPlayers;
            const scorer = ensurePlayer(bucket, shooterId);
            if (scorer) scorer.goals += 1;
            const assister =
                assistId && assistId !== shooterId
                    ? ensurePlayer(bucket, assistId)
                    : null;
            if (assister) assister.assists += 1;

            goals.push({
                period,
                time: String(play.TimeOnClock || "0:00"),
                team: scoringTeam,
                scorerName: scorer?.name || (shooterId ? `#${shooterId}` : "Goal"),
                assistName: assister?.name,
            });

            const homePP =
                homeScored &&
                (awayPenalties.length > homePenalties.length ||
                    textLower.includes("powerplay") ||
                    textLower.includes("power play"));
            const awayPP =
                awayScored &&
                (homePenalties.length > awayPenalties.length ||
                    textLower.includes("powerplay") ||
                    textLower.includes("power play"));

            if (homePP) {
                home.PowerplayGoals += 1;
                const minorIdx = awayPenalties.findIndex((p) => p.isMinor);
                if (minorIdx !== -1) awayPenalties.splice(minorIdx, 1);
            }
            if (awayPP) {
                away.PowerplayGoals += 1;
                const minorIdx = homePenalties.findIndex((p) => p.isMinor);
                if (minorIdx !== -1) homePenalties.splice(minorIdx, 1);
            }
        }

        // Hits (Physical Defense Check won by defense)
        if (event === "Physical Defense Check" && outcome === "Defense Takes Puck") {
            if (teamId === homeTeamID) away.Hits += 1;
            else if (teamId === awayTeamID) home.Hits += 1;
        }

        // Penalty Minutes + Active Powerplay window
        if (severity) {
            let pim = 0;
            let durationSec = 0;
            let isMinor = false;
            if (severity === "Minor Penalty") {
                pim = 2;
                durationSec = 120;
                isMinor = true;
            } else if (severity === "Major Penalty") {
                pim = 5;
                durationSec = 300;
            } else if (severity === "Game Misconduct") {
                pim = 10;
            } else if (severity === "Match Penalty") {
                pim = 5;
                durationSec = 300;
            }
            if (pim > 0) {
                if (teamId === homeTeamID) {
                    home.PenaltyMinutes += pim;
                    const ps = ensurePlayer(homePlayers, shooterId);
                    if (ps) ps.pim += pim;
                    if (durationSec > 0) {
                        homePenalties.push({
                            expiresAt: curElapsed + durationSec,
                            isMinor,
                        });
                    }
                } else if (teamId === awayTeamID) {
                    away.PenaltyMinutes += pim;
                    const ps = ensurePlayer(awayPlayers, shooterId);
                    if (ps) ps.pim += pim;
                    if (durationSec > 0) {
                        awayPenalties.push({
                            expiresAt: curElapsed + durationSec,
                            isMinor,
                        });
                    }
                }
            }
        }

        prevHomeScore = curHomeScore;
        prevAwayScore = curAwayScore;
    }

    const sortPlayers = (bucket: Record<number, LiveHockeyPlayerStat>) =>
        Object.values(bucket)
            .sort(
                (a, b) =>
                    b.goals + b.assists - (a.goals + a.assists) ||
                    b.goals - a.goals ||
                    b.shots - a.shots,
            );

    home.Players = sortPlayers(homePlayers);
    away.Players = sortPlayers(awayPlayers);

    // Determine active powerplay at end of revealed plays
    const homeActive = homePenalties.filter((p) => p.expiresAt > lastElapsed).length;
    const awayActive = awayPenalties.filter((p) => p.expiresAt > lastElapsed).length;
    let activePowerPlay: LiveHockeyPowerPlay = { team: null, label: "" };
    if (awayActive > homeActive) {
        const skatersHome = 5 - Math.min(2, homeActive);
        const skatersAway = 5 - Math.min(2, awayActive);
        activePowerPlay = { team: "home", label: `${skatersHome}v${skatersAway} PP` };
    } else if (homeActive > awayActive) {
        const skatersHome = 5 - Math.min(2, homeActive);
        const skatersAway = 5 - Math.min(2, awayActive);
        activePowerPlay = { team: "away", label: `${skatersAway}v${skatersHome} PP` };
    }

    return { HomeStats: home, AwayStats: away, activePowerPlay, goals };
};

export interface LiveFootballTeamStats {
    totalYards: number;
    passingYards: number;
    rushingYards: number;
    completions: number;
    attempts: number;
    firstDowns: number;
    turnovers: number;
    sacks: number;
}

export const computeLiveFootballStats = (
    plays: any[],
    homeTeamID: number,
    awayTeamID: number,
    homeAbbr: string,
    awayAbbr: string,
): { home: LiveFootballTeamStats; away: LiveFootballTeamStats } => {
    const empty = (): LiveFootballTeamStats => ({
        totalYards: 0,
        passingYards: 0,
        rushingYards: 0,
        completions: 0,
        attempts: 0,
        firstDowns: 0,
        turnovers: 0,
        sacks: 0,
    });
    const home = empty();
    const away = empty();

    const isTeam = (poss: any, teamId: number, abbr: string) => {
        if (poss === undefined || poss === null) return false;
        const s = String(poss).toLowerCase();
        if (s === String(teamId).toLowerCase()) return true;
        if (abbr && s === abbr.toLowerCase()) return true;
        return false;
    };

    for (const p of plays) {
        if (!p) continue;
        const poss = p.Possession ?? p.OffenseTeamID ?? p.OffenseID;
        const target = isTeam(poss, homeTeamID, homeAbbr)
            ? home
            : isTeam(poss, awayTeamID, awayAbbr)
                ? away
                : null;
        if (!target) continue;

        const playType = String(p["Type of Play"] ?? p.PlayType ?? "").toLowerCase();
        const yards = Number(p["Yards Gained"] ?? p.ResultYards ?? 0) || 0;
        const down = Number(p.Down ?? p.down ?? 0);
        const distance = Number(p.Distance ?? p.distance ?? p.DistanceToFirstDown ?? 0);
        const text = (Array.isArray(p.StreamResult)
            ? p.StreamResult.join(" ")
            : String(p.Result || p.PlayText || "")
        ).toLowerCase();

        const isInterception = /(intercepted|picked off|interception)/.test(text);
        const isFumble = /(fumbled|fumble)/.test(text) && /(recovered by|turnover)/.test(text);
        const isIncomplete = text.includes("incomplete");
        const isSack = text.includes("sacked") || text.includes("sack for");

        if (isInterception || isFumble) {
            target.turnovers += 1;
        }

        if (playType === "pass") {
            if (isSack) {
                target.sacks += 1;
                target.totalYards += yards;
            } else {
                target.attempts += 1;
                if (!isIncomplete && !isInterception) {
                    target.completions += 1;
                    target.passingYards += yards;
                    target.totalYards += yards;
                }
            }
        } else if (playType === "run") {
            target.rushingYards += yards;
            target.totalYards += yards;
        }

        if (
            (playType === "run" || playType === "pass") &&
            down > 0 &&
            distance > 0 &&
            yards >= distance &&
            !isInterception &&
            !isFumble
        ) {
            target.firstDowns += 1;
        }
    }

    return { home, away };
};