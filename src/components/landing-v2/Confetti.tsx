"use client";
import { useEffect, useState, type CSSProperties } from "react";

interface ConfettiProps { active: boolean; count?: number; originX?: string; originY?: string; colors?: string[]; radius?: number }

// Stable electric-blue-family default (single-accent). Hoisted so the reference
// is constant across renders, otherwise it lands in the effect deps and retriggers.
const DEFAULT_CONFETTI_COLORS = ["#5AA9FF", "#3B82F6", "#7CC4FF", "#2F6BFF"];

export function Confetti({ active, count = 32, originX = "50%", originY = "50%", colors = DEFAULT_CONFETTI_COLORS, radius = 220 }: ConfettiProps) {
  const [pieces, setPieces] = useState<Array<{ i: number; x: number; y: number; rot: number; color: string; delay: number; size: number; shape: number }>>([]);
  useEffect(() => {
    if (!active) return;
    const arr = Array.from({ length: count }).map((_, i) => {
      const a = Math.random() * Math.PI * 2;
      const r = radius * (0.6 + Math.random() * 0.5);
      return {
        i,
        x: Math.cos(a) * r,
        y: Math.sin(a) * r - 30,
        rot: Math.random() * 720 - 360,
        color: colors[i % colors.length],
        delay: Math.random() * 120,
        size: 6 + Math.random() * 6,
        shape: i % 3,
      };
    });
    setPieces(arr);
    const id = setTimeout(() => setPieces([]), 1600);
    return () => clearTimeout(id);
  }, [active, count, radius, colors]);
  if (!pieces.length) return null;
  const wrap = { "--cx": originX, "--cy": originY } as CSSProperties;
  return (
    <span className="confetti" style={wrap} aria-hidden>
      {pieces.map(p => {
        const pieceStyle = {
          "--dx": p.x + "px",
          "--dy": p.y + "px",
          "--rot": p.rot + "deg",
          "--col": p.color,
          "--sz": p.size + "px",
          "--del": p.delay + "ms",
        } as CSSProperties;
        return <span key={p.i} className={"confetti__p confetti__p--" + p.shape} style={pieceStyle} />;
      })}
    </span>
  );
}

