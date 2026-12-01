#!/usr/bin/env node
/**
 * Builds the standalone installer UI: bundles src/installer-ui/main.ts with
 * esbuild and inlines JS + CSS into a single self-contained HTML file:
 *
 *   dist/installer-ui.html   (ships with the site; also the template for
 *                             api/page.php and the generated installer GUI)
 */
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const WORK = path.join(ROOT, "build", "installer-ui");
fs.mkdirSync(WORK, { recursive: true });

const jsFile = path.join(WORK, "app.js");
execFileSync(
  process.execPath,
  [
    path.join(ROOT, "node_modules", "esbuild", "bin", "esbuild"),
    path.join(ROOT, "src", "installer-ui", "main.ts"),
    "--bundle",
    "--minify",
    "--format=iife",
    "--target=es2020",
    `--define:import.meta.env='{}'`,
    `--outfile=${jsFile}`,
  ],
  { stdio: "inherit" },
);

const css = fs.readFileSync(
  path.join(ROOT, "src", "installer-ui", "styles.css"),
  "utf8",
);
const js = fs.readFileSync(jsFile, "utf8");
const template = fs.readFileSync(
  path.join(ROOT, "src", "installer-ui", "template.html"),
  "utf8",
);

const html = template
  .replace("/*__MPUI_CSS__*/", () => css)
  .replace("/*__MPUI_JS__*/", () => js);

fs.mkdirSync(path.join(ROOT, "dist"), { recursive: true });
fs.writeFileSync(path.join(ROOT, "dist", "installer-ui.html"), html);
console.log(
  `✓ dist/installer-ui.html (${(html.length / 1024).toFixed(1)} KB)`,
);
