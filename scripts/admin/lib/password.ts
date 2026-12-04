import { randomInt } from 'node:crypto';

/**
 * Gera senhas provisórias fortes com o gerador criptográfico do Node.
 * Exclui caracteres ambíguos (0/O, 1/l/I) para facilitar a digitação.
 */
const LOWER = 'abcdefghijkmnopqrstuvwxyz';
const UPPER = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
const DIGITS = '23456789';
const SYMBOLS = '-_.@#%+=!';
const ALL = LOWER + UPPER + DIGITS + SYMBOLS;

export const TEMPORARY_PASSWORD_LENGTH = 24;

function pick(charset: string): string {
  return charset.charAt(randomInt(charset.length));
}

export function generateTemporaryPassword(length = TEMPORARY_PASSWORD_LENGTH): string {
  if (length < 16) throw new Error('A senha provisória deve ter pelo menos 16 caracteres.');

  // Garante ao menos um caractere de cada classe.
  const chars = [pick(LOWER), pick(UPPER), pick(DIGITS), pick(SYMBOLS)];
  while (chars.length < length) chars.push(pick(ALL));

  // Embaralhamento Fisher–Yates com aleatoriedade criptográfica.
  for (let i = chars.length - 1; i > 0; i--) {
    const j = randomInt(i + 1);
    [chars[i], chars[j]] = [chars[j]!, chars[i]!];
  }
  return chars.join('');
}
