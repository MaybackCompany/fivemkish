"use client";

import { useCallback, useEffect, useState } from "react";
import { Navbar } from "@/components/Navbar";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { BillingOverviewTab } from "@/components/billing/BillingOverviewTab";
import { PaymentMethodsTab } from "@/components/billing/PaymentMethodsTab";
import { ReceiptsTable } from "@/components/billing/ReceiptsTable";

type BillingTab = "overview" | "payment-methods" | "history";

const TAB_HASHES: Record<string, BillingTab> = {
  "#overview": "overview",
  "#payment-methods": "payment-methods",
  "#history": "history",
};

function readTabFromHash(): BillingTab {
  if (typeof window === "undefined") return "overview";
  return TAB_HASHES[window.location.hash] ?? "overview";
}

/**
 * Standalone billing hub: Overview / Payment methods / History.
 * Tabs are hash-synced so /billing#history (the receipts redirect target)
 * lands on the right panel. Base UI tabs handle arrow keys + aria-selected.
 */
export function BillingHub() {
  const [tab, setTab] = useState<BillingTab>("overview");

  useEffect(() => {
    setTab(readTabFromHash());
    const onHashChange = () => setTab(readTabFromHash());
    window.addEventListener("hashchange", onHashChange);
    return () => window.removeEventListener("hashchange", onHashChange);
  }, []);

  const handleTabChange = useCallback((value: unknown) => {
    const next =
      value === "payment-methods" || value === "history" || value === "overview"
        ? (value as BillingTab)
        : "overview";
    setTab(next);
    if (typeof window !== "undefined") {
      window.history.replaceState(null, "", `#${next}`);
    }
  }, []);

  return (
    <div className="min-h-screen bg-background">
      <Navbar />
      <main id="main-content" className="mx-auto w-full max-w-[880px] px-6 py-8">
        <header className="mb-6">
          <span className="font-mono text-[10px] font-medium uppercase tracking-[0.14em] text-muted-foreground">
            Billing
          </span>
          <h1 className="mt-1.5 font-display text-[34px] font-semibold leading-tight tracking-[-0.025em] text-foreground">
            Your plan and payments, all in one place
          </h1>
          <p className="mt-2.5 max-w-[56ch] text-pretty text-[15px] text-muted-foreground">
            Manage your billing anytime. Cancel in two clicks.
          </p>
        </header>

        <Tabs value={tab} onValueChange={handleTabChange}>
          <TabsList className="h-11 w-full justify-start sm:w-fit">
            <TabsTrigger value="overview" className="min-h-9 px-3">
              Overview
            </TabsTrigger>
            <TabsTrigger value="payment-methods" className="min-h-9 px-3">
              Payment methods
            </TabsTrigger>
            <TabsTrigger value="history" className="min-h-9 px-3">
              History
            </TabsTrigger>
          </TabsList>

          <TabsContent value="overview" className="mt-4">
            <BillingOverviewTab />
          </TabsContent>
          <TabsContent value="payment-methods" className="mt-4">
            <PaymentMethodsTab />
          </TabsContent>
          <TabsContent value="history" className="mt-4">
            <ReceiptsTable />
          </TabsContent>
        </Tabs>
      </main>
    </div>
  );
}

