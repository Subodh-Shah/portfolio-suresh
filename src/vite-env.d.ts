/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** Public base URL of the Backblaze B2 bucket or CDN. No credentials. */
  readonly VITE_MEDIA_BASE_URL?: string;
  readonly VITE_MEDIA_SIGNED_ENDPOINT?: string;
  /** "true" targets the local Firebase Emulator Suite (development only). */
  readonly VITE_USE_FIREBASE_EMULATORS?: string;
  /**
   * Firebase web app config — public client identifiers, not secrets.
   * Required for production builds; unused while emulators are enabled.
   */
  readonly VITE_FIREBASE_API_KEY?: string;
  readonly VITE_FIREBASE_AUTH_DOMAIN?: string;
  readonly VITE_FIREBASE_PROJECT_ID?: string;
  readonly VITE_FIREBASE_STORAGE_BUCKET?: string;
  readonly VITE_FIREBASE_MESSAGING_SENDER_ID?: string;
  readonly VITE_FIREBASE_APP_ID?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
