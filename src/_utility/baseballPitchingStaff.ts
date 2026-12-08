// A team's pitching staff as the gameplan edits it: the rotation, the
// bullpen in the order the engine looks through it, and the emergency
// pitcher. The API keeps these in three places (rotation, bullpen, and the
// emergency pitcher on the team strategy); the page edits them as one staff
// and saves whichever parts changed.

import type {
  BullpenConfig,
  BullpenEntry,
  BullpenRole,
  RotationConfig,
} from "../models/baseball/baseballGameplanModels";

export const ROTATION_MIN = 1;
export const ROTATION_MAX = 7;
/** What the page shows for a team that has never set a rotation. */
export const ROTATION_DEFAULT = 5;

export interface Reliever {
  player_id: number;
  role: BullpenRole;
}

export interface StaffPlan {
  /** One player id per slot, in order; 0 is an empty slot. */
  rotation: number[];
  bullpen: Reliever[];
  emergencyId: number | null;
}

/** The staff as the API holds it. A team with no rotation gets five empty slots. */
export const staffFromApi = (
  rotation: RotationConfig,
  bullpen: BullpenConfig,
  emergencyId: number | null | undefined,
): StaffPlan => {
  const size = Math.min(
    ROTATION_MAX,
    Math.max(ROTATION_MIN, rotation.rotation_size ?? ROTATION_DEFAULT),
  );
  const bySlot = new Map(
    (rotation.slots ?? []).map((slot) => [slot.slot, slot.player_id]),
  );
  return {
    rotation: Array.from({ length: size }, (_, index) => bySlot.get(index + 1) ?? 0),
    bullpen: [...(bullpen.pitchers ?? [])]
      .sort((a, b) => a.slot - b.slot)
      .filter((entry) => entry.player_id > 0)
      .map((entry) => ({ player_id: entry.player_id, role: entry.role })),
    emergencyId: emergencyId ?? null,
  };
};

/** Grows the rotation with empty slots, or drops the slots off its end. */
export const resizeRotation = (plan: StaffPlan, size: number): StaffPlan => {
  const next = Math.min(ROTATION_MAX, Math.max(ROTATION_MIN, Math.round(size)));
  return {
    ...plan,
    rotation: Array.from({ length: next }, (_, index) => plan.rotation[index] ?? 0),
  };
};

/**
 * Puts a pitcher in a rotation slot. A pitcher has one job: he leaves any
 * other slot and the bullpen. Whoever held the slot simply comes out.
 */
export const assignStarter = (
  plan: StaffPlan,
  slotIndex: number,
  playerId: number,
): StaffPlan => ({
  ...plan,
  rotation: plan.rotation.map((current, index) =>
    index === slotIndex ? playerId : current === playerId ? 0 : current,
  ),
  bullpen: plan.bullpen.filter((reliever) => reliever.player_id !== playerId),
});

export const clearStarter = (plan: StaffPlan, slotIndex: number): StaffPlan => ({
  ...plan,
  rotation: plan.rotation.map((current, index) =>
    index === slotIndex ? 0 : current,
  ),
});

/** Swaps a slot with the one before (-1) or after (+1) it. */
export const moveStarter = (
  plan: StaffPlan,
  slotIndex: number,
  direction: -1 | 1,
): StaffPlan => {
  const target = slotIndex + direction;
  if (target < 0 || target >= plan.rotation.length) return plan;
  const rotation = [...plan.rotation];
  [rotation[slotIndex], rotation[target]] = [rotation[target], rotation[slotIndex]];
  return { ...plan, rotation };
};

/** Adds a pitcher to the end of the bullpen; he leaves the rotation. */
export const addReliever = (
  plan: StaffPlan,
  playerId: number,
  role: BullpenRole = "middle",
): StaffPlan => {
  if (plan.bullpen.some((reliever) => reliever.player_id === playerId)) {
    return plan;
  }
  return {
    ...plan,
    rotation: plan.rotation.map((current) => (current === playerId ? 0 : current)),
    bullpen: [...plan.bullpen, { player_id: playerId, role }],
  };
};

export const removeReliever = (plan: StaffPlan, index: number): StaffPlan => ({
  ...plan,
  bullpen: plan.bullpen.filter((_, at) => at !== index),
});

export const moveReliever = (
  plan: StaffPlan,
  index: number,
  direction: -1 | 1,
): StaffPlan => {
  const target = index + direction;
  if (target < 0 || target >= plan.bullpen.length) return plan;
  const bullpen = [...plan.bullpen];
  [bullpen[index], bullpen[target]] = [bullpen[target], bullpen[index]];
  return { ...plan, bullpen };
};

export const setRelieverRole = (
  plan: StaffPlan,
  index: number,
  role: BullpenRole,
): StaffPlan => ({
  ...plan,
  bullpen: plan.bullpen.map((reliever, at) =>
    at === index ? { ...reliever, role } : reliever,
  ),
});

/** What each player on the staff does, for "already on the staff" notes. */
export const staffJobs = (
  plan: StaffPlan,
  roleLabels: Record<string, string>,
): Map<number, string[]> => {
  const jobs = new Map<number, string[]>();
  const add = (playerId: number, job: string) => {
    if (playerId > 0) jobs.set(playerId, [...(jobs.get(playerId) ?? []), job]);
  };
  plan.rotation.forEach((playerId, index) => add(playerId, `SP${index + 1}`));
  plan.bullpen.forEach((reliever) =>
    add(reliever.player_id, roleLabels[reliever.role] ?? reliever.role),
  );
  if (plan.emergencyId) add(plan.emergencyId, "Emergency");
  return jobs;
};

// What the API compares: the rotation, the bullpen and the emergency
// pitcher each save on their own, so each has its own signature.
export const rotationSignature = (plan: StaffPlan): string =>
  JSON.stringify(plan.rotation);
export const bullpenSignature = (plan: StaffPlan): string =>
  JSON.stringify(plan.bullpen.map((reliever) => [reliever.player_id, reliever.role]));

/** The rotation as the API takes it: its size and every slot, empty ones as 0. */
export const rotationRequest = (
  plan: StaffPlan,
  current: RotationConfig,
): RotationConfig => ({
  ...current,
  rotation_size: plan.rotation.length,
  slots: plan.rotation.map((playerId, index) => ({
    slot: index + 1,
    player_id: playerId,
  })),
});

/** The bullpen as the API takes it, numbered in order. */
export const bullpenRequest = (plan: StaffPlan): BullpenEntry[] =>
  plan.bullpen.map((reliever, index) => ({
    slot: index + 1,
    player_id: reliever.player_id,
    role: reliever.role,
  }));
