// Looks up ESPN player numbers by name, one team roster at a time.
// ESPN's feeds are unofficial, so everything here is defensive: a miss just means "no photo".

const ESPN_CODE: Record<string, string> = { was: "wsh" };

type Found = { id: string; name: string };

function norm(s: string): string {
  return s
    .toLowerCase()
    .replace(/\b(jr|sr|ii|iii|iv|v)\b\.?/g, "")
    .replace(/[^a-z\s]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

// Walk any JSON and collect objects that look like a person: has an id and a name.
function collect(node: unknown, out: Found[]) {
  if (Array.isArray(node)) {
    for (const n of node) collect(n, out);
    return;
  }
  if (node && typeof node === "object") {
    const o = node as Record<string, unknown>;
    const name = (o.fullName ?? o.displayName) as unknown;
    if ((typeof o.id === "string" || typeof o.id === "number") && typeof name === "string" && /^\d+$/.test(String(o.id))) {
      out.push({ id: String(o.id), name });
    }
    for (const v of Object.values(o)) if (v && typeof v === "object") collect(v, out);
  }
}

async function getJson(url: string): Promise<unknown | null> {
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(7000), cache: "no-store" });
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  }
}

async function teamRoster(teamId: string): Promise<Found[]> {
  const code = ESPN_CODE[teamId] ?? teamId;
  const data = await getJson(`https://site.api.espn.com/apis/site/v2/sports/football/nfl/teams/${code}/roster`);
  const out: Found[] = [];
  if (data) collect((data as Record<string, unknown>).athletes ?? data, out);
  return out;
}

async function searchOne(name: string): Promise<Found[]> {
  const q = encodeURIComponent(name);
  const data = await getJson(
    `https://site.web.api.espn.com/apis/common/v3/search?query=${q}&limit=6&type=player&sport=football&league=nfl`
  );
  const out: Found[] = [];
  if (data) collect(data, out);
  return out;
}

function pick(name: string, list: Found[]): string | null {
  const n = norm(name);
  const exact = list.filter((f) => norm(f.name) === n);
  if (exact.length >= 1) return exact[0].id;
  const parts = n.split(" ");
  const last = parts[parts.length - 1];
  const first = parts[0]?.[0];
  const loose = list.filter((f) => {
    const p = norm(f.name).split(" ");
    return p[p.length - 1] === last && p[0]?.[0] === first;
  });
  return loose.length === 1 ? loose[0].id : null;
}

export async function findEspnIds(
  players: { id: string; name: string; teamId: string }[]
): Promise<{ found: Record<string, string>; missed: string[] }> {
  const teamIds = Array.from(new Set(players.map((p) => p.teamId)));
  const rosters = new Map<string, Found[]>();
  await Promise.all(teamIds.map(async (t) => rosters.set(t, await teamRoster(t))));

  const found: Record<string, string> = {};
  const missed: string[] = [];
  for (const p of players) {
    let id = pick(p.name, rosters.get(p.teamId) ?? []);
    if (!id) id = pick(p.name, await searchOne(p.name));
    if (id) found[p.id] = id;
    else missed.push(p.name);
  }
  return { found, missed };
}
