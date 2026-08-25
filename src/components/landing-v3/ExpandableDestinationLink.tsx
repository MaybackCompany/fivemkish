"use client"

import { useEffect, useId, type ReactNode } from "react"
import { usePrefersReducedMotion } from "@/lib/use-prefers-reduced-motion"

import {
  ExpandableScreen,
  ExpandableScreenContent,
  ExpandableScreenLink,
} from "@/components/ui/expandable-screen"

type DestinationKind = "checkout" | "form"

interface ExpandableDestinationLinkProps {
  href: string
  className: string
  children: ReactNode
  destination: DestinationKind
  onClick?: () => void
}

function DestinationHandoff({ href, destination }: Pick<ExpandableDestinationLinkProps, "href" | "destination">) {
  const prefersReducedMotion = usePrefersReducedMotion()

  useEffect(() => {
    const navigationTimer = window.setTimeout(() => window.location.assign(href), prefersReducedMotion ? 0 : 320)
    return () => window.clearTimeout(navigationTimer)
  }, [href, prefersReducedMotion])

  const label = destination === "checkout" ? "Opening secure checkout" : "Opening contact form"

  return (
    <div className="flex size-full items-center justify-center bg-[radial-gradient(circle_at_50%_34%,rgb(59_166_241_/_0.42),transparent_38%),#0c0a09] px-6 text-center text-white">
      <p role="status" aria-live="polite" className="rounded-full border border-white/20 bg-white/10 px-5 py-3 text-base font-medium shadow-sm backdrop-blur">
        {label}
      </p>
    </div>
  )
}

export function ExpandableDestinationLink({ href, className, children, destination, onClick }: ExpandableDestinationLinkProps) {
  const id = useId()

  return (
    <ExpandableScreen layoutId={`lv3-destination-${id}`} triggerRadius="9999px" contentRadius="20px" animationDuration={0.32}>
      <ExpandableScreenLink href={href} className={className} onClick={() => onClick?.()}>
        {children}
      </ExpandableScreenLink>
      <ExpandableScreenContent ariaLabel={destination === "checkout" ? "Opening checkout" : "Opening contact form"}>
        <DestinationHandoff href={href} destination={destination} />
      </ExpandableScreenContent>
    </ExpandableScreen>
  )
}
