import { NextRequest, NextResponse } from "next/server";
import { BRAND_METRICS } from "@/lib/brand";
import { db } from "@/lib/db";
import { sendEmail } from "@/lib/email";
import { EmailSender } from "@/lib/email/sender";
import { normalizePath } from "@/lib/user-path";

// ─── Helpers ────────────────────────────────────────────────

async function hasEmailBeenSent(
  userId: string,
  template: string,
): Promise<boolean> {
  const existing = await db.emailLog.findUnique({
    where: { userId_template: { userId, template } },
  });
  return !!existing;
}

async function logEmail(userId: string, template: string): Promise<void> {
  await db.emailLog.create({ data: { userId, template } });
}

function hoursAgo(hours: number): Date {
  return new Date(Date.now() - hours * 60 * 60 * 1000);
}

function daysAgo(days: number): Date {
  return new Date(Date.now() - days * 24 * 60 * 60 * 1000);
}

// ─── GET /api/cron/check-triggers ───────────────────────────

export async function GET(req: NextRequest) {
  const authHeader = req.headers.get("authorization");
  const secret = authHeader?.startsWith("Bearer ") ? authHeader.slice(7) : null;
  if (secret !== process.env.CRON_SECRET) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  let triggered = 0;
  let skipped = 0;
  let errors = 0;

  // ── 0. Welcome Day 1 Nudge (18-36h after signup, no task done yet) ──
  //
  // Fills the gap between the Day 0 webhook email and the Day 2 activation
  // reminder. Single-task focus removes decision load. Dedup via welcome_day1.

  try {
    const day1Users = await db.user.findMany({
      where: {
        createdAt: { gt: hoursAgo(36), lt: hoursAgo(18) },
        selectedPath: { not: null },
        emailOptOut: false,
        email: { not: null },
      },
      select: { id: true, email: true, displayName: true, selectedPath: true },
    });

    for (const user of day1Users) {
      try {
        if (await hasEmailBeenSent(user.id, "welcome_day1")) {
          skipped++;
          continue;
        }

        // Skip if any activation task is already done — momentum already exists
        const anyProgress = await db.userActivationProgress.findFirst({
          where: { userId: user.id },
          select: { id: true },
        });
        if (anyProgress) {
          skipped++;
          continue;
        }

        const day1Task = await db.activationTask.findUnique({
          where: { path_dayNumber: { path: user.selectedPath!, dayNumber: 1 } },
          select: { title: true },
        });
        if (!day1Task) {
          skipped++;
          continue;
        }

        const result = await EmailSender.send(
          "welcome.sendWelcome_Day1",
          { userId: user.id, email: user.email! },
          {
            displayName: user.displayName ?? "",
            path: user.selectedPath ? normalizePath(user.selectedPath) : null,
            firstTaskTitle: day1Task.title,
          },
        );

        if (result.success) {
          await logEmail(user.id, "welcome_day1");
          triggered++;
        } else {
          errors++;
        }
      } catch {
        errors++;
      }
    }
  } catch {
    errors++;
  }

  // ── 1. Activation Reminder (48-72h after signup, Day 1 not done) ──

  try {
    const reminderUsers = await db.user.findMany({
      where: {
        createdAt: { gt: hoursAgo(72), lt: hoursAgo(48) },
        selectedPath: { not: null },
        emailOptOut: false,
        email: { not: null },
      },
      select: { id: true, email: true, selectedPath: true },
    });

    for (const user of reminderUsers) {
      try {
        if (await hasEmailBeenSent(user.id, "activation_reminder_day2")) {
          skipped++;
          continue;
        }

        // Check if Day 1 task is complete
        const day1Task = await db.activationTask.findUnique({
          where: { path_dayNumber: { path: user.selectedPath!, dayNumber: 1 } },
        });

        if (!day1Task) {
          skipped++;
          continue;
        }

        const day1Progress = await db.userActivationProgress.findUnique({
          where: { userId_taskId: { userId: user.id, taskId: day1Task.id } },
        });

        if (day1Progress) {
          skipped++; // Already completed Day 1
          continue;
        }

        const pathLabel = formatPathLabel(user.selectedPath!);
        const taskUrl = day1Task.actionUrl ?? "/dashboard";

        const result = await EmailSender.send(
          "email.sendActivationReminder",
          { userId: user.id, email: user.email! },
          { pathLabel, taskTitle: day1Task.title, taskUrl },
        );

        if (result.success) {
          await logEmail(user.id, "activation_reminder_day2");
          triggered++;
        } else {
          errors++;
        }
      } catch {
        errors++;
      }
    }
  } catch {
    errors++;
  }

  // ── 1b. Activation Reminder Day 4 (96h after signup) ──

  try {
    const day4Users = await db.user.findMany({
      where: {
        createdAt: { gt: hoursAgo(120), lt: hoursAgo(96) },
        selectedPath: { not: null },
        emailOptOut: false,
        email: { not: null },
      },
      select: { id: true, email: true, selectedPath: true },
    });

    for (const user of day4Users) {
      try {
        if (await hasEmailBeenSent(user.id, "activation_reminder_day4")) {
          skipped++;
          continue;
        }

        // Find next incomplete activation task
        const completedTaskIds = (
          await db.userActivationProgress.findMany({
            where: { userId: user.id },
            select: { taskId: true },
          })
        ).map((p) => p.taskId);

        const nextTask = await db.activationTask.findFirst({
          where: {
            path: user.selectedPath!,
            id: { notIn: completedTaskIds.length > 0 ? completedTaskIds : ["__none__"] },
          },
          orderBy: { dayNumber: "asc" },
        });

        if (!nextTask) {
          skipped++; // All tasks complete
          continue;
        }

        const pathLabel = formatPathLabel(user.selectedPath!);
        const taskUrl = nextTask.actionUrl ?? "/dashboard";

        const result = await EmailSender.send(
          "email.sendActivationReminderDay4",
          { userId: user.id, email: user.email! },
          { pathLabel, taskTitle: nextTask.title, taskUrl },
        );

        if (result.success) {
          await logEmail(user.id, "activation_reminder_day4");
          triggered++;
        } else {
          errors++;
        }
      } catch {
        errors++;
      }
    }
  } catch {
    errors++;
  }

  // ── 1c. Activation Reminder Day 6 (144h after signup) ──

  try {
    const day6Users = await db.user.findMany({
      where: {
        createdAt: { gt: hoursAgo(168), lt: hoursAgo(144) },
        selectedPath: { not: null },
        emailOptOut: false,
        email: { not: null },
      },
      select: { id: true, email: true, selectedPath: true },
    });

    for (const user of day6Users) {
      try {
        if (await hasEmailBeenSent(user.id, "activation_reminder_day6")) {
          skipped++;
          continue;
        }

        // Find next incomplete activation task
        const completedTaskIds = (
          await db.userActivationProgress.findMany({
            where: { userId: user.id },
            select: { taskId: true },
          })
        ).map((p) => p.taskId);

        const remainingTasks = await db.activationTask.findMany({
          where: {
            path: user.selectedPath!,
            id: { notIn: completedTaskIds.length > 0 ? completedTaskIds : ["__none__"] },
          },
          orderBy: { dayNumber: "asc" },
        });

        if (remainingTasks.length === 0) {
          skipped++; // All tasks complete
          continue;
        }

        const pathLabel = formatPathLabel(user.selectedPath!);
        // Reference the first remaining task
        const taskUrl = remainingTasks[0].actionUrl ?? "/dashboard";

        const result = await EmailSender.send(
          "email.sendActivationReminderDay6",
          { userId: user.id, email: user.email! },
          { pathLabel, taskTitle: remainingTasks[0].title, taskUrl },
        );

        if (result.success) {
          await logEmail(user.id, "activation_reminder_day6");
          triggered++;
        } else {
          errors++;
        }
      } catch {
        errors++;
      }
    }
  } catch {
    errors++;
  }

  // ── 2. Activation Complete (all 7 tasks done) ──

  try {
    const pathTypes = ["server_owner", "developer"];

    for (const path of pathTypes) {
      const tasks = await db.activationTask.findMany({
        where: { path },
        select: { id: true },
      });

      if (tasks.length === 0) continue;

      // Find users on this path who haven't received the email
      const usersOnPath = await db.user.findMany({
        where: {
          selectedPath: path,
          emailOptOut: false,
          email: { not: null },
        },
        select: { id: true, email: true, displayName: true },
      });

      for (const user of usersOnPath) {
        try {
          if (await hasEmailBeenSent(user.id, "activation_complete")) {
            skipped++;
            continue;
          }

          const completedCount = await db.userActivationProgress.count({
            where: {
              userId: user.id,
              taskId: { in: tasks.map((t) => t.id) },
            },
          });

          if (completedCount < tasks.length) {
            skipped++;
            continue;
          }

          const result = await EmailSender.send(
            "email.sendActivationComplete",
            { userId: user.id, email: user.email! },
            { displayName: user.displayName },
          );

          if (result.success) {
            await logEmail(user.id, "activation_complete");
            triggered++;
          } else {
            errors++;
          }
        } catch {
          errors++;
        }
      }
    }
  } catch {
    errors++;
  }

  // ── 2b. Value drip Day 8 (192h after signup) ──

  try {
    const day8Users = await db.user.findMany({
      where: {
        createdAt: { gt: hoursAgo(216), lt: hoursAgo(192) },
        emailOptOut: false,
        email: { not: null },
      },
      select: { id: true, email: true, displayName: true },
    });

    for (const user of day8Users) {
      try {
        if (await hasEmailBeenSent(user.id, "drip_day8")) {
          skipped++;
          continue;
        }
        const result = await EmailSender.send(
          "drip.sendDrip_Day8",
          { userId: user.id, email: user.email! },
          { displayName: user.displayName },
        );
        if (result.success) {
          await logEmail(user.id, "drip_day8");
          triggered++;
        } else {
          errors++;
        }
      } catch {
        errors++;
      }
    }
  } catch {
    errors++;
  }

  // ── 2c. Value drip Day 10 (240h after signup) ──

  try {
    const day10Users = await db.user.findMany({
      where: {
        createdAt: { gt: hoursAgo(264), lt: hoursAgo(240) },
        emailOptOut: false,
        email: { not: null },
      },
      select: { id: true, email: true, displayName: true },
    });

    for (const user of day10Users) {
      try {
        if (await hasEmailBeenSent(user.id, "drip_day10")) {
          skipped++;
          continue;
        }
        const result = await EmailSender.send(
          "drip.sendDrip_Day10",
          { userId: user.id, email: user.email! },
          { displayName: user.displayName },
        );
        if (result.success) {
          await logEmail(user.id, "drip_day10");
          triggered++;
        } else {
          errors++;
        }
      } catch {
        errors++;
      }
    }
  } catch {
    errors++;
  }

  // ── 2d. Strategy-call handoff Day 12 (288h after signup) ──

  try {
    const day12Users = await db.user.findMany({
      where: {
        createdAt: { gt: hoursAgo(312), lt: hoursAgo(288) },
        emailOptOut: false,
        email: { not: null },
      },
      select: { id: true, email: true, displayName: true },
    });

    for (const user of day12Users) {
      try {
        if (await hasEmailBeenSent(user.id, "drip_day12")) {
          skipped++;
          continue;
        }
        const result = await EmailSender.send(
          "drip.sendDrip_Day12",
          { userId: user.id, email: user.email! },
          { displayName: user.displayName },
        );
        if (result.success) {
          await logEmail(user.id, "drip_day12");
          triggered++;
        } else {
          errors++;
        }
      } catch {
        errors++;
      }
    }
  } catch {
    errors++;
  }

  // ── 3. Inactive 7 days (active subscribers) ──

  try {
    const inactive7dUsers = await db.user.findMany({
      where: {
        emailOptOut: false,
        email: { not: null },
        lastActiveAt: { lt: daysAgo(7) },
        subscriptions: {
          some: { status: "active" },
        },
      },
      select: { id: true, email: true, selectedPath: true },
    });

    for (const user of inactive7dUsers) {
      try {
        if (await hasEmailBeenSent(user.id, "inactive_7d")) {
          skipped++;
          continue;
        }

        const pathLabel = formatPathLabel(user.selectedPath ?? "member");

        // Find next incomplete activation task or milestone
        let nextTask = "your next lesson";
        let taskUrl = "/dashboard";

        if (user.selectedPath) {
          const completedTaskIds = (
            await db.userActivationProgress.findMany({
              where: { userId: user.id },
              select: { taskId: true },
            })
          ).map((p) => p.taskId);

          const nextActivationTask = await db.activationTask.findFirst({
            where: {
              path: user.selectedPath,
              id: { notIn: completedTaskIds.length > 0 ? completedTaskIds : ["__none__"] },
            },
            orderBy: { dayNumber: "asc" },
          });

          if (nextActivationTask) {
            nextTask = nextActivationTask.title;
            taskUrl = nextActivationTask.actionUrl ?? "/dashboard";
          }
        }

        const result = await EmailSender.send(
          "email.sendInactiveReminder7d",
          { userId: user.id, email: user.email! },
          { pathLabel, nextTask, taskUrl },
        );

        if (result.success) {
          await logEmail(user.id, "inactive_7d");
          triggered++;
        } else {
          errors++;
        }
      } catch {
        errors++;
      }
    }
  } catch {
    errors++;
  }

  // ── 4. Inactive 14 days (active subscribers) ──

  try {
    const inactive14dUsers = await db.user.findMany({
      where: {
        emailOptOut: false,
        email: { not: null },
        lastActiveAt: { lt: daysAgo(14) },
        subscriptions: {
          some: { status: "active" },
        },
      },
      select: { id: true, email: true, selectedPath: true },
    });

    for (const user of inactive14dUsers) {
      try {
        if (await hasEmailBeenSent(user.id, "inactive_14d")) {
          skipped++;
          continue;
        }

        const pathLabel = formatPathLabel(user.selectedPath ?? "member");

        const result = await EmailSender.send(
          "email.sendInactiveReminder14d",
          { userId: user.id, email: user.email! },
          { pathLabel },
        );

        if (result.success) {
          await logEmail(user.id, "inactive_14d");
          triggered++;
        } else {
          errors++;
        }
      } catch {
        errors++;
      }
    }
  } catch {
    errors++;
  }

  // ── 4b. Inactive 21 days (active subscribers) ──

  try {
    const inactive21dUsers = await db.user.findMany({
      where: {
        emailOptOut: false,
        email: { not: null },
        lastActiveAt: { lt: daysAgo(21) },
        subscriptions: {
          some: { status: "active" },
        },
      },
      select: { id: true, email: true, selectedPath: true },
    });

    for (const user of inactive21dUsers) {
      try {
        if (await hasEmailBeenSent(user.id, "inactive_21d")) {
          skipped++;
          continue;
        }

        const pathLabel = formatPathLabel(user.selectedPath ?? "member");

        const result = await EmailSender.send(
          "email.sendInactiveReminder21d",
          { userId: user.id, email: user.email! },
          { pathLabel },
        );

        if (result.success) {
          await logEmail(user.id, "inactive_21d");
          triggered++;
        } else {
          errors++;
        }
      } catch {
        errors++;
      }
    }
  } catch {
    errors++;
  }

  // ── 4c. Inactive 30 days (active subscribers) ──

  try {
    const inactive30dUsers = await db.user.findMany({
      where: {
        emailOptOut: false,
        email: { not: null },
        lastActiveAt: { lt: daysAgo(30) },
        subscriptions: {
          some: { status: "active" },
        },
      },
      select: { id: true, email: true, selectedPath: true },
    });

    for (const user of inactive30dUsers) {
      try {
        if (await hasEmailBeenSent(user.id, "inactive_30d")) {
          skipped++;
          continue;
        }

        const pathLabel = formatPathLabel(user.selectedPath ?? "member");

        const result = await EmailSender.send(
          "email.sendInactiveReminder30d",
          { userId: user.id, email: user.email! },
          { pathLabel },
        );

        if (result.success) {
          await logEmail(user.id, "inactive_30d");
          triggered++;
        } else {
          errors++;
        }
      } catch {
        errors++;
      }
    }
  } catch {
    errors++;
  }

  // ── 4d. Inactive 60 days (active subscribers) ──

  try {
    const inactive60dUsers = await db.user.findMany({
      where: {
        emailOptOut: false,
        email: { not: null },
        lastActiveAt: { lt: daysAgo(60) },
        subscriptions: {
          some: { status: "active" },
        },
      },
      select: { id: true, email: true, selectedPath: true },
    });

    for (const user of inactive60dUsers) {
      try {
        if (await hasEmailBeenSent(user.id, "inactive_60d")) {
          skipped++;
          continue;
        }

        const pathLabel = formatPathLabel(user.selectedPath ?? "member");

        const result = await EmailSender.send(
          "email.sendInactiveReminder60d",
          { userId: user.id, email: user.email! },
          { pathLabel },
        );

        if (result.success) {
          await logEmail(user.id, "inactive_60d");
          triggered++;
        } else {
          errors++;
        }
      } catch {
        errors++;
      }
    }
  } catch {
    errors++;
  }

  // ── 5. Win-back 14 days after cancel ──

  try {
    const cancelledSubs = await db.subscription.findMany({
      where: {
        s…151 tokens truncated… { userId: sub.user.id, email: sub.user.email },
          {},
        );

        if (result.success) {
          await logEmail(sub.user.id, "winback_14d");
          triggered++;
        } else {
          errors++;
        }
      } catch {
        errors++;
      }
    }
  } catch {
    errors++;
  }

  // ── 5b. Win-back 30 days after cancel ──

  try {
    const cancelled30dSubs = await db.subscription.findMany({
      where: {
        status: "canceled",
        canceledAt: { gt: daysAgo(35), lt: daysAgo(28) },
      },
      include: {
        user: {
          select: { id: true, email: true, emailOptOut: true },
        },
      },
    });

    for (const sub of cancelled30dSubs) {
      try {
        if (!sub.user.email || sub.user.emailOptOut) {
          skipped++;
          continue;
        }

        if (await hasEmailBeenSent(sub.user.id, "winback_30d")) {
          skipped++;
          continue;
        }

        const result = await EmailSender.send(
          "email.sendWinback30d",
          { userId: sub.user.id, email: sub.user.email },
          {},
        );

        if (result.success) {
          await logEmail(sub.user.id, "winback_30d");
          triggered++;
        } else {
          errors++;
        }
      } catch {
        errors++;
      }
    }
  } catch {
    errors++;
  }

  // ── 5c. Win-back 60 days after cancel ──

  try {
    const cancelled60dSubs = await db.subscription.findMany({
      where: {
        status: "canceled",
        canceledAt: { gt: daysAgo(65), lt: daysAgo(56) },
      },
      include: {
        user: {
          select: { id: true, email: true, emailOptOut: true },
        },
      },
    });

    for (const sub of cancelled60dSubs) {
      try {
        if (!sub.user.email || sub.user.emailOptOut) {
          skipped++;
          continue;
        }

        if (await hasEmailBeenSent(sub.user.id, "winback_60d")) {
          skipped++;
          continue;
        }

        const result = await EmailSender.send(
          "email.sendWinback60d",
          { userId: sub.user.id, email: sub.user.email },
          {},
        );

        if (result.success) {
          await logEmail(sub.user.id, "winback_60d");
          triggered++;
        } else {
          errors++;
        }
      } catch {
        errors++;
      }
    }
  } catch {
    errors++;
  }

  // ── 5d. Win-back 90 days after cancel ──

  try {
    const cancelled90dSubs = await db.subscription.findMany({
      where: {
        status: "canceled",
        canceledAt: { gt: daysAgo(95), lt: daysAgo(85) },
      },
      include: {
        user: {
          select: { id: true, email: true, emailOptOut: true },
        },
      },
    });

    for (const sub of cancelled90dSubs) {
      try {
        if (!sub.user.email || sub.user.emailOptOut) {
          skipped++;
          continue;
        }

        if (await hasEmailBeenSent(sub.user.id, "winback_90d")) {
          skipped++;
          continue;
        }

        const result = await EmailSender.send(
          "email.sendWinback90d",
          { userId: sub.user.id, email: sub.user.email },
          {},
        );

        if (result.success) {
          await logEmail(sub.user.id, "winback_90d");
          triggered++;
        } else {
          errors++;
        }
      } catch {
        errors++;
      }
    }
  } catch {
    errors++;
  }

  // ── 5e. Day 60 annual conversion (active monthly subs) ──

  try {
    const day60Subs = await db.subscription.findMany({
      where: {
        status: "active",
        interval: "monthly",
        createdAt: { gte: daysAgo(62), lte: daysAgo(60) },
      },
      include: {
        user: { select: { id: true, email: true, displayName: true, emailOptOut: true } },
        tier: {
          select: {
            slug: true,
            price: true,
            yearlyPrice: true,
            stripeYearlyPriceId: true,
          },
        },
      },
    });

    for (const sub of day60Subs) {
      try {
        if (!sub.user.email || sub.user.emailOptOut) {
          skipped++;
          continue;
        }
        if (!sub.tier.yearlyPrice || !sub.tier.stripeYearlyPriceId) {
          skipped++;
          continue;
        }
        if (await hasEmailBeenSent(sub.user.id, "annual_conversion_day60")) {
          skipped++;
          continue;
        }

        const result = await EmailSender.send(
          "drip.sendAnnualConversion_Day60",
          { userId: sub.user.id, email: sub.user.email },
          {
            displayName: sub.user.displayName,
            tierSlug: sub.tier.slug,
            monthlyCents: sub.tier.price,
            yearlyCents: sub.tier.yearlyPrice,
          },
        );

        if (result.success) {
          await logEmail(sub.user.id, "annual_conversion_day60");
          triggered++;
        } else {
          errors++;
        }
      } catch {
        errors++;
      }
    }
  } catch {
    errors++;
  }

  // ── 5f. Dunning Day 3 + 5g. Dunning Day 7 ──────────────────
  //
  // Anchor: the `dunning_day0` EmailLog is created the moment the first
  // payment_failed webhook fires. That timestamp is the true start of the
  // dunning sequence — subscription.updatedAt is not safe to use because
  // Stripe bumps it on every retry attempt, pushing it out of the daily
  // window. Instead: find Day 0 logs in the correct age band, confirm the
  // sub is still past_due, confirm the followup hasn't been sent, send.

  async function runDunningFollowup(
    logTemplate: "dunning_day3" | "dunning_day7",
    ageLowerDays: number,
    ageUpperDays: number,
    campaignId: "dunning.sendDunning_Day3" | "dunning.sendDunning_Day7",
  ) {
    try {
      const day0Logs = await db.emailLog.findMany({
        where: {
          template: "dunning_day0",
          sentAt: { gte: daysAgo(ageUpperDays), lte: daysAgo(ageLowerDays) },
        },
        select: { userId: true },
      });

      if (day0Logs.length === 0) return;

      for (const { userId } of day0Logs) {
        try {
          if (await hasEmailBeenSent(userId, logTemplate)) {
            skipped++;
            continue;
          }
          const sub = await db.subscription.findFirst({
            where: { userId, status: "past_due" },
            orderBy: { updatedAt: "desc" },
            include: {
              user: {
                select: { id: true, email: true, displayName: true, emailOptOut: true },
              },
              tier: { select: { name: true } },
            },
          });
          if (!sub) {
            skipped++;
            continue;
          }
          if (!sub.user.email || sub.user.emailOptOut) {
            skipped++;
            continue;
          }
          // EmailSender dedups + writes the "dunning_dayN" EmailLog key itself
          // (its dedup policy equals this caller's guard key), so we do NOT
          // logEmail here — that would double-write the same key.
          const result = await EmailSender.send(
            campaignId,
            { userId: sub.user.id, email: sub.user.email },
            { displayName: sub.user.displayName, tierName: sub.tier.name },
          );
          if (result.success) {
            triggered++;
          } else {
            errors++;
          }
        } catch {
          errors++;
        }
      }
    } catch {
      errors++;
    }
  }

  await runDunningFollowup("dunning_day3", 3, 4, "dunning.sendDunning_Day3");
  await runDunningFollowup("dunning_day7", 7, 8, "dunning.sendDunning_Day7");

  // ── 5h. Testimonial requests (Day 30 + Day 60) ─────────────
  //
  // Fire 30 days after subscription starts, once the member has cleared 2+
  // milestones (so "biggest win" has a real answer). Day 60 second nudge
  // targets members who still haven't submitted and have hit milestone 4+.
  // Skip anyone who's already submitted — Testimonial table is the source
  // of truth, not EmailLog.

  async function runTestimonialNudge(
    template: "testimonial_request_day30" | "testimonial_request_day60",
    ageLowerDays: number,
    ageUpperDays: number,
    milestoneThreshold: number,
    campaignId: "drip.sendTestimonialRequest_Day30" | "drip.sendTestimonialRequest_Day60",
  ) {
    try {
      const candidates = await db.subscription.findMany({
        where: {
          status: "active",
          createdAt: { gte: daysAgo(ageUpperDays), lte: daysAgo(ageLowerDays) },
        },
        include: {
          user: {
            select: { id: true, email: true, displayName: true, emailOptOut: true },
          },
        },
      });

      for (const sub of candidates) {
        try {
          if (!sub.user.email || sub.user.emailOptOut) {
            skipped++;
            continue;
          }
          if (await hasEmailBeenSent(sub.user.id, template)) {
            skipped++;
            continue;
          }
          const submitted = await db.testimonial.findFirst({
            where: { userId: sub.user.id },
            select: { id: true },
          });
          if (submitted) {
            skipped++;
            continue;
          }
          const milestonesDone = await db.userMilestoneProgress.count({
            where: { userId: sub.user.id, completed: true },
          });
          if (milestonesDone < milestoneThreshold) {
            skipped++;
            continue;
          }
          const result = await EmailSender.send(
            campaignId,
            { userId: sub.user.id, email: sub.user.email },
            { displayName: sub.user.displayName },
          );
          if (result.success) {
            await logEmail(sub.user.id, template);
            triggered++;
          } else {
            errors++;
          }
        } catch {
          errors++;
        }
      }
    } catch {
      errors++;
    }
  }

  await runTestimonialNudge(
    "testimonial_request_day30",
    30,
    32,
    2,
    "drip.sendTestimonialRequest_Day30",
  );
  await runTestimonialNudge(
    "testimonial_request_day60",
    60,
    62,
    4,
    "drip.sendTestimonialRequest_Day60",
  );

  // ── 5i. Behavioral re-engagement (health score driven) ─────
  //
  // Three escalating tiers keyed off the user's healthScore (computed by the
  // health-score cron). Only target active subs 14+ days old — too early and
  // it's noise, not churn signal. Dedup via EmailLog: one send per tier
  // until the score recovers. When recovery happens we clear all three logs
  // so a future slump can re-fire the sequence.

  async function runReengagement(
    template: "reengagement_paused" | "reengagement_stalled" | "reengagement_concierge",
    scoreLowerInclusive: number,
    scoreUpperInclusive: number,
    minSubAgeDays: number,
    campaignId:
      | "reengagement.sendReengagement_Paused"
      | "reengagement.sendReengagement_Stalled"
      | "reengagement.sendReengagement_Concierge",
  ) {
    try {
      const candidates = await db.user.findMany({
        where: {
          healthScore: { gte: scoreLowerInclusive, lte: scoreUpperInclusive },
          emailOptOut: false,
          email: { not: null },
          subscriptions: {
            some: {
              status: "active",
              createdAt: { lte: daysAgo(minSubAgeDays) },
            },
          },
        },
        select: {
          id: true,
          email: true,
          displayName: true,
          subscriptions: {
            where: { status: "active" },
            orderBy: { createdAt: "desc" },
            take: 1,
            select: { tier: { select: { name: true } } },
          },
        },
      });

      for (const user of candidates) {
        try {
          if (!user.email) {
            skipped++;
            continue;
          }
          if (await hasEmailBeenSent(user.id, template)) {
            skipped++;
            continue;
          }
          const tierName = user.subscriptions[0]?.tier.name ?? "Quasar";
          // EmailSender dedups + writes the "reengagement_*" EmailLog key itself
          // (its dedup policy equals this caller's guard key), so we do NOT
          // logEmail here — that would double-write the same key.
          const result = await EmailSender.send(
            campaignId,
            { userId: user.id, email: user.email },
            { displayName: user.displayName, tierName },
          );
          if (result.success) {
            triggered++;
          } else {
            errors++;
          }
        } catch {
          errors++;
        }
      }
    } catch {
      errors++;
    }
  }

  await runReengagement("reengagement_paused", 25, 40, 14, "reengagement.sendReengagement_Paused");
  await runReengagement("reengagement_stalled", 10, 24, 30, "reengagement.sendReengagement_Stalled");
  await runReengagement("reengagement_concierge", 0, 9, 30, "reengagement.sendReengagement_Concierge");

  // ── 5j. Re-engagement reset on recovery ───────────────────
  //
  // When a user's healthScore climbs back to 60+, wipe the reengagement
  // EmailLogs so a future slump can retrigger the sequence. Mirrors the
  // dunning reset pattern in the stripe webhook.

  try {
    const recovered = await db.user.findMany({
      where: { healthScore: { gte: 60 } },
      select: { id: true },
    });
    if (recovered.length > 0) {
      await db.emailLog.deleteMany({
        where: {
          userId: { in: recovered.map((u) => u.id) },
          template: {
            in: ["reengagement_paused", "reengagement_stalled", "reengagement_concierge"],
          },
        },
      });
    }
  } catch {
    errors++;
  }

  // ─── Section 6: Upgrade prompts (Builder → Elite) ────────────────
  try {
    const fourteenDaysAgo = daysAgo(14);
    const thirtyDaysAgo = daysAgo(30);
    const sixteenDaysAgo = daysAgo(16);
    const thirtyTwoDaysAgo = daysAgo(32);

    // Day 14 upgrade prompt: Builder members with 2+ milestones completed
    const proUsers14d = await db.user.findMany({
      where: {
        createdAt: { gte: sixteenDaysAgo, lte: fourteenDaysAgo },
        email: { not: null },
        emailOptOut: false,
      },
      include: {
        subscriptions: { where: { status: "active" } },
        milestoneProgress: { where: { completedAt: { not: null } } },
      },
    });

    for (const user of proUsers14d) {
      try {
        const activeSub = user.subscriptions[0];
        if (!activeSub) continue;

        // Only target Builder members (not Elite)
        const tier = await db.subscriptionTier.findUnique({ where: { id: activeSub.tierId } });
        if (!tier || tier.slug !== "pro") continue;

        const milestonesCompleted = user.milestoneProgress.length;
        if (milestonesCompleted < 2) continue;

        if (await hasEmailBeenSent(user.id, "upgrade_prompt_14d")) { skipped++; continue; }
        await EmailSender.send(
          "email.sendUpgradePrompt14d",
          { userId: user.id, email: user.email! },
          { name: user.displayName, milestonesCompleted },
        );
        await logEmail(user.id, "upgrade_prompt_14d");
        triggered++;
      } catch { errors++; }
    }

    // Day 30 upgrade prompt: Builder members with 3+ milestones completed
    const proUsers30d = await db.user.findMany({
      where: {
        createdAt: { gte: thirtyTwoDaysAgo, lte: thirtyDaysAgo },
        email: { not: null },
        emailOptOut: false,
      },
      include: {
        subscriptions: { where: { status: "active" } },
        milestoneProgress: { where: { completedAt: { not: null } } },
      },
    });

    for (const user of proUsers30d) {
      try {
        const activeSub = user.subscriptions[0];
        if (!activeSub) continue;

        const tier = await db.subscriptionTier.findUnique({ where: { id: activeSub.tierId } });
        if (!tier || tier.slug !== "pro") continue;

        const milestonesCompleted = user.milestoneProgress.length;
        if (milestonesCompleted < 3) continue;

        if (await hasEmailBeenSent(user.id, "upgrade_prompt_30d")) { skipped++; continue; }
        await EmailSender.send(
          "email.sendUpgradePrompt30d",
          { userId: user.id, email: user.email! },
          { name: user.displayName, milestonesCompleted },
        );
        await logEmail(user.id, "upgrade_prompt_30d");
        triggered++;
      } catch { errors++; }
    }
  } catch { errors++; }

  // ─── Section 7: Lead nurture (invoke processLeadNurture) ────
  try {
    const { processLeadNurture } = await import("@/lib/lead-nurture");
    const nurtureResult = await processLeadNurture();
    triggered += nurtureResult?.emailsSent ?? 0;
  } catch { errors++; }

  // ─── Section 8: Welcome email (Day 0, sent once) ────────────
  try {
    const oneDayAgo = daysAgo(1);
    const newUsers = await db.user.findMany({
      where: {
        createdAt: { gte: oneDayAgo },
        email: { not: null },
        emailOptOut: false,
        selectedPath: { not: null },
      },
    });

    for (const user of newUsers) {
      try {
        if (await hasEmailBeenSent(user.id, "welcome")) { skipped++; continue; }
        const pathLabel = formatPathLabel(user.selectedPath ?? "member");
        await sendEmail(
          user.email!,
          "Welcome to FiveM Coach by Quasar!",
          `<h2 style="font-size:20px;font-weight:600;color:#1c1917;">Welcome, ${user.displayName}!</h2>
          <p style="color:#57534e;margin-top:12px;">You're officially on the <strong>${pathLabel}</strong> path. Here's what to do in your first 24 hours:</p>
          <ol style="color:#57534e;margin-top:12px;padding-left:20px;">
            <li><strong>Complete your first activation task</strong>: check your dashboard</li>
            <li><strong>Join the Discord</strong>: connect with ${BRAND_METRICS.communityMembers} builders</li>
            <li><strong>Introduce yourself</strong>: post in the community</li>
          </ol>
          <div style="margin-top:24px;text-align:center;">
            <a href="${process.env.NEXT_PUBLIC_SITE_URL ?? "https://fivemcoach.com"}/dashboard" style="display:inline-block;background:#d97706;color:#fff;padding:14px 28px;border-radius:8px;text-decoration:none;font-weight:600;">Go to Your Dashboard</a>
          </div>
          <p style="color:#9ca3af;font-size:12px;margin-top:24px;">You're backed by the Ship It Guarantee: your roadmap, reviews, and direct answers while you build, at no extra cost.</p>`,
        );
        await logEmail(user.id, "welcome");
        triggered++;
      } catch { errors++; }
    }
  } catch { errors++; }

  return NextResponse.json({ triggered, skipped, errors });
}

// ─── Utility ────────────────────────────────────────────────

function formatPathLabel(path: string): string {
  // Legacy "entrepreneur" silently maps to "Script Creator".
  const labels: Record<string, string> = {
    server_owner: "Server Creator",
    developer: "Script Creator",
    entrepreneur: "Script Creator",
    member: "Member",
  };
  return labels[path] ?? path;
}

