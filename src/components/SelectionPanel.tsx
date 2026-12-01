import { useState } from "react";
import type { PlatformId } from "../lib/types";
import {
  bootstrapFileName,
  bootstrapScript,
  bundleFileName,
  cliCommand,
  downloadTextFile,
} from "../bundle";
import {
  buildInstallerBlob,
  downloadBlob,
  installerFileName,
} from "../lib/installer";
import { platformLabels } from "../platform";

interface SelectionPanelProps {
  selectedIds: string[];
  platform: PlatformId;
  onDownloadBundle: () => void;
}

async function copyToClipboard(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}

type BuildState =
  | { phase: "idle" }
  | { phase: "building"; message: string }
  | { phase: "done" }
  | { phase: "error"; message: string };

export function SelectionPanel({
  selectedIds,
  platform,
  onDownloadBundle,
}: SelectionPanelProps) {
  const [copied, setCopied] = useState<string | null>(null);
  const [build, setBuild] = useState<BuildState>({ phase: "idle" });
  const [cacheInstallers, setCacheInstallers] = useState(true);
  const count = selectedIds.length;

  const flash = async (key: string, text: string) => {
    if (await copyToClipboard(text)) {
      setCopied(key);
      setTimeout(() => setCopied(null), 1500);
    }
  };

  const buildInstaller = async () => {
    setBuild({ phase: "building", message: "Starting…" });
    try {
      const blob = await buildInstallerBlob({
        ids: selectedIds,
        cache: cacheInstallers,
        onProgress: (message) =>
          setBuild({ phase: "building", message }),
      });
      downloadBlob(blob, installerFileName());
      setBuild({ phase: "done" });
    } catch (error) {
      setBuild({
        phase: "error",
        message: error instanceof Error ? error.message : String(error),
      });
    }
  };

  const command = cliCommand(selectedIds);
  const script = bootstrapScript(selectedIds, platform);
  const fileName = bundleFileName({
    schemaVersion: 1,
    name: "mpui-selection",
    apps: [],
  });

  return (
    <div className={`panel${count > 0 ? " panel--active" : ""}`}>
      <div className="panel__inner">
        <div className="panel__summary">
          <strong>
            {count === 0 ? "No apps selected" : `${count} app${count === 1 ? "" : "s"} selected`}
          </strong>
          <span className="panel__target">
            for {platformLabels[platform]}
          </span>
        </div>

        {count > 0 && (
          <>
            <label className="panel__option">
              <input
                type="checkbox"
                checked={cacheInstallers}
                onChange={(e) => setCacheInstallers(e.target.checked)}
              />
              Cache installers on the PC (keep them for offline re-installs)
            </label>
            <div className="panel__actions">
              <button
                className="btn btn--primary"
                onClick={buildInstaller}
                disabled={build.phase === "building"}
              >
                {build.phase === "building"
                  ? "Building installer…"
                  : "Download installer (.exe)"}
              </button>
              <button className="btn" onClick={onDownloadBundle}>
                Download bundle
              </button>
              <button className="btn" onClick={() => flash("cmd", command)}>
                {copied === "cmd" ? "Copied!" : "Copy install command"}
              </button>
              <button
                className="btn"
                onClick={() =>
                  downloadTextFile(bootstrapFileName(platform), script)
                }
              >
                Download script
              </button>
            </div>

            {build.phase === "building" && (
              <p className="panel__status">{build.message}</p>
            )}
            {build.phase === "done" && (
              <p className="panel__status panel__status--ok">
                ✓ {installerFileName()} downloaded — run it on any Windows PC
                to install your {count} apps (works offline once the installers
                are cached).
              </p>
            )}
            {build.phase === "error" && (
              <p className="panel__status panel__status--err">
                Could not build the .exe: {build.message}
                {" "}Use the bundle + script below instead, or see the
                "Installer template" section of the mpui-web README.
              </p>
            )}

            <details className="panel__details">
              <summary>How it works</summary>
              <p>
                <strong>Download installer (.exe)</strong> produces a
                Ninite-style installer: your apps' manifests are embedded into
                the MPUI engine, so double-clicking the file installs exactly
                this selection — silently, with cached installers, even
                offline. It stays a full MPUI (<code>mpui …</code> commands
                still work).
              </p>
              <p>
                The bundle (<code>{fileName}</code>) is a small JSON file listing
                your apps. Install everything in one go with the MPUI CLI — each
                installer is downloaded once, checksum-verified and cached
                alongside the app for fast offline re-installs:
              </p>
              <pre className="panel__code">{command}</pre>
              <p>
                Or run the generated bootstrap script on{" "}
                {platformLabels[platform]}:
              </p>
              <pre className="panel__code">{script}</pre>
            </details>
          </>
        )}
      </div>
    </div>
  );
}
