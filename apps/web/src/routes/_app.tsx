import { Link, Outlet, createFileRoute, redirect, useRouterState } from "@tanstack/react-router";
import { Bell, CircleUser, House, Search, Settings, SquarePlus } from "lucide-react";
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

type PrimaryRoute = "/home" | "/search" | "/create" | "/profile";

function AppLayout() {
  const { viewer } = Route.useRouteContext();
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const showTopActions = pathname !== "/search" && pathname !== "/create";

  const profileIcon = viewer.image ? (
    <img
      src={mediaUrl(viewer.image)}
      alt="Profile"
      className="h-6 w-6 rounded-full object-cover group-data-[status=active]:ring-2 group-data-[status=active]:ring-primary"
    />
  ) : (
    <CircleUser />
  );

  const navItems: { to: PrimaryRoute; label: string; icon: ReactNode }[] = [
    { to: "/home", label: "Feed", icon: <House /> },
    { to: "/search", label: "Search", icon: <Search /> },
    { to: "/create", label: "Create", icon: <SquarePlus /> },
    { to: "/profile", label: "Profile", icon: profileIcon },
  ];

  return (
    <div className="flex min-h-dvh flex-col md:flex-row">
      {/* Desktop / Tablet Sidebar */}
      <aside className="bg-background sticky top-0 hidden h-dvh w-56 shrink-0 flex-col border-r px-3 py-4 md:flex">
        <Link to="/home" className="mb-6 flex items-center gap-2.5 px-3 py-1">
          <img src="/favicon.svg" alt="Nagi logo" className="h-8 w-8" />
          <span className="text-lg font-semibold tracking-tight">Nagi</span>
        </Link>

        <nav className="flex flex-1 flex-col gap-1" aria-label="Primary navigation">
          {navItems.map((item) => (
            <SidebarLink key={item.to} to={item.to} label={item.label} icon={item.icon} />
          ))}
        </nav>
      </aside>

      {/* Main Column */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header
          role="presentation"
          onClick={(e) => {
            if ((e.target as HTMLElement).closest("button, a")) return;
            window.scrollTo({ top: 0, behavior: "smooth" });
          }}
          className="bg-background/95 sticky top-0 z-30 border-b backdrop-blur supports-[backdrop-filter]:bg-background/80"
        >
          <div className="mx-auto flex h-14 max-w-lg items-center justify-between px-4 md:max-w-none md:px-6">
            <Link to="/home" className="flex items-center gap-2 md:invisible">
              <img src="/favicon.svg" alt="Nagi logo" className="h-7 w-7" />
              <span className="font-semibold">Nagi</span>
            </Link>

            {showTopActions && (
              <div className="flex items-center gap-1">
                <TopActionLink
                  to="/activity"
                  label="Activity"
                  icon={
                    <span className="relative inline-flex">
                      <Bell />
                      {viewer.badgeCount > 0 && (
                        <span className="absolute -top-1 -right-1.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-red-500 px-1 text-[10px] font-semibold text-white">
                          {viewer.badgeCount > 99 ? "99+" : viewer.badgeCount}
                        </span>
                      )}
                    </span>
                  }
                />
                <TopActionLink to="/settings" label="Settings" icon={<Settings />} />
              </div>
            )}
          </div>
        </header>

        <main className="flex-1">
          <div className="mx-auto max-w-lg px-4 pb-12">
            <Outlet />
          </div>
        </main>

        {/* Mobile Bottom Tab Bar */}
        <nav
          className="bg-background sticky bottom-0 z-30 border-t md:hidden"
          aria-label="Primary navigation"
        >
          <div className="mx-auto flex h-16 max-w-lg items-center justify-around">
            {navItems.map((item) => (
              <BottomNavLink key={item.to} to={item.to} label={item.label} icon={item.icon} />
            ))}
          </div>
        </nav>
      </div>
    </div>
  );
}

function SidebarLink({ to, label, icon }: { to: PrimaryRoute; label: string; icon: ReactNode }) {
  return (
    <Link
      to={to}
      activeOptions={{ exact: to !== "/profile" }}
      className={cn(
        "group text-muted-foreground hover:bg-accent hover:text-foreground flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors",
        "data-[status=active]:bg-accent data-[status=active]:text-primary [&_svg]:h-5 [&_svg]:w-5 [&_svg]:shrink-0",
      )}
    >
      {icon}
      <span>{label}</span>
    </Link>
  );
}

function BottomNavLink({ to, label, icon }: { to: PrimaryRoute; label: string; icon: ReactNode }) {
  return (
    <Link
      to={to}
      activeOptions={{ exact: to !== "/profile" }}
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

function TopActionLink({
  to,
  label,
  icon,
}: {
  to: "/activity" | "/settings";
  label: string;
  icon: ReactNode;
}) {
  return (
    <Link
      to={to}
      activeOptions={{ exact: true }}
      aria-label={label}
      title={label}
      className={cn(
        "text-muted-foreground hover:bg-accent hover:text-foreground inline-flex h-9 w-9 items-center justify-center rounded-lg transition-colors",
        "data-[status=active]:bg-accent data-[status=active]:text-primary [&_svg]:h-5 [&_svg]:w-5",
      )}
    >
      {icon}
    </Link>
  );
}
