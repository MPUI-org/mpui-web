/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_CATALOG_URL?: string;
  /** Template executable for generated installers (default ./api/template.php). */
  readonly VITE_TEMPLATE_URL?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
