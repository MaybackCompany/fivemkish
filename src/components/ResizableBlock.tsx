"use client";

import { useCallback, useEffect, useRef, useState } from "react";

interface ResizableBlockProps {
  children: React.ReactNode;
  /** Current width as percentage (e.g. 100) or pixels */
  width?: number;
  /** Min width percentage */
  minWidth?: number;
  /** Max width percentage */
  maxWidth?: number;
  /** Called when resize ends */
  onResize?: (widthPercent: number) => void;
  /** Whether resize is enabled (admin/edit mode) */
  enabled?: boolean;
  className?: string;
}

export function ResizableBlock({
  children,
  width = 100,
  minWidth = 25,
  maxWidth = 100,
  onResize,
  enabled = true,
  className = "",
}: ResizableBlockProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [currentWidth, setCurrentWidth] = useState(width);
  const [dragging, setDragging] = useState(false);
  const startXRef = useRef(0);
  const startWidthRef = useRef(0);
  const parentWidthRef = useRef(0);

  // Sync external width prop changes (e.g. from saved data reload)
  useEffect(() => {
    if (!dragging) {
      setCurrentWidth(width);
    }
  }, [width, dragging]);

  const handleMouseDown = useCallback(
    (e: React.MouseEvent, side: "left" | "right") => {
      if (!enabled) return;
      e.preventDefault();
      e.stopPropagation();

      const parent = containerRef.current?.parentElement;
      if (!parent) return;

      parentWidthRef.current = parent.getBoundingClientRect().width;
      startXRef.current = e.clientX;
      startWidthRef.current = currentWidth;
      setDragging(true);

      const handleMouseMove = (ev: MouseEvent) => {
        const deltaX = ev.clientX - startXRef.current;
        const deltaPercent = (deltaX / parentWidthRef.current) * 100;

        let newWidth: number;
        if (side === "right") {
          newWidth = startWidthRef.current + deltaPercent;
        } else {
          newWidth = startWidthRef.current - deltaPercent;
        }

        // Snap to common sizes
        const snaps = [25, 33, 50, 67, 75, 100];
        for (const snap of snaps) {
          if (Math.abs(newWidth - snap) < 2) {
            newWidth = snap;
            break;
          }
        }

        newWidth = Math.max(minWidth, Math.min(maxWidth, newWidth));
        setCurrentWidth(Math.round(newWidth));
      };

      const handleMouseUp = () => {
        setDragging(false);
        document.removeEventListener("mousemove", handleMouseMove);
        document.removeEventListener("mouseup", handleMouseUp);

        // Get the final width from the state
        setCurrentWidth((w) => {
          onResize?.(w);
          return w;
        });
      };

      document.addEventListener("mousemove", handleMouseMove);
      document.addEventListener("mouseup", handleMouseUp);
    },
    [enabled, currentWidth, minWidth, maxWidth, onResize]
  );

  // Touch support for mobile pinch/drag
  const handleTouchStart = useCallback(
    (e: React.TouchEvent, side: "left" | "right") => {
      if (!enabled || e.touches.length !== 1) return;

      const parent = containerRef.current?.parentElement;
      if (!parent) return;

      parentWidthRef.current = parent.getBoundingClientRect().width;
      startXRef.current = e.touches[0].clientX;
      startWidthRef.current = currentWidth;
      setDragging(true);

      const handleTouchMove = (ev: TouchEvent) => {
        if (ev.touches.length !== 1) return;
        ev.preventDefault();

        const deltaX = ev.touches[0].clientX - startXRef.current;
        const deltaPercent = (deltaX / parentWidthRef.current) * 100;

        let newWidth: number;
        if (side === "right") {
          newWidth = startWidthRef.current + deltaPercent;
        } else {
          newWidth = startWidthRef.current - deltaPercent;
        }

        const snaps = [25, 33, 50, 67, 75, 100];
        for (const snap of snaps) {
          if (Math.abs(newWidth - snap) < 2) {
            newWidth = snap;
            break;
          }
        }

        newWidth = Math.max(minWidth, Math.min(maxWidth, newWidth));
        setCurrentWidth(Math.round(newWidth));
      };

      const handleTouchEnd = () => {
        setDragging(false);
        document.removeEventListener("touchmove", handleTouchMove);
        document.removeEventListener("touchend", handleTouchEnd);

        setCurrentWidth((w) => {
          onResize?.(w);
          return w;
        });
      };

      document.addEventListener("touchmove", handleTouchMove, { passive: false });
      document.addEventListener("touchend", handleTouchEnd);
    },
    [enabled, currentWidth, minWidth, maxWidth, onResize]
  );

  if (!enabled) {
    return (
      <div style={{ width: `${currentWidth}%` }} className={className}>
        {children}
      </div>
    );
  }

  return (
    <div
      ref={containerRef}
      className={`group/resize relative mx-auto ${className}`}
      style={{ width: `${currentWidth}%` }}
    >
      {children}

      {/* Left handle */}
      <div
        onMouseDown={(e) => handleMouseDown(e, "left")}
        onTouchStart={(e) => handleTouchStart(e, "left")}
        className={`absolute -left-3 top-0 bottom-0 w-6 z-20 cursor-col-resize transition-opacity ${
          dragging ? "opacity-100" : "opacity-0 group-hover/resize:opacity-100"
        }`}
      >
        <div className="absolute left-1/2 -translate-x-1/2 top-1/2 -translate-y-1/2 h-12 w-1.5 rounded-full bg-accent shadow-md shadow-accent/30" />
      </div>

      {/* Right handle */}
      <div
        onMouseDown={(e) => handleMouseDown(e, "right")}
        onTouchStart={(e) => handleTouchStart(e, "right")}
        className={`absolute -right-3 top-0 bottom-0 w-6 z-20 cursor-col-resize transition-opacity ${
          dragging ? "opacity-100" : "opacity-0 group-hover/resize:opacity-100"
        }`}
      >
        <div className="absolute left-1/2 -translate-x-1/2 top-1/2 -translate-y-1/2 h-12 w-1.5 rounded-full bg-accent shadow-md shadow-accent/30" />
      </div>

      {/* Width indicator while dragging */}
      {dragging && (
        <div className="absolute -top-7 left-1/2 -translate-x-1/2 rounded bg-foreground px-2 py-0.5 text-xs font-mono text-card shadow">
          {currentWidth}%
        </div>
      )}
    </div>
  );
}

