import { Link, createFileRoute, redirect } from "@tanstack/react-router";

import { Logo } from "#/components/logo";
import { seo } from "#/lib/seo";
import { Button } from "#/components/ui/button";
import { getViewer } from "#/lib/nagi.functions";

export const Route = createFileRoute("/")({
  beforeLoad: async () => {
    if (await getViewer()) throw redirect({ to: "/home" });
  },
  head: () => ({
    meta: seo(
      "Nagi - Back-to-basics social media platform",
      "A simple social media platform for sharing photos with close friends.",
      "summary_large_image",
    ),
  }),
  component: Landing,
});

function Landing() {
  return (
    <div className="flex min-h-dvh flex-col items-center justify-center px-4 py-8">
      <div className="w-full max-w-md text-center">
        <div className="mb-8">
          <Logo size="lg" />
          <h1 className="mb-3 text-4xl font-bold tracking-tight">Nagi</h1>
          <p className="text-muted-foreground text-lg">Back-to-basics social media platform</p>
        </div>
        <div className="flex flex-col gap-3">
          <Button asChild size="lg" className="w-full">
            <Link to="/register">Create account</Link>
          </Button>
          <Button asChild size="lg" variant="outline" className="w-full">
            <Link to="/login">Sign in</Link>
          </Button>
        </div>
      </div>
    </div>
  );
}
