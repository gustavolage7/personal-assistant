import { createInterface } from 'node:readline/promises';
import { stdin, stdout } from 'node:process';
import { parseArgs } from 'node:util';

export function parseCliArgs<const T extends Record<string, { type: 'string' | 'boolean' }>>(options: T) {
  return parseArgs({ options, strict: true, allowPositionals: false }).values;
}

export async function confirm(question: string): Promise<boolean> {
  const rl = createInterface({ input: stdin, output: stdout });
  try {
    const answer = await rl.question(`${question} (s/N) `);
    return /^s(im)?$/i.test(answer.trim());
  } finally {
    rl.close();
  }
}

/** Exibe a senha provisória UMA vez. Nunca é gravada em arquivo ou log. */
export function printTemporaryPassword(email: string, password: string): void {
  const line = '═'.repeat(60);
  console.log(`\n╔${line}╗`);
  console.log('  SENHA PROVISÓRIA — exibida somente agora');
  console.log(`  Conta: ${email}`);
  console.log(`\n      ${password}\n`);
  console.log('  • Guarde em um gerenciador de senhas ou entregue por canal privado.');
  console.log('  • Ela não pode ser exibida novamente (não fica salva em lugar nenhum).');
  console.log('  • A troca será obrigatória no primeiro acesso.');
  console.log(`╚${line}╝\n`);
}

export function printWarnings(warnings: string[]): void {
  for (const warning of warnings) console.warn(`⚠ ${warning}`);
}

export async function runCli(main: () => Promise<void>): Promise<void> {
  try {
    await main();
  } catch (error) {
    console.error(`\n✖ ${error instanceof Error ? error.message : String(error)}\n`);
    process.exitCode = 1;
  }
}
