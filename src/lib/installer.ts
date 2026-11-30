import { catalog } from "../catalog";
import { encodeBundledPayload } from "./bundled";

/**
 * Ninite-style installer generation:
 *  1. fetch the manifests of the selected apps (they are embedded so the
 *     generated installer works fully offline)
 *  2. fetch the MPUI template executable (same-origin: api/template.php or a
 *     static file; the browser caches it across selections)
 *  3. append the bundle trailer and hand the result to the user
 */

export const TEMPLATE_URL =
  import.meta.env.VITE_TEMPLATE_URL ?? "./api/template.php";

export const INSTALLER_NAME = "MPUI Apps";

export function installerFileName(): string {
  const slug = INSTALLER_NAME.toLowerCase().replace(/[^a-z0-9]+/g, "-");
  return `MPUI-${slug}.exe`;
}

export async function buildInstallerBlob(options: {
  ids: string[];
  name?: string;
  onProgress?: (message: string) => void;
}): Promise<Blob> {
  const name = options.name ?? INSTALLER_NAME;
  const manifests: Record<string, string> = {};

  for (const id of options.ids) {
    options.onProgress?.(`Fetching manifest for ${id}…`);
    const response = await fetch(`${catalog.baseUrl}/apps/${id}.yaml`);
    if (!response.ok) {
      throw new Error(`Manifest for "${id}" is unavailable (${response.status})`);
    }
    manifests[id] = await response.text();
  }

  options.onProgress?.("Downloading the MPUI engine (one-time, browser-cached)…");
  const templateResponse = await fetch(TEMPLATE_URL);
  if (!templateResponse.ok) {
    throw new Error(
      `Installer template unavailable (${templateResponse.status}) — see the mpui-web README ("Installer template")`,
    );
  }
  const template = await templateResponse.arrayBuffer();

  options.onProgress?.("Building your installer…");
  const trailer = encodeBundledPayload({
    schemaVersion: 1,
    kind: "mpui-bundle-trailer",
    name,
    createdAt: new Date().toISOString(),
    apps: options.ids.map((id) => ({ id })),
    manifests,
  });

  return new Blob([template, trailer], {
    type: "application/vnd.microsoft.portable-executable",
  });
}

export function downloadBlob(blob: Blob, fileName: string): void {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = fileName;
  anchor.click();
  URL.revokeObjectURL(url);
}
