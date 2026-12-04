import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from '@/app/App';
import { createSupabaseRepositories } from '@/data/supabase/createSupabaseRepositories';
import { ConfigErrorScreen } from '@/features/system/pages/ConfigErrorScreen';
import { parsePublicEnv } from '@/lib/env';
import '@/styles/global.css';

const rootElement = document.getElementById('root');
if (!rootElement) throw new Error('Elemento #root não encontrado.');

const envResult = parsePublicEnv(import.meta.env);

// Único ponto que conhece a implementação concreta do backend (Supabase).
// Para migrar para Laravel, troque apenas esta composição.
createRoot(rootElement).render(
  <StrictMode>
    {envResult.ok ? (
      <App repositories={createSupabaseRepositories(envResult.env)} />
    ) : (
      <ConfigErrorScreen issues={envResult.issues} />
    )}
  </StrictMode>,
);
