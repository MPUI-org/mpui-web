import type { BundleApp } from "./types";

/**
 * Browser-side builder for Ninite-style installers: appends the bundle trailer
 * (magic + length + JSON payload) to a template MPUI executable. The trailer
 * format must stay in sync with @mpui/core `bundled.ts`.
 */

const MAGIC = "MPUIBUNDLE1";
const MAX_PAYLOAD_BYTES = 8 * 1024 * 1024;

export interface BundledPayload {
  schemaVersion: number;
  kind: "mpui-bundle-trailer";
  name: string;
  createdAt?: string;
  apps: BundleApp[];
  /** Cache installers on the target PC for offline re-installs (default true). */
  cache?: boolean;
  /** app id -> manifest text (YAML from the catalog). */
  manifests: Record<string, string>;
}

export function encodeBundledPayload(
  payload: BundledPayload,
): Uint8Array<ArrayBuffer> {
  const json = new TextEncoder().encode(JSON.stringify(payload));
  if (json.length > MAX_PAYLOAD_BYTES) {
    throw new Error("Selection too large to embed");
  }
  const out = new Uint8Array(new ArrayBuffer(MAGIC.length + 4 + json.length));
  for (let i = 0; i < MAGIC.length; i += 1) out[i] = MAGIC.charCodeAt(i);
  // uint32 LE payload length
  out[MAGIC.length] = json.length & 0xff;
  out[MAGIC.length + 1] = (json.length >>> 8) & 0xff;
  out[MAGIC.length + 2] = (json.length >>> 16) & 0xff;
  out[MAGIC.length + 3] = (json.length >>> 24) & 0xff;
  out.set(json, MAGIC.length + 4);
  return out;
}
