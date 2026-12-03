const COMPUTER_ID_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

export function normalizeComputerIdHandoff(input: string): string | null {
  const normalized = input.replace(/[^A-Z0-9]/gi, '').toUpperCase();
  const body = normalized.startsWith('SB') ? normalized.slice(2) : normalized;
  if (
    body.length !== 16 ||
    [...body].some((character) => !COMPUTER_ID_ALPHABET.includes(character))
  ) {
    return null;
  }
  return `SB-${body.match(/.{4}/g)!.join('-')}`;
}

export function parseComputerIdHandoff(hash: string): string | null {
  const fragment = hash.startsWith('#') ? hash.slice(1) : hash;
  const computerId = new URLSearchParams(fragment).get('computerId');
  return computerId ? normalizeComputerIdHandoff(computerId) : null;
}
