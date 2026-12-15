import { Activity, House, ScanLine, ShieldCheck, type LucideIcon } from "lucide-react";
import { Link, NavLink, Outlet } from "react-router";
import { HealthIndicator } from "./HealthIndicator";
import { cn } from "./ui/cn";

const NAV: { to: string; label: string; icon: LucideIcon; end?: boolean }[] = [
  { to: "/", label: "Inicio", icon: House, end: true },
  { to: "/puerta", label: "Puerta", icon: ScanLine },
  { to: "/supervisor", label: "Supervisor", icon: ShieldCheck },
];

function Logo() {
  return (
    <Link
      to="/"
      aria-label="SyncPulse, ir al inicio"
      className="flex min-h-11 cursor-pointer items-center gap-2.5 rounded-lg"
    >
      <span
        aria-hidden="true"
        className="bg-accent text-surface grid size-9 place-items-center rounded-lg"
      >
        <Activity className="size-5" />
      </span>
      <span className="text-lg font-semibold tracking-tight">SyncPulse</span>
    </Link>
  );
}

/**
 * App shell. Un solo `header` con logo, navegación y salud de la API: barra superior +
 * navegación inferior en móvil, barra lateral fija desde `lg`.
 */
export function Layout() {
  return (
    <div className="min-h-dvh lg:pl-64">
      <header className="border-line bg-panel sticky top-0 z-30 flex items-center justify-between gap-3 border-b px-4 py-2 lg:fixed lg:inset-y-0 lg:left-0 lg:w-64 lg:flex-col lg:items-stretch lg:justify-start lg:gap-6 lg:border-r lg:border-b-0 lg:p-4">
        <Logo />
        <nav
          aria-label="Principal"
          className="border-line bg-panel fixed inset-x-0 bottom-0 z-30 grid grid-cols-3 border-t pb-[env(safe-area-inset-bottom)] lg:static lg:flex lg:flex-1 lg:flex-col lg:gap-1 lg:border-t-0 lg:pb-0"
        >
          {NAV.map(({ to, label, icon: Icon, end }) => (
            <NavLink
              key={to}
              to={to}
              end={end ?? false}
              className={({ isActive }) =>
                cn(
                  "flex min-h-16 cursor-pointer flex-col items-center justify-center gap-1 text-xs font-medium transition-colors duration-150 lg:min-h-11 lg:flex-row lg:justify-start lg:gap-3 lg:rounded-lg lg:px-3 lg:text-sm",
                  isActive
                    ? "text-accent lg:bg-accent/10"
                    : "text-ink-dim hover:text-ink lg:hover:bg-panel-2",
                )
              }
            >
              <Icon aria-hidden="true" className="size-5" />
              {label}
            </NavLink>
          ))}
        </nav>
        <HealthIndicator />
      </header>
      <main className="mx-auto w-full max-w-6xl px-4 pt-6 pb-28 sm:px-6 lg:px-8 lg:pb-10">
        <Outlet />
      </main>
    </div>
  );
}
