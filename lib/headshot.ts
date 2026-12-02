// Player photos come from ESPN's public image address, using the player's ESPN number.
export const headshotUrl = (espnId: string) =>
  `https://a.espncdn.com/i/headshots/nfl/players/full/${espnId}.png`;

// Accepts a pasted ESPN player link (...espn.com/nfl/player/_/id/3139477/name) or just the number.
export function espnIdFromInput(input: string): string | null {
  const s = input.trim();
  if (!s) return null;
  if (/^\d{3,9}$/.test(s)) return s;
  const m = s.match(/\/id\/(\d{3,9})/);
  return m ? m[1] : null;
}
