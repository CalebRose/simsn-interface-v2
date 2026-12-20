import React, {
  createContext,
  ReactNode,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import { f1Service } from "../_services/f1Service";
import {
  ATRAllocation,
  CarSpec,
  CommissionerSettings,
  DriverContract,
  F1BootstrapPayload,
  F1Driver,
  F1Team,
  F1Timestamp,
  NewsLog,
  PowerUnitDepartment,
  PreseasonTestRecord,
  RaceWeekend,
  RegulationSet,
  SponsorAgreement,
  TeamMember,
} from "../models/f1Models";
import { useAuthStore } from "./AuthContext";

interface SimF1ContextProps {
  isLoading: boolean;
  error: string | null;
  f1Timestamp: F1Timestamp | null;
  regulations: RegulationSet | null;
  settings: CommissionerSettings | null;
  teams: F1Team[];
  members: TeamMember[];
  drivers: F1Driver[];
  contracts: DriverContract[];
  cars: CarSpec[];
  powerUnits: PowerUnitDepartment[];
  atr: ATRAllocation[];
  calendar: RaceWeekend[];
  sponsors: SponsorAgreement[];
  preseasonTests: PreseasonTestRecord[];
  news: NewsLog[];
  activeTeam: F1Team | null;
  setActiveTeamId: (id: number) => void;
  currentMember: TeamMember | null;
  isTeamPrincipal: boolean;
  isChiefDesigner: boolean;
  isRaceEngineer: boolean;
  firebaseUid: string;
  refreshBootstrap: () => Promise<void>;
}

const SimF1Context = createContext<SimF1ContextProps | undefined>(undefined);

export const SimF1Provider = ({ children }: { children: ReactNode }) => {
  const { currentUser } = useAuthStore();
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [data, setData] = useState<F1BootstrapPayload | null>(null);
  const [selectedTeamId, setSelectedTeamId] = useState<number | null>(null);

  const firebaseUid = currentUser?.id || "";

  const refreshBootstrap = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const payload = await f1Service.getBootstrap();
      setData(payload);
    } catch (err: any) {
      setError(err?.message || "Failed to load SimF1 data");
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshBootstrap();
  }, [refreshBootstrap]);

  const currentMember = useMemo(() => {
    if (!data || !firebaseUid) return null;
    return (
      data.members.find(
        (m) => m.FirebaseUID === firebaseUid && m.IsActive,
      ) || null
    );
  }, [data, firebaseUid]);

  const activeTeam = useMemo(() => {
    if (!data || data.teams.length === 0) return null;
    if (selectedTeamId) {
      const found = data.teams.find((t) => t.ID === selectedTeamId);
      if (found) return found;
    }
    if (currentMember) {
      const memberTeam = data.teams.find((t) => t.ID === currentMember.F1TeamID);
      if (memberTeam) return memberTeam;
    }
    return data.teams[0];
  }, [data, selectedTeamId, currentMember]);

  const isTeamPrincipal = currentMember?.Role === "TeamPrincipal";
  const isChiefDesigner =
    isTeamPrincipal || currentMember?.Role === "ChiefDesigner";
  const isRaceEngineer =
    isTeamPrincipal || currentMember?.Role === "RaceEngineer";

  return (
    <SimF1Context.Provider
      value={{
        isLoading,
        error,
        f1Timestamp: data?.timestamp || null,
        regulations: data?.regulations || null,
        settings: data?.settings || null,
        teams: data?.teams || [],
        members: data?.members || [],
        drivers: data?.drivers || [],
        contracts: data?.contracts || [],
        cars: data?.cars || [],
        powerUnits: data?.powerUnits || [],
        atr: data?.atr || [],
        calendar: data?.calendar || [],
        sponsors: data?.sponsors || [],
        preseasonTests: data?.preseasonTests || [],
        news: data?.news || [],
        activeTeam,
        setActiveTeamId: setSelectedTeamId,
        currentMember,
        isTeamPrincipal,
        isChiefDesigner,
        isRaceEngineer,
        firebaseUid,
        refreshBootstrap,
      }}
    >
      {children}
    </SimF1Context.Provider>
  );
};

export const useSimF1Store = (): SimF1ContextProps => {
  const ctx = useContext(SimF1Context);
  if (!ctx) {
    throw new Error("useSimF1Store must be used within a SimF1Provider");
  }
  return ctx;
};
