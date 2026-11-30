import type { CatalogAppEntry, CatalogIndex } from "./lib/types";

/**
 * Catalog access from the browser: index.json from the MPUI catalog on
 * raw.githubusercontent.com (or any compatible mirror via VITE_CATALOG_URL).
 */

export const DEFAULT_CATALOG_URL =
  "https://raw.githubusercontent.com/MPUI-org/mpui-catalog/main";

export class CatalogError extends Error {}

export class CatalogClient {
  readonly baseUrl: string;
  private indexCache?: CatalogIndex;

  constructor(options: { baseUrl?: string } = {}) {
    this.baseUrl = (options.baseUrl ?? DEFAULT_CATALOG_URL).replace(/\/+$/, "");
  }

  /** Fetch and validate the catalog index. Cached per client instance. */
  async getIndex(options: { refresh?: boolean } = {}): Promise<CatalogIndex> {
    if (this.indexCache && !options.refresh) return this.indexCache;

    let response: Response;
    try {
      response = await fetch(`${this.baseUrl}/index.json`);
    } catch (error) {
      throw new CatalogError(
        `Failed to reach the catalog: ${(error as Error).message}`,
      );
    }
    if (!response.ok) {
      throw new CatalogError(`Catalog request failed (${response.status})`);
    }

    const raw = (await response.json()) as Partial<CatalogIndex>;
    if (!Array.isArray(raw.apps)) {
      throw new CatalogError("Invalid catalog index: apps must be an array");
    }
    const index: CatalogIndex = {
      schemaVersion: raw.schemaVersion ?? 1,
      generatedAt: raw.generatedAt,
      apps: raw.apps.filter(
        (app): app is CatalogAppEntry =>
          Boolean(app) &&
          typeof app.id === "string" &&
          typeof app.name === "string" &&
          Array.isArray((app as CatalogAppEntry).platforms),
      ),
    };
    this.indexCache = index;
    return index;
  }

  /** List catalog entries, optionally filtered by a search query. */
  async list(query?: string): Promise<CatalogAppEntry[]> {
    const index = await this.getIndex();
    if (!query) return index.apps;
    const q = query.toLowerCase();
    return index.apps.filter((app) =>
      [app.id, app.name, app.description, app.vendor ?? "", ...app.categories]
        .join(" ")
        .toLowerCase()
        .includes(q),
    );
  }
}

export const catalog = new CatalogClient({
  baseUrl: import.meta.env.VITE_CATALOG_URL ?? DEFAULT_CATALOG_URL,
});

export function categoriesOf(index: CatalogIndex): string[] {
  return [...new Set(index.apps.flatMap((app) => app.categories))].sort();
}
