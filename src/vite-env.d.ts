/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_HORIZON_URL?: string;
  readonly VITE_NETWORK_PASSPHRASE?: string;
  readonly VITE_FRIENDBOT_URL?: string;
  readonly VITE_DEFAULT_JAR?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
