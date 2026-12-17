import { Link, useRouter } from "@tanstack/react-router";
import { ChevronLeft, ChevronRight, EllipsisVertical, Heart, Share, Trash2 } from "lucide-react";
import { useRef, useState } from "react";

import { Avatar } from "#/components/avatar";
import { SharePostDialog } from "#/components/share-post-dialog";
import * as AlertDialog from "#/components/ui/alert-dialog";
import * as DropdownMenu from "#/components/ui/dropdown-menu";
import { mediaUrl } from "#/lib/media";
import { deletePost, setLike } from "#/lib/nagi.functions";
import type { PostView } from "#/lib/types";
import { cn, formatDate } from "#/lib/utils";

/** Without a viewer, the post renders read-only for a public share link. */
export function Post({ post, viewerId }: { post: PostView; viewerId?: string }) {
  const router = useRouter();
  const isOwner = post.user.id === viewerId;
  const [shareOpen, setShareOpen] = useState(false);

  const [liked, setLiked] = useState(post.liked);
  const [likeLoading, setLikeLoading] = useState(false);
  const [showHeart, setShowHeart] = useState(false);

  const [currentIndex, setCurrentIndex] = useState(0);
  const carouselRef = useRef<HTMLDivElement>(null);

  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);

  async function toggleLike() {
    if (likeLoading) return;
    const next = !liked;
    setLikeLoading(true);
    setLiked(next);
    try {
      await setLike({ data: { postId: post.id, liked: next } });
    } catch (error) {
      console.error("Failed to toggle like:", error);
      setLiked(!next);
    } finally {
      setLikeLoading(false);
    }
  }

  function handleDoubleClick() {
    if (!viewerId) return;
    if (!liked) void toggleLike();
    setShowHeart(true);
    setTimeout(() => setShowHeart(false), 800);
  }

  async function handleDelete() {
    setDeleting(true);
    try {
      await deletePost({ data: { postId: post.id } });
      setDeleteOpen(false);
      if (router.state.location.pathname.startsWith("/post/")) {
        await router.navigate({ to: "/profile" });
      } else {
        await router.invalidate();
      }
    } catch (error) {
      console.error("Failed to delete post:", error);
    } finally {
      setDeleting(false);
    }
  }

  // Size the carousel to the tallest image up front so nothing shifts as images load.
  const tallestRatio = Math.max(...post.images.map((i) => (i.width ? i.height / i.width : 1)));

  function handleScroll() {
    const el = carouselRef.current;
    if (el) setCurrentIndex(Math.round(el.scrollLeft / el.clientWidth));
  }

  function scrollToIndex(index: number) {
    const el = carouselRef.current;
    el?.scrollTo({ left: index * el.clientWidth, behavior: "smooth" });
  }

  const arrowClass =
    "absolute top-1/2 hidden -translate-y-1/2 rounded-full bg-black/50 p-2 text-white opacity-0 transition-opacity group-hover/carousel:opacity-100 hover:bg-black/70 [@media(hover:hover)]:block";

  return (
    <article className="space-y-3 pt-4">
      <div className="flex items-center gap-3">
        <Avatar user={post.user} className="h-9 w-9" iconClassName="h-4 w-4" />
        <div className="min-w-0 flex-1">
          {viewerId ? (
            <Link
              to="/u/$username"
              params={{ username: post.user.username }}
              className="block truncate text-sm font-semibold hover:underline"
            >
              {post.user.username}
            </Link>
          ) : (
            <p className="truncate text-sm font-semibold">{post.user.username}</p>
          )}
          {post.location && (
            <p className="text-muted-foreground truncate text-xs">{post.location}</p>
          )}
        </div>

        {isOwner && (
          <DropdownMenu.DropdownMenu>
            <DropdownMenu.DropdownMenuTrigger
              className="text-muted-foreground hover:text-foreground rounded-md p-1 transition-colors"
              aria-label="Post options"
            >
              <EllipsisVertical className="h-5 w-5" />
            </DropdownMenu.DropdownMenuTrigger>
            <DropdownMenu.DropdownMenuContent align="end">
              <DropdownMenu.DropdownMenuItem
                variant="destructive"
                onSelect={() => setDeleteOpen(true)}
              >
                <Trash2 className="mr-2 h-4 w-4" />
                Delete post
              </DropdownMenu.DropdownMenuItem>
            </DropdownMenu.DropdownMenuContent>
          </DropdownMenu.DropdownMenu>
        )}
      </div>

      <div
        className="group/carousel relative -mx-4 overflow-hidden"
        role="region"
        aria-label="Image carousel"
      >
        <div
          ref={carouselRef}
          onScroll={handleScroll}
          onDoubleClick={handleDoubleClick}
          onKeyDown={(e) => e.key === "Enter" && handleDoubleClick()}
          role="button"
          tabIndex={0}
          className="scrollbar-none flex snap-x snap-mandatory overflow-x-auto"
          style={{ aspectRatio: `1 / ${tallestRatio}` }}
        >
          {post.images.map((image, index) => (
            <div
              key={image.key}
              className="bg-muted flex w-full shrink-0 snap-center items-center justify-center"
            >
              <img
                src={mediaUrl(image.key)}
                width={image.width || undefined}
                height={image.height || undefined}
                alt={post.caption || `Post image ${index + 1}`}
                className="max-h-full max-w-full object-contain select-none"
                draggable={false}
              />
            </div>
          ))}
        </div>

        {showHeart && (
          <div className="animate-heart-pop pointer-events-none absolute inset-0 flex items-center justify-center">
            <Heart className="h-24 w-24 fill-white text-white drop-shadow-lg" />
          </div>
        )}

        {post.images.length > 1 && (
          <>
            {currentIndex > 0 && (
              <button
                onClick={() => scrollToIndex(currentIndex - 1)}
                aria-label="Previous image"
                className={cn(arrowClass, "left-2")}
              >
                <ChevronLeft className="h-5 w-5" />
              </button>
            )}
            {currentIndex < post.images.length - 1 && (
              <button
                onClick={() => scrollToIndex(currentIndex + 1)}
                aria-label="Next image"
                className={cn(arrowClass, "right-2")}
              >
                <ChevronRight className="h-5 w-5" />
              </button>
            )}
            <div className="absolute bottom-3 left-1/2 flex -translate-x-1/2 gap-1.5">
              {post.images.map((image, index) => (
                <button
                  key={image.key}
                  onClick={() => scrollToIndex(index)}
                  aria-label={`Go to image ${index + 1}`}
                  className={cn(
                    "h-2 w-2 rounded-full transition-colors",
                    index === currentIndex ? "bg-white" : "bg-white/50 hover:bg-white/75",
                  )}
                />
              ))}
            </div>
          </>
        )}
      </div>

      {viewerId && (
        <div className="mb-2 flex items-center gap-3">
          <button
            onClick={toggleLike}
            className="group -ml-1 flex items-center px-1 transition-transform active:scale-90"
            aria-label={liked ? "Unlike" : "Like"}
            disabled={likeLoading}
          >
            <Heart
              className={cn(
                "h-6 w-6 transition-colors",
                liked
                  ? "fill-red-500 text-red-500"
                  : "text-muted-foreground group-hover:text-foreground",
              )}
            />
          </button>
          {isOwner && (
            <button
              onClick={() => setShareOpen(true)}
              className="text-muted-foreground hover:text-foreground px-1 transition-transform active:scale-90"
              aria-label="Share post"
            >
              <Share className="h-6 w-6" />
            </button>
          )}
        </div>
      )}

      <div className="space-y-1">
        {post.caption && <p>{post.caption}</p>}
        <p className="text-muted-foreground text-xs" suppressHydrationWarning>
          {formatDate(post.createdAt, { year: "numeric", month: "long", day: "numeric" })}
        </p>
      </div>

      {isOwner && <SharePostDialog post={post} open={shareOpen} onOpenChange={setShareOpen} />}

      <AlertDialog.AlertDialog open={deleteOpen} onOpenChange={setDeleteOpen}>
        <AlertDialog.AlertDialogContent>
          <AlertDialog.AlertDialogHeader>
            <AlertDialog.AlertDialogTitle>Delete post</AlertDialog.AlertDialogTitle>
            <AlertDialog.AlertDialogDescription>
              This will permanently delete this post and its images. This action cannot be undone.
            </AlertDialog.AlertDialogDescription>
          </AlertDialog.AlertDialogHeader>
          <AlertDialog.AlertDialogFooter>
            <AlertDialog.AlertDialogCancel disabled={deleting}>
              Cancel
            </AlertDialog.AlertDialogCancel>
            <AlertDialog.AlertDialogAction
              onClick={(e) => {
                e.preventDefault();
                void handleDelete();
              }}
              disabled={deleting}
              variant="destructive"
            >
              {deleting ? "Deleting..." : "Delete"}
            </AlertDialog.AlertDialogAction>
          </AlertDialog.AlertDialogFooter>
        </AlertDialog.AlertDialogContent>
      </AlertDialog.AlertDialog>
    </article>
  );
}
