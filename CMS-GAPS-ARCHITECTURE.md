# CMS / Portal Gaps — Architecture & Phased Build Plan

Source of truth for closing the five capability gaps on top of the **existing** admin + member systems.
Stack: Next.js 16 (App Router/RSC) · Prisma (MariaDB) · Stripe · NextAuth v5.

## How to read this doc

Each recommendation is tagged:

- **[VERIFIED]** — backed by primary sources (Stripe docs), adversarially verified (3-vote). Safe to build to.
- **[JUDGMENT]** — engineering opinion grounded in the existing schema + standard patterns. The deep-research pass could **not** verify competitor (Skool/Circle/Kajabi) internals — every help-doc claim was refuted at verification — so treat these as our design, not "industry best practice."
- **[RE-VERIFY]** — a specific thing to confirm against docs **before** writing code (called out inline).

---

## 0. What already exists (extend, do not rebuild)

| Concern | Existing model / route |
|---|---|
| Courses / video | `Course → Module → Lesson` (+ `LessonProgress`), full admin CRUD at `/admin/courses` |
| Events | `Event` (recurring/rrule, timezone) + `EventRsvp` + `EventException`, admin CRUD at `/admin/events`, member `/calendar` |
| Community | `Post` (isPinned/isLocked/postType) + `Comment` + `Like` + `Category`, member `/community` |
| Commerce | `Product`, `Subscription`, `SubscriptionTier` (has `permissionLevel`), `Purchase`, Stripe portal at `/billing` |
| Access | `AccessGrant` (user×course/product, expires/revoke), `AccessCode`, `User.permissionLevel` |
| Leads | `Lead` (+ `LeadEmail`) — **now surfaced** at `/admin/leads` |

Gating primitive already in place: **`permissionLevel` (0–5)** on `User`, `SubscriptionTier`, and `Course`. Reuse it everywhere below.

---

## 1. Resources library / digital resource hub  **[JUDGMENT]**

A browsable hub of downloadable resources (files, links, templates), tier-gated, admin-managed. Distinct from lesson attachments, but the model also allows attaching to a lesson.

### Data model
```prisma
model Resource {
  id            String   @id @default(cuid())
  title         String
  slug          String   @unique
  description   String?  @db.Text
  kind          String   // "file" | "link" | "template"
  // storage: private R2 object for files; external href for links
  fileKey       String?  // R2 object key (private bucket) when kind="file"
  fileSize      Int?
  mimeType      String?
  externalUrl   String?  // when kind="link"/"template"
  thumbnailUrl  String?
  // gating — mirror Course
  permissionLevel Int     @default(1)   // 0=public,1=free,2-5=paid tiers
  productId     String?  // optional: also unlockable via one-time purchase
  published     Boolean  @default(false)
  // optional classroom attachment
  lessonId      String?
  categoryId    String?
  position      Int      @default(0)
  downloadCount Int      @default(0)
  createdById   String
  createdAt     DateTime @default(now())
  updatedAt     DateTime @updatedAt

  category ResourceCategory? @relation(fields: [categoryId], references: [id])
  lesson   Lesson?           @relation(fields: [lessonId], references: [id])
  @@index([permissionLevel, published])
}

model ResourceCategory {
  id        String     @id @default(cuid())
  name      String
  slug      String     @unique
  emoji     String?
  position  Int        @default(0)
  resources Resource[]
}
```

### Storage — files via private R2 + presigned URLs  **[VERIFIED pattern: Cloudflare R2 S3 presigned URLs]**
- Files live in a **private** R2 bucket. Never store binaries in MariaDB (cost, backups, egress).
- **Upload (admin):** server issues a presigned `PUT` URL (short TTL), browser uploads direct to R2, then admin saves the returned `fileKey`.
- **Download (member):** a server route checks entitlement (`permissionLevel`/`AccessGrant`) then issues a short-TTL presigned `GET` (e.g. 60s). The bucket is never public → gating cannot be bypassed by sharing a URL.

### Entitlement check (reuse existing)
`canAccess(user, resource) = user.permissionLevel >= resource.permissionLevel || hasGrant(user, resource.productId)`.

### Admin UX
`/admin/resources` mirroring `/admin/courses`: table + create/edit drawer (title, kind, upload-or-URL, category, min tier, publish toggle). "Attach to lesson" optional select.

### Member UX
`/resources` — category-filtered grid; locked cards show a tier badge + upgrade CTA instead of the download button (never 404 a gated file).

### Pitfalls
- Don't proxy large files through the Next server — presign and redirect.
- Validate `mimeType`/size server-side before issuing the upload URL.
- Tier change must re-evaluate access at **download time**, not cache an entitlement.

---

## 2. Promotions & limited-time discounts (Stripe)  **[VERIFIED — Stripe object model]**

Stripe's model is a **two-layer** system (all of §2 object-model facts are primary-sourced + verified):

- **Coupon** = the discount logic. `percent_off` (float) **XOR** `amount_off` (integer) + `currency` (3-letter ISO). `duration` ∈ **`once` | `forever` | `repeating`**; `repeating` requires `duration_in_months`. Coupon-level caps: `redeem_by`, `max_redemptions`.
- **PromotionCode** = the customer-facing redeemable code that **wraps** a coupon. Many codes → one coupon. Per-code: `expires_at`, `max_redemptions`, and `restrictions.{first_time_transaction, minimum_amount, minimum_amount_currency}`.
- **Nested caps:** a code's `expires_at` can't exceed the coupon's `redeem_by`; a code's `max_redemptions` can't exceed the coupon's. (One-time code = `max_redemptions: 1`.)
- **`first_time_transaction`** is *stricter than "never paid"*: it blocks anyone who merely **initiated a PaymentIntent** (even failed) or **started a trial** (even canceled). Plan messaging around that.
- **Code charset:** `[a-zA-Z0-9-]`, max 500, **case-insensitive unique per customer** → normalize to uppercase + Zod-validate at the API boundary.
- **API version caveat:** access the coupon at `promotionCode.promotion.coupon` (nested, `type:"coupon"`) on API `2025-09-30.clover`+; older pinned versions use flat `promotion_code.coupon`. **Confirm the app's pinned Stripe API version before writing access code.**

### Local data model (mirror Stripe + record redemptions)
```prisma
model Promotion {
  id                String    @id @default(cuid())
  name              String    // internal campaign name
  code              String    @unique // uppercase-normalized customer code
  stripeCouponId    String
  stripePromotionCodeId String?
  // mirror of coupon logic (for display + reporting; Stripe is source of truth)
  percentOff        Float?
  amountOff         Int?
  currency          String?
  duration          String    // "once" | "forever" | "repeating"
  durationInMonths  Int?
  // scheduling + caps
  startsAt          DateTime? // UI-only: when to START showing the offer
  expiresAt         DateTime? // mirrors code expires_at / coupon redeem_by
  maxRedemptions    Int?
  firstTimeOnly     Boolean   @default(false)
  minimumAmount     Int?
  active            Boolean   @default(true)
  redemptions       PromotionRedemption[]
  createdAt         DateTime  @default(now())
}

model PromotionRedemption {
  id           String   @id @default(cuid())
  promotionId  String
  userId       String?
  stripeCustomerId String?
  invoiceId    String?
  amountOff    Int?
  createdAt    DateTime @default(now())
  promotion    Promotion @relation(fields: [promotionId], references: [id])
  @@index([promotionId])
}
```
Stripe remains source of truth for enforcement; the local rows are for admin reporting, urgency UI, and abuse tracking.

### Admin UX
`/admin/promotions`: create campaign → server calls Stripe `POST /v1/coupons` then `POST /v1/promotion_codes` (`promotion[type]=coupon`, `promotion[coupon]=…`), persists a `Promotion`. List shows live redemption counts.

### Checkout + urgency UX  **[RE-VERIFY before coding]**
- The **Checkout Session discount surface** (whether `allow_promotion_codes:true` renders an input, pre-applying via the `discounts` array, stacking rules) was **NOT verified** — every claim was refuted/abstained. **Re-verify against** `https://docs.stripe.com/payments/checkout/discounts` before implementing the apply path.
- Countdown/urgency banner is a **design** recommendation (not researched): drive it from `Promotion.startsAt/expiresAt`; show a real deadline only when one exists. **No fake scarcity** (per brand rules).

### Webhooks  **[RE-VERIFY / open]**
Research did **not** confirm which events to record redemptions from. Before coding, confirm the right signal (likely `customer.discount.created` and/or `invoice.payment_succeeded` carrying the discount) and write `PromotionRedemption` from the webhook, idempotently.

### Pitfalls
- Don't reimplement discount math — let Stripe apply it; mirror for display only.
- Normalize code case before persisting (case-insensitive uniqueness collision).
- `first_time_transaction` will reject "curious but new" users — message it.

---

## 3. Calendar Events → pinned Community posts  **[JUDGMENT]**

Surface an `Event` as an auto-created, auto-pinned `Post` so the community feed advertises upcoming events with RSVP inline.

### Linking (one new nullable FK, reuse `Post`)
```prisma
// Post: add
eventId  String?  @unique   // set when this post represents an event
// Event: add
communityPostId String? @unique
```
- On **event publish**: create a `Post` (system/admin author, `Category="Events"`, `isPinned=true`, `postType="event"`), link both FKs.
- **Lifecycle:** keep pinned while `now < endTime`; a scheduled job (cron/route) sets `isPinned=false` after the event ends (optionally append a "recording" comment). Unpublish/delete event → unpin/soft-archive the post.
- **RSVP from feed:** the event-post renders the existing RSVP control, hitting the existing `EventRsvp` API — no new RSVP model.

### Pitfalls
- Idempotency: republishing must not spawn duplicate posts (guard on `communityPostId`).
- Recurring events: pin the **series**, not every instance (one post, "next occurrence" shown).
- Keep `likeCount`/`commentCount` working on the event-post (it's a normal Post).

---

## 4. Meetings / 1:1 booking  **[JUDGMENT — recommend embed]**

For a small team, **embed Cal.com** (or Calendly) rather than building availability/booking from scratch; persist a thin local record via webhook.

- **Embed** the booking widget on a gated `/coaching` page (tier-restricted).
- **Webhook** (`BOOKING_CREATED`/`CANCELLED`) → upsert a local `Meeting` (userId, externalBookingId, startsAt, status) for the member's dashboard + reminders.
- **Reminders:** Cal.com sends email natively; for Discord, fan out from the webhook.
```prisma
model Meeting {
  id               String   @id @default(cuid())
  userId           String?
  externalBookingId String  @unique
  provider         String   @default("cal.com")
  title            String?
  startsAt         DateTime
  endsAt           DateTime?
  status           String   // "booked" | "cancelled" | "completed"
  createdAt        DateTime @default(now())
}
```
- **Build-native only if** you outgrow the embed (custom flows, no third-party dependency). Higher cost: availability, timezones, calendar sync, reminders.

### Pitfalls
- Map the booking to a member by email at webhook time (may be a `Lead`, not yet a `User`).
- Gate the booking page by tier *before* the embed loads.

---

## 5. Admin authoring + member self-service  **[JUDGMENT]**

### Admin "Create" affordances
- A single **"+ Create"** menu in the admin top bar → Resource / Lesson / Event / Promotion / Post.
- **"Add lesson to course":** inline within `/admin/courses/[id]` (already CRUD) — add a "video URL or upload" row to a module.
- **"Add event that pins to community":** a single **"Pin to community"** toggle on the event editor (drives §3).
- **"Add resource":** `/admin/resources` drawer (§1).

### Member self-service (mostly exists)
- Profile/account (`/account`), billing (Stripe portal `/billing`), classroom (`/classroom`), calendar (`/calendar`), community (`/community`).
- **Add:** `/resources` (member view of §1). Everything else is already member-accessible.

### Pitfall
- Don't fork a second design system for admin — reuse the shadcn primitives already in `/admin/*`.

---

## 6. Recommended phased build sequence

Ordered by **value ÷ risk** (self-contained first, external-dependency last):

1. **Resources library (§1)** — self-contained, immediate member value, admin CRUD mirrors courses, only new infra is an R2 bucket. **Ship first.**
2. **Event → community pin (§3)** — tiny (2 FKs + publish hook + cron), high delight, reuses Event+Post+RSVP. **Quick win.**
3. **Promotions engine (§2)** — biggest revenue lever, object-model is verified, **but** gated on two RE-VERIFY items (Checkout discount surface + redemption webhook). Do the 30-min Stripe doc re-verify, then build.
4. **Meetings (§4)** — embed Cal.com; low build but adds an external dependency + webhook. Build when 1:1s are actually offered.

Admin-authoring UX (§5) is **not** a separate phase — fold each affordance into its feature's phase.

### Cross-cutting prerequisites
- Provision a **private R2 bucket** + credentials (Phase 1).
- Confirm the app's **pinned Stripe API version** (Phase 3).
- Decide **cron** mechanism for unpinning ended events (Phase 2) — Vercel Cron or a route hit by a scheduler.

---

## 7. Open questions to resolve before coding

1. **Stripe Checkout discount surface** — re-verify `allow_promotion_codes`, `discounts[]` pre-apply, and stacking at `docs.stripe.com/payments/checkout/discounts`. *(blocks §2)*
2. **Redemption webhook** — which event records a redemption against a member? *(blocks §2 reporting)*
3. **Stripe API version** pinned in this app — determines `promotion.coupon` access path. *(blocks §2)*
4. **R2 vs existing storage** — is a Cloudflare R2 (or S3) bucket already provisioned, or net-new? *(blocks §1)*
5. **Meetings** — are 1:1s offered now, or defer §4 entirely?

---

### Research provenance
Deep-research pass: 30 sources → 130 claims → 25 verified (13 confirmed / 12 killed). **Only Stripe object-model claims survived** adversarial verification; competitor-architecture (Skool/Circle/Kajabi) help-doc claims were all refuted, so §1/§3/§4/§5 are engineering judgment, not cited precedent. Primary Stripe sources: `docs.stripe.com/billing/subscriptions/coupons`, `/api/coupons/object`, `/api/promotion_codes/{object,create}`.

