const assert = require("node:assert/strict");
const { initializeApp, deleteApp } = require("firebase/app");
const {
  Timestamp,
  connectFirestoreEmulator,
  doc,
  getDoc,
  getFirestore,
  serverTimestamp,
  terminate,
  writeBatch,
} = require("firebase/firestore");

const projectId = process.env.GCLOUD_PROJECT || "demo-simfba-chat";
const host = process.env.FIRESTORE_EMULATOR_HOST;
if (!host) throw new Error("Run this test with the Firestore emulator.");
const [hostname, port] = host.split(":");
const base = `http://${host}/v1/projects/${projectId}/databases/(default)/documents`;

async function seed(path, fields) {
  const response = await fetch(`${base}/${path}`, {
    method: "PATCH",
    headers: { Authorization: "Bearer owner", "Content-Type": "application/json" },
    body: JSON.stringify({ fields }),
  });
  assert.equal(response.status, 200, await response.text());
}

function client(uid) {
  const app = initializeApp({ projectId }, uid);
  const db = getFirestore(app);
  connectFirestoreEmulator(db, hostname, Number(port), {
    mockUserToken: { sub: uid, user_id: uid },
  });
  return { app, db };
}

const expireAt = () => Timestamp.fromMillis(Date.now() + 35 * 24 * 60 * 60 * 1000);

async function send(db, uid, sequence, extra = {}) {
  const batch = writeBatch(db);
  batch.set(doc(db, "chatRooms", "global", "chatMessages", `${uid}_${sequence}`), {
    type: "Message",
    senderId: uid,
    senderUsername: uid,
    senderProfile: { username: uid },
    body: "hello",
    mentionedUserIds: [],
    attachments: [],
    createdAt: serverTimestamp(),
    expireAt: expireAt(),
    ...extra,
  });
  batch.set(doc(db, "chatRateLimits", uid), {
    lastMessageAt: serverTimestamp(),
    seq: sequence,
  });
  return batch.commit();
}

async function main() {
  const users = ["first", "second", "attach", "muted", "expired"].map(client);
  const [first, second, attach, muted, expired] = users;

  assert.equal((await getDoc(doc(first.db, "chatMutes", "global_first"))).exists(), false);
  assert.equal((await getDoc(doc(first.db, "chatRateLimits", "first"))).exists(), false);
  await send(first.db, "first", 1);
  await assert.rejects(send(first.db, "first", 2), (e) => e.code === "permission-denied", "cooldown");
  await new Promise((resolve) => setTimeout(resolve, 3200));
  await send(first.db, "first", 2);
  await assert.rejects(send(first.db, "first", 2), (e) => e.code === "permission-denied", "stale sequence");

  await send(second.db, "second", 1);
  await send(attach.db, "attach", 1, {
    attachments: [{ url: "https://example.com/a.png", name: "a.png" }],
  });

  await seed("chatMutes/global_muted", {
    roomId: { stringValue: "global" },
    userId: { stringValue: "muted" },
  });
  assert.equal((await getDoc(doc(muted.db, "chatMutes", "global_muted"))).exists(), true);
  await assert.rejects(send(muted.db, "muted", 1), (e) => e.code === "permission-denied", "permanent mute");

  await seed("chatMutes/global_expired", {
    roomId: { stringValue: "global" },
    userId: { stringValue: "expired" },
    expiresAt: { timestampValue: "2020-01-01T00:00:00Z" },
  });
  await send(expired.db, "expired", 1);

  await Promise.all(users.map(({ app }) => terminate(getFirestore(app)).then(() => deleteApp(app))));
  console.log("chat rules ok");
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
