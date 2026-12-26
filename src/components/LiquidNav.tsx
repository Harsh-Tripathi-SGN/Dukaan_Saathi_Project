"use client";

import React, { useEffect, useLayoutEffect, useRef, useState } from "react";
import Link from "next/link";
import { motion } from "motion/react";
import {
  Bell,
  BookOpenCheck,
  Brain,
  Home,
  LifeBuoy,
  LogOut,
  Moon,
  Package,
  Plus,
  ReceiptText,
  Settings,
  SlidersHorizontal,
  Sun,
  Users,
} from "lucide-react";
import { BusinessDTO } from "@/lib/types";
import { signOut, type AuthSession } from "@/lib/auth/client";
import { useAuthSession } from "@/lib/auth/use-auth-session";

export type NavTabId = "today" | "stock" | "suppliers" | "purchases" | "pilot" | "support";

export interface TabItem {
  id: NavTabId;
  label: string;
  badge?: number;
}

export function LiquidPillTabs({
  tabs,
  activeTab,
  onChange,
}: {
  tabs: TabItem[];
  activeTab: NavTabId;
  onChange: (id: NavTabId) => void;
}) {
  const trackRef = useRef<HTMLDivElement>(null);
  const btnRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const [clipPath, setClipPath] = useState<string>("inset(4px 80% 4px 4px round 999px)");
  const hasActiveTopTab = tabs.some((t) => t.id === activeTab);

  useLayoutEffect(() => {
    const updateClip = () => {
      const track = trackRef.current;
      const activeEl = btnRefs.current[activeTab];
      if (!track || !activeEl) return;
      const trackWidth = track.offsetWidth;
      const left = activeEl.offsetLeft;
      const right = Math.max(4, trackWidth - (left + activeEl.offsetWidth));
      setClipPath(`inset(4px ${right}px 4px ${left}px round 999px)`);
    };

    updateClip();
    const ro = new ResizeObserver(updateClip);
    if (trackRef.current) ro.observe(trackRef.current);
    return () => ro.disconnect();
  }, [activeTab, tabs]);

  return (
    <nav className="hidden justify-self-center md:block" aria-label="Primary navigation">
      <div ref={trackRef} className="ttabs__track">
        {tabs.map((tab) => {
          const isActive = tab.id === activeTab;
          return (
            <button
              key={tab.id}
              ref={(el) => {
                btnRefs.current[tab.id] = el;
              }}
              type="button"
              onClick={() => onChange(tab.id)}
              aria-current={isActive ? "page" : undefined}
              className="relative z-0 inline-flex items-center gap-2 rounded-full px-4 py-2 text-[14px] font-semibold tracking-tight transition-opacity hover:opacity-80 cursor-pointer"
            >
              <span>{tab.label}</span>
              {tab.badge !== undefined && tab.badge > 0 && (
                <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-[#c8553d] px-1.5 text-[11px] font-bold text-white tabular-nums">
                  {tab.badge}
                </span>
              )}
            </button>
          );
        })}

        {/* Clipped duplicate ink pill layer — stretches smoothly on tab switch */}
        <div
          className="ttabs__pill z-20 text-[var(--pill-ink)] transition-opacity duration-200"
          aria-hidden="true"
          style={{ clipPath, opacity: hasActiveTopTab ? 1 : 0 }}
        >
          {tabs.map((tab) => (
            <span
              key={tab.id}
              className="inline-flex items-center gap-2 rounded-full px-4 py-2 text-[14px] font-semibold tracking-tight"
            >
              <span>{tab.label}</span>
              {tab.badge !== undefined && tab.badge > 0 && (
                <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-[#c8553d] px-1.5 text-[11px] font-bold text-white tabular-nums">
                  {tab.badge}
                </span>
              )}
            </span>
          ))}
        </div>
      </div>
    </nav>
  );
}

export function TopBar({
  business,
  allBusinesses,
  tabs,
  activeTab,
  onTabChange,
  onSwitchBusiness,
  activeAlertCount,
  theme,
  onToggleTheme,
  onOpenMemory,
  onOpenOnboarding,
  onOpenSupport,
  onOpenDeleteAccount,
  initialSession,
}: {
  business: BusinessDTO;
  allBusinesses: BusinessDTO[];
  tabs: TabItem[];
  activeTab: NavTabId;
  onTabChange: (id: NavTabId) => void;
  onSwitchBusiness: (businessId: string) => void;
  activeAlertCount: number;
  theme: "light" | "dark";
  onToggleTheme: () => void;
  onOpenMemory: () => void;
  onOpenOnboarding: () => void;
  onOpenSupport: () => void;
  onOpenDeleteAccount?: () => void;
  initialSession?: AuthSession | null;
}) {
  const [shopMenuOpen, setShopMenuOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const accountContainerRef = useRef<HTMLDivElement>(null);
  const session = useAuthSession(initialSession);
  const initials = (session?.ownerName || business.ownerName).slice(0, 2).toUpperCase();

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    if (!accountOpen) return;
    const handlePointerDown = (e: PointerEvent) => {
      if (
        accountContainerRef.current &&
        !accountContainerRef.current.contains(e.target as Node)
      ) {
        setAccountOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setAccountOpen(false);
    };
    document.addEventListener("pointerdown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [accountOpen]);

  return (
    <header
      className={`relative z-30 w-full pt-[env(safe-area-inset-top)] transition-[background-color,border-color,backdrop-filter] duration-200 md:sticky md:top-0 ${
        scrolled
          ? "border-b border-transparent bg-transparent md:border-[var(--border-subtle)] md:bg-[color-mix(in_srgb,var(--surface-solid)_68%,transparent)] md:backdrop-blur-xl"
          : "border-b border-transparent bg-transparent"
      }`}
    >
      <div className="mx-auto flex w-full max-w-[1840px] items-center justify-between gap-3 py-3.5 pl-[max(1rem,env(safe-area-inset-left))] pr-[max(1rem,env(safe-area-inset-right))] md:grid md:grid-cols-[auto_minmax(0,1fr)_auto] md:gap-5 md:pl-[calc(20px+60px+clamp(16px,1.6vw,28px))] md:pr-[clamp(16px,1.6vw,28px)]">
      {/* Brand + Shop Switcher */}
      <div className="relative flex min-w-0 flex-1 items-center gap-3 md:flex-initial">
        <button
          type="button"
          onClick={() => onTabChange("today")}
          aria-label="Dukaan Saathi Home"
          className="flex min-w-0 items-center gap-2.5 text-left cursor-pointer group"
        >
          <img
            src="/brand/mascot.png"
            alt="Dukaan Saathi"
            width={40}
            height={40}
            className="h-10 w-10 shrink-0 object-contain drop-shadow-sm transition-transform group-active:scale-95"
          />
          <span className="min-w-0 leading-tight md:hidden">
            <b className="block truncate text-[16px] font-bold tracking-tight">
              {business.name}
            </b>
          </span>
          <span className="hidden min-w-0 leading-tight md:block">
            <b className="block truncate text-[16px] font-bold tracking-tight">Dukaan Saathi</b>
            <small className="block truncate text-[12px] font-medium text-[var(--ink-muted)]">
              {business.name}
            </small>
          </span>
        </button>

        {allBusinesses.length > 1 && (
          <div className="relative">
            <button
              type="button"
              onClick={() => setShopMenuOpen((v) => !v)}
              className="hidden md:inline-flex items-center gap-1.5 rounded-full border border-[var(--border-subtle)] bg-[var(--surface-glass)] px-3 py-1.5 text-[12px] font-semibold backdrop-blur-md transition hover:opacity-85 cursor-pointer"
            >
              <span>Switch shop</span>
            </button>
            {shopMenuOpen && (
              <div className="glass-card absolute left-0 top-10 z-50 w-60 p-2">
                <p className="px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wider text-[var(--ink-muted)]">
                  Tenant-Isolated Shops
                </p>
                {allBusinesses.map((b) => (
                  <button
                    key={b.id}
                    type="button"
                    onClick={() => {
                      onSwitchBusiness(b.id);
                      setShopMenuOpen(false);
                    }}
                    className={`mt-1 flex w-full items-center justify-between rounded-2xl px-3 py-2 text-left text-[13px] font-semibold transition cursor-pointer ${
                      b.id === business.id
                        ? "bg-[var(--hero-obsidian)] text-[var(--hero-obsidian-ink)]"
                        : "hover:bg-[var(--surface-track)]"
                    }`}
                  >
                    <span>{b.name}</span>
                    <span className="text-[11px] opacity-75">{b.businessType}</span>
                  </button>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Liquid Ink Pill Desktop Nav */}
      <LiquidPillTabs tabs={tabs} activeTab={activeTab} onChange={onTabChange} />

      {/* Right Tools */}
      <div className="flex shrink-0 items-center justify-end gap-2">
        <button
          type="button"
          onClick={() => onTabChange("today")}
          aria-label={`Alerts (${activeAlertCount})`}
          className="relative hidden md:inline-flex h-10 w-10 items-center justify-center rounded-full border border-[var(--border-subtle)] bg-[var(--surface-glass)] backdrop-blur-md transition active:scale-95 cursor-pointer"
        >
          <Bell className="h-4 w-4" />
          {activeAlertCount > 0 && (
            <span className="absolute right-2 top-2 h-2.5 w-2.5 rounded-full bg-[#c8553d] ring-2 ring-[var(--bg)]" />
          )}
        </button>

        {/* Single Personalized Coin Button (Front: HA initials <-> Back: 9-circle menu) */}
        <div ref={accountContainerRef} className="relative">
          <button
            type="button"
            onClick={() => setAccountOpen((v) => !v)}
            aria-label={accountOpen ? "Close options menu" : "Open account & shop options"}
            aria-expanded={accountOpen}
            title="Account & Options"
            style={{ perspective: "600px" }}
            className="relative inline-flex h-11 w-11 sm:h-10 sm:w-10 items-center justify-center rounded-full cursor-pointer"
          >
            <motion.span
              animate={{ rotateY: accountOpen ? 180 : 0 }}
              transition={{ duration: 0.48, ease: [0.22, 1, 0.36, 1] }}
              style={{ transformStyle: "preserve-3d" }}
              className="relative block h-full w-full"
            >
              {/* Front side of coin: Personalized Initials */}
              <span
                style={{ backfaceVisibility: "hidden" }}
                className="absolute inset-0 flex items-center justify-center rounded-full bg-[#cfe3dc] text-[13px] font-bold text-[#0f2942] shadow-sm ring-1 ring-black/5"
              >
                {initials}
              </span>

              {/* Back side of coin: Themed 9-circle grid menu */}
              <span
                style={{
                  backfaceVisibility: "hidden",
                  transform: "rotateY(180deg)",
                }}
                className="absolute inset-0 flex items-center justify-center rounded-full bg-[var(--hero-obsidian)] shadow-sm ring-1 ring-[var(--border-subtle)]"
              >
                <span
                  aria-hidden="true"
                  className="block h-5 w-5"
                  style={{
                    backgroundColor: "var(--hero-obsidian-ink)",
                    WebkitMaskImage: "url('/icons/circled-menu.png')",
                    WebkitMaskRepeat: "no-repeat",
                    WebkitMaskPosition: "center",
                    WebkitMaskSize: "contain",
                    maskImage: "url('/icons/circled-menu.png')",
                    maskRepeat: "no-repeat",
                    maskPosition: "center",
                    maskSize: "contain",
                  }}
                />
              </span>
            </motion.span>

            {activeAlertCount > 0 && (
              <span
                aria-hidden="true"
                className="absolute right-0.5 top-0.5 h-2.5 w-2.5 rounded-full bg-[#c8553d] ring-2 ring-[var(--bg)] md:hidden"
              />
            )}
          </button>

          {accountOpen && (
            <div className="absolute right-0 top-12 z-50 w-64 rounded-3xl border border-[var(--border-subtle)] bg-[color-mix(in_srgb,var(--surface-solid)_94%,transparent)] p-2 shadow-xl backdrop-blur-2xl">
              <div className="border-b border-[var(--border-subtle)] px-3 py-2">
                <p
                  title={session?.ownerName || business.ownerName || "Account"}
                  className="truncate text-[12px] font-bold uppercase tracking-wider text-[var(--ink)]"
                >
                  {session?.ownerName || business.ownerName || "Account"}
                </p>
                <p className="truncate text-[11.5px] font-medium text-[var(--ink-muted)] md:hidden">
                  {business.name}
                </p>
              </div>

              {/* Mobile-consolidated items (hidden on desktop where dock/top bar already show them) */}
              <div className="mt-1 space-y-0.5 md:hidden">
                <button
                  type="button"
                  onClick={() => {
                    setAccountOpen(false);
                    onTabChange("today");
                  }}
                  className="flex w-full items-center justify-between rounded-2xl px-3 py-2.5 text-left text-[13px] font-semibold hover:bg-[var(--surface-track)] cursor-pointer"
                >
                  <span className="flex items-center gap-2">
                    <Bell className="h-4 w-4" />
                    Alerts
                  </span>
                  {activeAlertCount > 0 && (
                    <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-[#c8553d] px-1.5 text-[11px] font-bold text-white tabular-nums">
                      {activeAlertCount}
                    </span>
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setAccountOpen(false);
                    onOpenMemory();
                  }}
                  className="flex w-full items-center gap-2 rounded-2xl px-3 py-2.5 text-left text-[13px] font-semibold hover:bg-[var(--surface-track)] cursor-pointer"
                >
                  <Brain className="h-4 w-4" />
                  Shop Adaptive Memory
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setAccountOpen(false);
                    onTabChange("pilot");
                  }}
                  className="flex w-full items-center gap-2 rounded-2xl px-3 py-2.5 text-left text-[13px] font-semibold hover:bg-[var(--surface-track)] cursor-pointer"
                >
                  <SlidersHorizontal className="h-4 w-4" />
                  Pilot Insights
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setAccountOpen(false);
                    onToggleTheme();
                  }}
                  className="flex w-full items-center gap-2 rounded-2xl px-3 py-2.5 text-left text-[13px] font-semibold hover:bg-[var(--surface-track)] cursor-pointer"
                >
                  {theme === "dark" ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
                  {theme === "dark" ? "Light mode" : "Dark mode"}
                </button>

                {allBusinesses.length > 1 && (
                  <div className="border-t border-[var(--border-subtle)] pt-1 mt-1">
                    <p className="px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-[var(--ink-muted)]">
                      Switch shop
                    </p>
                    {allBusinesses.map((b) => (
                      <button
                        key={b.id}
                        type="button"
                        onClick={() => {
                          onSwitchBusiness(b.id);
                          setAccountOpen(false);
                        }}
                        className={`flex w-full items-center justify-between rounded-2xl px-3 py-2 text-left text-[12.5px] font-semibold cursor-pointer ${
                          b.id === business.id
                            ? "bg-[var(--hero-obsidian)] text-[var(--hero-obsidian-ink)]"
                            : "hover:bg-[var(--surface-track)]"
                        }`}
                      >
                        <span className="truncate">{b.name}</span>
                        <span className="text-[10.5px] opacity-75">{b.businessType}</span>
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <div className="mt-1 space-y-0.5 md:mt-1">
                <button
                  type="button"
                  onClick={() => {
                    setAccountOpen(false);
                    onOpenOnboarding();
                  }}
                  className="flex w-full items-center gap-2 rounded-2xl px-3 py-2.5 text-left text-[13px] font-semibold hover:bg-[var(--surface-track)] cursor-pointer"
                >
                  <Settings className="h-4 w-4" />
                  Shop setup
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setAccountOpen(false);
                    onOpenSupport();
                  }}
                  className="flex w-full items-center gap-2 rounded-2xl px-3 py-2.5 text-left text-[13px] font-semibold hover:bg-[var(--surface-track)] cursor-pointer"
                >
                  <LifeBuoy className="h-4 w-4" />
                  Help &amp; Support
                </button>
                <div className="flex items-center gap-3 px-3 py-1.5 text-[11.5px] font-semibold text-[var(--ink-muted)]">
                  <Link href="/privacy" onClick={() => setAccountOpen(false)} className="hover:underline">
                    Privacy
                  </Link>
                  <span>·</span>
                  <Link href="/terms" onClick={() => setAccountOpen(false)} className="hover:underline">
                    Terms
                  </Link>
                </div>
                {session && onOpenDeleteAccount && (
                  <button
                    type="button"
                    onClick={() => {
                      setAccountOpen(false);
                      onOpenDeleteAccount();
                    }}
                    className="flex w-full items-center gap-2 rounded-2xl px-3 py-2 text-left text-[12.5px] font-semibold text-[var(--ink-muted)] hover:bg-[#c8553d]/10 hover:text-[#c8553d] cursor-pointer"
                  >
                    Delete account &amp; data
                  </button>
                )}
                {session ? (
                  <button
                    type="button"
                    onClick={async () => {
                      setAccountOpen(false);
                      await signOut();
                      window.location.assign("/login");
                    }}
                    className="flex w-full items-center gap-2 rounded-2xl px-3 py-2.5 text-left text-[13px] font-semibold text-[#c8553d] hover:bg-[#c8553d]/10 cursor-pointer"
                  >
                    <LogOut className="h-4 w-4" />
                    Log out
                  </button>
                ) : (
                  <>
                    <Link
                      href="/login"
                      onClick={() => setAccountOpen(false)}
                      className="flex w-full items-center rounded-2xl px-3 py-2.5 text-[13px] font-semibold hover:bg-[var(--surface-track)]"
                    >
                      Log in
                    </Link>
                    <Link
                      href="/signup"
                      onClick={() => setAccountOpen(false)}
                      className="flex w-full items-center rounded-2xl bg-[var(--hero-obsidian)] px-3 py-2.5 text-[13px] font-semibold text-[var(--hero-obsidian-ink)]"
                    >
                      Create account
                    </Link>
                  </>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
      </div>
    </header>
  );
}

export function FloatingLeftDock({
  activeTab,
  onOpenSmartEntry,
  onToggleTheme,
  theme,
  onOpenMemory,
  onOpenOnboarding,
  onGoPilot,
  onOpenSupport,
}: {
  activeTab: NavTabId;
  onOpenSmartEntry: () => void;
  onToggleTheme: () => void;
  theme: "light" | "dark";
  onOpenMemory: () => void;
  onOpenOnboarding: () => void;
  onGoPilot: () => void;
  onOpenSupport: () => void;
}) {
  return (
    <aside
      style={{ left: "max(20px, calc((100vw - 1840px) / 2 + 20px))" }}
      className="fixed top-1/2 z-30 hidden -translate-y-1/2 flex-col items-center gap-2 rounded-full bg-[var(--hero-obsidian)] p-2 text-[var(--hero-obsidian-ink)] shadow-xl md:flex"
    >
      <button
        type="button"
        onClick={onOpenSmartEntry}
        title="Speak or Type Transaction"
        className="flex h-11 w-11 items-center justify-center rounded-full bg-[#c7dbf7] text-[#0f2942] transition hover:scale-105 active:scale-95 cursor-pointer"
      >
        <Plus className="h-5 w-5 stroke-[2.5]" />
      </button>
      <button
        type="button"
        onClick={onOpenMemory}
        title="Shop Adaptive Memory"
        className="flex h-10 w-10 items-center justify-center rounded-full transition hover:bg-white/15 active:scale-95 cursor-pointer"
      >
        <Brain className="h-4 w-4" />
      </button>
      <button
        type="button"
        onClick={onToggleTheme}
        title="Switch Light / Dark"
        className="flex h-10 w-10 items-center justify-center rounded-full transition hover:bg-white/15 active:scale-95 cursor-pointer"
      >
        {theme === "dark" ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
      </button>
      <div className="my-0.5 h-px w-6 bg-current opacity-20" />
      <button
        type="button"
        onClick={onGoPilot}
        title="Pilot Metrics & Export"
        aria-current={activeTab === "pilot" ? "page" : undefined}
        className={`relative flex h-10 w-10 items-center justify-center rounded-full transition hover:bg-white/15 active:scale-95 cursor-pointer ${
          activeTab === "pilot" ? "bg-white/20 ring-1 ring-white/25" : ""
        }`}
      >
        <BookOpenCheck className="h-4 w-4" />
        {activeTab === "pilot" && (
          <span className="absolute right-1.5 h-1.5 w-1.5 rounded-full bg-[#c7dbf7]" />
        )}
      </button>
      <button
        type="button"
        onClick={onOpenSupport}
        title="Help & Support"
        aria-current={activeTab === "support" ? "page" : undefined}
        className={`relative flex h-10 w-10 items-center justify-center rounded-full transition hover:bg-white/15 active:scale-95 cursor-pointer ${
          activeTab === "support" ? "bg-white/20 ring-1 ring-white/25" : ""
        }`}
      >
        <LifeBuoy className="h-4 w-4" />
        {activeTab === "support" && (
          <span className="absolute right-1.5 h-1.5 w-1.5 rounded-full bg-[#c7dbf7]" />
        )}
      </button>
      <button
        type="button"
        onClick={onOpenOnboarding}
        title="Opening Stock & Shop Setup"
        className="flex h-10 w-10 items-center justify-center rounded-full transition hover:bg-white/15 active:scale-95 cursor-pointer"
      >
        <Settings className="h-4 w-4" />
      </button>
    </aside>
  );
}

export function MobileBottomDock({
  activeTab,
  onTabChange,
  onOpenSmartEntry,
}: {
  activeTab: NavTabId;
  onTabChange: (id: NavTabId) => void;
  onOpenSmartEntry: () => void;
}) {
  const items: Array<{ id: NavTabId; label: string; icon: React.ReactNode }> = [
    { id: "today", label: "Today", icon: <Home className="h-5 w-5" /> },
    { id: "stock", label: "Stock", icon: <Package className="h-5 w-5" /> },
    { id: "suppliers", label: "Suppliers", icon: <Users className="h-5 w-5" /> },
    { id: "purchases", label: "Bills", icon: <ReceiptText className="h-5 w-5" /> },
    { id: "pilot", label: "Pilot", icon: <SlidersHorizontal className="h-5 w-5" /> },
  ];

  return (
    <div className="fixed inset-x-0 bottom-0 z-30 pl-[max(0.75rem,env(safe-area-inset-left))] pr-[max(0.75rem,env(safe-area-inset-right))] pb-[max(12px,env(safe-area-inset-bottom))] md:hidden">
      <div className="glass-card mx-auto flex max-w-md items-center justify-between rounded-full px-2 py-1.5 shadow-2xl">
        {items.slice(0, 2).map((item) => {
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onTabChange(item.id)}
              className="relative flex flex-1 flex-col items-center justify-center gap-0.5 py-1.5 text-[11px] font-semibold cursor-pointer"
            >
              {active && (
                <motion.span
                  layoutId="mobile-liquid-pill"
                  transition={{ type: "spring", stiffness: 420, damping: 32 }}
                  className="absolute inset-x-1 inset-y-0.5 rounded-full bg-[var(--hero-obsidian)]"
                />
              )}
              <span
                className={`relative z-10 flex flex-col items-center gap-0.5 transition-colors ${
                  active ? "text-[var(--hero-obsidian-ink)]" : "text-[var(--ink-muted)]"
                }`}
              >
                {item.icon}
                <span>{item.label}</span>
              </span>
            </button>
          );
        })}

        {/* Central Elevated Voice/Text Quick Entry */}
        <motion.button
          type="button"
          whileTap={{ scale: 0.92 }}
          onClick={onOpenSmartEntry}
          aria-label="Add Purchase by Voice or Text"
          className="mx-1 flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-[#111315] text-white shadow-lg ring-4 ring-[var(--bg)] dark:bg-[#c7dbf7] dark:text-[#0f2942] cursor-pointer"
        >
          <Plus className="h-6 w-6 stroke-[2.5]" />
        </motion.button>

        {items.slice(2, 4).map((item) => {
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onTabChange(item.id)}
              className="relative flex flex-1 flex-col items-center justify-center gap-0.5 py-1.5 text-[11px] font-semibold cursor-pointer"
            >
              {active && (
                <motion.span
                  layoutId="mobile-liquid-pill"
                  transition={{ type: "spring", stiffness: 420, damping: 32 }}
                  className="absolute inset-x-1 inset-y-0.5 rounded-full bg-[var(--hero-obsidian)]"
                />
              )}
              <span
                className={`relative z-10 flex flex-col items-center gap-0.5 transition-colors ${
                  active ? "text-[var(--hero-obsidian-ink)]" : "text-[var(--ink-muted)]"
                }`}
              >
                {item.icon}
                <span>{item.label}</span>
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
