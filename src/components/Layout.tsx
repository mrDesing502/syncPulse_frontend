import { Link, Outlet } from "react-router";
import { HealthIndicator } from "./HealthIndicator";

export function Layout() {
  return (
    <div className="flex min-h-dvh flex-col">
      <header className="border-line flex flex-wrap items-center justify-between gap-x-6 gap-y-2 border-b px-4 py-3 sm:px-6">
        <Link to="/" className="text-lg font-semibold tracking-tight">
          SyncPulse
        </Link>
        <HealthIndicator />
      </header>
      <main className="mx-auto w-full max-w-4xl flex-1 px-4 py-8 sm:px-6">
        <Outlet />
      </main>
    </div>
  );
}
