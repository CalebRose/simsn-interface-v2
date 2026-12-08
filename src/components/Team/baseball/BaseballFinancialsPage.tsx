import { useCallback, useEffect, useMemo, useState } from "react";
import { PageContainer } from "../../../_design/Container";
import { SelectOption } from "../../../_hooks/useSelectStyles";
import { SimMLB } from "../../../_constants/constants";
import { getLogo } from "../../../_utility/getLogo";
import { ApiError } from "../../../_helper/fetchHelper";
import { BaseballService } from "../../../_services/baseballService";
import { useSimBaseballStore } from "../../../context/SimBaseballContext";
import { useAuthStore } from "../../../context/AuthContext";
import { useBaseballLeaguePayrolls } from "../../../_hooks/useBaseballClub";
import { OrgFinancialSummaryResponse } from "../../../models/baseball/baseballModels";
import {
  FinancialOutlook,
  OutlookPlayer,
} from "../../../models/baseball/baseballFinanceOutlookModels";
import { ContractOverviewWithDemand } from "../../../models/baseball/baseballFreeAgencyModels";
import { ScoutingBudget } from "../../../models/baseball/baseballScoutingModels";
import {
  SportBannerAside,
  SportBannerPicker,
  SportBannerSections,
  useSportBannerContent,
  useSportSectionTab,
} from "../../Common/SportBanner";
import { SportPanel } from "../../Common/SportKit";
import { SportEmpty, SportLoad } from "../../Common/SportTable";
import { ScoutingDepartmentPanel } from "./BaseballScouting/ScoutingDepartmentPanel";
import { ContractExtensionModal } from "./ContractExtensionModal";
import { ContractsTab } from "./BaseballFinancials/ContractsTab";
import { FinanceDecisions } from "./BaseballFinancials/FinanceDecisions";
import {
  FinanceOutlookSection,
  FinancePayrollSection,
} from "./BaseballFinancials/FinanceOutlook";
import { FinanceOverview } from "./BaseballFinancials/FinanceOverview";
import { LedgerTab } from "./BaseballFinancials/LedgerTab";

type FinanceSection =
  | "overview"
  | "outlook"
  | "payroll"
  | "decisions"
  | "scouting"
  | "ledger";

const OUTLOOK_YEARS = 5;

/**
 * A club's finances, in the order someone running it asks: what can I spend,
 * where is this season's money going, what do the next few seasons look
 * like, who am I paying and for how long, and which contracts need a
 * decision. Any MLB club can be viewed; only your own can be acted on.
 */
export const BaseballFinancialsPage = () => {
  const { currentUser } = useAuthStore();
  const { organizations, mlbOrganization, seasonContext } = useSimBaseballStore();

  const userOrg = mlbOrganization;
  const leagueYearId = seasonContext?.current_league_year_id ?? 0;
  const currentYear = seasonContext?.league_year ?? 0;
  // In the offseason the current year has no games yet; the last season
  // with results is the one worth opening on.
  const resultsYear = seasonContext?.display_league_year ?? currentYear;

  // ── The club on screen ──
  const [viewedOrgId, setViewedOrgId] = useState<number | null>(null);
  const organization = useMemo(
    () =>
      viewedOrgId === null
        ? userOrg
        : (organizations?.find((org) => org.id === viewedOrgId) ?? userOrg),
    [viewedOrgId, organizations, userOrg],
  );
  const orgOptions: SelectOption[] = useMemo(
    () =>
      (organizations ?? [])
        .filter((org) => org.league === "mlb")
        .sort((a, b) => a.org_abbrev.localeCompare(b.org_abbrev))
        .map((org) => ({
          value: String(org.id),
          label: org.teams?.["mlb"]?.team_full_name || org.org_abbrev,
        })),
    [organizations],
  );
  const orgId = organization?.id ?? 0;
  const orgAbbrev = organization?.org_abbrev ?? "";
  const isOwnOrg = Boolean(organization && organization.id === userOrg?.id);

  // ── Outlook: cash now and the seasons ahead ──
  const [outlook, setOutlook] = useState<FinancialOutlook | null>(null);
  const [outlookLoading, setOutlookLoading] = useState(true);
  const [outlookError, setOutlookError] = useState<string | null>(null);
  // Cash for a club whose outlook could not be loaded.
  const [fallbackCash, setFallbackCash] = useState<{
    now: number;
    held: number;
    free: number;
  } | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    if (!orgAbbrev) return;
    let current = true;
    setOutlook(null);
    setOutlookError(null);
    setFallbackCash(null);
    setOutlookLoading(true);
    BaseballService.GetFinancialOutlook(orgAbbrev, OUTLOOK_YEARS)
      .then((response) => {
        if (current) setOutlook(response);
      })
      .catch((cause: unknown) => {
        console.error(`Finances: outlook for ${orgAbbrev} failed to load`, cause);
        if (!current) return;
        setOutlookError(
          cause instanceof ApiError && cause.status === 404
            ? "The league server does not offer the financial outlook yet."
            : "The financial outlook could not be loaded. Try again in a moment.",
        );
        // The club's cash is still worth showing.
        if (orgId && leagueYearId) {
          BaseballService.GetFAMyOffers(orgId, leagueYearId)
            .then((offers) => {
              if (current) {
                setFallbackCash({
                  now: offers.budget.available,
                  held: offers.budget.held,
                  free: offers.budget.free,
                });
              }
            })
            .catch((cashCause: unknown) => {
              console.error(`Finances: cash for org ${orgId} failed to load`, cashCause);
            });
        }
      })
      .finally(() => {
        if (current) setOutlookLoading(false);
      });
    return () => {
      current = false;
    };
  }, [orgAbbrev, orgId, leagueYearId, reloadKey]);

  // ── Where this season's payroll stands in the league (Overview) ──
  const leaguePayrolls = useBaseballLeaguePayrolls(Boolean(orgId));

  // ── One season's money in and out ──
  const seasonOptions: SelectOption[] = useMemo(() => {
    const years = new Set<number>([currentYear, resultsYear]);
    outlook?.history.forEach((row) => years.add(row.league_year));
    return [...years]
      .filter((year) => year > 0)
      .sort((a, b) => b - a)
      .map((year) => ({ value: String(year), label: String(year) }));
  }, [currentYear, resultsYear, outlook]);
  const [pickedYear, setPickedYear] = useState<number | null>(null);
  const summaryYear = pickedYear ?? resultsYear;
  const [summary, setSummary] = useState<OrgFinancialSummaryResponse | null>(null);
  const [summaryLoading, setSummaryLoading] = useState(true);
  const [summaryError, setSummaryError] = useState<string | null>(null);

  useEffect(() => {
    if (!orgAbbrev || !summaryYear) return;
    let current = true;
    setSummaryLoading(true);
    setSummaryError(null);
    BaseballService.GetOrgFinancialSummary(orgAbbrev, summaryYear)
      .then((response) => {
        if (current) setSummary(response);
      })
      .catch((cause: unknown) => {
        console.error(`Finances: ${summaryYear} summary for ${orgAbbrev} failed to load`, cause);
        if (current) {
          setSummary(null);
          setSummaryError(`The ${summaryYear} figures could not be loaded.`);
        }
      })
      .finally(() => {
        if (current) setSummaryLoading(false);
      });
    return () => {
      current = false;
    };
  }, [orgAbbrev, summaryYear, reloadKey]);

  // ── Contracts, for the decisions that come due ──
  const [contracts, setContracts] = useState<ContractOverviewWithDemand[]>([]);
  const [contractsLoading, setContractsLoading] = useState(true);
  const [contractsError, setContractsError] = useState<string | null>(null);

  useEffect(() => {
    if (!orgId || !leagueYearId) return;
    let current = true;
    setContractsLoading(true);
    setContractsError(null);
    BaseballService.GetContractOverviewWithDemands(orgId, leagueYearId)
      .then((response) => {
        if (current) setContracts(response ?? []);
      })
      .catch((cause: unknown) => {
        console.error(`Finances: contracts for org ${orgId} failed to load`, cause);
        if (current) setContractsError("Contracts could not be loaded.");
      })
      .finally(() => {
        if (current) setContractsLoading(false);
      });
    return () => {
      current = false;
    };
  }, [orgId, leagueYearId, reloadKey]);

  const outlookPlayers = useMemo(
    () =>
      outlook
        ? new Map<number, OutlookPlayer>(
            outlook.players.map((player) => [player.player_id, player]),
          )
        : null,
    [outlook],
  );

  // ── Scouting department: an investment, and only your own club's ──
  const [scoutingBudget, setScoutingBudget] = useState<ScoutingBudget | null>(null);
  const [departmentOpen, setDepartmentOpen] = useState(false);
  const loadScouting = useCallback(() => {
    if (!isOwnOrg || !orgId || !leagueYearId) return;
    BaseballService.GetScoutingBudget(orgId, leagueYearId)
      .then(setScoutingBudget)
      .catch((cause: unknown) => {
        console.error(`Finances: scouting budget for org ${orgId} failed`, cause);
      });
  }, [isOwnOrg, orgId, leagueYearId]);
  useEffect(() => {
    setDepartmentOpen(false);
    if (!isOwnOrg || !orgId || !leagueYearId) return;
    let current = true;
    loadScouting();
    BaseballService.GetDepartmentStatus(orgId, leagueYearId)
      .then((department) => {
        if (current) setDepartmentOpen(Boolean(department?.eligible));
      })
      .catch((cause: unknown) => {
        console.error(`Finances: scouting department for org ${orgId} failed`, cause);
      });
    return () => {
      current = false;
    };
  }, [isOwnOrg, orgId, leagueYearId, loadScouting]);

  const sections: ReadonlyArray<readonly [FinanceSection, string]> = [
    ["overview", "Overview"],
    ["outlook", "Outlook"],
    ["payroll", "Payroll"],
    ["decisions", "Contract decisions"],
    ...(isOwnOrg && departmentOpen ? ([["scouting", "Scouting"]] as const) : []),
    ["ledger", "Ledger"],
  ];
  const [section, setSection] = useSportSectionTab(sections, "overview");

  const [extending, setExtending] = useState<ContractOverviewWithDemand | null>(null);
  const reload = useCallback(() => setReloadKey((key) => key + 1), []);

  // The club on screen is the banner's.
  const mlbTeam = organization?.teams?.["mlb"];
  useSportBannerContent(
    organization
      ? {
          title: mlbTeam?.team_full_name || organization.org_abbrev,
          logo: mlbTeam
            ? getLogo(SimMLB, mlbTeam.team_id, currentUser?.IsRetro) || undefined
            : undefined,
        }
      : null,
  );

  if (!organization) {
    return (
      <PageContainer>
        <SportPanel>
          <SportEmpty>Finances are for MLB clubs. You do not run one.</SportEmpty>
        </SportPanel>
      </PageContainer>
    );
  }

  const cash = outlook
    ? {
        now: outlook.cash.now,
        held: outlook.cash.held_by_offers,
        free: outlook.cash.free,
      }
    : fallbackCash;
  const outlookUnavailable = (
    <SportPanel>
      <SportEmpty tone={outlookLoading ? "muted" : "error"}>
        {outlookError ?? "Loading the outlook…"}
      </SportEmpty>
    </SportPanel>
  );

  return (
    <PageContainer>
      <div className="flex w-full flex-col gap-2 px-2 md:mb-6 md:px-0">
        {/* On the banner: which club, and (where it applies) which season. */}
        <SportBannerAside>
          {(section === "overview" || section === "ledger") &&
            seasonOptions.length > 1 && (
              <SportBannerPicker
                compact
                aria-label="Season"
                options={seasonOptions}
                value={
                  seasonOptions.find((option) => option.value === String(summaryYear)) ??
                  null
                }
                onChange={(option) =>
                  option && setPickedYear(Number((option as SelectOption).value))
                }
              />
            )}
          {orgOptions.length > 1 && (
            <SportBannerPicker
              aria-label="Club"
              options={orgOptions}
              value={orgOptions.find((option) => option.value === String(orgId)) ?? null}
              onChange={(option) => {
                if (!option) return;
                const picked = Number((option as SelectOption).value);
                setViewedOrgId(picked === userOrg?.id ? null : picked);
              }}
              isSearchable
              placeholder="Select a club"
            />
          )}
        </SportBannerAside>
        <SportBannerSections tabs={sections} value={section} onChange={setSection} />

        {section === "overview" && (
          <FinanceOverview
            orgId={orgId}
            payrolls={leaguePayrolls}
            cash={cash}
            projectedYearEnd={outlook?.seasons[0]?.projected_year_end_cash ?? null}
            currentYear={currentYear}
            summary={summary}
            summaryYear={summaryYear}
            loading={summaryLoading}
            error={summaryError}
          />
        )}

        {section === "outlook" &&
          (outlook ? (
            <FinanceOutlookSection outlook={outlook} />
          ) : (
            <SportLoad loading={outlookLoading} rows={10}>
              {outlookUnavailable}
            </SportLoad>
          ))}

        {section === "payroll" &&
          (outlook ? (
            <FinancePayrollSection outlook={outlook} />
          ) : (
            <SportLoad loading={outlookLoading} rows={10}>
              {/* Without the outlook, the committed years are still worth
                  showing as the old table has them. */}
              <SportPanel classes="p-4">
                <ContractsTab orgId={orgId} leagueYearId={leagueYearId} isOwnOrg={isOwnOrg} />
              </SportPanel>
            </SportLoad>
          ))}

        {section === "decisions" && (
          <FinanceDecisions
            contracts={contracts}
            loading={contractsLoading}
            error={contractsError}
            currentYear={currentYear}
            outlookPlayers={outlookPlayers}
            onExtend={isOwnOrg && leagueYearId ? setExtending : undefined}
          />
        )}

        {section === "scouting" && isOwnOrg && (
          <SportPanel title="Scouting department">
            <p className="px-3 pb-2 text-left text-xs text-(--text-muted)">
              Each tier bought adds scouting points for this season only; the
              department starts again next year.
            </p>
            <div className="px-3 pb-3">
              <ScoutingDepartmentPanel
                orgId={orgId}
                leagueYearId={leagueYearId}
                budget={scoutingBudget}
                onPurchased={() => {
                  loadScouting();
                  reload();
                }}
              />
            </div>
          </SportPanel>
        )}

        {section === "ledger" && (
          <SportPanel classes="p-4">
            <LedgerTab orgAbbrev={orgAbbrev} leagueYear={summaryYear} />
          </SportPanel>
        )}
      </div>

      {extending && (
        <ContractExtensionModal
          isOpen
          onClose={() => setExtending(null)}
          playerId={extending.player_id}
          playerName={extending.player_name}
          contractId={extending.contract_id}
          orgId={orgId}
          leagueYearId={leagueYearId}
          demand={extending.demand}
          onSigned={reload}
          onStale={reload}
        />
      )}
    </PageContainer>
  );
};
