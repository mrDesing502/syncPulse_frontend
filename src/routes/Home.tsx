import { ArrowRight, Gauge, RefreshCcw, ScanLine, ShieldCheck, WifiOff } from "lucide-react";
import { Link } from "react-router";
import { buttonClasses } from "../components/ui/Button";
import { cardClasses } from "../components/ui/Card";
import { cn } from "../components/ui/cn";

const doors = [
  {
    to: "/puerta",
    title: "Puerta",
    text: "Valida entradas en el acceso, incluso sin conexión, y sincroniza al volver la red.",
    cta: "Abrir escáner",
    icon: ScanLine,
  },
  {
    to: "/supervisor",
    title: "Supervisor",
    text: "Sigue el aforo en vivo por puerta y resuelve los conflictos de acceso.",
    cta: "Abrir panel",
    icon: ShieldCheck,
  },
] as const;

const benefits = [
  {
    icon: WifiOff,
    title: "Funciona sin red",
    text: "Valida con el manifiesto local y guarda cada escaneo en el dispositivo.",
  },
  {
    icon: RefreshCcw,
    title: "Sync idempotente",
    text: "Los lotes se reenvían sin duplicar: el servidor decide cada conflicto.",
  },
  {
    icon: Gauge,
    title: "Aforo en vivo",
    text: "Ingresos por minuto, estado por puerta y alertas al instante.",
  },
] as const;

export function Home() {
  return (
    <div className="grid gap-8">
      <section className="max-w-2xl">
        <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">
          Control de acceso que no se cae con la red
        </h1>
        <p className="text-ink-dim mt-3 text-base sm:text-lg">
          Elige tu rol: la puerta escanea entradas y el supervisor vigila el evento en directo.
        </p>
      </section>

      <ul className="grid gap-4 md:grid-cols-2">
        {doors.map(({ to, title, text, cta, icon: Icon }) => (
          <li key={to}>
            <Link
              to={to}
              className={cn(
                cardClasses,
                "hover:border-accent group flex h-full cursor-pointer flex-col gap-4 p-5 transition-colors duration-200 sm:p-6",
              )}
            >
              <span
                aria-hidden="true"
                className="bg-accent/10 text-accent grid size-14 place-items-center rounded-xl"
              >
                <Icon className="size-8" />
              </span>
              <span className="grid gap-1">
                <span className="text-xl font-semibold">{title}</span>
                <span className="text-ink-dim text-sm">{text}</span>
              </span>
              <span className={cn(buttonClasses("primary", "lg"), "mt-auto w-full sm:w-fit")}>
                {cta}
                <ArrowRight aria-hidden="true" />
              </span>
            </Link>
          </li>
        ))}
      </ul>

      <ul className="grid gap-3 sm:grid-cols-3">
        {benefits.map(({ icon: Icon, title, text }) => (
          <li key={title} className="border-line bg-panel/60 flex gap-3 rounded-lg border p-4">
            <Icon aria-hidden="true" className="text-accent mt-0.5 size-5 shrink-0" />
            <div>
              <h2 className="text-sm font-semibold">{title}</h2>
              <p className="text-ink-dim mt-1 text-sm">{text}</p>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
