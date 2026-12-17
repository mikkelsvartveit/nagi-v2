import { createFileRoute, notFound } from "@tanstack/react-router";

import { EmptyStateCard } from "#/components/empty-state-card";
import { Post } from "#/components/post";
import { getPost } from "#/lib/nagi.functions";

export const Route = createFileRoute("/_app/post/$id")({
  loader: async ({ params }) => {
    const post = await getPost({ data: { id: params.id } });
    if (!post) throw notFound();
    return post;
  },
  notFoundComponent: () => (
    <EmptyStateCard
      className="mt-6"
      title="Post not found"
      description="It may have been deleted, or the account is private"
    />
  ),
  component: PostPage,
});

function PostPage() {
  const post = Route.useLoaderData();
  const { viewer } = Route.useRouteContext();
  return <Post key={post.id} post={post} viewerId={viewer.id} />;
}
