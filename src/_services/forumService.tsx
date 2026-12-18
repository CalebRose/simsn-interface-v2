import {
  collection,
  doc,
  getDocs,
  getDoc,
  addDoc,
  updateDoc,
  query,
  where,
  orderBy,
  limit,
  startAfter,
  onSnapshot,
  serverTimestamp,
  DocumentSnapshot,
  QueryDocumentSnapshot,
  QuerySnapshot,
  writeBatch,
  increment,
  setDoc,
  deleteDoc,
  Timestamp,
} from "firebase/firestore";
import type { PostMention, AuthorBadgeInfo } from "../models/forumModels";
import { firestore } from "../firebase/firebase";
import { parseForumBody } from "../components/Forum/forumUtils";
import {
  Forum,
  Thread,
  Post,
  Poll,
  PollVote,
  ForumNotification,
  ModerationLog,
  GameReference,
  PostReport,
  CreateReportDTO,
  ReportStatus,
  CreateThreadDTO,
  CreatePostDTO,
  UpdatePostDTO,
  ModerationAction,
  ReactionType,
  REACTION_LABELS,
  RichTextDocument,
  Achievement,
  ThreadSearchParams,
} from "../models/forumModels";
import { CurrentUser } from "../_hooks/useCurrentUser";
import { logFirestoreRead } from "../_utility/firestoreLogger";
import type { BaseballOrganization } from "../models/baseball/baseballModels";

// ─────────────────────────────────────────────
// Rich-text / job-application helpers
// ─────────────────────────────────────────────

function buildJobApplicationRichBody(paragraphs: string[]): RichTextDocument {
  return {
    type: "doc",
    content: paragraphs.map((text) => ({
      type: "paragraph",
      content: [{ type: "text", text }],
    })),
  };
}

function mlbRoleLabel(dto: {
  IsOwner?: boolean;
  IsGM?: boolean;
  IsManager?: boolean;
  IsScout?: boolean;
}): string {
  if (dto.IsOwner) return "Owner";
  if (dto.IsGM) return "General Manager";
  if (dto.IsManager) return "Manager";
  if (dto.IsScout) return "Scout";
  return "Staff";
}

// ─────────────────────────────────────────────
// Collection references
// ─────────────────────────────────────────────

const forumsCol = () => collection(firestore, "forums");
const threadsCol = () => collection(firestore, "threads");
const postsCol = () => collection(firestore, "posts");
const pollsCol = () => collection(firestore, "polls");
const notificationsCol = () => collection(firestore, "notifications");
const moderationLogsCol = () => collection(firestore, "moderationLogs");
const gameReferencesCol = () => collection(firestore, "gameReferences");

const pollVotesCol = (pollId: string) =>
  collection(firestore, "polls", pollId, "votes");
const postReportsCol = () => collection(firestore, "postReports");

// ─────────────────────────────────────────────
// Forums
// ─────────────────────────────────────────────

export const ForumService = {
  // Fetch all forums ordered by sortOrder
  GetAllForums: async (): Promise<Forum[]> => {
    const q = query(forumsCol(), orderBy("sortOrder", "asc"));
    const snap = await getDocs(q);
    logFirestoreRead("GetAllForums", snap.docs.length);
    return snap.docs.map((d) => ({ id: d.id, ...d.data() }) as Forum);
  },

  GetForumBySlug: async (slug: string): Promise<Forum | null> => {
    const q = query(forumsCol(), where("slug", "==", slug), limit(1));
    const snap = await getDocs(q);
    logFirestoreRead("GetForumBySlug", snap.docs.length);
    if (snap.empty) return null;
    const d = snap.docs[0];
    return { id: d.id, ...d.data() } as Forum;
  },

  // Use this for subforums — slug alone isn't unique across leagues
  GetForumBySlugAndParent: async (
    slug: string,
    parentForumId: string,
  ): Promise<Forum | null> => {
    const q = query(
      forumsCol(),
      where("slug", "==", slug),
      where("parentForumId", "==", parentForumId),
      limit(1),
    );
    const snap = await getDocs(q);
    logFirestoreRead("GetForumBySlugAndParent", snap.docs.length);
    if (snap.empty) return null;
    const d = snap.docs[0];
    return { id: d.id, ...d.data() } as Forum;
  },

  GetForumById: async (id: string): Promise<Forum | null> => {
    const ref = doc(firestore, "forums", id);
    const snap = await getDoc(ref);
    logFirestoreRead("GetForumById", snap.exists() ? 1 : 0);
    if (!snap.exists()) return null;
    return { id: snap.id, ...snap.data() } as Forum;
  },

  GetSubforums: async (parentForumId: string): Promise<Forum[]> => {
    const q = query(forumsCol(), where("parentForumId", "==", parentForumId));
    const snap = await getDocs(q);
    logFirestoreRead("GetSubforums", snap.docs.length);
    return snap.docs
      .map((d) => ({ id: d.id, ...d.data() }) as Forum)
      .sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0));
  },

  // ─────────────────────────────────────────────
  // Threads
  // ─────────────────────────────────────────────

  GetPinnedThreads: async (forumId: string): Promise<Thread[]> => {
    const q = query(
      threadsCol(),
      where("forumId", "==", forumId),
      where("isDeleted", "==", false),
      where("isPinned", "==", true),
      orderBy("latestActivityAt", "desc"),
    );
    const snap = await getDocs(q);
    logFirestoreRead(`GetPinnedThreads [${forumId}]`, snap.docs.length);
    return snap.docs.map((d) => ({ id: d.id, ...d.data() }) as Thread);
  },

  GetThreadsByForum: async (
    forumId: string,
    pageSize = 25,
    cursor?: QueryDocumentSnapshot,
  ): Promise<{ threads: Thread[]; lastDoc: QueryDocumentSnapshot | null }> => {
    let q = query(
      threadsCol(),
      where("forumId", "==", forumId),
      where("isDeleted", "==", false),
      where("isPinned", "==", false),
      orderBy("latestActivityAt", "desc"),
      limit(pageSize),
    );

    if (cursor) {
      q = query(
        threadsCol(),
        where("forumId", "==", forumId),
        where("isDeleted", "==", false),
        where("isPinned", "==", false),
        orderBy("latestActivityAt", "desc"),
        startAfter(cursor),
        limit(pageSize),
      );
    }

    const snap = await getDocs(q);
    logFirestoreRead(`GetThreadsByForum [${forumId}]`, snap.docs.length);
    const threads = snap.docs.map((d) => ({ id: d.id, ...d.data() }) as Thread);
    const lastDoc =
      snap.docs.length > 0 ? snap.docs[snap.docs.length - 1] : null;
    return { threads, lastDoc };
  },

  // Search threads across forums. Only one field (`title` prefix, when
  // provided) can carry a range filter alongside the equality filters below,
  // so date-range/subforum-set narrowing beyond `forumIds` happens client-side.
  SearchThreads: async (
    params: ThreadSearchParams,
    cursor?: QueryDocumentSnapshot,
  ): Promise<{ threads: Thread[]; lastDoc: QueryDocumentSnapshot | null }> => {
    const { forumIds, authorUid, titlePrefix, pageSize = 25 } = params;
    const clauses = [where("isDeleted", "==", false)];

    if (forumIds && forumIds.length > 0) {
      clauses.push(
        forumIds.length === 1
          ? where("forumId", "==", forumIds[0])
          : where("forumId", "in", forumIds.slice(0, 30)),
      );
    }
    if (authorUid) clauses.push(where("author.uid", "==", authorUid));

    const orderField = titlePrefix ? "title" : "latestActivityAt";
    const orderDirection = titlePrefix ? "asc" : "desc";
    if (titlePrefix) {
      clauses.push(where("title", ">=", titlePrefix));
      clauses.push(where("title", "<", titlePrefix + "\uf8ff"));
    }

    const buildQuery = () =>
      cursor
        ? query(
            threadsCol(),
            ...clauses,
            orderBy(orderField, orderDirection),
            startAfter(cursor),
            limit(pageSize),
          )
        : query(
            threadsCol(),
            ...clauses,
            orderBy(orderField, orderDirection),
            limit(pageSize),
          );

    const snap = await getDocs(buildQuery());
    logFirestoreRead("SearchThreads", snap.docs.length);
    const threads = snap.docs.map((d) => ({ id: d.id, ...d.data() }) as Thread);
    const lastDoc =
      snap.docs.length > 0 ? snap.docs[snap.docs.length - 1] : null;
    return { threads, lastDoc };
  },

  GetThreadById: async (threadId: string): Promise<Thread | null> => {
    const ref = doc(firestore, "threads", threadId);
    const snap = await getDoc(ref);
    logFirestoreRead(`GetThreadById [${threadId}]`, snap.exists() ? 1 : 0);
    if (!snap.exists()) return null;
    return { id: snap.id, ...snap.data() } as Thread;
  },

  RecordThreadView: async (threadId: string): Promise<void> => {
    const ref = doc(firestore, "threads", threadId);
    await updateDoc(ref, { viewCount: increment(1) });
  },

  GetLatestThreads: async (count = 10): Promise<Thread[]> => {
    const q = query(
      threadsCol(),
      where("isDeleted", "==", false),
      where("threadType", "==", "standard"),
      orderBy("latestActivityAt", "desc"),
      limit(count),
    );
    const snap = await getDocs(q);
    logFirestoreRead("GetLatestThreads", snap.docs.length);
    const threads = snap.docs.map((d) => ({ id: d.id, ...d.data() }) as Thread);
    return threads
      .sort(
        (a, b) => b.latestActivityAt.toMillis() - a.latestActivityAt.toMillis(),
      )
      .slice(0, count);
  },

  GetLatestPostgameThreads: async (
    league = "simcfb",
    count = 10,
  ): Promise<Thread[]> => {
    const q = query(
      threadsCol(),
      where("isDeleted", "==", false),
      where("forumId", "==", `postgame-discussions-${league}`),
      orderBy("latestActivityAt", "desc"),
      limit(count),
    );
    const snap = await getDocs(q);
    logFirestoreRead(`GetLatestPostgameThreads [${league}]`, snap.docs.length);
    const threads = snap.docs.map((d) => ({ id: d.id, ...d.data() }) as Thread);
    return threads
      .sort(
        (a, b) => b.latestActivityAt.toMillis() - a.latestActivityAt.toMillis(),
      )
      .slice(0, count);
  },

  CreateMLBJobApplicationThreadFromTeamRequest: async (
    requestDto: {
      Username: string;
      OrgID: number;
      IsOwner?: boolean;
      IsGM?: boolean;
      IsManager?: boolean;
      IsScout?: boolean;
      DiscordUsername?: string;
      HowMuchTimeAnswer?: string;
      HowDidYouHearAboutSimSN?: string;
      CommunityReference?: string;
      AboutYourself?: string;
    },
    team: BaseballOrganization,
    uid: string,
    displayName: string,
  ): Promise<{ threadId: string; postId: string }> => {
    const role = mlbRoleLabel(requestDto);
    const teamName = team.org_abbrev;
    const title = `MLB Application: ${requestDto.Username} for ${teamName} - ${role}`;

    const paragraphs: string[] = [
      `${requestDto.Username} has applied for the ${role} position with the ${teamName}. Please review their application below.`,
    ];
    if (requestDto.DiscordUsername)
      paragraphs.push(`Discord: ${requestDto.DiscordUsername}`);
    if (requestDto.HowMuchTimeAnswer)
      paragraphs.push(`Time commitment: ${requestDto.HowMuchTimeAnswer}`);
    if (requestDto.HowDidYouHearAboutSimSN)
      paragraphs.push(
        `How they found SimSN: ${requestDto.HowDidYouHearAboutSimSN}`,
      );
    if (requestDto.CommunityReference)
      paragraphs.push(`Community reference: ${requestDto.CommunityReference}`);
    if (requestDto.AboutYourself)
      paragraphs.push(
        `About ${requestDto.Username}: ${requestDto.AboutYourself}`,
      );

    const body = buildJobApplicationRichBody(paragraphs);
    const dto: CreateThreadDTO = {
      forumId: "welcome-job-applications",
      forumPath: ["welcome", "job-applications"],
      title,
      body,
      bodyText: paragraphs.join("\n\n"),
      threadType: "standard",
      referencedLeague: "simmlb",
    };
    return ForumService.CreateThread(
      dto,
      uid,
      requestDto.Username,
      displayName,
    );
  },

  CreateSimCollegeBaseballJobApplicationThreadFromTeamRequest: async (
    requestDto: {
      Username: string;
      OrgID: number;
    },
    team: BaseballOrganization,
    uid: string,
    displayName: string,
  ): Promise<{ threadId: string; postId: string }> => {
    const teamName = team.org_abbrev;
    const title = `College Baseball Application: ${requestDto.Username} for ${teamName}`;

    const paragraphs: string[] = [
      `${requestDto.Username} has applied to coach the ${teamName}. Please review their application below.`,
    ];

    const body = buildJobApplicationRichBody(paragraphs);
    const dto: CreateThreadDTO = {
      forumId: "welcome-job-applications",
      forumPath: ["welcome", "job-applications"],
      title,
      body,
      bodyText: paragraphs.join("\n\n"),
      threadType: "standard",
      referencedLeague: "simcbl",
    };
    return ForumService.CreateThread(
      dto,
      uid,
      requestDto.Username,
      displayName,
    );
  },

  CreateSimCollegeLacrosseJobApplicationThreadFromTeamRequest: async (
    requestDto: {
      Username: string;
      TeamID: number;
      DiscordUsername?: string;
      HowMuchTimeAnswer?: string;
      HowDidYouHearAboutSimSN?: string;
      CommunityReference?: string;
      AboutYourself?: string;
    },
    teamName: string,
    uid: string,
    displayName: string,
  ): Promise<{ threadId: string; postId: string }> => {
    const title = `CLAX Application:${requestDto.Username} for ${teamName}`;

    const paragraphs: string[] = [
      `${requestDto.Username} has applied to coach the ${teamName}. Please review their application below.`,
    ];
    if (requestDto.DiscordUsername)
      paragraphs.push(`Discord: ${requestDto.DiscordUsername}`);
    if (requestDto.HowMuchTimeAnswer)
      paragraphs.push(`Time commitment: ${requestDto.HowMuchTimeAnswer}`);
    if (requestDto.HowDidYouHearAboutSimSN)
      paragraphs.push(
        `How they found SimSN: ${requestDto.HowDidYouHearAboutSimSN}`,
      );
    if (requestDto.CommunityReference)
      paragraphs.push(`Community reference: ${requestDto.CommunityReference}`);
    if (requestDto.AboutYourself)
      paragraphs.push(
        `About ${requestDto.Username}: ${requestDto.AboutYourself}`,
      );

    const body = buildJobApplicationRichBody(paragraphs);
    const dto: CreateThreadDTO = {
      forumId: "welcome-job-applications",
      forumPath: ["welcome", "job-applications"],
      title,
      body,
      bodyText: paragraphs.join("\n\n"),
      threadType: "standard",
      referencedLeague: "simclax",
    };
    return ForumService.CreateThread(
      dto,
      uid,
      requestDto.Username,
      displayName,
    );
  },

  // Volleyball: one thread per request for a college program or a pro club.
  CreateSimVolleyballJobApplicationThreadFromTeamRequest: async (
    kind: "college" | "pro",
    username: string,
    teamName: string,
    uid: string,
    displayName: string,
    answers?: {
      howMuchTimeAnswer?: string;
      howDidYouHearAboutSimSN?: string;
      communityReference?: string;
      aboutYourself?: string;
      discordUsername?: string;
    },
    /** The coach sent with the application, as lines; none for a user who has one. */
    coachLines: string[] = [],
  ): Promise<{ threadId: string; postId: string }> => {
    const title = `${kind === "college" ? "CVB" : "PVB"} Application:${username} for ${teamName}`;

    // The volleyball API keeps the application too; the thread is where the
    // community sees it.
    const paragraphs: string[] = [
      `${username} has applied to coach ${teamName}. Please review their application below.`,
      ...coachLines,
      ...(
        [
          ["Time available each week", answers?.howMuchTimeAnswer],
          ["How they found SimSN", answers?.howDidYouHearAboutSimSN],
          ["Community reference", answers?.communityReference],
          ["About them", answers?.aboutYourself],
          ["Discord", answers?.discordUsername],
        ] as Array<[string, string | undefined]>
      )
        .filter(([, answer]) => answer?.trim())
        .map(([label, answer]) => `${label}: ${answer!.trim()}`),
    ];

    const body = buildJobApplicationRichBody(paragraphs);
    const dto: CreateThreadDTO = {
      forumId: "welcome-job-applications",
      forumPath: ["welcome", "job-applications"],
      title,
      body,
      bodyText: paragraphs.join("\n\n"),
      threadType: "standard",
      referencedLeague: kind === "college" ? "simcvb" : "simpvb",
    };
    return ForumService.CreateThread(dto, uid, username, displayName);
  },

  CreateThread: async (
    dto: CreateThreadDTO,
    uid: string,
    username: string,
    displayName: string,
    logoUrl?: string,
    badge?: AuthorBadgeInfo,
  ): Promise<{ threadId: string; postId: string }> => {
    const now = serverTimestamp();
    const parsedBody = parseForumBody(dto.body);
    const slug = dto.title
      .toLowerCase()
      .replace(/[^a-z0-9\s-]/g, "")
      .replace(/\s+/g, "-")
      .slice(0, 80);

    const authorSnapshot = {
      uid,
      username,
      displayName,
      ...(logoUrl ? { logoUrl } : {}),
      ...(badge?.role ? { role: badge.role } : {}),
      ...(badge?.league ? { league: badge.league } : {}),
      ...(badge?.forumAchievements?.length
        ? { forumAchievements: badge.forumAchievements.slice(0, 3) }
        : {}),
    };

    // 1. Create the first post
    const postRef = await addDoc(postsCol(), {
      threadId: "", // will patch after thread creation
      forumId: dto.forumId,
      author: authorSnapshot,
      editorVersion: 1,
      body: dto.body,
      bodyText: parsedBody.bodyTextWithoutFeatureImage,
      quotedPostId: null,
      replyToPostId: null,
      mentions: dto.mentions ?? [],
      reactions: {},
      isEdited: false,
      editedAt: null,
      editedBy: null,
      isDeleted: false,
      deletedAt: null,
      deletedBy: null,
      moderationReason: null,
      createdAt: now,
      updatedAt: now,
    });

    // 2. Create the thread
    const threadRef = await addDoc(threadsCol(), {
      forumId: dto.forumId,
      forumPath: dto.forumPath,
      title: dto.title,
      slug,
      author: authorSnapshot,
      contentPreview: parsedBody.previewWithoutFeatureImage,
      featureImageUrl: parsedBody.featureImageUrl,
      firstPostId: postRef.id,
      isPinned: false,
      isLocked: false,
      isAnnouncement: false,
      isDeleted: false,
      tags: dto.tags ?? [],
      threadType: dto.threadType,
      pollId: null,
      referencedGameId: dto.referencedGameId ?? null,
      referencedLeague: dto.referencedLeague ?? null,
      replyCount: 0,
      participantCount: 1,
      latestPostId: postRef.id,
      latestActivityAt: now,
      latestActivityBy: { uid, username },
      createdAt: now,
      updatedAt: now,
    });

    // 3. Patch post with threadId
    await updateDoc(postRef, { threadId: threadRef.id });

    // 4. Handle poll creation if applicable
    let pollId: string | null = null;
    if (dto.threadType === "poll" && dto.poll) {
      const pollRef = await addDoc(pollsCol(), {
        threadId: threadRef.id,
        question: dto.poll.question,
        options: dto.poll.options.map((label, i) => ({
          id: `opt_${i}`,
          label,
          voteCount: 0,
        })),
        allowsMultipleVotes: dto.poll.allowsMultipleVotes,
        maxSelectableOptions: dto.poll.maxSelectableOptions,
        totalVotes: 0,
        closesAt: dto.poll.closesAt ?? null,
        isClosed: false,
        allowResultsPreview: dto.poll.allowResultsPreview ?? false,
        allowVoteChange: dto.poll.allowVoteChange ?? false,
        createdBy: { uid, username },
        createdAt: now,
        updatedAt: now,
      });
      pollId = pollRef.id;
      await updateDoc(threadRef, { pollId });
    }

    // 5. Increment forum counters
    const forumRef = doc(firestore, "forums", dto.forumId);
    await updateDoc(forumRef, {
      threadCount: increment(1),
      postCount: increment(1),
      latestActivityAt: now,
      latestActivityBy: { uid, username },
      latestThreadId: threadRef.id,
    });

    // 6. Increment author's post count
    const authorRef = doc(firestore, "users", uid);
    await updateDoc(authorRef, { forumPostCount: increment(1) });

    return { threadId: threadRef.id, postId: postRef.id };
  },

  // ─────────────────────────────────────────────
  // Posts
  // ─────────────────────────────────────────────

  SubscribeToThreadPosts: (
    threadId: string,
    onUpdate: (posts: Post[]) => void,
  ): (() => void) => {
    const q = query(
      postsCol(),
      where("threadId", "==", threadId),
      orderBy("createdAt", "asc"),
    );
    return onSnapshot(q, (snap) => {
      logFirestoreRead(
        `SubscribeToThreadPosts [${threadId}]`,
        snap.docs.length,
      );
      const posts = snap.docs.map((d) => ({ id: d.id, ...d.data() }) as Post);
      onUpdate(posts);
    });
  },

  GetPostsByThread: async (
    threadId: string,
    pageSize = 25,
    cursor?: DocumentSnapshot,
  ): Promise<{ posts: Post[]; lastDoc: DocumentSnapshot | null }> => {
    let q = query(
      postsCol(),
      where("threadId", "==", threadId),
      where("isDeleted", "==", false),
      orderBy("createdAt", "asc"),
      limit(pageSize),
    );

    if (cursor) {
      q = query(
        postsCol(),
        where("threadId", "==", threadId),
        where("isDeleted", "==", false),
        orderBy("createdAt", "asc"),
        startAfter(cursor),
        limit(pageSize),
      );
    }

    const snap = await getDocs(q);
    logFirestoreRead(`GetPostsByThread [${threadId}]`, snap.docs.length);
    const posts = snap.docs.map((d) => ({ id: d.id, ...d.data() }) as Post);
    const lastDoc =
      snap.docs.length > 0 ? snap.docs[snap.docs.length - 1] : null;
    return { posts, lastDoc };
  },

  GetPostById: async (postId: string): Promise<Post | null> => {
    const ref = doc(firestore, "posts", postId);
    const snap = await getDoc(ref);
    logFirestoreRead(`GetPostById [${postId}]`, snap.exists() ? 1 : 0);
    if (!snap.exists()) return null;
    return { id: snap.id, ...snap.data() } as Post;
  },

  CreatePost: async (
    dto: CreatePostDTO,
    uid: string,
    username: string,
    displayName: string,
    logoUrl?: string,
    badge?: AuthorBadgeInfo,
  ): Promise<string> => {
    const now = serverTimestamp();

    const authorSnapshot = {
      uid,
      username,
      displayName,
      ...(logoUrl ? { logoUrl } : {}),
      ...(badge?.role ? { role: badge.role } : {}),
      ...(badge?.league ? { league: badge.league } : {}),
      ...(badge?.forumAchievements?.length
        ? { forumAchievements: badge.forumAchievements.slice(0, 3) }
        : {}),
    };

    const postRef = await addDoc(postsCol(), {
      threadId: dto.threadId,
      forumId: dto.forumId,
      author: authorSnapshot,
      editorVersion: 1,
      body: dto.body,
      bodyText: dto.bodyText,
      quotedPostId: dto.quotedPostId ?? null,
      replyToPostId: dto.replyToPostId ?? null,
      mentions: dto.mentions ?? [],
      reactions: {},
      isEdited: false,
      editedAt: null,
      editedBy: null,
      isDeleted: false,
      deletedAt: null,
      deletedBy: null,
      moderationReason: null,
      createdAt: now,
      updatedAt: now,
    });

    // Update thread metadata
    const threadRef = doc(firestore, "threads", dto.threadId);
    await updateDoc(threadRef, {
      replyCount: increment(1),
      latestPostId: postRef.id,
      latestActivityAt: now,
      latestActivityBy: { uid, username },
      updatedAt: now,
    });

    // Update forum metadata
    const forumRef = doc(firestore, "forums", dto.forumId);
    await updateDoc(forumRef, {
      postCount: increment(1),
      latestActivityAt: now,
      latestActivityBy: { uid, username },
    });

    // Increment author's post count
    const authorRef = doc(firestore, "users", uid);
    await updateDoc(authorRef, { forumPostCount: increment(1) });

    return postRef.id;
  },

  UpdatePost: async (
    postId: string,
    dto: UpdatePostDTO,
    editorUid: string,
  ): Promise<void> => {
    const ref = doc(firestore, "posts", postId);
    const snap = await getDoc(ref);
    logFirestoreRead(
      `UpdatePost(read post) [${postId}]`,
      snap.exists() ? 1 : 0,
    );
    if (!snap.exists()) return;

    const existingPost = { id: snap.id, ...snap.data() } as Post;
    let nextBodyText = dto.bodyText;

    if (existingPost.threadId) {
      const threadRef = doc(firestore, "threads", existingPost.threadId);
      const threadSnap = await getDoc(threadRef);
      logFirestoreRead(
        `UpdatePost(read thread) [${existingPost.threadId}]`,
        threadSnap.exists() ? 1 : 0,
      );
      if (threadSnap.exists()) {
        const thread = { id: threadSnap.id, ...threadSnap.data() } as Thread;
        if (thread.firstPostId === postId) {
          const parsedBody = parseForumBody(dto.body);
          nextBodyText = parsedBody.bodyTextWithoutFeatureImage;
          await updateDoc(threadRef, {
            contentPreview: parsedBody.previewWithoutFeatureImage,
            featureImageUrl: parsedBody.featureImageUrl,
            updatedAt: serverTimestamp(),
          });
        }
      }
    }

    await updateDoc(ref, {
      body: dto.body,
      bodyText: nextBodyText,
      mentions: dto.mentions ?? [],
      isEdited: true,
      editedAt: serverTimestamp(),
      editedBy: editorUid,
      editedByUsername: dto.editorUsername ?? null,
      updatedAt: serverTimestamp(),
    });
  },

  SoftDeletePost: async (
    postId: string,
    deletedByUid: string,
    reason?: string,
  ): Promise<void> => {
    const ref = doc(firestore, "posts", postId);
    await updateDoc(ref, {
      isDeleted: true,
      deletedAt: serverTimestamp(),
      deletedBy: deletedByUid,
      moderationReason: reason ?? null,
      updatedAt: serverTimestamp(),
    });
  },

  AddReaction: async (
    postId: string,
    reactionType: ReactionType,
    uid: string,
  ): Promise<void> => {
    const ref = doc(firestore, "posts", postId);
    const snap = await getDoc(ref);
    logFirestoreRead(
      `AddReaction(read post) [${postId}]`,
      snap.exists() ? 1 : 0,
    );
    if (!snap.exists()) return;

    const data = snap.data() as Post;
    const reactions = { ...(data.reactions ?? {}) };
    const existing = reactions[reactionType] ?? [];
    const isRemoving = existing.includes(uid);

    if (isRemoving) {
      // Remove reaction (toggle)
      reactions[reactionType] = existing.filter((u) => u !== uid);
    } else {
      reactions[reactionType] = [...existing, uid];
    }

    await updateDoc(ref, { reactions, updatedAt: serverTimestamp() });

    // Update the post author's reaction count (skip self-reactions)
    const authorUid = data.author?.uid;
    if (authorUid && authorUid !== uid) {
      const authorRef = doc(firestore, "users", authorUid);
      await updateDoc(authorRef, {
        forumReactionCount: increment(isRemoving ? -1 : 1),
      });
    }
  },

  // ─────────────────────────────────────────────
  // Moderation
  // ─────────────────────────────────────────────

  LockThread: async (
    threadId: string,
    performedBy: { uid: string; username: string },
    reason?: string,
  ): Promise<void> => {
    const threadRef = doc(firestore, "threads", threadId);
    await updateDoc(threadRef, {
      isLocked: true,
      updatedAt: serverTimestamp(),
    });
    await ForumService._writeModerationLog(
      "thread",
      threadId,
      "lock",
      performedBy,
      reason,
    );
  },

  UnlockThread: async (
    threadId: string,
    performedBy: { uid: string; username: string },
    reason?: string,
  ): Promise<void> => {
    const threadRef = doc(firestore, "threads", threadId);
    await updateDoc(threadRef, {
      isLocked: false,
      updatedAt: serverTimestamp(),
    });
    await ForumService._writeModerationLog(
      "thread",
      threadId,
      "unlock",
      performedBy,
      reason,
    );
  },

  PinThread: async (
    threadId: string,
    performedBy: { uid: string; username: string },
  ): Promise<void> => {
    const threadRef = doc(firestore, "threads", threadId);
    await updateDoc(threadRef, {
      isPinned: true,
      updatedAt: serverTimestamp(),
    });
    await ForumService._writeModerationLog(
      "thread",
      threadId,
      "pin",
      performedBy,
    );
  },

  UnpinThread: async (
    threadId: string,
    performedBy: { uid: string; username: string },
  ): Promise<void> => {
    const threadRef = doc(firestore, "threads", threadId);
    await updateDoc(threadRef, {
      isPinned: false,
      updatedAt: serverTimestamp(),
    });
    await ForumService._writeModerationLog(
      "thread",
      threadId,
      "unpin",
      performedBy,
    );
  },

  SoftDeleteThread: async (
    threadId: string,
    performedBy: { uid: string; username: string },
    reason?: string,
  ): Promise<void> => {
    const threadRef = doc(firestore, "threads", threadId);
    await updateDoc(threadRef, {
      isDeleted: true,
      updatedAt: serverTimestamp(),
    });
    await ForumService._writeModerationLog(
      "thread",
      threadId,
      "delete",
      performedBy,
      reason,
    );
  },

  MoveThread: async (
    threadId: string,
    newForumId: string,
    forums: { id: string; slug: string; parentForumId?: string | null }[],
    performedBy: { uid: string; username: string },
    reason?: string,
  ): Promise<void> => {
    const threadRef = doc(firestore, "threads", threadId);
    const threadSnap = await getDoc(threadRef);
    logFirestoreRead(
      `MoveThread(read thread) [${threadId}]`,
      threadSnap.exists() ? 1 : 0,
    );
    if (!threadSnap.exists()) throw new Error("Thread not found");

    const thread = { id: threadSnap.id, ...threadSnap.data() } as unknown as {
      forumId: string;
      forumPath: string[];
      replyCount: number;
    };

    const oldForumId = thread.forumId;
    if (oldForumId === newForumId) return; // no-op

    // Build forumPath for the target forum
    const targetForum = forums.find((f) => f.id === newForumId);
    if (!targetForum) throw new Error("Target forum not found");
    const newForumPath = targetForum.parentForumId
      ? [
          forums.find((f) => f.id === targetForum.parentForumId)?.slug ?? "",
          targetForum.slug,
        ]
      : [targetForum.slug];

    const postCount = (thread.replyCount ?? 0) + 1;
    const now = serverTimestamp();

    const batch = writeBatch(firestore);

    // Update thread
    batch.update(threadRef, {
      forumId: newForumId,
      forumPath: newForumPath,
      updatedAt: now,
    });

    // Update all posts in the thread
    const postsSnap = await getDocs(
      query(postsCol(), where("threadId", "==", threadId)),
    );
    logFirestoreRead(
      `MoveThread(read posts) [${threadId}]`,
      postsSnap.docs.length,
    );
    for (const postDoc of postsSnap.docs) {
      batch.update(postDoc.ref, { forumId: newForumId, updatedAt: now });
    }

    // Decrement old forum counters
    const oldForumRef = doc(firestore, "forums", oldForumId);
    batch.update(oldForumRef, {
      threadCount: increment(-1),
      postCount: increment(-postCount),
      updatedAt: now,
    });

    // Increment new forum counters
    const newForumRef = doc(firestore, "forums", newForumId);
    batch.update(newForumRef, {
      threadCount: increment(1),
      postCount: increment(postCount),
      latestActivityAt: now,
      updatedAt: now,
    });

    await batch.commit();

    await ForumService._writeModerationLog(
      "thread",
      threadId,
      "move",
      performedBy,
      reason ?? `Moved from ${oldForumId} to ${newForumId}`,
    );
  },

  _writeModerationLog: async (
    targetType: "thread" | "post" | "forum",
    targetId: string,
    action: ModerationAction,
    performedBy: { uid: string; username: string },
    reason?: string,
  ): Promise<void> => {
    await addDoc(moderationLogsCol(), {
      targetType,
      targetId,
      action,
      performedBy,
      reason: reason ?? null,
      createdAt: serverTimestamp(),
    });
  },

  // ─────────────────────────────────────────────
  // Polls
  // ─────────────────────────────────────────────

  GetPollByThreadId: async (threadId: string): Promise<Poll | null> => {
    const q = query(pollsCol(), where("threadId", "==", threadId), limit(1));
    const snap = await getDocs(q);
    logFirestoreRead(`GetPollByThreadId [${threadId}]`, snap.docs.length);
    if (snap.empty) return null;
    const d = snap.docs[0];
    return { id: d.id, ...d.data() } as Poll;
  },

  GetPollVoteForUser: async (
    pollId: string,
    uid: string,
  ): Promise<PollVote | null> => {
    const voteRef = doc(firestore, "polls", pollId, "votes", uid);
    const snap = await getDoc(voteRef);
    logFirestoreRead(`GetPollVoteForUser [${pollId}]`, snap.exists() ? 1 : 0);
    if (!snap.exists()) return null;
    return snap.data() as PollVote;
  },

  SubmitPollVote: async (
    pollId: string,
    uid: string,
    username: string,
    selectedOptionIds: string[],
  ): Promise<void> => {
    const pollRef = doc(firestore, "polls", pollId);
    const pollSnap = await getDoc(pollRef);
    logFirestoreRead(
      `SubmitPollVote(read poll) [${pollId}]`,
      pollSnap.exists() ? 1 : 0,
    );

    if (!pollSnap.exists()) throw new Error("Poll not found");

    const poll = { id: pollSnap.id, ...pollSnap.data() } as Poll;

    if (poll.isClosed) throw new Error("Poll is closed");

    const existingVoteRef = doc(pollVotesCol(pollId), uid);
    const existing = await getDoc(existingVoteRef);
    logFirestoreRead(
      `SubmitPollVote(read existing vote) [${pollId}]`,
      existing.exists() ? 1 : 0,
    );
    if (existing.exists()) throw new Error("Already voted");

    const batch = writeBatch(firestore);

    // Write vote doc
    batch.set(existingVoteRef, {
      uid,
      username,
      selectedOptionIds,
      createdAt: serverTimestamp(),
    });

    // Update vote counts on each selected option
    const updatedOptions = poll.options.map((opt) =>
      selectedOptionIds.includes(opt.id)
        ? { ...opt, voteCount: opt.voteCount + 1 }
        : opt,
    );

    batch.update(pollRef, {
      options: updatedOptions,
      totalVotes: poll.totalVotes + 1,
      updatedAt: serverTimestamp(),
    });

    await batch.commit();
  },

  TogglePoll: async (pollId: string, close: boolean): Promise<void> => {
    const ref = doc(firestore, "polls", pollId);
    await updateDoc(ref, { isClosed: close, updatedAt: serverTimestamp() });
  },

  UpdatePollSettings: async (
    pollId: string,
    updates: { allowResultsPreview?: boolean; allowVoteChange?: boolean },
  ): Promise<void> => {
    const ref = doc(firestore, "polls", pollId);
    await updateDoc(ref, { ...updates, updatedAt: serverTimestamp() });
  },

  ChangeVote: async (
    pollId: string,
    uid: string,
    username: string,
    newSelectedOptionIds: string[],
  ): Promise<void> => {
    const pollRef = doc(firestore, "polls", pollId);
    const pollSnap = await getDoc(pollRef);
    logFirestoreRead(
      `ChangeVote(read poll) [${pollId}]`,
      pollSnap.exists() ? 1 : 0,
    );
    if (!pollSnap.exists()) throw new Error("Poll not found");
    const poll = { id: pollSnap.id, ...pollSnap.data() } as Poll;
    if (!poll.allowVoteChange)
      throw new Error("Vote changes are not allowed on this poll");
    if (poll.isClosed) throw new Error("Poll is closed");

    const voteRef = doc(pollVotesCol(pollId), uid);
    const existingSnap = await getDoc(voteRef);
    logFirestoreRead(
      `ChangeVote(read existing vote) [${pollId}]`,
      existingSnap.exists() ? 1 : 0,
    );
    if (!existingSnap.exists()) throw new Error("No existing vote to change");
    const existingVote =
      existingSnap.data() as import("../models/forumModels").PollVote;

    const batch = writeBatch(firestore);

    batch.set(voteRef, {
      uid,
      username,
      selectedOptionIds: newSelectedOptionIds,
      createdAt: existingVote.createdAt,
      updatedAt: serverTimestamp(),
    });

    const updatedOptions = poll.options.map((opt) => {
      const wasSelected = existingVote.selectedOptionIds.includes(opt.id);
      const isNowSelected = newSelectedOptionIds.includes(opt.id);
      const delta =
        !wasSelected && isNowSelected
          ? 1
          : wasSelected && !isNowSelected
            ? -1
            : 0;
      return { ...opt, voteCount: opt.voteCount + delta };
    });

    batch.update(pollRef, {
      options: updatedOptions,
      updatedAt: serverTimestamp(),
    });

    await batch.commit();
  },

  GetAllPollVotes: async (pollId: string): Promise<PollVote[]> => {
    const snap = await getDocs(pollVotesCol(pollId));
    logFirestoreRead(`GetAllPollVotes [${pollId}]`, snap.docs.length);
    return snap.docs.map((d) => d.data() as PollVote);
  },

  // ─────────────────────────────────────────────
  // Notifications
  // ─────────────────────────────────────────────

  GetNotificationsForUser: async (
    uid: string,
    pageSize = 20,
  ): Promise<ForumNotification[]> => {
    const q = query(
      notificationsCol(),
      where("uid", "==", uid),
      orderBy("createdAt", "desc"),
      limit(pageSize),
    );
    const snap = await getDocs(q);
    logFirestoreRead(`GetNotificationsForUser [${uid}]`, snap.docs.length);
    return snap.docs.map(
      (d) => ({ id: d.id, ...d.data() }) as ForumNotification,
    );
  },

  MarkNotificationRead: async (notificationId: string): Promise<void> => {
    const ref = doc(firestore, "notifications", notificationId);
    await updateDoc(ref, { isRead: true });
  },

  MarkAllNotificationsRead: async (uid: string): Promise<void> => {
    const q = query(
      notificationsCol(),
      where("uid", "==", uid),
      where("isRead", "==", false),
    );
    const snap = await getDocs(q);
    logFirestoreRead(`MarkAllNotificationsRead [${uid}]`, snap.docs.length);
    const batch = writeBatch(firestore);
    snap.docs.forEach((d) => batch.update(d.ref, { isRead: true }));
    await batch.commit();
  },

  ClearAllNotifications: async (uid: string): Promise<void> => {
    const q = query(notificationsCol(), where("uid", "==", uid));
    const snap = await getDocs(q);
    logFirestoreRead(`ClearAllNotifications [${uid}]`, snap.docs.length);
    // Firestore batches are capped at 500 writes; chunk if needed
    const chunks: (typeof snap.docs)[] = [];
    for (let i = 0; i < snap.docs.length; i += 500) {
      chunks.push(snap.docs.slice(i, i + 500));
    }
    await Promise.all(
      chunks.map((chunk) => {
        const batch = writeBatch(firestore);
        chunk.forEach((d) => batch.delete(d.ref));
        return batch.commit();
      }),
    );
  },

  // ─────────────────────────────────────────────
  // Game References
  // ─────────────────────────────────────────────

  GetGameReferenceById: async (id: string): Promise<GameReference | null> => {
    const ref = doc(firestore, "gameReferences", id);
    const snap = await getDoc(ref);
    logFirestoreRead(`GetGameReferenceById [${id}]`, snap.exists() ? 1 : 0);
    if (!snap.exists()) return null;
    return { id: snap.id, ...snap.data() } as GameReference;
  },

  GetGameReferencesByLeague: async (
    league: string,
  ): Promise<GameReference[]> => {
    const q = query(gameReferencesCol(), where("league", "==", league));
    const snap = await getDocs(q);
    logFirestoreRead(`GetGameReferencesByLeague [${league}]`, snap.docs.length);
    return snap.docs.map((d) => ({ id: d.id, ...d.data() }) as GameReference);
  },

  // ─────────────────────────────────────────────
  // Post Reports
  // ─────────────────────────────────────────────

  ReportPost: async (
    dto: CreateReportDTO,
    reporterUid: string,
    reporterUsername: string,
  ): Promise<void> => {
    await addDoc(postReportsCol(), {
      ...dto,
      reporterUid,
      reporterUsername,
      status: "pending",
      reviewedBy: null,
      reviewedAt: null,
      adminNote: null,
      createdAt: serverTimestamp(),
    });
  },

  GetPostReports: async (status?: ReportStatus): Promise<PostReport[]> => {
    const q = status
      ? query(
          postReportsCol(),
          where("status", "==", status),
          orderBy("createdAt", "desc"),
        )
      : query(postReportsCol(), orderBy("createdAt", "desc"));
    const snap = await getDocs(q);
    logFirestoreRead("GetPostReports", snap.docs.length);
    return snap.docs.map((d) => ({ id: d.id, ...d.data() }) as PostReport);
  },

  UpdatePostReport: async (
    id: string,
    data: Partial<Omit<PostReport, "id" | "createdAt">>,
  ): Promise<void> => {
    const ref = doc(firestore, "postReports", id);
    await updateDoc(ref, { ...data });
  },

  // ─────────────────────────────────────────────
  // User Search (for @mention autocomplete)
  // ─────────────────────────────────────────────

  FindUsersByUsername: async (
    username: string,
  ): Promise<{ uid: string; username: string }[]> => {
    const usersCol = collection(firestore, "users");
    const snapshots = await Promise.all([
      getDocs(
        query(
          usersCol,
          where("usernameLower", "==", username.toLowerCase()),
          limit(2),
        ),
      ),
      getDocs(query(usersCol, where("username", "==", username), limit(2))),
    ]);
    const users = new Map<string, { uid: string; username: string }>();
    for (const snap of snapshots) {
      logFirestoreRead("FindUsersByUsername", snap.docs.length);
      for (const d of snap.docs) {
        const name = d.data().username;
        if (typeof name === "string") {
          users.set(d.id, { uid: d.id, username: name });
        }
      }
    }
    return [...users.values()];
  },

  SearchUsersByPrefix: async (
    prefix: string,
    maxResults = 8,
  ): Promise<{ uid: string; username: string }[]> => {
    if (!prefix) return [];
    const lower = prefix.toLowerCase();
    const capitalized = lower.charAt(0).toUpperCase() + lower.slice(1);
    const usersCol = collection(firestore, "users");
    const makeRangeQuery = (field: string, p: string) =>
      query(
        usersCol,
        where(field, ">=", p),
        where(field, "<", p + "\uf8ff"),
        limit(maxResults),
      );
    const seen = new Set<string>();
    const results: { uid: string; username: string }[] = [];
    const collect = (snaps: QuerySnapshot[]) => {
      for (const snap of snaps) {
        logFirestoreRead(`SearchUsersByPrefix [${prefix}]`, snap.docs.length);
        for (const d of snap.docs) {
          const username = d.data().username as string | undefined;
          if (!username || seen.has(d.id)) continue;
          seen.add(d.id);
          results.push({ uid: d.id, username });
        }
      }
    };

    // Case-insensitive search on the normalized usernameLower field.
    collect([await getDocs(makeRangeQuery("usernameLower", lower))]);
    if (results.length > 0) return results.slice(0, maxResults);

    // Fallback for users not yet backfilled with usernameLower.
    const legacy = [getDocs(makeRangeQuery("username", lower))];
    if (capitalized !== lower) {
      legacy.push(getDocs(makeRangeQuery("username", capitalized)));
    }
    collect(await Promise.all(legacy));
    return results.slice(0, maxResults);
  },

  // ─────────────────────────────────────────────
  // Mention Notifications
  // ─────────────────────────────────────────────

  SendMentionNotifications: async (
    mentions: PostMention[],
    actorUid: string,
    actorUsername: string,
    threadId: string,
    postId: string,
    threadTitle: string,
  ): Promise<void> => {
    if (!mentions || mentions.length === 0) return;
    const now = serverTimestamp();
    const unique = mentions.filter(
      (m, i, arr) =>
        m.uid !== actorUid && arr.findIndex((x) => x.uid === m.uid) === i,
    );
    await Promise.all(
      unique.map((m) =>
        addDoc(collection(firestore, "notifications"), {
          uid: m.uid,
          type: "mention",
          domain: "forum",
          linkTo: `/forums/thread/${threadId}`,
          threadId,
          postId,
          actorUid,
          actorUsername,
          message: `@${actorUsername} mentioned you in "${threadTitle}"`,
          isRead: false,
          createdAt: now,
        }),
      ),
    );
  },

  // ─────────────────────────────────────────────
  // Media Points
  // ─────────────────────────────────────────────

  /** Map from media subforum Firestore document ID → CurrentUser media points key */
  MEDIA_FORUM_POINTS_MAP: {
    "media-simcfb": "SimCFBMediaPoints",
    "media-simnfl": "SimNFLMediaPoints",
    "media-simcbb": "SimCBBMediaPoints",
    "media-simnba": "SimNBAMediaPoints",
    "media-simchl": "SimCHLMediaPoints",
    "media-simphl": "SimPHLMediaPoints",
    "media-simcbl": "SimCBLMediaPoints",
    "media-simmlb": "SimMLBMediaPoints",
  } as Record<string, string>,

  AwardMediaPoint: async (
    threadId: string,
    authorUid: string,
    forumId: string,
    threadTitle: string,
    awardedByUid: string,
    awardedByUsername: string,
  ): Promise<void> => {
    const pointsKey = ForumService.MEDIA_FORUM_POINTS_MAP[forumId];
    if (!pointsKey)
      throw new Error(`No media points mapping for forum: ${forumId}`);

    const batch = writeBatch(firestore);

    // Mark thread as awarded to prevent duplicates
    const threadRef = doc(firestore, "threads", threadId);
    batch.update(threadRef, {
      mediaPointAwarded: true,
      updatedAt: serverTimestamp(),
    });

    // Increment the author's media points
    const userRef = doc(firestore, "users", authorUid);
    batch.update(userRef, { [pointsKey]: increment(1) });

    await batch.commit();

    // Send notification to the original poster
    await addDoc(collection(firestore, "notifications"), {
      uid: authorUid,
      type: "media_point",
      domain: "forum",
      linkTo: `/forums/thread/${threadId}`,
      threadId,
      actorUid: awardedByUid,
      actorUsername: awardedByUsername,
      message: `Your thread "${threadTitle}" was awarded a media point! 🏆`,
      isRead: false,
      createdAt: serverTimestamp(),
    });
  },

  SendReactionNotification: async (
    postAuthorUid: string,
    actorUid: string,
    actorUsername: string,
    threadId: string,
    postId: string,
    threadTitle: string,
    reactionType: ReactionType,
  ): Promise<void> => {
    if (postAuthorUid === actorUid) return;
    const label = REACTION_LABELS[reactionType];
    // Use a deterministic doc ID so repeated like→unlike→like cycles
    // only ever upsert a single notification rather than flooding the
    // recipient's notification bar with duplicates.
    const notifId = `reaction_${actorUid}_${postId}_${reactionType}`;
    const notifRef = doc(firestore, "notifications", notifId);
    await setDoc(notifRef, {
      uid: postAuthorUid,
      type: "reaction",
      domain: "forum",
      linkTo: `/forums/thread/${threadId}`,
      threadId,
      postId,
      actorUid,
      actorUsername,
      message: `@${actorUsername} reacted ${label} to your post in "${threadTitle}"`,
      isRead: false,
      createdAt: serverTimestamp(),
    });
  },

  DeleteReactionNotification: async (
    actorUid: string,
    postId: string,
    reactionType: ReactionType,
  ): Promise<void> => {
    const notifId = `reaction_${actorUid}_${postId}_${reactionType}`;
    const notifRef = doc(firestore, "notifications", notifId);
    await deleteDoc(notifRef);
  },

  // ─────────────────────────────────────────────
  // Real-time Notification Subscription
  // ─────────────────────────────────────────────

  SubscribeToNotifications: (
    uid: string,
    onUpdate: (
      notifications: import("../models/forumModels").ForumNotification[],
    ) => void,
    maxResults = 30,
  ): (() => void) => {
    const q = query(
      collection(firestore, "notifications"),
      where("uid", "==", uid),
      orderBy("createdAt", "desc"),
      limit(maxResults),
    );
    return onSnapshot(q, (snap) => {
      logFirestoreRead(`SubscribeToNotifications [${uid}]`, snap.docs.length);
      const notifications = snap.docs.map(
        (d) =>
          ({
            id: d.id,
            ...d.data(),
          }) as import("../models/forumModels").ForumNotification,
      );
      onUpdate(notifications);
    });
  },

  // ─────────────────────────────────────────────
  // User Profiles
  // ─────────────────────────────────────────────

  GetThreadsByAuthor: async (uid: string, count = 5): Promise<Thread[]> => {
    const q = query(
      threadsCol(),
      where("author.uid", "==", uid),
      where("isDeleted", "==", false),
      orderBy("createdAt", "desc"),
      limit(count),
    );
    const snap = await getDocs(q);
    logFirestoreRead(`GetThreadsByAuthor [${uid}]`, snap.docs.length);
    return snap.docs.map((d) => ({ id: d.id, ...d.data() }) as Thread);
  },

  GetPostsByAuthor: async (uid: string, count = 5): Promise<Post[]> => {
    const q = query(
      postsCol(),
      where("author.uid", "==", uid),
      where("isDeleted", "==", false),
      orderBy("createdAt", "desc"),
      limit(count),
    );
    const snap = await getDocs(q);
    logFirestoreRead(`GetPostsByAuthor [${uid}]`, snap.docs.length);
    return snap.docs.map((d) => ({ id: d.id, ...d.data() }) as Post);
  },

  GetAchievementsByUser: async (uid: string): Promise<Achievement[]> => {
    const achievementsRef = collection(firestore, "users", uid, "achievements");
    const q = query(achievementsRef, orderBy("createdAt", "desc"));
    const snap = await getDocs(q);
    logFirestoreRead(`GetAchievementsByUser [${uid}]`, snap.docs.length);
    return snap.docs.map((d) => ({ id: d.id, ...d.data() }) as Achievement);
  },

  GetUserByUsername: async (username: string): Promise<CurrentUser | null> => {
    const usersRef = collection(firestore, "users");
    const q = query(usersRef, where("username", "==", username), limit(1));
    const snap = await getDocs(q);
    logFirestoreRead(`GetUserByUsername [${username}]`, snap.docs.length);
    if (snap.empty) return null;
    const d = snap.docs[0];
    return { id: d.id, ...d.data() } as CurrentUser;
  },
};
