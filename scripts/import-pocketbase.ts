// One-off import of the legacy PocketBase app's data (users, posts, likes, follows and files).
//
// Usage: node scripts/import-pocketbase.ts <path/to/pb_data>
// Writes to DATABASE_URL and UPLOADS_DIR, like the app. Safe to re-run: records whose id
// (or email/username) already exist are skipped.
import { randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import Database from "better-sqlite3";
import { inArray } from "drizzle-orm";

import { db } from "../src/db/index.ts";
import { account, follows, likes, posts, user } from "../src/db/schema.ts";
import { saveAvatar, savePostImage } from "../src/lib/media.server.ts";
import type { PostImage } from "../src/lib/types.ts";

const pbDir = process.argv[2];
if (!pbDir) {
  console.error("Usage: node scripts/import-pocketbase.ts <path/to/pb_data>");
  process.exit(1);
}

const pb = new Database(join(pbDir, "data.db"), { readonly: true });
const collectionId = (name: string) =>
  (pb.prepare("select id from _collections where name = ?").get(name) as { id: string }).id;
const usersCollection = collectionId("users");
const postsCollection = collectionId("posts");

// PocketBase stores dates as "2026-02-05 12:34:56.789Z".
const date = (value: string) => new Date(value.replace(" ", "T"));

async function readFileOrWarn(path: string) {
  try {
    return await readFile(path);
  } catch {
    console.warn(`  missing file: ${path}`);
    return null;
  }
}

type PbUser = {
  id: string;
  email: string;
  password: string;
  verified: number;
  username: string;
  name: string;
  bio: string;
  isPublic: number;
  avatar: string;
  created: string;
  updated: string;
};
type PbPost = {
  id: string;
  user: string;
  images: string;
  caption: string;
  location: string;
  created: string;
};
type PbLike = { id: string; user: string; post: string; read: number; created: string };
type PbFollow = {
  id: string;
  follower: string;
  following: string;
  accepted: number;
  read: number;
  created: string;
};

const stats = { users: 0, posts: 0, likes: 0, follows: 0, skipped: 0 };

const existingIds = (table: typeof user | typeof posts, ids: string[]) =>
  new Set(
    ids.length === 0
      ? []
      : db
          .select({ id: table.id })
          .from(table)
          .where(inArray(table.id, ids))
          .all()
          .map((r) => r.id),
  );

// Users (with their bcrypt password hashes, which the app verifies as-is).
const pbUsers = pb.prepare("select * from users").all() as PbUser[];
const alreadyImportedUsers = existingIds(
  user,
  pbUsers.map((u) => u.id),
);
for (const u of pbUsers) {
  if (alreadyImportedUsers.has(u.id)) continue;
  let image: string | null = null;
  if (u.avatar) {
    const file = await readFileOrWarn(join(pbDir, "storage", usersCollection, u.id, u.avatar));
    if (file) image = await saveAvatar(file).catch(() => null);
  }
  const inserted = db
    .insert(user)
    .values({
      id: u.id,
      email: u.email,
      emailVerified: !!u.verified,
      username: u.username,
      name: u.name,
      bio: u.bio,
      isPublic: !!u.isPublic,
      image,
      createdAt: date(u.created),
      updatedAt: date(u.updated),
    })
    .onConflictDoNothing()
    .returning({ id: user.id })
    .get();
  if (!inserted) {
    console.warn(`  skipped user ${u.username}: email or username already taken`);
    stats.skipped++;
    continue;
  }
  db.insert(account)
    .values({
      id: randomUUID(),
      accountId: u.id,
      providerId: "credential",
      userId: u.id,
      password: u.password,
      createdAt: date(u.created),
      updatedAt: date(u.updated),
    })
    .run();
  stats.users++;
}

const presentUsers = existingIds(
  user,
  pbUsers.map((u) => u.id),
);

// Posts, re-encoding images the same way uploads are.
const pbPosts = pb.prepare("select * from posts order by created").all() as PbPost[];
const alreadyImportedPosts = existingIds(
  posts,
  pbPosts.map((p) => p.id),
);
for (const p of pbPosts) {
  if (alreadyImportedPosts.has(p.id)) continue;
  if (!presentUsers.has(p.user)) {
    stats.skipped++;
    continue;
  }
  const images: PostImage[] = [];
  for (const name of JSON.parse(p.images) as string[]) {
    const file = await readFileOrWarn(join(pbDir, "storage", postsCollection, p.id, name));
    if (!file) continue;
    try {
      images.push(await savePostImage(file));
    } catch {
      console.warn(`  could not process ${p.id}/${name}`);
    }
  }
  if (images.length === 0) {
    console.warn(`  skipped post ${p.id}: no usable images`);
    stats.skipped++;
    continue;
  }
  db.insert(posts)
    .values({
      id: p.id,
      userId: p.user,
      images,
      caption: p.caption,
      location: p.location,
      createdAt: date(p.created),
    })
    .run();
  stats.posts++;
}

const presentPosts = existingIds(
  posts,
  pbPosts.map((p) => p.id),
);

for (const l of pb.prepare("select * from likes").all() as PbLike[]) {
  if (!presentUsers.has(l.user) || !presentPosts.has(l.post)) {
    stats.skipped++;
    continue;
  }
  const r = db
    .insert(likes)
    .values({
      id: l.id,
      userId: l.user,
      postId: l.post,
      read: !!l.read,
      createdAt: date(l.created),
    })
    .onConflictDoNothing()
    .run();
  stats.likes += r.changes;
}

for (const f of pb.prepare("select * from follows").all() as PbFollow[]) {
  if (!presentUsers.has(f.follower) || !presentUsers.has(f.following)) {
    stats.skipped++;
    continue;
  }
  const r = db
    .insert(follows)
    .values({
      id: f.id,
      followerId: f.follower,
      followingId: f.following,
      accepted: !!f.accepted,
      read: !!f.read,
      createdAt: date(f.created),
    })
    .onConflictDoNothing()
    .run();
  stats.follows += r.changes;
}

console.log("Imported:", stats);
