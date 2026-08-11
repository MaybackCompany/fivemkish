export interface AdminNoteData {
  id: string;
  authorId: string;
  content: string;
  noteType: string;
  createdAt: string;
}

export interface ClientRoadmapData {
  id: string;
  title: string;
  summary: string;
  stepsJson: string;
  warningsJson: string;
  generatedAt: string;
}

export interface ClientIntakeData {
  id: string;
  derivedPath: string | null;
  derivedTier: string | null;
  derivedFramework: string | null;
  derivedExperience: string | null;
  completedAt: string | null;
  roadmap: ClientRoadmapData | null;
}

export interface ClientData {
  /** The signed-in admin viewing this record (for workspace chat replies). */
  viewerId: string;
  id: string;
  displayName: string;
  username: string;
  email: string | null;
  avatar: string | null;
  discordId: string;
  stripeCustomerId: string | null;
  selectedPath: string | null;
  role: string;
  permissionLevel: number;
  isLifetime: boolean;
  emailVerifiedAt: string | null;
  disabledAt: string | null;
  communityMutedUntil: string | null;
  disabledReason: string | null;
  lastLoginAt: string | null;
  emailOptOut: boolean;
  createdAt: string;
  lastActiveAt: string | null;
  healthScore: number | null;
  accounts: {
    id: string;
    provider: string;
    providerAccountId: string;
    createdAt: string;
  }[];
  sessions: {
    id: string;
    expires: string;
    createdAt: string;
    revokedAt: string | null;
    ipAddress: string | null;
    userAgent: string | null;
  }[];
  authEvents: {
    id: string;
    type: string;
    createdAt: string;
    actorUserId: string | null;
    ipAddress: string | null;
    metadataJson: string;
  }[];

  subscription: {
    id: string;
    tierName: string;
    tierSlug: string;
    status: string;
    interval: string;
    cancelAtPeriodEnd: boolean;
    currentPeriodEnd: string | null;
    createdAt: string;
    cancelFeedback: { reason: string; comment: string; createdAt: string }[];
  } | null;
  allSubscriptions: {
    id: string;
    tierName: string;
    status: string;
    interval: string;
    createdAt: string;
    canceledAt: string | null;
  }[];

  lessonsCompleted: number;
  milestonesCompleted: number;
  milestoneProgress: {
    completed: boolean;
    completedAt: string | null;
    milestone: { title: string; position: number; path: string };
  }[];
  activationComplete: number;
  activationTotal: number;

  postsCount: number;
  commentsCount: number;
  eventsAttended: number;

  purchases: {
    id: string;
    amount: number;
    status: string;
    createdAt: string;
    product: { title: string; slug: string };
  }[];
  ltv: number;

  emailLogs: { id: string; template: string; sentAt: string }[];

  feedback: {
    id: string;
    triggerPoint: string;
    response: string;
    responseText: string | null;
    createdAt: string;
  }[];
  testimonials: {
    id: string;
    biggestWin: string;
    approved: boolean;
    createdAt: string;
  }[];

  adminNotes: AdminNoteData[];

  referrals: {
    id: string;
    status: string;
    referredEmail: string | null;
    convertedAt: string | null;
  }[];

  intake: ClientIntakeData | null;

  serverProfile: {
    serverName: string;
    serverStage: string;
    serverType: string;
    bio: string;
    goals: string;
    blockers: string;
    discordUrl: string;
    websiteUrl: string;
    storeUrl: string;
    updatedAt: string;
  } | null;

  teamMembers: {
    name: string;
    email: string | null;
    seatRole: string;
  }[];

  activityLog: {
    type: string;
    title: string;
    actor: string | null;
    at: string;
  }[];
}

// Legacy "entrepreneur" rows render as "Script Creator". Never persisted going forward.
export const PATH_LABELS: Record<string, string> = {
  server_owner: "Server Creator",
  developer: "Script Creator",
  entrepreneur: "Script Creator",
};

export const NOTE_TYPE_LABELS: Record<
  string,
  { label: string; color: string }
> = {
  general: { label: "General", color: "bg-muted text-muted-foreground" },
  call_notes: { label: "Call Notes", color: "bg-info/10 text-info" },
  escalation: {
    label: "Escalation",
    color: "bg-destructive/10 text-destructive",
  },
  win: { label: "Win", color: "bg-success/10 text-success" },
};

export function formatDate(dateStr: string): string {
  return new Date(dateStr).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

export function formatRelative(dateStr: string | null): string {
  if (!dateStr) return "Never";
  const diffDays = Math.floor(
    (Date.now() - new Date(dateStr).getTime()) / 86_400_000,
  );
  if (diffDays === 0) return "Today";
  if (diffDays === 1) return "Yesterday";
  if (diffDays < 30) return `${diffDays}d ago`;
  if (diffDays < 365) return `${Math.floor(diffDays / 30)}mo ago`;
  return `${Math.floor(diffDays / 365)}y ago`;
}

export function formatCents(cents: number): string {
  return `$${(cents / 100).toFixed(2)}`;
}

