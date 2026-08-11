export const WALKTHROUGH_STEP_DEFINITIONS = [
  { id: "send", titleKey: "send.title", bodyKeys: ["send.body1", "send.body2"] },
  { id: "scan", titleKey: "scan.title", bodyKeys: ["scan.body1", "scan.body2"] },
  {
    id: "document",
    titleKey: "document.title",
    bodyKeys: ["document.body1", "document.body2"],
  },
  {
    id: "ticket",
    titleKey: "ticket.title",
    bodyKeys: ["ticket.body1", "ticket.body2"],
  },
] as const;

export type XrayWalkthroughStepId = (typeof WALKTHROUGH_STEP_DEFINITIONS)[number]["id"];

export interface XrayWalkthroughMedia {
  src: string;
  alt: string;
  annotations?: readonly string[];
}

export interface XrayWalkthroughStep {
  id: XrayWalkthroughStepId;
  title: string;
  body: readonly string[];
  media?: XrayWalkthroughMedia;
}

