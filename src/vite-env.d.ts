/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** Public base URL of the Backblaze B2 bucket or CDN. No credentials. */
  readonly VITE_MEDIA_BASE_URL?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
