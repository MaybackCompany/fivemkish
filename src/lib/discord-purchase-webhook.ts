/**
 * Logs every purchase fulfillment to a Discord webhook embed.
 * Never throws — a failed POST must not break the fulfillment path.
 */

import { notifyOwner } from "./owner-alert";

export interface DiscordRoleSyncResult {
  ok: boolean;
  roleIds?: string[];
  error?: string;
}

export interface PurchaseWebhookPayload {
  userId: string;
  name?: string | null;
  email?: string | null;
  discordId?: string | null;
  /** Human-readable label: tier name, product title, or "X dev hours" */
  itemLabel: string;
  tierSlug?: string | null;
  /** Amount in minor units (e.g. cents) */
  amountMinor?: number | null;
  currency?: string | null;
  /** "monthly" | "yearly" | "lifetime" | "one-time" etc. */
  billing?: string | null;
  provider: "stripe" | "whop";
  roleSync?: DiscordRoleSyncResult | null;
}

function formatAmount(amountMinor: number | null | undefined, currency: string | null | undefined): string {
  if (amountMinor == null) return "unknown";
  const c = (currency ?? "USD").toUpperCase();
  // Zero-decimal currencies (e.g. JPY) are already in major units in Stripe
  const zeroDecimal = ["BIF","CLP","DJF","GNF","JPY","KMF","KRW","MGA","PYG","RWF","UGX","VND","VUV","XAF","XOF","XPF"].includes(c);
  const major = zeroDecimal ? amountMinor : amountMinor / 100;
  return `${major.toLocaleString("en-US", { minimumFractionDigits: zeroDecimal ? 0 : 2, maximumFractionDigits: zeroDecimal ? 0 : 2 })} ${c}`;
}

function roleStatusField(roleSync: DiscordRoleSyncResult | null | undefined): { name: string; value: string; inline: boolean } {
  if (!roleSync) {
    return { name: "Discord Role", value: "not attempted (no discordId)", inline: false };
  }
  if (roleSync.ok) {
    const ids = roleSync.roleIds?.length
      ? roleSync.roleIds.map((id) => `<@&${id}>`).join(" ")
      : "none";
    return { name: "Discord Role", value: `granted: ${ids}`, inline: false };
  }
  const reason = roleSync.error ?? "unknown error";
  const ids = roleSync.roleIds?.length ? ` (roles: ${roleSync.roleIds.join(", ")})` : "";
  return { name: "Discord Role", value: `FAILED${ids}: ${reason}`, inline: false };
}

export async function logPurchaseToDiscord(payload: PurchaseWebhookPayload): Promise<void> {
  // High-intent: DM the owner on every purchase via Astra, independent of (and
  // before) the purchase-channel webhook below — so a purchase alert fires even
  // when DISCORD_PURCHASE_WEBHOOK_URL isn't configured. Never throws.
  void notifyOwner({
    kind: "purchase",
    source: payload.provider,
    title: `New ${payload.provider === "stripe" ? "Stripe" : "Whop"} purchase: ${payload.itemLabel}`,
    email: payload.email,
    name: payload.name,
    discordId: payload.discordId,
    details: {
      Amount: formatAmount(payload.amountMinor, payload.currency),
      Billing: payload.billing ?? "one-time",
      Tier: payload.tierSlug,
      "User ID": payload.userId,
    },
  });

  try {
    const webhookUrl = process.env.DISCORD_PURCHASE_WEBHOOK_URL;
    if (!webhookUrl) return;

    const {
      userId,
      name,
      email,
      discordId,
      itemLabel,
      tierSlug,
      amountMinor,
      currency,
      billing,
      provider,
      roleSync,
    } = payload;

    // Green (0x2ecc71) when role granted, orange (0xe67e22) otherwise
    const color = roleSync?.ok ? 0x2ecc71 : 0xe67e22;

    const providerLabel = provider === "stripe" ? "Stripe" : "Whop";
    const title = `New ${providerLabel} purchase: ${itemLabel}`;

    const fields: Array<{ name: string; value: string; inline: boolean }> = [
      { name: "User ID", value: userId, inline: true },
      { name: "Provider", value: providerLabel, inline: true },
      { name: "Name", value: name ?? "(unknown)", inline: true },
      { name: "Email", value: email ?? "(unknown)", inline: true },
      { name: "Discord ID", value: discordId ? `<@${discordId}>` : "(not linked)", inline: true },
      { name: "Amount", value: formatAmount(amountMinor, currency), inline: true },
      { name: "Billing", value: billing ?? "one-time", inline: true },
      ...(tierSlug ? [{ name: "Tier", value: tierSlug, inline: true }] : []),
      roleStatusField(roleSync),
    ];

    const embed = {
      title,
      color,
      fields,
      timestamp: new Date().toISOString(),
    };

    const res = await fetch(webhookUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ embeds: [embed] }),
    });

    if (!res.ok) {
      const text = await res.text().catch(() => "");
      console.warn(`[discord-purchase-webhook] POST failed ${res.status}: ${text.slice(0, 200)}`);
    }
  } catch (err) {
    // Never propagate — a failed Discord POST must not break fulfillment.
    console.warn(
      "[discord-purchase-webhook] swallowed error:",
      err instanceof Error ? err.message : err,
    );
  }
}

