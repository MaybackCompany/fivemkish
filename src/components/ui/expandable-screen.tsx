"use client"

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useId,
  useRef,
  useState,
  type CSSProperties,
  type ComponentPropsWithoutRef,
  type PropsWithChildren,
  type ReactNode,
} from "react"
import { X } from "@/components/icons"
import { AnimatePresence, motion } from "motion/react"
import { createPortal } from "react-dom"

import { cn } from "@/lib/utils"
import { usePrefersReducedMotion } from "@/lib/use-prefers-reduced-motion"

interface ExpandableScreenContextValue {
  isExpanded: boolean
  expand: () => void
  collapse: () => void
  layoutId: string
  triggerRadius: string
  contentRadius: string
  animationDuration: number
}

const ExpandableScreenContext = createContext<ExpandableScreenContextValue | null>(null)

export function useExpandableScreen() {
  const context = useContext(ExpandableScreenContext)
  if (!context) {
    throw new Error("Expandable screen components must be used within ExpandableScreen")
  }
  return context
}

interface ExpandableScreenProps extends PropsWithChildren {
  defaultExpanded?: boolean
  layoutId?: string
  triggerRadius?: string
  contentRadius?: string
  animationDuration?: number
  lockScroll?: boolean
  onExpandedChange?: (expanded: boolean) => void
}

export function ExpandableScreen({
  children,
  defaultExpanded = false,
  layoutId,
  triggerRadius = "100px",
  contentRadius = "24px",
  animationDuration = 0.3,
  lockScroll = true,
  onExpandedChange,
}: ExpandableScreenProps) {
  const generatedId = useId()
  const [isExpanded, setIsExpanded] = useState(defaultExpanded)
  const resolvedLayoutId = layoutId ?? `expandable-screen-${generatedId}`

  const setExpanded = useCallback((expanded: boolean) => {
    setIsExpanded(expanded)
    onExpandedChange?.(expanded)
  }, [onExpandedChange])

  const expand = useCallback(() => setExpanded(true), [setExpanded])
  const collapse = useCallback(() => setExpanded(false), [setExpanded])

  useEffect(() => {
    if (!lockScroll || !isExpanded) return

    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = "hidden"
    return () => {
      document.body.style.overflow = previousOverflow
    }
  }, [isExpanded, lockScroll])

  useEffect(() => {
    if (!isExpanded) return

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") collapse()
    }

    window.addEventListener("keydown", onKeyDown)
    return () => window.removeEventListener("keydown", onKeyDown)
  }, [collapse, isExpanded])

  return (
    <ExpandableScreenContext.Provider value={{
      isExpanded,
      expand,
      collapse,
      layoutId: resolvedLayoutId,
      triggerRadius,
      contentRadius,
      animationDuration,
    }}>
      {children}
    </ExpandableScreenContext.Provider>
  )
}

interface ExpandableScreenTriggerProps extends PropsWithChildren {
  className?: string
}

export function ExpandableScreenTrigger({ children, className }: ExpandableScreenTriggerProps) {
  const { isExpanded, expand, layoutId, triggerRadius, animationDuration } = useExpandableScreen()
  const prefersReducedMotion = usePrefersReducedMotion()

  return (
    <AnimatePresence initial={false}>
      {!isExpanded && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: prefersReducedMotion ? 0 : animationDuration }}
          className={cn("relative", className)}
          onClick={expand}
        >
          <motion.div
            layoutId={layoutId}
            className="pointer-events-none absolute inset-0 bg-inherit"
            style={{ borderRadius: triggerRadius }}
            transition={{ duration: prefersReducedMotion ? 0 : animationDuration, ease: [0.32, 0.72, 0, 1] }}
          />
          {children}
        </motion.div>
      )}
    </AnimatePresence>
  )
}

interface ExpandableScreenLinkProps extends Omit<ComponentPropsWithoutRef<typeof motion.button>, "children" | "type"> {
  href: string
  children: ReactNode
}

export function ExpandableScreenLink({ children, className, href, onClick, ...props }: ExpandableScreenLinkProps) {
  const { isExpanded, expand, layoutId, triggerRadius, animationDuration } = useExpandableScreen()
  const prefersReducedMotion = usePrefersReducedMotion()

  return (
    <AnimatePresence initial={false}>
      {!isExpanded && (
        <motion.button
          {...props}
          type="button"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: prefersReducedMotion ? 0 : animationDuration }}
          className={cn("relative", className)}
          data-expandable-destination={href}
          onClick={(event) => {
            onClick?.(event)
            expand()
          }}
        >
          <motion.span
            aria-hidden="true"
            layoutId={layoutId}
            className="pointer-events-none absolute inset-0 bg-inherit"
            style={{ borderRadius: triggerRadius } as CSSProperties}
            transition={{ duration: prefersReducedMotion ? 0 : animationDuration, ease: [0.32, 0.72, 0, 1] }}
          />
          <span className="relative">{children}</span>
        </motion.button>
      )}
    </AnimatePresence>
  )
}

interface ExpandableScreenContentProps extends PropsWithChildren {
  className?: string
  ariaLabel?: string
  showCloseButton?: boolean
}

export function ExpandableScreenContent({
  children,
  className,
  ariaLabel = "Expanded content",
  showCloseButton = true,
}: ExpandableScreenContentProps) {
  const { isExpanded, collapse, layoutId, contentRadius, animationDuration } = useExpandableScreen()
  const closeButtonRef = useRef<HTMLButtonElement | null>(null)
  const prefersReducedMotion = usePrefersReducedMotion()

  useEffect(() => {
    if (isExpanded) closeButtonRef.current?.focus()
  }, [isExpanded])

  const content = (
    <AnimatePresence>
      {isExpanded && (
        <motion.div className="fixed inset-0 z-[60] flex items-center justify-center">
          <motion.div
            layoutId={layoutId}
            className={cn("absolute inset-0 overflow-hidden", className)}
            style={{ borderRadius: contentRadius }}
            transition={{ duration: prefersReducedMotion ? 0 : animationDuration, ease: [0.32, 0.72, 0, 1] }}
          >
            <motion.div
              role="dialog"
              aria-modal="true"
              aria-label={ariaLabel}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: prefersReducedMotion ? 0 : animationDuration * 0.7, delay: prefersReducedMotion ? 0 : animationDuration * 0.3 }}
              className="relative size-full"
            >
              {children}
            </motion.div>
          </motion.div>
          {showCloseButton && (
            <motion.button
              ref={closeButtonRef}
              type="button"
              onClick={collapse}
              aria-label="Close expanded content"
              className="absolute right-5 top-5 inline-flex size-11 items-center justify-center rounded-full border border-white/25 bg-black/35 text-white shadow-sm backdrop-blur transition-[background-color,transform] duration-150 hover:bg-black/55 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white active:translate-y-px"
              initial={{ opacity: 0, scale: 0.8 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.8 }}
              transition={{ duration: prefersReducedMotion ? 0 : animationDuration * 0.7, delay: prefersReducedMotion ? 0 : animationDuration * 0.3 }}
            >
              <X className="size-5" aria-hidden="true" />
            </motion.button>
          )}
        </motion.div>
      )}
    </AnimatePresence>
  )

  return typeof document === "undefined" ? null : createPortal(content, document.body)
}
