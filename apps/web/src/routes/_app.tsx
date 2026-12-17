import { Link, Outlet, createFileRoute, redirect } from "@tanstack/react-router";
import { Bell, CircleUser, House, Search, SquarePlus } from "lucide-react";
import type { ReactNode } from "react";

import { mediaUrl } from "#/lib/media";
import { getViewer } from "#/lib/nagi.functions";
import { cn } from "#/lib/utils";

export const Route = createFileRoute("/_app")({
  beforeLoad: async () => {
    const viewer = await getViewer();
    if (!viewer) throw redirect({ to: "/login" });
    return { viewer };
  },
  component: AppLayout,
});

function AppLayout() {
  const { viewer } = Route.useRouteContext();

  return (
    <div className="flex min-h-dvh flex-col">
      <main className="flex-1">
        <div className="mx-auto max-w-lg px-4 pb-12">
          <Outlet />
        </div>
      </main>

      <nav className="bg-background sticky bottom-0 border-t">
        <div className="mx-auto flex h-16 max-w-lg items-center justify-around">
          <NavLink to="/home" label="Feed" icon={<House />} />
          <NavLink to="/search" label="Search" icon={<Search />} />
          <NavLink to="/create" label="Create" icon={<SquarePlus />} />
          <NavLink
            to="/activity"
            label="Activity"
            icon={
              <span className="relative">
                <Bell />
                {viewer.badgeCount > 0 && (
                  <span className="absolute -top-0.5 -right-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-red-500 px-1 text-xs font-medium text-white">
                    {viewer.badgeCount > 99 ? "99+" : viewer.badgeCount}
                  </span>
                )}
              </span>
            }
          />
          <NavLink
            to="/profile"
            label="Profile"
            icon={
              viewer.image ? (
                <img
                  src={mediaUrl(viewer.image)}
                  alt="Profile"
                  className="h-6 w-6 rounded-full object-cover group-data-[status=active]:ring-2 group-data-[status=active]:ring-primary"
                />
              ) : (
                <CircleUser />
              )
            }
          />
        </div>
      </nav>
    </div>
  );
}

function NavLink({
  to,
  label,
  icon,
}: {
  to: "/home" | "/search" | "/create" | "/activity" | "/profile";
  label: string;
  icon: ReactNode;
}) {
  return (
    <Link
      to={to}
      activeOptions={{ exact: true }}
      className={cn(
        "group text-muted-foreground flex flex-1 flex-col items-center gap-1",
        "data-[status=active]:text-primary [&_svg]:h-6 [&_svg]:w-6 [&_svg]:shrink-0",
      )}
    >
      {icon}
      <span className="text-xs">{label}</span>
    </Link>
  );
}
