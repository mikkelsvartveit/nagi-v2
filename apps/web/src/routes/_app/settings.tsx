import { createFileRoute, useRouter } from "@tanstack/react-router";
import { LogOut } from "lucide-react";
import { useState } from "react";

import { Button } from "#/components/ui/button";
import { Switch } from "#/components/ui/switch";
import { authClient } from "#/lib/auth-client";
import { getMyProfile, setEmailNewPosts, setPublic } from "#/lib/nagi.functions";

export const Route = createFileRoute("/_app/settings")({
  loader: () => getMyProfile(),
  head: () => ({ meta: [{ title: "Settings - Nagi" }] }),
  component: Settings,
});

function Settings() {
  const { user, emailNewPosts, emailEnabled } = Route.useLoaderData();
  const router = useRouter();

  const [updatingPrivacy, setUpdatingPrivacy] = useState(false);
  const [updatingEmail, setUpdatingEmail] = useState(false);
  const [signingOut, setSigningOut] = useState(false);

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
    setSigningOut(true);
    try {
      await authClient.signOut();
      await router.invalidate();
      await router.navigate({ to: "/login" });
    } finally {
      setSigningOut(false);
    }
  }

  return (
    <div className="space-y-6 pt-6">
      <h1 className="text-xl font-semibold">Settings</h1>

      <section className="space-y-3">
        <div className="bg-card flex items-center justify-between gap-4 rounded-xl border p-4">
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
          <div className="bg-card flex items-center justify-between gap-4 rounded-xl border p-4">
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
      </section>

      <section className="bg-card flex items-center justify-between gap-4 rounded-xl border p-4">
        <div>
          <p className="font-medium">Signed in as @{user.username}</p>
          <p className="text-muted-foreground text-sm">Sign out of Nagi on this browser</p>
        </div>
        <Button variant="outline" size="sm" onClick={handleLogout} disabled={signingOut}>
          <LogOut className="h-4 w-4" />
          {signingOut ? "Signing out..." : "Sign out"}
        </Button>
      </section>
    </div>
  );
}
