/// <reference types="vitest/config" />
import { fileURLToPath, URL } from 'node:url';
import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';

/**
 * Bloqueia, em tempo de build/dev, qualquer variável exposta ao navegador
 * (prefixo VITE_) que pareça um segredo do Supabase. Chaves secretas e a
 * service_role NUNCA podem ir para o bundle do frontend.
 */
function assertNoSecretsExposed(env: Record<string, string>): void {
  for (const [name, value] of Object.entries(env)) {
    if (!name.startsWith('VITE_')) continue;

    const suspiciousName = /SERVICE_ROLE|SECRET|PRIVATE|PASSWORD/i.test(name);
    const secretKeyFormat = value.startsWith('sb_secret_');
    const serviceRoleJwt = /"role"\s*:\s*"service_role"/.test(decodeJwtPayload(value));

    if (suspiciousName || secretKeyFormat || serviceRoleJwt) {
      throw new Error(
        `[seguranca] A variável ${name} parece conter um segredo e seria exposta no navegador. ` +
          'Use apenas a chave publishable (sb_publishable_...) no frontend.',
      );
    }
  }
}

function decodeJwtPayload(value: string): string {
  const parts = value.split('.');
  if (parts.length !== 3 || !parts[1]) return '';
  try {
    return Buffer.from(parts[1], 'base64url').toString('utf8');
  } catch {
    return '';
  }
}

export default defineConfig(({ mode }) => {
  assertNoSecretsExposed(loadEnv(mode, process.cwd(), 'VITE_'));

  return {
    plugins: [react()],
    resolve: {
      alias: {
        '@': fileURLToPath(new URL('./src', import.meta.url)),
      },
    },
    server: {
      host: true,
      port: 5173,
      strictPort: true,
      fs: {
        // O dev server serve arquivos da raiz do projeto. Nunca servir
        // credenciais (inclui os padrões do Vite + segredos locais).
        deny: ['.env', '.env.*', '*.{crt,pem,key}', '**/.git/**', 'secret.txt', '**/*secret*', 'backups/**'],
      },
      watch: {
        usePolling: process.env.DEV_WATCH_POLLING === 'true',
        interval: 300,
        ignored: ['**/docs/**', '**/supabase/**', '**/.git/**'],
      },
    },
    preview: {
      host: true,
      port: 4173,
      strictPort: true,
    },
    build: {
      sourcemap: false,
      rolldownOptions: {
        output: {
          // Bibliotecas em chunks próprios: mudam pouco, ficam em cache no
          // navegador entre publicações do código da aplicação.
          codeSplitting: {
            groups: [
              {
                name: 'react',
                test: /node_modules[\\/](react|react-dom|scheduler|react-router)[\\/]/,
                priority: 30,
              },
              { name: 'supabase', test: /node_modules[\\/]@supabase[\\/]/, priority: 20 },
              { name: 'vendor', test: /node_modules[\\/]/, priority: 10 },
            ],
          },
        },
      },
    },
    test: {
      environment: 'jsdom',
      include: [
        'tests/unit/**/*.test.{ts,tsx}',
        'tests/integration/**/*.test.{ts,tsx}',
        'tests/scripts/**/*.test.ts',
      ],
      setupFiles: ['tests/setup.ts'],
      restoreMocks: true,
      env: {
        VITE_SUPABASE_URL: 'https://example-project.supabase.co',
        VITE_SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_test_placeholder',
      },
    },
  };
});
