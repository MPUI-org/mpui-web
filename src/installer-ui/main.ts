/**
 * MPUI standalone installer UI — one self-contained HTML page (built from this
 * TypeScript by scripts/build-installer-ui.mjs) that works in three roles:
 *
 *  1. Installer GUI  — the generated MPUI executable serves this page on
 *     localhost with a `state.json` next to it; the page detects the state
 *     document and renders live install progress.
 *  2. Website app    — hosted statically, it shows a mini app picker and
 *     generates Ninite-style installer executables client-side
 *     (`?apps=firefox,vlc&name=My%20Apps` pre-selects).
 *  3. PHP-built page — api/page.php injects `window.MPUI_PAYLOAD` server-side
 *     for shareable links (the same page, built on the go).
 */

import { encodeBundledPayload } from "../lib/bundled";

// ---- shared ----------------------------------------------------------------

type PlatformId = "windows" | "macos" | "linux";

interface CatalogEntry {
  id: string;
  name: string;
  vendor?: string;
  description: string;
  categories: string[];
  platforms: PlatformId[];
  versions?: Partial<Record<PlatformId, string>>;
}

interface InstallState {
  title: string;
  phase: "installing" | "done";
  apps: {
    id: string;
    name: string;
    phase: string;
    message?: string;
  }[];
  overallPercent: number;
  message: string;
  ok: boolean;
}

interface Payload {
  name?: string;
  apps?: { id: string; version?: string }[];
  catalogUrl?: string;
  templateUrl?: string;
}

declare global {
  interface Window {
    MPUI_PAYLOAD?: Payload;
  }
}

const DEFAULT_CATALOG =
  "https://raw.githubusercontent.com/MPUI-org/mpui-catalog/main";

function catalogUrl(): string {
  return (
    window.MPUI_PAYLOAD?.catalogUrl ??
    new URLSearchParams(location.search).get("catalog") ??
    DEFAULT_CATALOG
  ).replace(/\/+$/, "");
}

function templateUrl(): string {
  return (
    window.MPUI_PAYLOAD?.templateUrl ??
    new URLSearchParams(location.search).get("template") ??
    "./api/template.php"
  );
}

function escapeHtml(value: string): string {
  return value.replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ] as string,
  );
}

const app = document.getElementById("app") as HTMLElement;

function renderHead(title: string, subtitle: string): string {
  return `<div class="head"><h1>${escapeHtml(title)}</h1><p>${escapeHtml(subtitle)}</p></div>`;
}

// ---- install mode (installer GUI) ------------------------------------------

const ICONS: Record<string, [string, string]> = {
  done: ["✓", "ok"],
  failed: ["✗", "err"],
  skipped: ["–", "wait"],
  installing: ["●", "run"],
  downloading: ["●", "run"],
  resolving: ["○", "wait"],
  waiting: ["○", "wait"],
};

function renderInstallState(state: InstallState): void {
  app.innerHTML = `
    ${renderHead(state.title, state.phase === "done" ? (state.ok ? "All apps installed successfully." : "Finished with errors - see the list below.") : "Installing... this window can be closed once the run finishes.")}
    <div class="wrap">${installStateHtml(state)}</div>`;
}

function installStateHtml(state: InstallState): string {
  const rows = state.apps
    .map((a) => {
      const [icon, cls] = ICONS[a.phase] ?? ["○", "wait"];
      return `<div class="app"><span class="icon ${cls}">${icon}</span><span>${escapeHtml(a.name)}</span><span class="msg">${escapeHtml(a.message ?? "")}</span></div>`;
    })
    .join("");

  return `
      <div class="card">
        ${rows}
        <div class="bar"><i style="width:${state.overallPercent}%"></i></div>
        <div class="status">${escapeHtml(state.message)} (${state.overallPercent}%)</div>
      </div>`;
}

async function runInstallMode(): Promise<void> {
  const tick = async () => {
    try {
      const response = await fetch(`state.json?_=${Date.now()}`);
      if (response.ok) {
        const state = (await response.json()) as InstallState;
        if (state && Array.isArray(state.apps)) renderInstallState(state);
      }
    } catch {
      // engine not ready yet
    }
    setTimeout(tick, 300);
  };
  await tick();
}

async function probeState(): Promise<boolean> {
  try {
    const response = await fetch(`state.json?_=${Date.now()}`);
    if (!response.ok) return false;
    const state = (await response.json()) as InstallState;
    return Boolean(state && Array.isArray(state.apps));
  } catch {
    return false;
  }
}

interface AppApiInfo {
  app: string;
  version: string;
  offline?: boolean;
  catalogSource?: string;
  cache?: {
    count: number;
    bytes: number;
    entries?: { id: string; version?: string }[];
  };
}

/** Detect the local MPUI app (mpui ui / desktop) behind this page. */
async function probeAppApi(): Promise<AppApiInfo | null> {
  try {
    const response = await fetch(`/api/app?_=${Date.now()}`);
    if (!response.ok) return null;
    const info = (await response.json()) as AppApiInfo;
    return info && info.app === "mpui" ? info : null;
  } catch {
    return null;
  }
}

async function pollJobStatus(render: (state: InstallState) => void): Promise<InstallState> {
  for (;;) {
    await new Promise((resolve) => setTimeout(resolve, 500));
    try {
      const response = await fetch(`/api/status?_=${Date.now()}`);
      if (response.ok) {
        const state = (await response.json()) as InstallState;
        if (state && Array.isArray(state.apps)) {
          render(state);
          if (state.phase === "done") return state;
        }
      }
    } catch {
      // keep polling
    }
  }
}

// ---- web mode (website application) ----------------------------------------

function slug(value: string): string {
  return (
    value
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "") || "apps"
  );
}

async function fetchIndex(): Promise<CatalogEntry[]> {
  const response = await fetch(`${catalogUrl()}/index.json`);
  if (!response.ok) throw new Error(`Catalog unavailable (${response.status})`);
  const data = (await response.json()) as { apps: CatalogEntry[] };
  return data.apps ?? [];
}

function downloadBlob(blob: Blob, fileName: string): void {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = fileName;
  anchor.click();
  URL.revokeObjectURL(url);
}

async function buildInstaller(
  ids: string[],
  name: string,
  cache: boolean,
): Promise<Blob> {
  const manifests: Record<string, string> = {};
  for (const id of ids) {
    const response = await fetch(`${catalogUrl()}/apps/${id}.yaml`);
    if (!response.ok) throw new Error(`Manifest for "${id}" unavailable`);
    manifests[id] = await response.text();
  }

  const templateResponse = await fetch(templateUrl());
  if (!templateResponse.ok) {
    throw new Error(
      `Installer template unavailable (${templateResponse.status}) - upload mpui-win-x64.exe to api/private/ (see README)`,
    );
  }
  const template = await templateResponse.arrayBuffer();

  const trailer = encodeBundledPayload({
    schemaVersion: 1,
    kind: "mpui-bundle-trailer",
    name,
    createdAt: new Date().toISOString(),
    apps: ids.map((id) => ({ id })),
    cache,
    manifests,
  });
  return new Blob([template, trailer], {
    type: "application/vnd.microsoft.portable-executable",
  });
}

function shareUrl(ids: string[], name: string): string {
  const url = new URL(location.href);
  url.search = "";
  url.searchParams.set("apps", ids.join(","));
  url.searchParams.set("name", name);
  return url.toString();
}

function detectTarget(): { platform: string; arch: string } {
  const ua = navigator.userAgent;
  const platform = /Windows/i.test(ua)
    ? "windows"
    : /Macintosh|Mac OS X/i.test(ua)
      ? "macos"
      : "linux";
  const arch = /arm|aarch64/i.test(ua) ? "arm64" : "x64";
  return { platform, arch };
}

/** Download the base MPUI app (picker + caching + offline installs). */
async function downloadBaseVersion(): Promise<void> {
  const { platform, arch } = detectTarget();
  const fileName = `mpui-${platform}-${arch}${platform === "windows" ? ".exe" : ""}`;
  if (platform === "windows") {
    try {
      const response = await fetch(templateUrl());
      if (response.ok) {
        downloadBlob(await response.blob(), fileName);
        return;
      }
    } catch {
      // fall through to releases
    }
  }
  location.href = `https://github.com/MPUI-org/mpui/releases/latest/download/${fileName}`;
}

async function runWebMode(): Promise<void> {
  const params = new URLSearchParams(location.search);
  const preselected =
    window.MPUI_PAYLOAD?.apps?.map((a) => a.id) ??
    (params.get("apps") ?? "").split(",").filter(Boolean);
  const name = window.MPUI_PAYLOAD?.name ?? params.get("name") ?? "MPUI Apps";

  let entries: CatalogEntry[];
  try {
    entries = await fetchIndex();
  } catch (error) {
    app.innerHTML = `${renderHead("MPUI", "Multi Platform Universal Installer")}
      <div class="wrap"><div class="card"><div class="note note--err">${escapeHtml((error as Error).message)}</div></div></div>`;
    return;
  }

  const selected = new Set(preselected);
  let message = "";
  let jobRunning = false;
  let cacheInstallers = true;
  let appApi = await probeAppApi();

  const render = () => {
    const cachedIds = new Set(
      (appApi?.cache?.entries ?? []).map((e) => e.id),
    );
    const rows = entries
      .map((entry) => {
        const checked = selected.has(entry.id) ? "checked" : "";
        const cachedMark = cachedIds.has(entry.id)
          ? ' <span class="ok">✓ cached</span>'
          : "";
        return `<label class="app"><input type="checkbox" data-id="${escapeHtml(entry.id)}" ${checked}>
          <span><span class="title">${escapeHtml(entry.name)}</span>${cachedMark}
          ${entry.vendor ? `<span class="vendor"> — ${escapeHtml(entry.vendor)}</span>` : ""}
          <div class="desc">${escapeHtml(entry.description)}</div></span></label>`;
      })
      .join("");

    const ids = [...selected];
    app.innerHTML = `
      ${renderHead("MPUI", appApi ? "This is your MPUI app: install now or cache installers for offline use." : "Pick your apps - get one installer for all of them.")}
      <div class="wrap">
        <div class="card">
          ${rows || '<div class="desc">Catalog is empty.</div>'}
        </div>
        <div class="card">
          <label class="app"><input type="checkbox" id="keep-cache" ${cacheInstallers ? "checked" : ""}>
            <span><span class="title">Cache installers on the PC</span>
            <div class="desc">Keeps the downloaded installers for fast offline re-installs.</div></span></label>
        </div>
        <div class="card">
          <div class="title">${ids.length} app${ids.length === 1 ? "" : "s"} selected</div>
          <div class="actions">
            ${appApi ? `
            <button class="btn btn--primary" id="do-install" ${ids.length ? "" : "disabled"}>Install on this PC</button>
            <button class="btn" id="do-cache" ${ids.length && cacheInstallers ? "" : "disabled"}>Cache only</button>` : `
            <button class="btn btn--primary" id="get-exe" ${ids.length ? "" : "disabled"}>Download installer (.exe)</button>
            <button class="btn" id="get-app">Download MPUI app</button>`}
            <button class="btn" id="copy-link" ${ids.length ? "" : "disabled"}>Copy share link</button>
            ${appApi ? "" : '<a class="btn" href="./">Full app picker</a>'}
          </div>
          <div id="msg">${message}</div>
          <div id="job"></div>
        </div>
      </div>`;

    for (const box of app.querySelectorAll<HTMLInputElement>("input[type=checkbox]")) {
      box.addEventListener("change", () => {
        if (box.id === "keep-cache") {
          cacheInstallers = box.checked;
          const cacheBtn = app.querySelector<HTMLButtonElement>("#do-cache");
          if (cacheBtn && !jobRunning) {
            cacheBtn.disabled = !cacheInstallers || selected.size === 0;
          }
          return;
        }
        if (jobRunning) return;
        const id = box.dataset.id ?? "";
        if (box.checked) selected.add(id);
        else selected.delete(id);
        render();
      });
    }

    const startJob = async (kind: "install" | "download") => {
      if (jobRunning || ids.length === 0) return;
      jobRunning = true;
      const jobDiv = app.querySelector<HTMLDivElement>("#job");
      try {
        const response = await fetch(`/api/${kind}`, {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ ids, cache: cacheInstallers }),
        });
        if (!response.ok) throw new Error(await response.text());
        await pollJobStatus((state) => {
          if (jobDiv) jobDiv.innerHTML = installStateHtml(state);
        });
        appApi = await probeAppApi();
        render();
      } catch (error) {
        if (jobDiv) {
          jobDiv.innerHTML = `<div class="note note--err">${escapeHtml((error as Error).message)}</div>`;
        }
      }
      jobRunning = false;
    };

    app.querySelector("#do-install")?.addEventListener("click", () => startJob("install"));
    app.querySelector("#do-cache")?.addEventListener("click", () => startJob("download"));
    app.querySelector("#get-app")?.addEventListener("click", () => void downloadBaseVersion());

    app.querySelector("#get-exe")?.addEventListener("click", async () => {
      const button = app.querySelector<HTMLButtonElement>("#get-exe");
      if (button) button.disabled = true;
      message = '<div class="note">Building your installer...</div>';
      render();
      try {
        const blob = await buildInstaller(ids, name, cacheInstallers);
        downloadBlob(blob, `MPUI-${slug(name)}.exe`);
        message = `<div class="note note--ok">✓ MPUI-${escapeHtml(slug(name))}.exe downloaded - run it on any Windows PC.</div>`;
      } catch (error) {
        message = `<div class="note note--err">${escapeHtml((error as Error).message)}</div>`;
      }
      render();
    });

    app.querySelector("#copy-link")?.addEventListener("click", async () => {
      try {
        await navigator.clipboard.writeText(shareUrl(ids, name));
        message = '<div class="note note--ok">✓ share link copied</div>';
      } catch {
        message = `<div class="note">${escapeHtml(shareUrl(ids, name))}</div>`;
      }
      render();
    });
  };

  render();
}

// ---- boot ------------------------------------------------------------------

(async () => {
  if (await probeState()) {
    await runInstallMode();
  } else {
    await runWebMode();
  }
})();
