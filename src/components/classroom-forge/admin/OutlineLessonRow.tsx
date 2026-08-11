"use client";

// classroom-forge/admin/OutlineLessonRow.tsx — a single draggable lesson row
// inside `CourseOutlineSidebar`'s module section. Split out to keep the
// sidebar file readable; owns no state itself beyond the "..." menu open/closed,
// which is passed down so only one menu is open across the whole outline.

import type { ReactElement } from "react";
import { ChevronDown, ChevronUp, GripVertical, MoreHorizontal } from "lucide-react";
import type { LucideIcon } from "lucide-react";

import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import type { AdminLesson, AdminModule } from "@/lib/classroom-forge/admin-api";

export interface OutlineLessonRowProps {
  lesson: AdminLesson;
  mod: AdminModule;
  index: number;
  icon: LucideIcon;
  subtitle: string;
  active: boolean;
  dropTarget: boolean;
  /** True while any background mutation is in flight — disables the up/down move buttons. */
  reordering: boolean;
  menuOpen: boolean;
  onMenuOpenChange: (open: boolean) => void;
  onSelect: () => void;
  onMove: (dir: "up" | "down") => void;
  onCopyLink: () => void;
  onDuplicate: () => void;
  onDelete: () => void;
  onDragStart: (e: React.DragEvent) => void;
  onDragOver: (e: React.DragEvent) => void;
  onDragLeave: () => void;
  onDrop: (e: React.DragEvent) => void;
  onDragEnd: () => void;
}

export function OutlineLessonRow({
  lesson,
  mod,
  index,
  icon: Icon,
  subtitle,
  active,
  dropTarget,
  reordering,
  menuOpen,
  onMenuOpenChange,
  onSelect,
  onMove,
  onCopyLink,
  onDuplicate,
  onDelete,
  onDragStart,
  onDragOver,
  onDragLeave,
  onDrop,
  onDragEnd,
}: OutlineLessonRowProps): ReactElement {
  return (
    <div
      draggable
      onDragStart={onDragStart}
      onDragOver={onDragOver}
      onDragLeave={onDragLeave}
      onDrop={onDrop}
      onDragEnd={onDragEnd}
      className={cn(
        "group relative flex items-center gap-2 px-2 py-2",
        active ? "bg-primary/10" : "hover:bg-muted/60",
        dropTarget && "ring-2 ring-inset ring-primary/50",
      )}
    >
      <GripVertical className="size-3.5 shrink-0 cursor-grab text-muted-foreground/70" aria-hidden="true" />
      <div className="flex shrink-0 flex-col">
        <Button
          type="button"
          variant="ghost"
          size="icon-xs"
          disabled={reordering || index === 0}
          onClick={() => onMove("up")}
          aria-label={`Move ${lesson.title} up`}
        >
          <ChevronUp className="size-3" aria-hidden="true" />
        </Button>
        <Button
          type="button"
          variant="ghost"
          size="icon-xs"
          disabled={reordering || index === mod.lessons.length - 1}
          onClick={() => onMove("down")}
          aria-label={`Move ${lesson.title} down`}
        >
          <ChevronDown className="size-3" aria-hidden="true" />
        </Button>
      </div>
      <button
        type="button"
        onClick={onSelect}
        className={cn(
          "grid size-11 shrink-0 place-items-center rounded-lg border",
          active ? "border-primary/50 bg-primary/15 text-primary" : "border-border bg-background text-muted-foreground",
        )}
        aria-label={`Open ${lesson.title}`}
      >
        <Icon className="size-4" aria-hidden="true" />
      </button>
      <button type="button" onClick={onSelect} className="min-w-0 flex-1 text-left">
        <span className="flex min-w-0 items-center gap-2">
          <span className={cn("min-w-0 truncate text-[13px] font-medium leading-5", active ? "text-primary" : "text-foreground")}>
            {lesson.title}
          </span>
          {!lesson.published ? (
            <span className="shrink-0 rounded border border-border bg-muted px-1.5 py-0.5 text-[10px] font-semibold text-muted-foreground">
              Draft
            </span>
          ) : null}
        </span>
        <span className="mt-0.5 block text-[11px] text-muted-foreground">{subtitle}</span>
      </button>
      <DropdownMenu open={menuOpen} onOpenChange={onMenuOpenChange}>
        <DropdownMenuTrigger
          aria-label={`Actions for ${lesson.title}`}
          className="inline-flex size-8 shrink-0 cursor-pointer items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <MoreHorizontal className="size-3.5" aria-hidden="true" />
        </DropdownMenuTrigger>
        <DropdownMenuContent
          align="end"
          side="bottom"
          sideOffset={4}
          className="w-40 min-w-40"
        >
          <DropdownMenuItem onClick={onCopyLink} className="cursor-pointer px-2.5 py-2 text-xs">
            Copy link
          </DropdownMenuItem>
          <DropdownMenuItem onClick={onDuplicate} className="cursor-pointer px-2.5 py-2 text-xs">
            Duplicate lesson
          </DropdownMenuItem>
          <DropdownMenuItem variant="destructive" onClick={onDelete} className="cursor-pointer px-2.5 py-2 text-xs">
            Delete lesson
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
}

