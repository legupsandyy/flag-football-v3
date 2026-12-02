"use client";

import { useState } from "react";
import { headshotUrl } from "@/lib/headshot";

// Round player photo with the team color as a ring. Falls back to the player's initials.
export default function PlayerPhoto({
  espnId,
  name,
  color,
  size = 40,
}: {
  espnId?: string | null;
  name: string;
  color?: string | null;
  size?: number;
}) {
  const [failed, setFailed] = useState(false);
  const initials = name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0])
    .join("")
    .toUpperCase();
  const ring = color || "#d4d4d4";

  return (
    <span
      className="relative grid shrink-0 place-items-center overflow-hidden rounded-full bg-black/[0.06]"
      style={{ width: size, height: size, boxShadow: `0 0 0 2px ${ring}` }}
    >
      {espnId && !failed ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={headshotUrl(espnId)}
          alt=""
          loading="lazy"
          onError={() => setFailed(true)}
          className="h-full w-full object-cover object-top"
        />
      ) : (
        <span className="font-mono font-semibold text-black/40" style={{ fontSize: size * 0.34 }}>
          {initials}
        </span>
      )}
    </span>
  );
}
