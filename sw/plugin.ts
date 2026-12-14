import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import type { Plugin } from "vite";

const TEMPLATE = new URL("./sw.template.js", import.meta.url);

/** Archivos de `public/` que también se precachean. */
const PUBLIC_FILES = ["/manifest.webmanifest", "/icon.svg"];

/** Rellena la plantilla del Service Worker con la versión y la lista de precache. */
export function renderServiceWorker(template: string, urls: string[], version: string): string {
  return template
    .replace("const VERSION = __VERSION__;", `const VERSION = ${JSON.stringify(version)};`)
    .replace("const PRECACHE = __PRECACHE__;", `const PRECACHE = ${JSON.stringify(urls)};`);
}

/**
 * Emite `/sw.js` en el build con todos los archivos del bundle (sin mapas) + los de `public/`.
 * La versión es el hash del contenido, así cada build nuevo reemplaza la caché anterior.
 */
export function serviceWorker(): Plugin {
  return {
    name: "syncpulse-sw",
    apply: "build",
    // Después del plugin de HTML de Vite, para que index.html ya esté en el bundle.
    enforce: "post",
    generateBundle(_options, bundle) {
      const hash = createHash("sha256");
      const urls = [...PUBLIC_FILES];
      for (const [fileName, item] of Object.entries(bundle).sort(([a], [b]) =>
        a.localeCompare(b),
      )) {
        if (fileName.endsWith(".map")) continue;
        urls.push(`/${fileName}`);
        hash.update(fileName);
        hash.update(item.type === "chunk" ? item.code : item.source);
      }
      // Sin index.html no hay arranque sin red: si faltara, se añade igual.
      if (!urls.includes("/index.html")) urls.push("/index.html");
      const source = renderServiceWorker(
        readFileSync(TEMPLATE, "utf8"),
        urls,
        hash.digest("hex").slice(0, 16),
      );
      this.emitFile({ type: "asset", fileName: "sw.js", source });
    },
  };
}
