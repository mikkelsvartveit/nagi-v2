import { Link, createFileRoute, useRouter } from "@tanstack/react-router";
import { Loader2, LogOut, Pencil, RefreshCw, Upload, User } from "lucide-react";
import { useRef, useState } from "react";

import { displayName } from "#/components/avatar";
import { EmptyStateCard } from "#/components/empty-state-card";
import { Post } from "#/components/post";
import { Button } from "#/components/ui/button";
import { Input } from "#/components/ui/input";
import { Switch } from "#/components/ui/switch";
import { Textarea } from "#/components/ui/textarea";
import { authClient } from "#/lib/auth-client";
import { mediaUrl } from "#/lib/media";
import { getMyProfile, setEmailNewPosts, setPublic, updateProfile } from "#/lib/nagi.functions";

export const Route = createFileRoute("/_app/profile/")({
  loader: () => getMyProfile(),
  head: () => ({ meta: [{ title: "Profile - Nagi" }] }),
  component: Profile,
});

function Profile() {
  const { user, posts, postCount, followersCount, followingCount, emailNewPosts, emailEnabled } =
    Route.useLoaderData();
  const router = useRouter();
  const fileInput = useRef<HTMLInputElement>(null);

  const [uploading, setUploading] = useState(false);
  const [updatingPrivacy, setUpdatingPrivacy] = useState(false);
  const [updatingEmail, setUpdatingEmail] = useState(false);
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [editName, setEditName] = useState("");
  const [editBio, setEditBio] = useState("");
  const [error, setError] = useState<string>();

  async function handleAvatarChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setUploading(true);
    setError(undefined);
    try {
      const form = new FormData();
      form.append("avatar", file);
      const res = await fetch("/api/avatar", { method: "POST", body: form });
      if (!res.ok) throw new Error((await res.json().catch(() => null))?.error ?? "Upload failed");
      await router.invalidate();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Upload failed");
    } finally {
      setUploading(false);
    }
  }

  async function saveProfile() {
    setSaving(true);
    setError(undefined);
    try {
      await updateProfile({ data: { name: editName, bio: editBio } });
      setEditing(false);
      await router.invalidate();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to update profile");
    } finally {
      setSaving(false);
    }
  }

  async function handlePrivacyToggle(checked: boolean) {
    setUpdatingPrivacy(true);
    try {
      await setPublic({ data: { isPublic: checked } });
      await router.invalidate();
    } catch (err) {
      console.error("Failed to update privacy setting:", err);
    } finally {
      setUpdatingPrivacy(false);
    }
  }

  async function handleEmailToggle(checked: boolean) {
    setUpdatingEmail(true);
    try {
      await setEmailNewPosts({ data: { enabled: checked } });
      await router.invalidate();
    } catch (err) {
      console.error("Failed to update email setting:", err);
    } finally {
      setUpdatingEmail(false);
    }
  }

  async function handleLogout() {
    await authClient.signOut();
    await router.invalidate();
    await router.navigate({ to: "/login" });
  }

  return (
    <>
      <header
        role="presentation"
        onClick={(e) => {
          if ((e.target as HTMLElement).closest("button, a")) return;
          window.scrollTo({ top: 0, behavior: "smooth" });
        }}
        className="-mx-4 mb-6 cursor-pointer border-b px-4"
      >
        <div className="mx-auto flex h-14 max-w-lg items-center justify-between">
          <Link to="/home" className="flex items-center gap-2">
            <img src="/favicon.svg" alt="Nagi logo" className="h-8 w-8" />
            <span className="font-semibold">Nagi</span>
          </Link>
          <div className="text-muted-foreground flex items-center gap-2 [&_button]:p-2 [&_button:hover]:text-foreground [&_svg]:h-5 [&_svg]:w-5">
            <button onClick={() => window.location.reload()} aria-label="Refresh">
              <RefreshCw />
            </button>
            <button onClick={handleLogout} aria-label="Sign out">
              <LogOut />
            </button>
          </div>
        </div>
      </header>

      <div className="text-center">
        <button
          onClick={() => fileInput.current?.click()}
          className="group relative mx-auto mb-4 block"
          disabled={uploading}
          aria-label="Change profile picture"
        >
          <div className="bg-muted flex h-20 w-20 items-center justify-center overflow-hidden rounded-full">
            {user.image ? (
              <img
                src={mediaUrl(user.image)}
                alt="Profile"
                className="h-full w-full object-cover"
              />
            ) : (
              <User className="text-muted-foreground h-10 w-10" />
            )}
          </div>
          <div className="bg-background absolute -top-0.5 -right-0.5 z-20 flex h-7 w-7 items-center justify-center rounded-full border shadow">
            <Pencil className="text-muted-foreground h-3.5 w-3.5" />
          </div>
          <div
            className={`absolute inset-0 flex items-center justify-center rounded-full bg-black/50 transition-opacity group-hover:opacity-100 ${uploading ? "opacity-100" : "opacity-0"}`}
          >
            {uploading ? (
              <Loader2 className="h-6 w-6 animate-spin text-white" />
            ) : (
              <Upload className="h-6 w-6 text-white" />
            )}
          </div>
        </button>
        <input
          ref={fileInput}
          type="file"
          accept="image/*"
          className="hidden"
          onChange={handleAvatarChange}
        />
        <h1 className="text-xl font-semibold">{displayName(user)}</h1>
        <p className="text-muted-foreground mt-1 text-sm">{user.name ? `@${user.username}` : ""}</p>
      </div>

      {!editing ? (
        <>
          {user.bio && (
            <p className="text-foreground mx-auto mt-2 max-w-xs text-center">{user.bio}</p>
          )}
          <div className="mt-3 text-center">
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                setEditName(user.name);
                setEditBio(user.bio);
                setEditing(true);
              }}
            >
              Edit profile
            </Button>
          </div>
        </>
      ) : (
        <div className="mx-auto mt-4 max-w-xs space-y-3">
          <div>
            <label htmlFor="edit-name" className="text-sm font-medium">
              Display name
            </label>
            <Input
              id="edit-name"
              value={editName}
              onChange={(e) => setEditName(e.target.value)}
              placeholder="Display name"
              maxLength={50}
              className="mt-1"
            />
          </div>
          <div>
            <label htmlFor="edit-bio" className="text-sm font-medium">
              Bio
            </label>
            <Textarea
              id="edit-bio"
              value={editBio}
              onChange={(e) => setEditBio(e.target.value)}
              placeholder="Write a short bio..."
              maxLength={300}
              rows={3}
              className="mt-1"
            />
          </div>
          <div className="flex gap-2">
            <Button
              variant="outline"
              size="sm"
              className="flex-1"
              onClick={() => setEditing(false)}
            >
              Cancel
            </Button>
            <Button size="sm" className="flex-1" onClick={saveProfile} disabled={saving}>
              {saving ? "Saving..." : "Save"}
            </Button>
          </div>
        </div>
      )}

      {error && <p className="text-destructive mt-3 text-center text-sm">{error}</p>}

      <div className="mt-6 flex justify-center gap-2">
        <Stat value={postCount} label="Posts" />
        <Link to="/profile/followers" className="hover:opacity-70">
          <Stat value={followersCount} label="Followers" />
        </Link>
        <Link to="/profile/following" className="hover:opacity-70">
          <Stat value={followingCount} label="Following" />
        </Link>
      </div>

      <div className="bg-card mt-6 flex items-center justify-between rounded-xl border p-4">
        <div>
          <p className="font-medium">Public profile</p>
          <p className="text-muted-foreground text-sm">Anyone can follow you without approval</p>
        </div>
        <Switch
          checked={user.isPublic}
          onCheckedChange={handlePrivacyToggle}
          disabled={updatingPrivacy}
          aria-label="Public profile"
        />
      </div>

      {emailEnabled && (
        <div className="bg-card mt-3 flex items-center justify-between rounded-xl border p-4">
          <div>
            <p className="font-medium">New post emails</p>
            <p className="text-muted-foreground text-sm">
              Get an email when someone you follow posts
            </p>
          </div>
          <Switch
            checked={emailNewPosts}
            onCheckedChange={handleEmailToggle}
            disabled={updatingEmail}
            aria-label="New post emails"
          />
        </div>
      )}

      {posts.length === 0 ? (
        <EmptyStateCard
          className="mt-8"
          title="No posts yet"
          description="Your posts will appear here"
        />
      ) : (
        <div className="mt-10 space-y-10">
          {posts.map((post) => (
            <Post key={post.id} post={post} viewerId={user.id} />
          ))}
        </div>
      )}
    </>
  );
}

function Stat({ value, label }: { value: number; label: string }) {
  return (
    <div className="w-20 text-center">
      <p className="text-lg font-semibold">{value}</p>
      <p className="text-muted-foreground text-sm">{label}</p>
    </div>
  );
}
