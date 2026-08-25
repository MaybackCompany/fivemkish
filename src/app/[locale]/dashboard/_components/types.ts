import type { UserPath } from "@/lib/user-path";
import type { PublicTool } from "@/lib/tools-config";
import type { DiscordClaimState } from "@/components/dashboard/DiscordRoleClaimCard";
import type { ReferralData as ReferralDataModel } from "@/lib/affiliates";
import type {
  ModuleAccess,
  ModuleKey,
  ModuleState,
  EntitlementTier,
  Cadence,
} from "@/lib/access-control";

// Re-export the canonical entitlement types so dashboard consumers import them
// from one place (the data contract owns the shapes; UI just renders them).
export type { ModuleAccess, ModuleKey, ModuleState, EntitlementTier, Cadence };

export type PathValue = UserPath;

export interface Milestone {
  id: string;
  path: string;
  position: number;
  title: string;
  description: string;
  completed: boolean;
  completedAt: string | null;
}

export interface MilestonesResponse {
  selectedPath: PathValue | null;
  milestones: Milestone[];
  currentStep: number;
}

export interface ActivitySummary {
  milestonesCompleted: number;
  activationTasksDone: number;
  lessonsCompleted: number;
  /** Real tier name from the billing source of truth; null for non-members. */
  subscriptionTier: string | null;
  /** Cadence string ("monthly" | "yearly" | "lifetime"); null for non-members. */
  subscriptionBilling: string | null;
  subscriptionStatus: string | null;
  nextBillingDate: string | null;
  // ── Canonical entitlement contract (from /api/user/activity) ──────────────
  /** True when the entitlement comes from a lifetime purchase. */
  isLifetime: boolean;
  /** Resolved membership tier = MAX(Discord roles, payment). */
  tier: EntitlementTier;
  /** Resolved billing cadence, or null (1:1 / none / unknown). */
  cadence: Cadence | null;
  /** Live admin (Director role or break-glass email). */
  isAdmin: boolean;
  /** Paying member (tier above "none"/"oneToOne") OR admin. */
  isMember: boolean;
  /** Live `Tier · Cadence` label, e.g. "Elite · Yearly" or "Free · locked". */
  planLabel: string;
  /** The 9-module access record: unlocked | locked | hidden per module. */
  modules: ModuleAccess;
}

export interface PurchasedProduct {
  id: string;
  title: string;
  slug: string;
  price: number;
  type: string;
  coverImage: string | null;
  createdAt: string;
  status: string;
  deliveryChannel: string;
  ticket: { id: string; status: string } | null;
}

export interface DashboardNextAction {
  title: string;
  description: string;
  href: string;
}

// Canonical referral model lives in src/lib/affiliates.ts — shared by the
// dashboard ReferralWidget, account ReferralsSection, and affiliate dashboard.
export type { ReferralData } from "@/lib/affiliates";

/**
 * Server-fetched first paint for the dashboard. Built by the direct server
 * loader, then passed to DashboardClient with no dashboard API round trips.
 */
export interface DashboardInitialData {
  viewer: {
    name: string | null;
    username: string | null;
    image: string | null;
  };
  milestones: MilestonesResponse | null;
  activity: ActivitySummary | null;
  referrals: ReferralDataModel | null;
  discordClaim: DiscordClaimState | null;
  purchases: PurchasedProduct[];
  continueLearning: ContinueLearning | null;
  /** Single next event for the hero card; null when none upcoming. */
  nextEvent: NextEvent | null;
  nextAction: DashboardNextAction | null;
  /**
   * Curated tools for BOTH personas' resolved audiences
   * (pathToToolAudience(persona)), keyed by persona so the client can swap
   * the tools grid instantly on a persona switch with zero network round
   * trip. Empty array when the Tool migration is unapplied or that
   * audience has none — the strip renders nothing for that persona.
   */
  toolsByPersona: Record<UserPath, PublicTool[]>;
}

export interface ContinueLearning {
  courseSlug: string;
  courseTitle: string;
  lessonTitle: string;
  moduleTitle: string;
  /** 1-based module ordinal within the course (modules ordered by position). */
  moduleNumber: number;
  /** 1-based lesson ordinal across the whole course. */
  lessonNumber: number;
  /** Total lessons in the course. */
  totalLessons: number;
  /** Completed lessons in this course by the viewer. */
  completedLessons: number;
  /** Direct resume URL (path-only, locale prefixed by the consumer). */
  resumeHref: string;
}

/**
 * The single next event surfaced on the dashboard hero/card. Built from the
 * real Event row + the viewer's own RSVP. Optional fields are omitted (never
 * faked) when the underlying column is empty.
 */
export interface NextEvent {
  id: string;
  title: string;
  startTime: string;
  endTime: string | null;
  timezone: string;
  /** Host display name from the event creator join; null when unavailable. */
  host: string | null;
  goingCount: number;
  /** True when the viewer has a "going" RSVP for this event. */
  viewerGoing: boolean;
}
