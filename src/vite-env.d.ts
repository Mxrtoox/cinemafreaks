/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** Base URL of the API; defaults to http://localhost:8000. See .env.example. */
  readonly VITE_API_URL?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
