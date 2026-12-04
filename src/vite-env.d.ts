/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_SUPABASE_URL?: string;
  readonly VITE_SUPABASE_PUBLISHABLE_KEY?: string;
  /** Somente desenvolvimento: exibe o layout autenticado sem sessão. */
  readonly VITE_DEV_SHELL_PREVIEW?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
