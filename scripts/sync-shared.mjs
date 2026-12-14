// Copia el contrato compartido del backend a src/shared/. Uso: npm run sync:shared
import { execFileSync } from "node:child_process";
import { mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const backend = resolve(root, process.env.SYNCPULSE_BACKEND ?? "../syncpulse");
const from = join(backend, "packages/shared/src");
const to = join(root, "src/shared");
const HEADER = "// GENERADO por npm run sync:shared desde syncpulse_backend — no editar.\n";

const files = readdirSync(from).filter((f) => f.endsWith(".ts"));
if (files.length === 0) throw new Error(`No hay archivos .ts en ${from}`);

const commit = execFileSync("git", ["-C", backend, "rev-parse", "--short", "HEAD"], {
  encoding: "utf8",
}).trim();

rmSync(to, { recursive: true, force: true });
mkdirSync(to, { recursive: true });
for (const f of files) {
  writeFileSync(join(to, f), HEADER + readFileSync(join(from, f), "utf8"));
}
writeFileSync(join(to, "VERSION"), `${commit}\n`);
console.log(`src/shared sincronizado: ${String(files.length)} archivos, backend @ ${commit}`);
