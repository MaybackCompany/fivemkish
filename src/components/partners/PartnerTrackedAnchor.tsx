"use client";

import type { ReactNode } from "react";
import type { VariantProps } from "class-variance-authority";
import { buttonVariants } from "@/components/ui/button";
import { trackEvent } from "@/lib/analytics";
import { cn } from "@/lib/utils";
import {
  PARTNER_APPLICATION_CLICK_EVENT,
  PARTNER_OUTBOUND_CLICK_EVENT,
  partnerApplicationClickProperties,
  partnerOutboundClickProperties,
  type PartnerAnalyticsKind,
  type PartnerAnalyticsPlacement,
  type PartnerAnalyticsPolicy,
} from "@/lib/partner-analytics";

interface CommonProps {
  href: string;
  children: ReactNode;
  className?: string;
  target?: "_blank";
  rel?: string;
  title?: string;
  buttonVariant?: VariantProps<typeof buttonVariants>["variant"];
  buttonSize?: VariantProps<typeof buttonVariants>["size"];
}

interface OutboundProps extends CommonProps {
  event: "outbound";
  partner: string;
  placement: PartnerAnalyticsPlacement;
  kind: PartnerAnalyticsKind;
  policy: PartnerAnalyticsPolicy;
  locale: string;
}

interface ApplicationProps extends CommonProps {
  event: "application";
  placement: "partners_footer";
  locale: string;
}

export type PartnerTrackedAnchorProps = OutboundProps | ApplicationProps;

export function PartnerTrackedAnchor(props: PartnerTrackedAnchorProps) {
  const {
    href,
    children,
    className,
    target,
    rel,
    title,
    buttonVariant,
    buttonSize,
  } = props;

  function recordClick() {
    const destination = new URL(href);
    if (props.event === "outbound") {
      trackEvent(
        PARTNER_OUTBOUND_CLICK_EVENT,
        partnerOutboundClickProperties({
          partner: props.partner,
          placement: props.placement,
          kind: props.kind,
          destination,
          policy: props.policy,
          locale: props.locale,
        }),
      );
      return;
    }

    trackEvent(
      PARTNER_APPLICATION_CLICK_EVENT,
      partnerApplicationClickProperties({
        destination,
        locale: props.locale,
        placement: props.placement,
      }),
    );
  }

  return (
    <a
      href={href}
      className={
        buttonVariant
          ? cn(
              buttonVariants({ variant: buttonVariant, size: buttonSize }),
              className,
            )
          : className
      }
      target={target}
      rel={rel}
      title={title}
      onClick={recordClick}
    >
      {children}
    </a>
  );
}

