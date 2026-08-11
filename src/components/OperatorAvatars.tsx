"use client";

// Overlapping operator avatar chips + a "Delivered by <lead> + team" line — the
// same dev-attribution treatment used on the /services ServiceCards, extracted
// so the Done4U packages and configurator items can show who ships the work.

import Image from "next/image";
import type { ServiceOperator } from "@/lib/service-operators";

export function OperatorAvatars({
  operators,
  size = 24,
  ringClass = "ring-[var(--surface)]",
  label = true,
}: {
  operators: ServiceOperator[];
  size?: number;
  /** Tailwind ring color to blend the avatar edge into the surface behind it. */
  ringClass?: string;
  /** Show the "Delivered by <name>" text; false renders avatars only. */
  label?: boolean;
}) {
  if (operators.length === 0) return null;
  const lead = operators[0];
  return (
    <div className="flex items-center gap-2">
      <div className="flex -space-x-2">
        {operators.slice(0, 3).map((op, i) => (
          <Image
            key={op.id}
            src={op.avatar}
            alt={op.name}
            width={size}
            height={size}
            className={`rounded-full object-cover ring-2 ${ringClass}`}
            style={{ width: size, height: size, zIndex: operators.length - i }}
          />
        ))}
      </div>
      {label && (
        <span className="text-xs text-muted-foreground">
          Delivered by <span className="font-medium text-foreground">{lead.name}</span>
          {operators.length > 1 && " + team"}
        </span>
      )}
    </div>
  );
}

export default OperatorAvatars;

