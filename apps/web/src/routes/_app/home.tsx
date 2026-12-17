import { createFileRoute } from "@tanstack/react-router";

import { EmptyStateCard } from "#/components/empty-state-card";
import { Post } from "#/components/post";
import { getFeed } from "#/lib/nagi.functions";

export const Route = createFileRoute("/_app/home")({
  loader: () => getFeed(),
  head: () => ({ meta: [{ title: "Nagi" }] }),
  component: Home,
});

function Home() {
  const posts = Route.useLoaderData();
  const { viewer } = Route.useRouteContext();

  if (posts.length === 0) {
    return (
      <EmptyStateCard
        className="mt-6"
        title="Your feed is empty"
        description="Start following people to see their posts here"
      />
    );
  }

  return (
    <div className="space-y-8">
      {posts.map((post) => (
        <Post key={post.id} post={post} viewerId={viewer.id} />
      ))}
    </div>
  );
}
