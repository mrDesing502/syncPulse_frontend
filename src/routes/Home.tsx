import { Link } from "react-router";

const doors = [
  {
    to: "/puerta",
    title: "Puerta",
    text: "Valida entradas en el acceso, incluso sin conexión, y sincroniza al volver la red.",
  },
  {
    to: "/supervisor",
    title: "Supervisor",
    text: "Sigue el aforo en vivo por puerta y resuelve los conflictos de acceso.",
  },
] as const;

export function Home() {
  return (
    <>
      <h1 className="text-2xl font-semibold tracking-tight">Elige tu rol</h1>
      <p className="text-ink-dim mt-2">
        Control de acceso a eventos que sigue funcionando sin red.
      </p>
      <ul className="mt-8 grid gap-4 sm:grid-cols-2">
        {doors.map((d) => (
          <li key={d.to}>
            <Link
              to={d.to}
              className="border-line bg-panel hover:border-status-ok block h-full rounded-md border p-5 transition-colors"
            >
              <h2 className="text-lg font-medium">{d.title}</h2>
              <p className="text-ink-dim mt-2 text-sm">{d.text}</p>
            </Link>
          </li>
        ))}
      </ul>
    </>
  );
}
