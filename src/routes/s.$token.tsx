import { Link, createFileRoute, notFound } from "@tanstack/react-router";
import { Link2Off } from "lucide-react";

import { EmptyStateCard } from "#/components/empty-state-card";
import { Post } from "#/components/post";
import { Button } from "#/components/ui/button";
import { getSharedPost } from "#/lib/nagi.functions";
import { SHARE_IMAGE } from "#/lib/media";
import { formatDate } from "#/lib/utils";

const truncate = (text: string, max: number) =>
  text.length > max ? `${text.slice(0, max - 1).trimEnd()}…` : text;

export const Route = createFileRoute("/s/$token")({
  loader: async ({ params }) => {
    const shared = await getSharedPost({ data: { token: params.token } });
    if (!shared) throw notFound();
    return shared;
  },
  head: ({ loaderData, params }) => {
    if (!loaderData) return { meta: [{ title: "Nagi" }, { name: "robots", content: "noindex" }] };
    const { post, origin } = loaderData;
    const { name, username } = post.user;
    const author = name ? `${name} (@${username})` : `@${username}`;
    const caption = post.caption.replace(/\s+/g, " ");
    // iMessage only shows the title under the image, so the caption goes there too.
    const title = caption ? `${author} on Nagi: “${truncate(caption, 80)}”` : `${author} on Nagi`;
    const date = formatDate(post.createdAt, { year: "numeric", month: "long", day: "numeric" });
    const photos = post.images.length > 1 ? `${post.images.length} photos` : "A photo";
    const place = post.location ? ` from ${post.location}` : "";
    const description = `${photos}${place}, posted ${date}`;
    const image = `${origin}/og/${params.token}`;
    return {
      meta: [
        { title },
        { name: "description", content: description },
        { name: "robots", content: "noindex" },
        { property: "og:site_name", content: "Nagi" },
        { property: "og:type", content: "article" },
        { property: "og:url", content: `${origin}/s/${params.token}` },
        { property: "og:title", content: title },
        { property: "og:description", content: description },
        { property: "og:image", content: image },
        { property: "og:image:secure_url", content: image },
        { property: "og:image:type", content: "image/jpeg" },
        { property: "og:image:width", content: String(SHARE_IMAGE.width) },
        { property: "og:image:height", content: String(SHARE_IMAGE.height) },
        { property: "og:image:alt", content: caption || `Photos by @${username}` },
        { name: "twitter:card", content: "summary_large_image" },
        { name: "twitter:title", content: title },
        { name: "twitter:description", content: description },
        { name: "twitter:image", content: image },
      ],
    };
  },
  notFoundComponent: () => (
    <SharedLayout>
      <EmptyStateCard
        className="mt-6"
        icon={<Link2Off />}
        title="This link doesn't work anymore"
        description="The post was deleted, or its owner turned off the link."
      />
    </SharedLayout>
  ),
  component: SharedPostPage,
});

function SharedPostPage() {
  const { post } = Route.useLoaderData();
  return (
    <SharedLayout>
      <Post post={post} />
      <section className="mt-12 border-t pt-8 text-center">
        <img src="/favicon.svg" alt="" className="mx-auto mb-3 h-10 w-10" />
        <p className="font-medium">{post.user.username} shared this with you on Nagi</p>
        <p className="text-muted-foreground mx-auto mt-1 max-w-xs text-sm">
          A simple place to share photos with close friends.
        </p>
        <Button asChild className="mt-5">
          <Link to="/register">Create an account</Link>
        </Button>
      </section>
    </SharedLayout>
  );
}

function SharedLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="mx-auto max-w-lg px-4 pb-12">
      <header className="flex h-14 items-center justify-between">
        <Link to="/" className="flex items-center gap-2 font-semibold tracking-tight">
          <img src="/favicon.svg" alt="" className="h-7 w-7" />
          Nagi
        </Link>
        <Link to="/login" className="text-primary text-sm font-medium">
          Sign in
        </Link>
      </header>
      {children}
    </div>
  );
}
