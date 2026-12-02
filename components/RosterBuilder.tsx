"use client";

import { useEffect, useState, useCallback, useMemo } from "react";
import Link from "next/link";
import { Lock, Clock, X, Plus, Search, ChevronLeft } from "lucide-react";
import LocalTime from "./LocalTime";
import TeamLogo from "./TeamLogo";
import PlayerPhoto from "./PlayerPhoto";

interface Player {
  id: string;
  name: string;
  pos: string;
  teamId: string;
  teamName: string;
  teamColor?: string;
  dkPoints: number;
  espnId?: string | null;
}
interface Slot {
  id: string;
  position: string;
  index: number;
  pick: { player: Player | null; kickTeamId: string | null } | null;
}
interface StateResponse {
  round: { id: string; label: string; multiplier: number; lockTime: string; locked: boolean; teamIds: string[] };
  slots: Slot[];
  players: Player[];
  kickerScores: Record<string, number>;
  teams?: Record<string, { name: string; color: string }>;
}

const CHIP: Record<string, string> = {
  QB: "border-turf/40 text-turf",
  RB: "border-turf/40 text-turf",
  WR: "border-turf/40 text-turf",
  TE: "border-turf/40 text-turf",
  FLEX: "border-ink2/30 text-ink2/70",
  "SUPER FLEX": "border-ink2/30 text-ink2/70",
  KICK: "border-turf/40 text-turf",
};

// Text colour (white or near-black) that reads well on a team colour.
function textOn(hex: string) {
  const h = hex.replace("#", "");
  const n = parseInt(h.length === 3 ? h.split("").map((c) => c + c).join("") : h, 16);
  const lum = (0.299 * ((n >> 16) & 255) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) / 255;
  return lum > 0.65 ? "#1a1a1a" : "#ffffff";
}

function TeamChip({ name, color, teamId }: { name: string; color?: string; teamId?: string }) {
  const chip = color ? (
    <span className="rounded-sm px-1.5 py-0.5 text-[11px] font-semibold" style={{ backgroundColor: color, color: textOn(color) }}>
      {name}
    </span>
  ) : (
    <span>{name}</span>
  );
  return (
    <span className="inline-flex items-center gap-1.5">
      <TeamLogo teamId={teamId} />
      {chip}
    </span>
  );
}

export default function RosterBuilder({ roundId }: { roundId: string }) {
  const [state, setState] = useState<StateResponse | null>(null);
  const [pickerSlot, setPickerSlot] = useState<Slot | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState("");

  const load = useCallback(() => {
    fetch(`/api/survivor/state?roundId=${roundId}`)
      .then((r) => r.json())
      .then(setState);
  }, [roundId]);

  useEffect(() => {
    load();
  }, [load]);

  const eligiblePlayers = useMemo(() => {
    if (!state || !pickerSlot) return [];
    const taken = new Set(state.slots.map((s) => s.pick?.player?.id).filter(Boolean));
    const usedTeams = new Set(
      state.slots
        .filter((s) => s.id !== pickerSlot.id)
        .map((s) => s.pick?.player?.teamId)
        .filter(Boolean)
    );
    const q = query.trim().toLowerCase();
    const list = state.players.filter((p) => {
      if (taken.has(p.id) && p.id !== pickerSlot.pick?.player?.id) return false;
      if (!(pickerSlot.position === "FLEX" || pickerSlot.position === "SUPER FLEX") && p.pos !== pickerSlot.position) {
        return false;
      }
      return !q || p.name.toLowerCase().includes(q) || p.teamName.toLowerCase().includes(q);
    });
    // Players from teams you've already used stay visible, but greyed out and last.
    const blocked = (p: Player) => usedTeams.has(p.teamId);
    return [...list.filter((p) => !blocked(p)), ...list.filter(blocked)].map((p) => ({ ...p, blocked: blocked(p) }));
  }, [state, pickerSlot, query]);

  if (!state) return <div className="px-4 py-8 font-mono text-sm text-black/30">loading…</div>;
  if ("error" in (state as any)) {
    return <div className="px-4 py-8 font-mono text-sm text-black/30">{(state as any).error}</div>;
  }

  const { round, slots, kickerScores } = state;

  function openPicker(s: Slot) {
    setQuery("");
    setError(null);
    setPickerSlot(s);
  }

  async function submitPick(body: { slotId: string; playerId?: string; kickTeamId?: string; remove?: boolean }) {
    setSaving(true);
    setError(null);
    const res = await fetch("/api/survivor/pick", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    const data = await res.json();
    setSaving(false);
    if (!res.ok) {
      setError(data.error ?? "Couldn't save that pick");
      return;
    }
    setPickerSlot(null);
    load();
  }

  const rawTotal = slots.reduce((sum, s) => {
    if (s.position === "KICK") return sum + (s.pick?.kickTeamId ? kickerScores[s.pick.kickTeamId] ?? 0 : 0);
    return sum + (s.pick?.player?.dkPoints ?? 0);
  }, 0);
  const roundTotal = Math.round(rawTotal * round.multiplier * 100) / 100;
  const filledCount = slots.filter((s) => s.pick).length;
  const pct = slots.length ? Math.round((filledCount / slots.length) * 100) : 0;
  const empty = slots.length <= 1; // only the kick seat = round not set up yet

  return (
    <div className="mx-auto max-w-lg px-4 py-6">
      <Link href="/survivor" className="mb-3 inline-flex items-center gap-1 font-mono text-xs text-black/40 hover:text-turf">
        <ChevronLeft size={14} /> survivor
      </Link>

      <div className="flex items-end justify-between">
        <h1 className="font-display text-3xl">{round.label}</h1>
        <span className="mb-1 rounded-md bg-turf/10 px-2 py-0.5 font-mono text-sm font-semibold text-turf">
          ×{round.multiplier.toFixed(2)}
        </span>
      </div>

      <div className="mt-2 flex items-center gap-1.5 font-mono text-xs text-black/50">
        {round.locked ? (
          <>
            <Lock size={12} /> locked — roster is final for this round
          </>
        ) : (
          <>
            <Clock size={12} /> locks <LocalTime iso={round.lockTime} />
          </>
        )}
      </div>

      {round.locked && (
        <Link
          href={`/survivor/${round.id}/lineups`}
          className="mt-3 inline-block border border-turf px-3 py-1.5 font-mono text-xs text-turf transition-colors hover:bg-turf hover:text-white"
        >
          see everyone&apos;s lineups →
        </Link>
      )}

      {empty ? (
        <div className="mt-6 border border-grid bg-panel px-4 py-8 text-center text-sm text-black/50">
          This round isn&apos;t set up yet. Check back once the matchups are in.
        </div>
      ) : (
        <>
          <div className="mt-5">
            <div className="mb-1.5 flex items-center justify-between font-mono text-[11px] uppercase tracking-wide text-black/50">
              <span>roster</span>
              <span>
                {filledCount}/{slots.length} filled
              </span>
            </div>
            <div className="h-1 bg-black/10">
              <div className="h-1 bg-turf transition-all" style={{ width: `${pct}%` }} />
            </div>
          </div>

          <div className="mt-3 border border-grid bg-panel">
            {slots.map((s) => {
              const pts =
                s.position === "KICK" ? kickerScores[s.pick?.kickTeamId ?? ""] ?? 0 : s.pick?.player?.dkPoints ?? 0;
              const pickedTeam = s.position === "KICK" ? s.pick?.kickTeamId : s.pick?.player?.teamId;
              const teamInfo = pickedTeam ? state.teams?.[pickedTeam] : undefined;
              return (
                <button
                  key={s.id}
                  disabled={round.locked || saving}
                  onClick={() => openPicker(s)}
                  style={{ borderLeft: `6px solid ${teamInfo?.color ?? "transparent"}` }}
                  className="row-line flex min-h-[60px] w-full items-center gap-3 px-3 py-3 text-left transition-colors last:border-b-0 hover:bg-black/[0.03] active:bg-turf/5 disabled:cursor-default disabled:hover:bg-transparent"
                >
                  <span
                    className={`w-14 shrink-0 border px-1 py-0.5 text-center font-mono text-[10px] uppercase tracking-wider ${
                      CHIP[s.position] ?? CHIP.FLEX
                    }`}
                  >
                    {s.position === "SUPER FLEX" ? "S-FLEX" : s.position}
                  </span>

                  {s.position !== "KICK" && s.pick?.player && (
                    <PlayerPhoto espnId={s.pick.player.espnId} name={s.pick.player.name} color={teamInfo?.color} size={40} />
                  )}

                  <div className="min-w-0 flex-1">
                    {s.position === "KICK" ? (
                      s.pick?.kickTeamId ? (
                        <div className="flex items-center gap-1.5 text-[15px] font-semibold">
                          <TeamChip name={teamInfo?.name ?? s.pick.kickTeamId.toUpperCase()} color={teamInfo?.color} teamId={s.pick.kickTeamId} /> kicker
                        </div>
                      ) : (
                        <PlaceholderText locked={round.locked} text="pick a kicker's team" />
                      )
                    ) : s.pick?.player ? (
                      <>
                        <div className="truncate text-[15px] font-semibold">{s.pick.player.name}</div>
                        <div className="mt-0.5 text-xs">
                          <TeamChip name={teamInfo?.name ?? s.pick.player.teamName ?? s.pick.player.teamId.toUpperCase()} color={teamInfo?.color} teamId={s.pick.player.teamId} />
                        </div>
                      </>
                    ) : (
                      <PlaceholderText locked={round.locked} text="pick a player" />
                    )}
                  </div>

                  {s.pick && (
                    <span className="font-mono text-sm font-semibold text-ink2">{pts > 0 ? pts.toFixed(2) : "—"}</span>
                  )}
                </button>
              );
            })}
          </div>

          <div className="sticky bottom-[calc(3.5rem+env(safe-area-inset-bottom)+0.5rem)] z-30 mt-4 flex items-center justify-between rounded-xl border border-turf/30 bg-[#eef5f3] px-5 py-3.5 shadow-md sm:bottom-4">
            <div>
              <div className="font-mono text-[10px] uppercase tracking-wide text-black/50">
                raw {rawTotal.toFixed(2)} × {round.multiplier.toFixed(2)}
              </div>
              <div className="font-display text-base">Round total</div>
            </div>
            <span className="font-display text-3xl text-turf">{roundTotal.toFixed(2)}</span>
          </div>
        </>
      )}

      {pickerSlot && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 sm:items-center"
          onClick={() => setPickerSlot(null)}
        >
          <div
            className="flex max-h-[80vh] w-full flex-col border border-grid bg-panel sm:max-w-sm"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="row-line flex items-center justify-between px-4 py-3">
              <span className="font-mono text-xs uppercase tracking-wide text-black/60">
                {pickerSlot.position === "KICK" ? "choose a team's kicker" : `choose a ${pickerSlot.position.toLowerCase()}`}
              </span>
              <button onClick={() => setPickerSlot(null)} aria-label="close" className="p-1">
                <X size={18} className="text-black/40" />
              </button>
            </div>

            {pickerSlot.pick && (
              <button
                onClick={() => submitPick({ slotId: pickerSlot.id, remove: true })}
                className="row-line flex min-h-[48px] w-full items-center gap-2 px-4 py-2 text-left font-mono text-sm text-brick hover:bg-brick/5"
              >
                <X size={15} /> remove {pickerSlot.position === "KICK" ? "this kicker" : "this player"} from my lineup
              </button>
            )}

            {error && <div className="border-b border-brick/30 bg-brick/10 px-4 py-2 font-mono text-xs text-brick">{error}</div>}

            {pickerSlot.position !== "KICK" && (
              <div className="row-line flex items-center gap-2 px-4 py-2">
                <Search size={15} className="text-black/30" />
                <input
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="search name or team"
                  className="w-full bg-transparent py-1 text-base outline-none placeholder:text-black/30"
                />
              </div>
            )}

            <div className="overflow-y-auto">
              {pickerSlot.position === "KICK" ? (
                round.teamIds.map((tid) => (
                  <button
                    key={tid}
                    onClick={() => submitPick({ slotId: pickerSlot.id, kickTeamId: tid })}
                    style={{ borderLeft: `6px solid ${state.teams?.[tid]?.color ?? "transparent"}` }}
                    className="row-line flex min-h-[52px] w-full items-center justify-between px-4 py-2 text-left last:border-b-0 hover:bg-black/[0.03] active:bg-turf/5"
                  >
                    <TeamChip name={state.teams?.[tid]?.name ?? tid.toUpperCase()} color={state.teams?.[tid]?.color} teamId={tid} />
                    <span className="font-mono text-xs text-ink2/70">
                      {(kickerScores[tid] ?? 0) > 0 ? (kickerScores[tid] ?? 0).toFixed(2) : ""}
                    </span>
                  </button>
                ))
              ) : eligiblePlayers.length === 0 ? (
                <p className="px-4 py-8 text-center font-mono text-sm text-black/30">no players available</p>
              ) : (
                eligiblePlayers.map((p) => (
                  <button
                    key={p.id}
                    onClick={() => submitPick({ slotId: pickerSlot.id, playerId: p.id })}
                    disabled={p.blocked}
                    style={{ borderLeft: `6px solid ${p.teamColor ?? "transparent"}`, opacity: p.blocked ? 0.4 : 1 }}
                    className="row-line flex min-h-[52px] w-full items-center justify-between px-4 py-2 text-left last:border-b-0 hover:bg-black/[0.03] active:bg-turf/5"
                  >
                    <PlayerPhoto espnId={p.espnId} name={p.name} color={p.teamColor} size={36} />
                    <div className="ml-3 min-w-0 flex-1 text-left">
                      <div className="truncate text-[15px] font-medium">{p.name}</div>
                      <div className="mt-0.5 flex items-center gap-1.5 text-xs text-black/50">
                        <span>{p.pos}</span>
                        <TeamChip name={p.teamName} color={p.teamColor} teamId={p.teamId} />
                      </div>
                    </div>
                    {p.blocked ? (
                      <span className="font-mono text-[10px] uppercase text-black/50">team already used</span>
                    ) : (
                      p.dkPoints > 0 && <span className="font-mono text-xs text-ink2/70">{p.dkPoints.toFixed(2)}</span>
                    )}
                  </button>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function PlaceholderText({ locked, text }: { locked: boolean; text: string }) {
  return (
    <span className="flex items-center gap-1.5 text-sm text-black/30">
      {!locked && <Plus size={14} />}
      {locked ? "no pick made" : text}
    </span>
  );
}
