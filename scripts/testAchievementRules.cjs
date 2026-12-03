/* eslint-env node */

const assert = require("node:assert/strict");
const { initializeApp, deleteApp } = require("firebase/app");
const {
  collection,
  connectFirestoreEmulator,
  doc,
  getDoc,
  getDocs,
  getFirestore,
  orderBy,
  query,
  setDoc,
  terminate,
} = require("firebase/firestore");

const projectId = process.env.GCLOUD_PROJECT || "demo-simfba-achievements";
const host = process.env.FIRESTORE_EMULATOR_HOST;
if (!host) throw new Error("Run this test with the Firestore emulator.");
const [hostname, port] = host.split(":");
const base = `http://${host}/v1/projects/${projectId}/databases/(default)/documents`;

async function seed(path, fields) {
  const response = await fetch(`${base}/${path}`, {
    method: "PATCH",
    headers: {
      Authorization: "Bearer owner",
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ fields }),
  });
  assert.equal(response.status, 200, await response.text());
}

function client(uid) {
  const app = initializeApp({ projectId }, uid || "anonymous");
  const db = getFirestore(app);
  connectFirestoreEmulator(
    db,
    hostname,
    Number(port),
    uid ? { mockUserToken: { sub: uid, user_id: uid } } : {},
  );
  return { app, db };
}

async function denied(promise, label) {
  await assert.rejects(
    promise,
    (error) => error.code === "permission-denied",
    label,
  );
}

async function main() {
  await seed("users/coach", {
    username: { stringValue: "coach" },
    roleID: { stringValue: "Member" },
  });
  await seed("users/viewer", {
    username: { stringValue: "viewer" },
    roleID: { stringValue: "Member" },
  });
  await seed("users/admin", {
    username: { stringValue: "admin" },
    roleID: { stringValue: "Admin" },
  });
  await seed("users/coach/achievements/type_18", {
    title: { stringValue: "Avid Poster" },
    createdAt: { timestampValue: "2026-01-01T00:00:00Z" },
  });

  const coach = client("coach");
  const viewer = client("viewer");
  const admin = client("admin");
  const anonymous = client(null);
  try {
    for (const user of [coach, viewer]) {
      const achievements = query(
        collection(user.db, "users", "coach", "achievements"),
        orderBy("createdAt", "desc"),
      );
      const snapshot = await getDocs(achievements);
      assert.equal(snapshot.size, 1);
      assert.equal(snapshot.docs[0].id, "type_18");
    }

    await denied(
      getDoc(doc(anonymous.db, "users", "coach", "achievements", "type_18")),
      "anonymous achievement read",
    );
    await denied(
      setDoc(doc(coach.db, "users", "coach", "achievements", "forged"), {
        title: "Forged",
      }),
      "owner cannot award achievements",
    );
    await denied(
      setDoc(doc(viewer.db, "users", "coach", "achievements", "forged"), {
        title: "Forged",
      }),
      "other users cannot award achievements",
    );
    await setDoc(doc(admin.db, "users", "coach", "achievements", "admin"), {
      title: "Admin award",
    });
    console.log("Achievement Firestore rules passed.");
  } finally {
    const clients = [coach, viewer, admin, anonymous];
    await Promise.all(clients.map(({ db }) => terminate(db)));
    await Promise.all(clients.map(({ app }) => deleteApp(app)));
  }
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
