/* eslint-env node */

/**
 * backfillForumAchievements.js
 *
 * Backfills eligible one-time forum achievements for users using the counters
 * on their user documents. Also grants the requested lifetime achievements to
 * the named users.
 *
 * Prerequisites:
 *   - scripts/serviceAccountKey.json present (never commit this file)
 *   - node scripts/backfillForumAchievements.js (dry run)
 *   - node scripts/backfillForumAchievements.js --apply (write awards)
 *
 * The default is a dry run. Existing achievements are detected by type ID or
 * by title and league for compatibility with older achievement documents.
 */

import admin from "firebase-admin";
import { readFileSync } from "fs";
import { fileURLToPath } from "url";
import { dirname, join } from "path";

const __dirname = dirname(fileURLToPath(import.meta.url));
const serviceAccount = JSON.parse(
  readFileSync(join(__dirname, "serviceAccountKey.json"), "utf8"),
);
const achievementTypes = JSON.parse(
  readFileSync(
    join(__dirname, "..", "src", "_constants", "achievementTypesList.json"),
    "utf8",
  ),
);

admin.initializeApp({
  credential: admin.credential.cert(serviceAccount),
});

const db = admin.firestore();
const BATCH_SIZE = 450;

const FORUM_ACHIEVEMENT_RULES = [
  { typeId: 18, field: "forumPostCount", threshold: 50 },
  { typeId: 19, field: "forumPostCount", threshold: 100 },
  { typeId: 20, field: "forumPostCount", threshold: 250 },
  { typeId: 21, field: "forumReactionCount", threshold: 100 },
  { typeId: 22, field: "SimCFBMediaPoints", threshold: 10 },
  { typeId: 23, field: "SimNFLMediaPoints", threshold: 10 },
  { typeId: 24, field: "SimCBBMediaPoints", threshold: 10 },
  { typeId: 25, field: "SimNBAMediaPoints", threshold: 10 },
  { typeId: 26, field: "SimCHLMediaPoints", threshold: 10 },
  { typeId: 27, field: "SimPHLMediaPoints", threshold: 10 },
  { typeId: 28, field: "SimCBLMediaPoints", threshold: 10 },
  { typeId: 29, field: "SimMLBMediaPoints", threshold: 10 },
];

const REQUESTED_USER_ACHIEVEMENTS = [
  { username: "Dean", typeId: 2 },
  { username: "Subsequent", typeId: 104 },
  { username: "Kgreene829", typeId: 124 },
];

const achievementTypeById = new Map(
  achievementTypes.map((achievementType) => [
    achievementType.id,
    achievementType,
  ]),
);

function getAchievementType(typeId) {
  const achievementType = achievementTypeById.get(typeId);
  if (!achievementType) {
    throw new Error(
      `Achievement type ${typeId} is missing from the JSON list.`,
    );
  }
  if (achievementType.oneTime !== true || achievementType.seasonal !== false) {
    throw new Error(
      `Achievement type ${typeId} must be one-time and non-seasonal for this backfill.`,
    );
  }
  return achievementType;
}

function normalizeUsername(username) {
  return typeof username === "string" ? username.trim().toLowerCase() : "";
}

function isEligibleUser(userData) {
  const username = normalizeUsername(userData.username);
  return username !== "" && username !== "ai";
}

function hasReachedThreshold(userData, field, threshold) {
  const value = userData[field];
  return (
    typeof value === "number" && Number.isFinite(value) && value >= threshold
  );
}

function makeLegacyAchievementKey(achievement) {
  return `${achievement.title}\u0000${achievement.league}`;
}

function getExistingAchievementsByUser(achievementDocs) {
  const existingByUser = new Map();

  for (const achievementDoc of achievementDocs) {
    const userRef = achievementDoc.ref.parent.parent;
    if (!userRef || userRef.parent.id !== "users") continue;

    const userId = userRef.id;
    const achievement = achievementDoc.data();
    let existing = existingByUser.get(userId);
    if (!existing) {
      existing = { typeIds: new Set(), legacyKeys: new Set() };
      existingByUser.set(userId, existing);
    }

    const typeId = Number(achievement.achievementTypeID);
    if (Number.isInteger(typeId)) existing.typeIds.add(typeId);
    if (
      typeof achievement.title === "string" &&
      typeof achievement.league === "string"
    ) {
      existing.legacyKeys.add(makeLegacyAchievementKey(achievement));
    }
  }

  return existingByUser;
}

function alreadyHasAchievement(existingByUser, userId, achievementType) {
  const existing = existingByUser.get(userId);
  if (!existing) return false;
  return (
    existing.typeIds.has(achievementType.id) ||
    existing.legacyKeys.has(makeLegacyAchievementKey(achievementType))
  );
}

async function main() {
  const args = process.argv.slice(2);
  if (args.some((arg) => arg !== "--apply")) {
    throw new Error(
      "Usage: node scripts/backfillForumAchievements.js [--apply]",
    );
  }
  const applyChanges = args.includes("--apply");

  for (const rule of FORUM_ACHIEVEMENT_RULES) getAchievementType(rule.typeId);
  for (const grant of REQUESTED_USER_ACHIEVEMENTS) {
    getAchievementType(grant.typeId);
  }

  const [usersSnapshot, achievementsSnapshot] = await Promise.all([
    db.collection("users").get(),
    db.collectionGroup("achievements").get(),
  ]);
  const existingByUser = getExistingAchievementsByUser(
    achievementsSnapshot.docs,
  );
  const usersByUsername = new Map();
  let excludedUsers = 0;
  const plannedAwards = [];

  for (const userDoc of usersSnapshot.docs) {
    const userData = userDoc.data();
    if (!isEligibleUser(userData)) {
      excludedUsers++;
      continue;
    }

    const username = userData.username.trim();
    const normalizedUsername = normalizeUsername(username);
    const matchingUsers = usersByUsername.get(normalizedUsername) ?? [];
    matchingUsers.push(userDoc);
    usersByUsername.set(normalizedUsername, matchingUsers);

    for (const rule of FORUM_ACHIEVEMENT_RULES) {
      if (!hasReachedThreshold(userData, rule.field, rule.threshold)) continue;
      const achievementType = getAchievementType(rule.typeId);
      if (!alreadyHasAchievement(existingByUser, userDoc.id, achievementType)) {
        plannedAwards.push({ userDoc, achievementType });
      }
    }
  }

  for (const grant of REQUESTED_USER_ACHIEVEMENTS) {
    const matches =
      usersByUsername.get(normalizeUsername(grant.username)) ?? [];
    if (matches.length !== 1) {
      console.warn(
        `Skipping requested grant for ${grant.username}: found ${matches.length} matching eligible user documents.`,
      );
      continue;
    }

    const userDoc = matches[0];
    const achievementType = getAchievementType(grant.typeId);
    if (!alreadyHasAchievement(existingByUser, userDoc.id, achievementType)) {
      plannedAwards.push({ userDoc, achievementType });
    }
  }

  console.log(
    `Found ${usersSnapshot.size} user document(s); excluded ${excludedUsers} AI or unnamed account(s).`,
  );
  console.log(
    `${applyChanges ? "Applying" : "Dry run:"} ${plannedAwards.length} achievement award(s).`,
  );

  for (const { userDoc, achievementType } of plannedAwards) {
    console.log(
      `  ${userDoc.data().username}: type ${achievementType.id} - ${achievementType.title}`,
    );
  }

  if (!applyChanges || plannedAwards.length === 0) return;

  let batch = db.batch();
  let pending = 0;
  let written = 0;

  for (const { userDoc, achievementType } of plannedAwards) {
    const achievementRef = userDoc.ref
      .collection("achievements")
      .doc(`type_${achievementType.id}`);
    batch.create(achievementRef, {
      userId: userDoc.id,
      createdAt: admin.firestore.FieldValue.serverTimestamp(),
      title: achievementType.title,
      league: achievementType.league,
      teamId: 0,
      seasonId: 0,
      description: achievementType.description,
      achievementTypeID: achievementType.id,
      oneTime: achievementType.oneTime,
    });
    pending++;
    written++;

    if (pending >= BATCH_SIZE) {
      await batch.commit();
      batch = db.batch();
      pending = 0;
      console.log(`  Committed ${written} award(s) so far.`);
    }
  }

  if (pending > 0) await batch.commit();
  console.log(`\nDone. Wrote ${written} achievement award(s).`);
}

main().catch((err) => {
  console.error("Achievement backfill failed:", err);
  process.exit(1);
});
