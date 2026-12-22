"use client";

import React, { useEffect, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { CheckCircle2 } from "lucide-react";
import { DashboardSnapshot, ParsedSupplierDraft } from "@/lib/types";
import { getAuthSession } from "@/lib/auth/client";
import { LoginScreen } from "@/components/AuthScreens";
import { LaunchSplash } from "@/components/LaunchSplash";
import {
  FloatingLeftDock,
  MobileBottomDock,
  NavTabId,
  TabItem,
  TopBar,
} from "./LiquidNav";
import { HomeView } from "./HomeView";
import { StockView } from "./StockView";
import { SuppliersView } from "./SuppliersView";
import { PurchasesView } from "./PurchasesView";
import { PilotInsightsView } from "./PilotInsightsView";
import { SupportActionTarget, SupportView } from "./SupportView";
import { SmartEntrySheet } from "./SmartEntrySheet";
import { PaymentSheet } from "./PaymentSheet";
import { MemoryModal, OnboardingModal, SupplierFormModal } from "./SetupAndMemoryModals";

export function DukaanApp({ initialSnapshot }: { initialSnapshot: DashboardSnapshot }) {
  const [snapshot, setSnapshot] = useState<DashboardSnapshot>(initialSnapshot);
  const [activeTab, setActiveTab] = useState<NavTabId>("today");
  const [theme, setTheme] = useState<"light" | "dark">("light");

  const [smartEntryOpen, setSmartEntryOpen] = useState(false);
  const [smartPrefill, setSmartPrefill] = useState<string | undefined>(undefined);
  const [paymentOpen, setPaymentOpen] = useState(false);
  const [paymentSupplierId, setPaymentSupplierId] = useState<string | undefined>(undefined);
  const [memoryOpen, setMemoryOpen] = useState(false);
  const [onboardingOpen, setOnboardingOpen] = useState(false);
  const [supplierModalOpen, setSupplierModalOpen] = useState(false);
  const [supplierPrefill, setSupplierPrefill] = useState<ParsedSupplierDraft | null>(null);
  const [purchasesInitialView, setPurchasesInitialView] = useState<"list" | "calendar">("list");
  const [purchasesInitialDate, setPurchasesInitialDate] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [authState, setAuthState] = useState<"checking" | "unauthenticated" | "authenticated">("checking");

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
  }, [theme]);

  // Gate homepage behind login & sync signed-up ownerName & shopName into the active business
  useEffect(() => {
    const session = getAuthSession();
    if (!session) {
      setAuthState("unauthenticated");
      return;
    }
    setAuthState("authenticated");
    const nextOwner = session.ownerName?.trim();
    const nextShop = session.shopName?.trim();
    if (!nextOwner && !nextShop) return;

    const needsSync =
      (nextOwner && nextOwner !== snapshot.business.ownerName) ||
      (nextShop && nextShop !== snapshot.business.name);
    if (!needsSync) return;

    fetch("/api/onboarding", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        businessId: snapshot.business.id,
        shopName: nextShop || snapshot.business.name,
        ownerName: nextOwner || snapshot.business.ownerName,
        businessType: snapshot.business.businessType,
        aiConsentAccepted: true,
        openingStock: [],
        openingSuppliers: [],
      }),
    })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data?.snapshot) setSnapshot(data.snapshot);
      })
      .catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => {
      setToast((curr) => (curr === msg ? null : curr));
    }, 4200);
  };

  const handleSnapshotUpdate = (next: DashboardSnapshot, message?: string) => {
    setSnapshot(next);
    if (message) showToast(message);
  };

  const handleSwitchBusiness = async (businessId: string) => {
    const res = await fetch("/api/snapshot", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ businessId }),
    });
    const data = await res.json();
    if (res.ok) {
      handleSnapshotUpdate(data, `Switched to ${data.business.name}`);
    }
  };

  const handleAlertAction = async (
    alertId: string,
    action: "DONE" | "IGNORED" | "SNOOZED"
  ) => {
    const res = await fetch(`/api/alerts/${alertId}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action, businessId: snapshot.business.id }),
    });
    const data = await res.json();
    if (res.ok) {
      handleSnapshotUpdate(
        data.snapshot,
        action === "DONE"
          ? "Marked as done"
          : action === "SNOOZED"
          ? "Snoozed for 24 hours"
          : "Alert dismissed"
      );
    }
  };

  const activeAlerts = snapshot.alerts.filter((a) => a.status === "ACTIVE");
  const suppliersWithDueCount = snapshot.suppliers.filter((s) => s.currentDue > 0).length;

  const tabs: TabItem[] = [
    { id: "today", label: "Today", badge: activeAlerts.length },
    { id: "stock", label: "Stock", badge: snapshot.metrics.lowStockCount },
    { id: "suppliers", label: "Suppliers", badge: suppliersWithDueCount },
    { id: "purchases", label: "Bills & Pay" },
    { id: "pilot", label: "Pilot" },
  ];

  if (authState === "checking") {
    return (
      <>
        <LaunchSplash />
        <div className="flex min-h-dvh items-center justify-center bg-[#fff8f0] text-[#111315]">
          <div className="glass-card px-6 py-4 text-[15px] font-semibold">
            Loading Dukaan Saathi...
          </div>
        </div>
      </>
    );
  }

  if (authState === "unauthenticated") {
    return (
      <>
        <LaunchSplash />
        <LoginScreen onSuccess={() => setAuthState("authenticated")} />
      </>
    );
  }

  return (
    <div className="relative min-h-dvh pb-[calc(96px+env(safe-area-inset-bottom))] md:pb-12">
      <LaunchSplash />
      {/* Cadra Organic Animated Mesh */}
      <div className="mesh" aria-hidden="true">
        <i className="mesh__blob mesh__a" />
        <i className="mesh__blob mesh__b" />
        <i className="mesh__blob mesh__c" />
      </div>

      <TopBar
        business={snapshot.business}
        allBusinesses={snapshot.allBusinesses}
        tabs={tabs}
        activeTab={activeTab}
        onTabChange={setActiveTab}
        onSwitchBusiness={handleSwitchBusiness}
        activeAlertCount={activeAlerts.length}
        theme={theme}
        onToggleTheme={() => setTheme((t) => (t === "light" ? "dark" : "light"))}
        onOpenMemory={() => setMemoryOpen(true)}
        onOpenOnboarding={() => setOnboardingOpen(true)}
        onOpenSupport={() => setActiveTab("support")}
      />

      <FloatingLeftDock
        activeTab={activeTab}
        onOpenSmartEntry={() => {
          setSmartPrefill(undefined);
          setSmartEntryOpen(true);
        }}
        onToggleTheme={() => setTheme((t) => (t === "light" ? "dark" : "light"))}
        theme={theme}
        onOpenMemory={() => setMemoryOpen(true)}
        onOpenOnboarding={() => setOnboardingOpen(true)}
        onGoPilot={() => setActiveTab("pilot")}
        onOpenSupport={() => setActiveTab("support")}
      />

      <main className="relative z-10 mx-auto w-full max-w-[1840px] pl-[max(1rem,env(safe-area-inset-left))] pr-[max(1rem,env(safe-area-inset-right))] pt-3 md:pl-[calc(20px+60px+clamp(16px,1.6vw,28px))] md:pr-[clamp(16px,1.6vw,28px)]">
        <motion.div
          key={`${snapshot.business.id}:${activeTab}`}
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
        >
            {activeTab === "today" && (
              <HomeView
                snapshot={snapshot}
                onOpenSmartEntry={(prefill) => {
                  setSmartPrefill(prefill);
                  setSmartEntryOpen(true);
                }}
                onOpenPayment={(supId) => {
                  setPaymentSupplierId(supId);
                  setPaymentOpen(true);
                }}
                onAlertAction={handleAlertAction}
                onQuickRestock={(prodName) => {
                  setSmartPrefill(`Sharma ji se 10 packet ${prodName} aaye`);
                  setSmartEntryOpen(true);
                }}
                onQuickPaySupplier={(supId) => {
                  setPaymentSupplierId(supId);
                  setPaymentOpen(true);
                }}
                onNavigateTab={(t) => setActiveTab(t)}
                onOpenLedgerCalendar={(dateKey) => {
                  setPurchasesInitialView("calendar");
                  setPurchasesInitialDate(dateKey || null);
                  setActiveTab("purchases");
                }}
                onSnapshotUpdate={(next) => setSnapshot(next)}
                onToast={showToast}
                onOpenMemory={() => setMemoryOpen(true)}
              />
            )}

            {activeTab === "stock" && (
              <StockView
                snapshot={snapshot}
                onSnapshotUpdate={(s, msg) => handleSnapshotUpdate(s, msg)}
              />
            )}

            {activeTab === "suppliers" && (
              <SuppliersView
                snapshot={snapshot}
                onPaySupplier={(supId) => {
                  setPaymentSupplierId(supId);
                  setPaymentOpen(true);
                }}
                onSnapshotUpdate={(next) => setSnapshot(next)}
                onToast={showToast}
                onOpenNewSupplier={() => {
                  setSupplierPrefill(null);
                  setSupplierModalOpen(true);
                }}
                onQuickPurchase={(prefillText) => {
                  setSmartPrefill(prefillText);
                  setSmartEntryOpen(true);
                }}
              />
            )}

            {activeTab === "purchases" && (
              <PurchasesView
                snapshot={snapshot}
                onSnapshotUpdate={(s, msg) => handleSnapshotUpdate(s, msg)}
                initialViewMode={purchasesInitialView}
                initialSelectedDate={purchasesInitialDate}
                onConsumedInitialView={() => {
                  setPurchasesInitialView("list");
                  setPurchasesInitialDate(null);
                }}
              />
            )}

            {activeTab === "pilot" && <PilotInsightsView snapshot={snapshot} />}

            {activeTab === "support" && (
              <SupportView
                snapshot={snapshot}
                onNavigateTab={(t) => setActiveTab(t)}
                onToast={showToast}
                onPerformAction={(action: SupportActionTarget) => {
                  if (action.type === "tab") {
                    setActiveTab(action.tab);
                  } else if (action.type === "smart-entry") {
                    setSmartPrefill(action.prefill);
                    setSmartEntryOpen(true);
                  } else if (action.type === "payment") {
                    setPaymentSupplierId(undefined);
                    setPaymentOpen(true);
                  } else if (action.type === "memory") {
                    setMemoryOpen(true);
                  } else if (action.type === "onboarding") {
                    setOnboardingOpen(true);
                  }
                }}
              />
            )}
        </motion.div>
      </main>

      <MobileBottomDock
        activeTab={activeTab}
        onTabChange={setActiveTab}
        onOpenSmartEntry={() => {
          setSmartPrefill(undefined);
          setSmartEntryOpen(true);
        }}
      />

      {/* Sheets & Modals */}
      <SmartEntrySheet
        open={smartEntryOpen}
        initialText={smartPrefill}
        snapshot={snapshot}
        onClose={() => setSmartEntryOpen(false)}
        onConfirmed={(next, msg) => handleSnapshotUpdate(next, msg)}
        onVoiceAddSupplier={(draft) => {
          setSupplierPrefill(draft);
          setSupplierModalOpen(true);
        }}
      />

      <SupplierFormModal
        open={supplierModalOpen}
        snapshot={snapshot}
        initialDraft={supplierPrefill}
        onClose={() => {
          setSupplierModalOpen(false);
          setSupplierPrefill(null);
        }}
        onSaved={(next, msg) => handleSnapshotUpdate(next, msg)}
      />

      <PaymentSheet
        open={paymentOpen}
        initialSupplierId={paymentSupplierId}
        snapshot={snapshot}
        onClose={() => setPaymentOpen(false)}
        onSuccess={(next, msg) => handleSnapshotUpdate(next, msg)}
      />

      <MemoryModal
        open={memoryOpen}
        snapshot={snapshot}
        onClose={() => setMemoryOpen(false)}
        onSnapshotUpdate={(next, msg) => handleSnapshotUpdate(next, msg)}
      />

      <OnboardingModal
        open={onboardingOpen}
        snapshot={snapshot}
        onClose={() => setOnboardingOpen(false)}
        onSnapshotUpdate={(next, msg) => handleSnapshotUpdate(next, msg)}
      />

      {/* Floating Success Toast */}
      <AnimatePresence>
        {toast && (
          <motion.div
            role="status"
            aria-live="polite"
            initial={{ opacity: 0, y: 24, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 16, scale: 0.96 }}
            className="fixed bottom-[calc(88px+env(safe-area-inset-bottom))] left-1/2 z-[80] flex max-w-[calc(100vw-2rem)] -translate-x-1/2 items-center gap-2 rounded-full bg-[var(--hero-obsidian)] px-5 py-3 text-[13px] font-semibold text-[var(--hero-obsidian-ink)] shadow-2xl md:bottom-8"
          >
            <CheckCircle2 className="h-4 w-4 shrink-0 text-[#58b985]" aria-hidden="true" />
            <span className="truncate sm:whitespace-nowrap">{toast}</span>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
