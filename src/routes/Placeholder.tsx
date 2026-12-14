export function Placeholder({ title, phase }: { title: string; phase: string }) {
  return (
    <>
      <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
      <p className="text-ink-dim mt-2 font-mono text-sm">Pendiente: {phase}</p>
    </>
  );
}
