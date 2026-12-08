import { useRouter } from "@tanstack/react-router";
import { Check, Copy, Share } from "lucide-react";
import { useEffect, useState } from "react";

import { Button } from "#/components/ui/button";
import * as Dialog from "#/components/ui/dialog";
import { disableSharing, enableSharing } from "#/lib/nagi.functions";
import type { PostView } from "#/lib/types";

export function SharePostDialog({
  post,
  open,
  onOpenChange,
}: {
  post: PostView;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const router = useRouter();
  const [token, setToken] = useState(post.shareToken);
  const [error, setError] = useState("");
  const [copied, setCopied] = useState(false);
  const [disabling, setDisabling] = useState(false);

  // Opening the dialog is the intent to share, so create the link right away.
  useEffect(() => {
    if (!open || token) return;
    setError("");
    enableSharing({ data: { postId: post.id } })
      .then(setToken)
      .catch(() => setError("The link couldn't be created. Close this and try again."));
  }, [open, token, post.id]);

  const url = token ? `${window.location.origin}/s/${token}` : "";
  const canShare = typeof navigator !== "undefined" && !!navigator.share;

  async function copy() {
    await navigator.clipboard.writeText(url);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  async function share() {
    try {
      await navigator.share({ url });
    } catch {
      // Dismissed share sheet.
    }
  }

  async function turnOff() {
    setDisabling(true);
    try {
      await disableSharing({ data: { postId: post.id } });
      setToken(null);
      onOpenChange(false);
      await router.invalidate();
    } catch {
      setError("The link couldn't be turned off. Try again.");
    } finally {
      setDisabling(false);
    }
  }

  return (
    <Dialog.Dialog open={open} onOpenChange={onOpenChange}>
      <Dialog.DialogContent className="grid-cols-[minmax(0,1fr)] sm:max-w-md">
        <Dialog.DialogHeader>
          <Dialog.DialogTitle>Share post</Dialog.DialogTitle>
          <Dialog.DialogDescription>
            Anyone with the link can see this post, even without a Nagi account. It doesn't give
            access to your profile or other posts.
          </Dialog.DialogDescription>
        </Dialog.DialogHeader>

        {error ? (
          <p className="text-destructive text-sm">{error}</p>
        ) : (
          <div className="bg-muted flex items-center gap-2 rounded-md py-1 pr-1 pl-3">
            <span className="min-w-0 flex-1 truncate text-sm select-all" aria-live="polite">
              {url || "Creating link…"}
            </span>
            <Button size="sm" variant="ghost" onClick={copy} disabled={!url}>
              {copied ? <Check /> : <Copy />}
              {copied ? "Copied" : "Copy"}
            </Button>
          </div>
        )}

        <Dialog.DialogFooter className="gap-2 sm:justify-between">
          <Button
            variant="ghost"
            className="text-muted-foreground"
            onClick={turnOff}
            disabled={!token || disabling}
          >
            {disabling ? "Turning off…" : "Turn off link"}
          </Button>
          {canShare && (
            <Button onClick={share} disabled={!url}>
              <Share />
              Share
            </Button>
          )}
        </Dialog.DialogFooter>
      </Dialog.DialogContent>
    </Dialog.Dialog>
  );
}
