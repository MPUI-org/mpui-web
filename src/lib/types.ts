/**
 * Shared types for the MPUI web picker (mirrors the MPUI catalog schema,
 * schemaVersion 1). Kept local so the website is fully standalone.
 */

export type PlatformId = "windows" | "macos" | "linux";
export type ArchId = "x64" | "arm64" | "universal";

export interface CatalogAppEntry {
  id: string;
  name: string;
  vendor?: string;
  description: string;
  categories: string[];
  tags: string[];
  platforms: PlatformId[];
  versions?: Partial<Record<PlatformId, string>>;
  /** Path of the manifest inside the catalog repository. */
  manifest: string;
}

export interface CatalogIndex {
  schemaVersion: number;
  generatedAt?: string;
  apps: CatalogAppEntry[];
}

export interface BundleApp {
  id: string;
  /** Pin a version; omit for the latest available one. */
  version?: string;
}

export interface Bundle {
  schemaVersion: number;
  name: string;
  createdAt?: string;
  apps: BundleApp[];
}
