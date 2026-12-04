import { fbaUrl } from "../_constants/urls";
import { GetCall, PostCall } from "../_helper/fetchHelper";

export interface NFLTrainingCampPlan {
  ID?: number;
  TeamID: number;
  SeasonID: number;
  TeamDrill: string;
  IsSubmitted: boolean;
}

export interface NFLTrainingCampPlayerDrill {
  ID?: number;
  TeamID: number;
  SeasonID: number;
  NFLPlayerID: number;
  PositionDrill: string;
  UseSecondaryPosition: boolean;
}

export interface NFLTrainingCampResult {
  ID?: number;
  TeamID: number;
  SeasonID: number;
  NFLPlayerID: number;
  PlayerName: string;
  DrillPosition: string;
  Archetype: string;
  PositionDrill: string;
  PositionDrillAttribute: string;
  PositionDrillResult: number;
  TeamDrill: string;
  TeamDrillAttribute: string;
  TeamDrillResult: number;
  EventText: string;
  InjuryText: string;
  WeeksOut: number;
}

export interface NFLTrainingCampPageResponse {
  TeamID: number;
  SeasonID: number;
  Phase: number;
  IsCampOpen: boolean;
  HasRun: boolean;
  Plan: NFLTrainingCampPlan;
  PlayerDrills: NFLTrainingCampPlayerDrill[];
  Results: NFLTrainingCampResult[];
}

export interface SaveNFLTrainingCampPlanDTO {
  TeamID: number;
  TeamDrill: string;
  IsAdmin: boolean;
  PlayerDrills: NFLTrainingCampPlayerDrill[];
}

export const TrainingCampService = {
  GetNFLTrainingCampData: async (
    teamID: number,
  ): Promise<NFLTrainingCampPageResponse> => {
    return await GetCall(`${fbaUrl}nfl/training/camp/team/${teamID}`);
  },

  SaveNFLTrainingCampPlan: async (
    dto: SaveNFLTrainingCampPlanDTO,
  ): Promise<any> => {
    return await PostCall(`${fbaUrl}nfl/training/camp/save`, dto);
  },

  RunNFLTrainingCamps: async (year: number | string): Promise<any> => {
    return await GetCall(`${fbaUrl}nfl/training/camp/${year}`);
  },
};
