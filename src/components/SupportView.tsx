"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion } from "motion/react";
import {
  AlertTriangle,
  ArrowRight,
  BookOpen,
  Box,
  Brain,
  Calculator,
  Check,
  ChevronDown,
  ChevronRight,
  Eye,
  Filter,
  Gauge,
  Heart,
  Hourglass,
  Inbox,
  Info,
  LayoutGrid,
  LifeBuoy,
  Lock,
  MessageSquare,
  Mic,
  Plus,
  ReceiptText,
  RotateCcw,
  Search,
  Send,
  ShieldCheck,
  Sparkles,
  Truck,
  X,
} from "lucide-react";
import { DashboardSnapshot } from "@/lib/types";
import { NavTabId } from "./LiquidNav";

type Tone = "iris" | "coral" | "amber" | "teal" | "sky" | "rose" | "slate";
type TopicId = "voice" | "bills" | "stock" | "khata" | "memory" | "account";
type TicketStatus = "open" | "answered" | "closed";
type TicketPriority = "low" | "normal" | "high";
type TicketFilter = "all" | TicketStatus;

export type SupportActionTarget =
  | { type: "tab"; tab: NavTabId }
  | { type: "smart-entry"; prefill?: string }
  | { type: "payment" }
  | { type: "memory" }
  | { type: "onboarding" };

interface GuideTopic {
  id: TopicId;
  name: string;
  tone: Tone;
  blurb: string;
}

interface HelpGuide {
  id: string;
  cat: TopicId;
  title: string;
  mins: number;
  summary: string;
  steps: string[];
  go: string;
  target: SupportActionTarget;
  tags: string;
  featured?: boolean;
}

interface TicketReply {
  who: "me" | "agent";
  text: string;
  at: number;
}

interface SupportTicket {
  id: string;
  number: string;
  subject: string;
  body: string;
  category: string;
  status: TicketStatus;
  priority: TicketPriority;
  createdAt: number;
  replies: TicketReply[];
}

interface ServiceItem {
  name: string;
  state: "ok" | "slow" | "down";
  note: string;
  bad: number[];
  warn: number[];
  kind: "app" | "voice" | "db" | "whatsapp" | "backup";
}

const TOPICS: GuideTopic[] = [
  {
    id: "voice",
    name: "Voice & Hinglish AI",
    tone: "iris",
    blurb: "Speak bills in Hindi, Hinglish, or English",
  },
  {
    id: "bills",
    name: "Bills & Multi-Item",
    tone: "coral",
    blurb: "Add full bills, edit rows, reverse mistakes",
  },
  {
    id: "stock",
    name: "Stock & Alerts",
    tone: "amber",
    blurb: "Opening stock, movements, low-stock alerts",
  },
  {
    id: "khata",
    name: "Supplier Khata",
    tone: "teal",
    blurb: "Partial payments, dues, WhatsApp reminders",
  },
  {
    id: "memory",
    name: "Shop Memory",
    tone: "rose",
    blurb: "Chhoti Coke, Sharma ji, learned nicknames",
  },
  {
    id: "account",
    name: "Shop & Privacy",
    tone: "sky",
    blurb: "Setup, light/dark mode, pilot export",
  },
];

const GUIDES: HelpGuide[] = [
  {
    id: "g-voice-hinglish",
    cat: "voice",
    title: "Speak a bill in Hindi, Hinglish, or English",
    mins: 2,
    summary:
      "Tap the mic once and speak naturally — like “Sharma ji se 20 packet Maggi aaye, 240 rupaye, payment Friday”. Dukaan Saathi extracts every field for you to verify.",
    steps: [
      "Tap + Add Purchase from Today or the floating + button.",
      "Choose EN or हिन्दी, then tap Speak and describe the supplier bill naturally.",
      "Listening stops automatically after 5 seconds of silence, and AI fills the draft card.",
      "Review supplier, items, prices, and due date, then tap Confirm & Save All.",
    ],
    go: "Open Speak / Type",
    target: { type: "smart-entry" },
    tags: "voice mic speech hindi hinglish english speak ai parser",
    featured: true,
  },
  {
    id: "g-respeak-cursor",
    cat: "voice",
    title: "Add more details with cursor-aware Re-speak",
    mins: 1,
    summary:
      "Forgot one item after checking the draft? Come back to Speak / Type, place your cursor where you want to insert, and speak — without wiping what you already typed.",
    steps: [
      "In the review step, tap Re-speak / Edit Text to return to your saved draft.",
      "Click inside the text box wherever you want to add new spoken words.",
      "Tap Speak — your new speech is inserted right at the cursor.",
      "Or tap Speak without placing a cursor if you want to start fresh.",
    ],
    go: "Try Speak / Type",
    target: { type: "smart-entry" },
    tags: "respeak edit text cursor append replace microphone voice",
  },
  {
    id: "g-multi-item",
    cat: "bills",
    title: "Enter a multi-item supplier bill in one go",
    mins: 2,
    summary:
      "Real distributor bills carry 3 to 10 products on one parchi. Group all items under one purchase so stock, ledger, and supplier due stay reconciled together.",
    steps: [
      "Open + Add Purchase and switch to Form (Multi-Item) or speak all items together.",
      "Add or adjust quantity, unit, and price for each product row — edits stay preserved if you go back.",
      "Enter how much you Paid Today; the balance due updates automatically.",
      "Tap Confirm & Save All to update Stock, Bills & Pay, and Supplier Khata at once.",
    ],
    go: "Add multi-item bill",
    target: { type: "smart-entry" },
    tags: "multi item bill form purchase parchi invoice quantity price",
  },
  {
    id: "g-reverse-bill",
    cat: "bills",
    title: "Reverse a confirmed purchase cleanly",
    mins: 2,
    summary:
      "Entered the wrong bill or returned goods to the supplier? Reversing rolls back added stock and supplier balance while keeping an audit trail marked Reversed.",
    steps: [
      "Open Bills & Pay from the top navigation or bottom dock.",
      "Locate the confirmed purchase and tap Reverse.",
      "Confirm Undo stock & due? → Yes, Reverse.",
      "Added stock quantities and pending supplier due reverse atomically.",
    ],
    go: "Open Bills & Pay",
    target: { type: "tab", tab: "purchases" },
    tags: "reverse cancel undo purchase bill audit ledger stock due",
    featured: true,
  },
  {
    id: "g-opening-stock",
    cat: "stock",
    title: "Set opening stock and supplier balances",
    mins: 2,
    summary:
      "Start with today’s shelf count and current supplier balances without re-entering months of old bills. Takes under 2 minutes during shop setup.",
    steps: [
      "Tap your initials avatar (top-right) or the Settings gear on the left dock.",
      "Choose Shop setup to open Opening Stock & Shop Setup.",
      "Enter your current stock quantity, unit, and optional low-stock reorder level.",
      "Add any existing pending supplier dues, then Save.",
    ],
    go: "Open Shop Setup",
    target: { type: "onboarding" },
    tags: "opening stock setup inventory threshold reorder balance start",
  },
  {
    id: "g-low-stock",
    cat: "stock",
    title: "Act on low-stock and payment-due alerts",
    mins: 1,
    summary:
      "Today highlights items below their reorder level and upcoming supplier dues under Needs Attention, with quick Done, Later, or Dismiss actions.",
    steps: [
      "Open Today and scroll to Needs Attention.",
      "Tap Order Stock to open a pre-filled purchase draft, or Pay Now for a due supplier.",
      "Tap Done when handled, Later to snooze 24 hours, or × → Dismiss to ignore.",
    ],
    go: "View Stock",
    target: { type: "tab", tab: "stock" },
    tags: "low stock alert reorder notification done later dismiss attention",
  },
  {
    id: "g-stock-movements",
    cat: "stock",
    title: "Audit every stock addition and reversal",
    mins: 2,
    summary:
      "Every confirmed purchase, opening adjustment, and reversal records a timestamped Inventory Movement entry so stock never changes silently.",
    steps: [
      "Open Stock to search across all products and filter by Low Stock or Healthy.",
      "Inspect current stock vs. reorder level badges on each product card.",
      "Adjust opening counts or trace movements directly from Bills & Pay.",
    ],
    go: "Open Stock",
    target: { type: "tab", tab: "stock" },
    tags: "audit trail inventory movement stock history search filter",
  },
  {
    id: "g-partial-payment",
    cat: "khata",
    title: "Record a partial or full supplier payment",
    mins: 2,
    summary:
      "Paid ₹3,000 today on a ₹6,000 supplier balance? Record the partial payment and Dukaan Saathi keeps the exact remaining due updated automatically.",
    steps: [
      "Tap Record Supplier Payment on Today or open Suppliers.",
      "Select the supplier with a pending due.",
      "Enter the exact Cash/UPI amount paid now and tap Record Payment.",
      "The supplier khata balance and Today’s Cash Outflow update immediately.",
    ],
    go: "Record Payment",
    target: { type: "payment" },
    tags: "partial payment supplier due khata settle cash upi balance",
    featured: true,
  },
  {
    id: "g-whatsapp-supplier",
    cat: "khata",
    title: "Call or WhatsApp a supplier in one tap",
    mins: 1,
    summary:
      "Every supplier card shows total purchases, paid amount, remaining due, and 1-tap Call and WhatsApp shortcuts for quick settlement messages.",
    steps: [
      "Open Suppliers to view all distributors and their Paise Jo Dene Hain balance.",
      "Tap a supplier card to inspect their itemized purchase & payment ledger.",
      "Use Call or WhatsApp directly from the card whenever settling or ordering.",
    ],
    go: "Open Suppliers",
    target: { type: "tab", tab: "suppliers" },
    tags: "whatsapp call supplier contact ledger khata distributor",
  },
  {
    id: "g-adaptive-memory",
    cat: "memory",
    title: "Teach Shop Memory nicknames like “Chhoti Coke”",
    mins: 2,
    summary:
      "Confirm once that “Chhoti Coke” means Coke 250 ml or “Sharma ji” means Sharma Traders — Dukaan Saathi remembers your shop’s vocabulary automatically.",
    steps: [
      "Whenever AI sees a nickname or ambiguous match, choose or confirm the exact item/supplier once.",
      "Dukaan Saathi saves that alias strictly inside your own shop’s memory.",
      "Tap the Brain icon anytime to view, add, or remove learned nicknames.",
    ],
    go: "Open Shop Memory",
    target: { type: "memory" },
    tags: "nicknames adaptive memory alias chhoti coke sharma ji brain learn",
    featured: true,
  },
  {
    id: "g-disambiguation",
    cat: "memory",
    title: "How AI handles ambiguous products or units",
    mins: 2,
    summary:
      "Dukaan Saathi never guesses silently on stock or money. If a phrase matches two items or a new supplier, it asks you to pick, create new, or edit.",
    steps: [
      "Speak or type an entry containing a short or unfamiliar name.",
      "AI highlights the uncertain field and lets you pick from matching catalog options.",
      "Create a new product/supplier inline if needed — no need to re-speak the whole bill.",
    ],
    go: "Open Shop Memory",
    target: { type: "memory" },
    tags: "ambiguous clarify match product supplier create new never guess",
  },
  {
    id: "g-privacy-pilot",
    cat: "account",
    title: "Data privacy and pilot accuracy tracking",
    mins: 2,
    summary:
      "Only minimal transaction text is sent to interpret spoken bills — never bank passwords, UPI PINs, or Aadhaar. Track AI accuracy anytime under Pilot.",
    steps: [
      "Review Pilot Metrics from the Pilot tab to see AI confirmation vs. edit rates.",
      "Toggle Light/Dark theme from the left dock or mobile header anytime.",
      "Use Account → Log out when switching shop devices.",
    ],
    go: "Open Pilot Metrics",
    target: { type: "tab", tab: "pilot" },
    tags: "privacy security ai consent upi pin aadhaar pilot export theme dark",
  },
];

const POPULAR_QUERIES = ["voice", "hinglish", "partial payment", "reverse", "nicknames"];

const FAQS: Array<[string, string]> = [
  [
    "Does Dukaan Saathi work smoothly on phones at the counter?",
    "Yes. Every screen is built mobile-first from 360px up, with large tap targets, numeric-only price/quantity inputs, and bottom dock navigation.",
  ],
  [
    "Can I speak in Hindi or Hinglish for multi-item bills?",
    "Yes. Choose हिन्दी or EN in Speak / Type and speak naturally. Even Hinglish sentences like “Tripathi ji se 10 packet Maggi aur 2 litre tel aaya” extract multiple rows cleanly.",
  ],
  [
    "What happens to stock and supplier due if I reverse a bill?",
    "Both reverse together in one atomic transaction. The added stock is deducted back, the created supplier due is reversed, and the bill remains visible in Bills & Pay marked Reversed.",
  ],
  [
    "How does Shop Adaptive Memory learn nicknames like “Chhoti Coke”?",
    "The first time you confirm a local nickname or supplier alias during review (or add it under the Brain modal), it is stored isolated to your shop so future voice entries auto-resolve it.",
  ],
  [
    "Is my bank password, UPI PIN, or Aadhaar ever sent to AI?",
    "Never. Only the minimal bill sentence (for example, “20 packets Maggi from Sharma Traders for ₹240”) is sent for structured parsing — never financial credentials or sensitive IDs.",
  ],
  [
    "Can I record partial supplier payments in installments?",
    "Yes. If you owe ₹10,000 and pay ₹4,000 upfront and ₹3,000 later, Suppliers and Today automatically reflect the exact remaining ₹3,000 balance.",
  ],
];

const TICKET_TOPICS = [
  "Voice & Hinglish AI",
  "Bills & Multi-Item",
  "Stock & Alerts",
  "Supplier Khata",
  "Shop Memory",
  "Shop & Privacy",
  "Something else",
];

const AUTO_REPLIES: Record<string, (firstName: string) => string> = {
  "Voice & Hinglish AI": (name) =>
    `Hi ${name} — I checked your voice parsing log. Try picking हिन्दी before speaking mixed Hindi terms, and tap Confirm once so Shop Memory locks in the phrasing.`,
  "Bills & Multi-Item": (name) =>
    `Got it, ${name}. You can edit any row inline on Form (Multi-Item) or reverse a confirmed bill from Bills & Pay — stock and supplier due always stay synced.`,
  "Stock & Alerts": (name) =>
    `Thanks ${name} — I’m reviewing your reorder thresholds now. Remember you can Snooze any low-stock alert for 24h or mark it Done right from Today.`,
  "Supplier Khata": (name) =>
    `On it, ${name}. Any partial payment you log under Suppliers updates your running balance immediately and records a cash outflow entry.`,
  "Shop Memory": (name) =>
    `Hi ${name} — you can also add nicknames directly from the Brain icon on the left dock (e.g. “Chhoti Coke” → Coke 250 ml) anytime.`,
  "Shop & Privacy": (name) =>
    `Hi ${name}! Only minimal bill wording is shared for AI parsing — bank credentials, PINs, and Aadhaar are never collected or sent.`,
};

const SHOW_SYSTEM_STATUS = false;

const SERVICES: ServiceItem[] = [
  { name: "Dukaan Saathi app", kind: "app", state: "ok", note: "Operational", bad: [], warn: [17] },
  {
    name: "Voice & Hindi AI",
    kind: "voice",
    state: "slow",
    note: "Slight delay in peak hours",
    bad: [12],
    warn: [13, 14, 27, 28, 29],
  },
  { name: "Supabase sync", kind: "db", state: "ok", note: "Operational", bad: [], warn: [4] },
  { name: "WhatsApp quick links", kind: "whatsapp", state: "ok", note: "Operational", bad: [], warn: [] },
  { name: "Cloud ledger backups", kind: "backup", state: "ok", note: "Operational", bad: [21], warn: [] },
];

const STATUS_PILL_META: Record<TicketStatus, [string, Tone]> = {
  open: ["Waiting on us", "amber"],
  answered: ["Answered", "teal"],
  closed: ["Closed", "slate"],
};

const PRIORITY_TONE: Record<TicketPriority, Tone> = {
  low: "slate",
  normal: "sky",
  high: "rose",
};

const TOPIC_MAP = Object.fromEntries(TOPICS.map((t) => [t.id, t])) as Record<TopicId, GuideTopic>;

function TopicIcon({ id, className = "h-4 w-4" }: { id: TopicId; className?: string }) {
  switch (id) {
    case "voice":
      return <Mic className={className} />;
    case "bills":
      return <ReceiptText className={className} />;
    case "stock":
      return <Box className={className} />;
    case "khata":
      return <Calculator className={className} />;
    case "memory":
      return <Brain className={className} />;
    case "account":
      return <ShieldCheck className={className} />;
  }
}

function ServiceIcon({ kind, className = "h-4 w-4" }: { kind: ServiceItem["kind"]; className?: string }) {
  switch (kind) {
    case "app":
      return <LayoutGrid className={className} />;
    case "voice":
      return <Mic className={className} />;
    case "db":
      return <Gauge className={className} />;
    case "whatsapp":
      return <MessageSquare className={className} />;
    case "backup":
      return <Truck className={className} />;
  }
}

function formatRelativeTime(ts: number): string {
  const diffMs = Math.max(0, Date.now() - ts);
  const mins = Math.floor(diffMs / 60_000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins} min ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs} h ago`;
  const days = Math.floor(hrs / 24);
  return `${days} ${days === 1 ? "day" : "days"} ago`;
}

function HighlightMatch({ text, query }: { text: string; query: string }) {
  const term = query.trim().split(/\s+/)[0] || "";
  if (!term) return <>{text}</>;
  const idx = text.toLowerCase().indexOf(term.toLowerCase());
  if (idx === -1) return <>{text}</>;
  return (
    <>
      {text.slice(0, idx)}
      <mark className="rounded bg-[#c7dbf7]/70 px-0.5 text-[#0f2942] dark:bg-[#1e3552] dark:text-[#dceafb]">
        {text.slice(idx, idx + term.length)}
      </mark>
      {text.slice(idx + term.length)}
    </>
  );
}

function AnimatedStat({
  target,
  decimals = 0,
  suffix = "",
}: {
  target: number;
  decimals?: number;
  suffix?: string;
}) {
  const [val, setVal] = useState(0);
  useEffect(() => {
    let raf = 0;
    const start = performance.now();
    const dur = 680;
    const step = (now: number) => {
      const t = Math.min(1, (now - start) / dur);
      const eased = 1 - Math.pow(1 - t, 3);
      setVal(target * eased);
      if (t < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [target]);

  return (
    <span className="tabular-nums">
      {val.toFixed(decimals)}
      {suffix}
    </span>
  );
}

function buildInitialTickets(): SupportTicket[] {
  const now = Date.now();
  const day = 86_400_000;
  return [
    {
      id: "tk-1",
      number: "DS-2210",
      subject: "Voice bill didn't recognize 'pouch' unit for cooking oil",
      body: "When I spoke 'Sharma ji se 10 pouch Fortune oil aaya', it picked quantity 10 but wrote unit as packet instead of pouch.",
      category: "Voice & Hinglish AI",
      status: "answered",
      priority: "high",
      createdAt: now - 3 * day,
      replies: [
        {
          who: "agent",
          text: "Change the unit once in the Confirm step or save 'pouch' under Shop Memory — Dukaan Saathi locks it in for every future Fortune oil entry.",
          at: now - 2.7 * day,
        },
      ],
    },
    {
      id: "tk-2",
      number: "DS-2194",
      subject: "How do I reverse a confirmed bill with 4 items?",
      body: "We entered a bill under the wrong distributor name yesterday and confirmed it. Can we undo all 4 items without editing stock manually?",
      category: "Bills & Multi-Item",
      status: "closed",
      priority: "normal",
      createdAt: now - 19 * day,
      replies: [
        {
          who: "agent",
          text: "Yes — open Bills & Pay, tap Reverse on that bill, and confirm Undo stock & due?. All 4 items and the supplier due reverse together atomically.",
          at: now - 18.8 * day,
        },
      ],
    },
  ];
}

export function SupportView({
  snapshot,
  onNavigateTab,
  onPerformAction,
  onToast,
}: {
  snapshot: DashboardSnapshot;
  onNavigateTab: (tab: NavTabId) => void;
  onPerformAction: (action: SupportActionTarget) => void;
  onToast: (msg: string) => void;
}) {
  const firstName = (snapshot.business.ownerName || "Owner").trim().split(/\s+/)[0] || "Owner";
  const storageKey = `dukaan:support:tickets:${snapshot.business.id}`;

  const [query, setQuery] = useState("");
  const [selectedTopic, setSelectedTopic] = useState<TopicId | "">("");
  const [ticketFilter, setTicketFilter] = useState<TicketFilter>("all");
  const [tickets, setTickets] = useState<SupportTicket[]>(() => buildInitialTickets());
  const [ticketsHydrated, setTicketsHydrated] = useState(false);

  const [openFaqIdx, setOpenFaqIdx] = useState<number | null>(0);
  const [activeGuideId, setActiveGuideId] = useState<string | null>(null);
  const [guideFeedback, setGuideFeedback] = useState<Record<string, "yes" | "no">>({});
  const [activeTicketId, setActiveTicketId] = useState<string | null>(null);

  // Ask the team form state
  const [subject, setSubject] = useState("");
  const [topic, setTopic] = useState(TICKET_TOPICS[0]);
  const [priority, setPriority] = useState<TicketPriority>("normal");
  const [body, setBody] = useState("");
  const [errors, setErrors] = useState<{ subject?: string; body?: string }>({});
  const [shakeField, setShakeField] = useState<"subject" | "body" | null>(null);
  const [submittedTicket, setSubmittedTicket] = useState<SupportTicket | null>(null);

  // Ticket thread drawer reply state
  const [replyText, setReplyText] = useState("");
  const [replyShake, setReplyShake] = useState(false);

  const searchInputRef = useRef<HTMLInputElement>(null);
  const resultsRef = useRef<HTMLDivElement>(null);
  const formSectionRef = useRef<HTMLElement>(null);
  const subjectInputRef = useRef<HTMLInputElement>(null);
  const replyTimersRef = useRef<number[]>([]);

  // Live clock for shift pill
  const [clockLabel, setClockLabel] = useState(() =>
    new Date().toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit" })
  );
  useEffect(() => {
    const id = window.setInterval(() => {
      setClockLabel(new Date().toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit" }));
    }, 30_000);
    return () => window.clearInterval(id);
  }, []);

  // Load persisted tickets
  useEffect(() => {
    try {
      const raw = localStorage.getItem(storageKey);
      if (raw) {
        const parsed = JSON.parse(raw) as SupportTicket[];
        if (Array.isArray(parsed) && parsed.length > 0) {
          setTickets(parsed);
        }
      }
    } catch {
      // ignore storage errors
    } finally {
      setTicketsHydrated(true);
    }
  }, [storageKey]);

  useEffect(() => {
    if (!ticketsHydrated) return;
    try {
      localStorage.setItem(storageKey, JSON.stringify(tickets));
    } catch {
      // ignore storage errors
    }
  }, [tickets, ticketsHydrated, storageKey]);

  useEffect(() => {
    const timers = replyTimersRef.current;
    return () => {
      timers.forEach((t) => window.clearTimeout(t));
    };
  }, []);

  // "/" shortcut focuses search, Esc closes drawer or clears search
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        if (activeGuideId) {
          setActiveGuideId(null);
          return;
        }
        if (activeTicketId) {
          setActiveTicketId(null);
          return;
        }
        if (document.activeElement === searchInputRef.current && query) {
          setQuery("");
        }
        return;
      }
      if (
        e.key === "/" &&
        !(e.target as HTMLElement | null)?.closest("input, textarea, select, [contenteditable]")
      ) {
        e.preventDefault();
        searchInputRef.current?.focus();
      }
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [activeGuideId, activeTicketId, query]);

  const guideCountsByTopic = useMemo(() => {
    const counts: Record<TopicId, number> = {
      voice: 0,
      bills: 0,
      stock: 0,
      khata: 0,
      memory: 0,
      account: 0,
    };
    for (const g of GUIDES) counts[g.cat] += 1;
    return counts;
  }, []);

  const isFiltering = Boolean(query.trim() || selectedTopic);

  const visibleGuides = useMemo(() => {
    if (!isFiltering) {
      return GUIDES.filter((g) => g.featured);
    }
    const words = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
    return GUIDES.filter((g) => {
      if (selectedTopic && g.cat !== selectedTopic) return false;
      if (!words.length) return true;
      const haystack = `${g.title} ${g.summary} ${g.tags} ${TOPIC_MAP[g.cat].name}`.toLowerCase();
      return words.every((w) => haystack.includes(w));
    });
  }, [isFiltering, query, selectedTopic]);

  const ticketCounts = useMemo(
    () => ({
      all: tickets.length,
      open: tickets.filter((t) => t.status === "open").length,
      answered: tickets.filter((t) => t.status === "answered").length,
      closed: tickets.filter((t) => t.status === "closed").length,
    }),
    [tickets]
  );

  const visibleTickets = useMemo(() => {
    return tickets
      .filter((t) => ticketFilter === "all" || t.status === ticketFilter)
      .sort((a, b) => b.createdAt - a.createdAt || b.number.localeCompare(a.number));
  }, [tickets, ticketFilter]);

  const activeGuide = useMemo(
    () => GUIDES.find((g) => g.id === activeGuideId) ?? null,
    [activeGuideId]
  );

  const activeTicket = useMemo(
    () => tickets.find((t) => t.id === activeTicketId) ?? null,
    [tickets, activeTicketId]
  );

  const totalProducts = snapshot.products.length;
  const lowCount = snapshot.metrics.lowStockCount;
  const healthyCount = Math.max(0, totalProducts - lowCount);
  const stockHealthPct = totalProducts > 0 ? Math.round((healthyCount / totalProducts) * 100) : 100;

  const scrollToFormWithQuery = (prefillSubject?: string) => {
    setSubmittedTicket(null);
    if (prefillSubject !== undefined) {
      setSubject(prefillSubject);
      setErrors((prev) => ({ ...prev, subject: undefined }));
    }
    formSectionRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    window.setTimeout(() => subjectInputRef.current?.focus({ preventScroll: true }), 260);
  };

  const handleToggleTopic = (id: TopicId) => {
    setSelectedTopic((curr) => (curr === id ? "" : id));
    resultsRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  };

  const handleTicketSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const s = subject.trim();
    const b = body.trim();
    const nextErrors: { subject?: string; body?: string } = {};

    if (s.length < 6) {
      nextErrors.subject = s
        ? "A few more words, please — at least 6 characters."
        : "Give it a subject so we can route it.";
    }
    if (b.length < 20) {
      nextErrors.body = b
        ? `Tell us a little more (${20 - b.length} more characters).`
        : "Describe what’s happening.";
    }

    setErrors(nextErrors);
    if (nextErrors.subject || nextErrors.body) {
      const firstBad = nextErrors.subject ? "subject" : "body";
      setShakeField(firstBad);
      window.setTimeout(() => setShakeField(null), 500);
      if (firstBad === "subject") subjectInputRef.current?.focus();
      return;
    }

    const maxNum = tickets.reduce((max, tk) => {
      const n = parseInt(tk.number.replace(/\D/g, ""), 10);
      return Number.isFinite(n) && n > max ? n : max;
    }, 2210);
    const nextNumber = `DS-${maxNum + 1}`;
    const newTicket: SupportTicket = {
      id: `tk-${Date.now()}`,
      number: nextNumber,
      subject: s,
      body: b,
      category: topic,
      status: "open",
      priority,
      createdAt: Date.now(),
      replies: [],
    };

    setTickets((prev) => [newTicket, ...prev]);
    setTicketFilter("all");
    setSubmittedTicket(newTicket);
    setSubject("");
    setBody("");
    setPriority("normal");
    setErrors({});
    onToast(`Opened ticket ${nextNumber}`);

    // Simulated contextual support response ~6s later
    const chosenTopic = topic;
    const timer = window.setTimeout(() => {
      const replyGenerator =
        AUTO_REPLIES[chosenTopic] ??
        ((name: string) =>
          `Thanks ${name} — I’m reviewing this for ${snapshot.business.name} and will follow up shortly.`);

      setTickets((prev) =>
        prev.map((tk) => {
          if (tk.id !== newTicket.id || tk.status !== "open" || tk.replies.length > 0) {
            return tk;
          }
          return {
            ...tk,
            status: "answered",
            replies: [
              {
                who: "agent",
                text: replyGenerator(firstName),
                at: Date.now(),
              },
            ],
          };
        })
      );
      onToast(`Priya replied to ${nextNumber}`);
    }, 6000);
    replyTimersRef.current.push(timer);
  };

  const handleSendTicketReply = () => {
    if (!activeTicket) return;
    const txt = replyText.trim();
    if (txt.length < 3) {
      setReplyShake(true);
      window.setTimeout(() => setReplyShake(false), 500);
      return;
    }
    setTickets((prev) =>
      prev.map((tk) =>
        tk.id === activeTicket.id
          ? {
              ...tk,
              status: "open",
              replies: [...tk.replies, { who: "me", text: txt, at: Date.now() }],
            }
          : tk
      )
    );
    setReplyText("");
    onToast(`Added to ${activeTicket.number}`);
  };

  const handleToggleTicketStatus = (tk: SupportTicket, nextStatus: "closed" | "open") => {
    setTickets((prev) =>
      prev.map((item) => (item.id === tk.id ? { ...item, status: nextStatus } : item))
    );
    setActiveTicketId(null);
    onToast(`${tk.number} ${nextStatus === "closed" ? "marked solved" : "reopened"}`);
  };

  const globalStatus = SERVICES.some((s) => s.state === "down")
    ? "down"
    : SERVICES.some((s) => s.state === "slow")
    ? "slow"
    : "ok";

  return (
    <div className="sp pb-10">
      {/* Page Head (Breadcrumb + Title + Shift/Stock Health Pill — matching Cadra .phead) */}
      <div className="flex flex-col justify-between gap-3 pt-1 sm:flex-row sm:items-end">
        <div>
          <nav
            aria-label="Breadcrumb"
            className="flex items-center gap-1.5 text-[12.5px] font-semibold text-[var(--ink-muted)]"
          >
            <button
              type="button"
              onClick={() => onNavigateTab("today")}
              className="transition hover:text-[var(--ink)] cursor-pointer"
            >
              {snapshot.business.name}
            </button>
            <ChevronRight className="h-3.5 w-3.5 opacity-60" />
            <span className="text-[#2d6cb0] dark:text-[#6aa6e8]">Support</span>
          </nav>
          <h1 className="mt-0.5 text-[32px] font-bold tracking-tight md:text-[36px]">
            Support
          </h1>
        </div>

        <button
          type="button"
          onClick={() => onNavigateTab("stock")}
          className="inline-flex items-center gap-3 self-start rounded-full border border-[var(--sp-rim)] bg-[var(--surface-glass)] px-3.5 py-2 shadow-sm backdrop-blur-md transition hover:border-[var(--sp-line-2)] active:scale-98 cursor-pointer sm:self-auto"
        >
          <span className="inline-flex items-center gap-2 text-[12.5px] font-bold tabular-nums">
            <span className="h-2.5 w-2.5 rounded-full bg-[var(--sp-good)] ring-4 ring-[var(--sp-good)]/15" />
            {clockLabel}
          </span>
          <span className="h-5 w-px bg-[var(--sp-line-2)]" />
          <span className="text-left leading-tight">
            <b className="block text-[12.5px] font-bold">{totalProducts} items tracked</b>
            <small className="block text-[11px] font-semibold text-[var(--ink-muted)]">
              {healthyCount} healthy · {lowCount} low
            </small>
          </span>
          <span
            role="meter"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={stockHealthPct}
            aria-label="Inventory health"
            className="hidden h-1.5 w-16 overflow-hidden rounded-full bg-[var(--sp-well)] sm:block"
          >
            <span
              className="block h-full rounded-full bg-[#c9542b] transition-transform duration-500"
              style={{ transform: `scaleX(${Math.max(0.12, stockHealthPct / 100)})`, transformOrigin: "left" }}
            />
          </span>
        </button>
      </div>

      {/* Hero Card (.sp-hero) */}
      <motion.section
        initial={{ opacity: 0, y: 18 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.36, ease: [0.22, 1, 0.36, 1] }}
        className="sp-card sp-hero"
        aria-labelledby="sp-hero-t"
      >
        <div className="sp-hero__glow" aria-hidden="true" />

        {/* Left Column: Greeting + Search + Popular + Stats */}
        <div className="relative grid content-start gap-4 pt-1">
          <p className="inline-flex items-center gap-2 text-[12.5px] font-semibold text-[var(--ink)]">
            <LifeBuoy className="h-4 w-4 text-[#2d6cb0] dark:text-[#6aa6e8]" />
            <span>Dukaan Saathi help center</span>
          </p>
          <h2
            id="sp-hero-t"
            className="text-[28px] font-semibold leading-[1.06] tracking-[-0.04em] md:text-[34px]"
          >
            How can we help, {firstName}?
          </h2>

          <label className="sp-q cursor-text">
            <Search className="h-4 w-4 shrink-0" />
            <input
              ref={searchInputRef}
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder='Search guides — try "voice" or "partial payment"'
              aria-label="Search help articles"
              autoComplete="off"
            />
            <kbd>/</kbd>
          </label>

          <div className="flex flex-wrap items-center gap-1.5 text-[12.5px] font-semibold text-[var(--ink-muted)]">
            <span>Popular:</span>
            {POPULAR_QUERIES.map((term) => (
              <button
                key={term}
                type="button"
                onClick={() => {
                  setQuery(term);
                  setSelectedTopic("");
                }}
                className="rounded-full border border-[var(--sp-line)] bg-[var(--surface-glass)] px-2.5 py-1 text-[12px] font-bold text-[var(--ink)] transition hover:border-[var(--ink)] active:scale-95 cursor-pointer"
              >
                {term}
              </button>
            ))}
          </div>

          <dl className="mt-1 flex flex-wrap gap-x-6 gap-y-2 border-t border-dashed border-[var(--sp-line-2)] pt-4">
            <div>
              <dt className="text-[12px] font-bold text-[var(--ink-muted)]">Median first reply</dt>
              <dd className="text-[22px] font-semibold tracking-tight">
                <AnimatedStat target={2.2} decimals={1} suffix=" h" />
              </dd>
            </div>
            <div>
              <dt className="text-[12px] font-bold text-[var(--ink-muted)]">Solved on first reply</dt>
              <dd className="text-[22px] font-semibold tracking-tight">
                <AnimatedStat target={86} decimals={0} suffix="%" />
              </dd>
            </div>
            <div>
              <dt className="text-[12px] font-bold text-[var(--ink-muted)]">Guides</dt>
              <dd className="text-[22px] font-semibold tracking-tight">
                <AnimatedStat target={GUIDES.length} decimals={0} />
              </dd>
            </div>
          </dl>
        </div>

        {/* Right Column: Live Results Panel */}
        <div ref={resultsRef} className="sp-results" aria-live="polite">
          <div className="flex flex-wrap items-center gap-2 px-1 pb-2.5 text-[12.5px]">
            {isFiltering ? (
              <>
                <b className="font-semibold">
                  {visibleGuides.length} {visibleGuides.length === 1 ? "guide" : "guides"}
                </b>
                {selectedTopic && (
                  <span className={`sp-tag sp-tone--${TOPIC_MAP[selectedTopic].tone}`}>
                    {TOPIC_MAP[selectedTopic].name}
                  </span>
                )}
                {query.trim() && (
                  <span className="text-[var(--ink-muted)]">for “{query.trim()}”</span>
                )}
                <button
                  type="button"
                  onClick={() => {
                    setQuery("");
                    setSelectedTopic("");
                  }}
                  className="ml-auto inline-flex items-center gap-1 rounded-full border border-[var(--sp-line-2)] bg-[var(--surface-glass)] px-2.5 py-1 text-[11.5px] font-semibold transition hover:bg-[var(--sp-well)] cursor-pointer"
                >
                  <X className="h-3 w-3" />
                  Clear
                </button>
              </>
            ) : (
              <>
                <b className="font-semibold">Most read this week</b>
                <span className="text-[var(--ink-muted)]">by kirana &amp; shop owners</span>
              </>
            )}
          </div>

          <ul className="grid gap-1">
            {visibleGuides.length > 0 ? (
              visibleGuides.map((g, idx) => {
                const cat = TOPIC_MAP[g.cat];
                return (
                  <motion.li
                    key={g.id}
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: idx * 0.03, duration: 0.2 }}
                  >
                    <button
                      type="button"
                      onClick={() => setActiveGuideId(g.id)}
                      className="flex w-full items-center gap-3 rounded-xl p-2.5 text-left transition hover:bg-[var(--sp-well)] cursor-pointer"
                    >
                      <span className={`sp-res-ico sp-tone--${cat.tone}`}>
                        <TopicIcon id={g.cat} className="h-4 w-4" />
                      </span>
                      <span className="min-w-0 flex-1">
                        <b className="block truncate text-[14px] font-semibold">
                          <HighlightMatch text={g.title} query={query} />
                        </b>
                        <small className="line-clamp-2 text-[12.5px] text-[var(--ink-muted)]">
                          <HighlightMatch text={g.summary} query={query} />
                        </small>
                      </span>
                      <span className="hidden whitespace-nowrap text-[12px] font-bold text-[var(--sp-faint)] tabular-nums sm:inline">
                        {g.mins} min
                      </span>
                      <ChevronRight className="h-4 w-4 shrink-0 text-[var(--sp-faint)]" />
                    </button>
                  </motion.li>
                );
              })
            ) : (
              <li className="px-2 py-6 text-center">
                <div className="mx-auto flex h-10 w-10 items-center justify-center rounded-full bg-[var(--sp-well)] text-[var(--ink-muted)]">
                  <Search className="h-4 w-4" />
                </div>
                <p className="mt-2.5 text-[14px] font-bold">No guide covers that yet</p>
                <p className="mt-1 text-[12.5px] text-[var(--ink-muted)]">
                  Nothing matches “{query.trim() || (selectedTopic ? TOPIC_MAP[selectedTopic].name : "")}”.
                  Ask the team — a person answers within 4 business hours.
                </p>
                <div className="mt-3 flex flex-wrap justify-center gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      scrollToFormWithQuery(query.trim() ? `Question about ${query.trim()}` : "")
                    }
                    className="rounded-full bg-[var(--hero-obsidian)] px-3.5 py-1.5 text-[12.5px] font-semibold text-[var(--hero-obsidian-ink)] transition active:scale-95 cursor-pointer"
                  >
                    Ask the team
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setQuery("");
                      setSelectedTopic("");
                    }}
                    className="rounded-full border border-[var(--sp-line-2)] px-3.5 py-1.5 text-[12.5px] font-semibold transition hover:bg-[var(--sp-well)] cursor-pointer"
                  >
                    Clear search
                  </button>
                </div>
              </li>
            )}
          </ul>
        </div>
      </motion.section>

      {/* 6 Browse-by-Topic Cards (.sp-cats) */}
      <div className="sp-cats" role="group" aria-label="Browse by topic">
        {TOPICS.map((t, idx) => {
          const pressed = selectedTopic === t.id;
          const count = guideCountsByTopic[t.id];
          return (
            <motion.button
              key={t.id}
              type="button"
              initial={{ opacity: 0, y: 18, rotate: idx % 2 ? 1.5 : -1.5 }}
              animate={{ opacity: 1, y: 0, rotate: 0 }}
              transition={{ delay: 0.08 + idx * 0.04, duration: 0.45, ease: [0.22, 1.25, 0.36, 1] }}
              onClick={() => handleToggleTopic(t.id)}
              aria-pressed={pressed}
              className="sp-card sp-cat"
            >
              <span className={`sp-cat__ico sp-tone--${t.tone}`}>
                <TopicIcon id={t.id} className="h-[18px] w-[18px]" />
              </span>
              <b className="text-[14px] font-semibold leading-snug">{t.name}</b>
              <small className="text-[12px] font-semibold text-[var(--ink-muted)]">{t.blurb}</small>
              <span className="mt-1.5 text-[12px] font-semibold text-[var(--ink)] tabular-nums">
                {count === 1 ? "1 guide" : `${count} guides`}
              </span>
            </motion.button>
          );
        })}
      </div>

      {/* 2-Column Main Area (.sp-cols) */}
      <div className="sp-cols">
        {/* Left Column: My Tickets + Common Questions */}
        <div className="sp-col">
          {/* My Tickets */}
          <section className="sp-card" aria-labelledby="sp-tk-t">
            <header className="sp-card__head flex-wrap">
              <h2 id="sp-tk-t" className="sp-card__title">
                <span className="sp-card__ico">
                  <Inbox className="h-4 w-4" />
                </span>
                <span>My tickets</span>
              </h2>
              <div className="flex flex-wrap gap-1.5" role="group" aria-label="Filter tickets">
                {(
                  [
                    ["all", "All"],
                    ["open", "Open"],
                    ["answered", "Answered"],
                    ["closed", "Closed"],
                  ] as const
                ).map(([key, label]) => {
                  const active = ticketFilter === key;
                  return (
                    <button
                      key={key}
                      type="button"
                      aria-pressed={active}
                      onClick={() => setTicketFilter(key)}
                      className={`inline-flex h-8 items-center gap-1.5 rounded-full border px-3 text-[12.5px] font-semibold transition cursor-pointer ${
                        active
                          ? "border-transparent bg-[var(--hero-obsidian)] text-[var(--hero-obsidian-ink)]"
                          : "border-[var(--sp-line)] bg-[var(--sp-surface-2)] text-[var(--ink)] hover:border-[var(--sp-line-2)]"
                      }`}
                    >
                      <span>{label}</span>
                      <b className="tabular-nums opacity-80">{ticketCounts[key]}</b>
                    </button>
                  );
                })}
              </div>
            </header>

            <ul className="grid gap-2.5">
              {visibleTickets.length > 0 ? (
                visibleTickets.map((tk) => {
                  const [statusLabel, statusTone] = STATUS_PILL_META[tk.status];
                  const latestAgentReply = [...tk.replies].reverse().find((r) => r.who === "agent");
                  return (
                    <motion.li key={tk.id} layout>
                      <button
                        type="button"
                        onClick={() => {
                          setReplyText("");
                          setActiveTicketId(tk.id);
                        }}
                        className="grid w-full gap-2 rounded-[14px] border border-[var(--sp-line)] bg-[var(--sp-surface-2)] p-3.5 text-left transition hover:border-[var(--sp-line-2)] hover:bg-[var(--sp-raised)] cursor-pointer"
                      >
                        <div className="flex items-center gap-2">
                          <span className="text-[12.5px] font-semibold tabular-nums text-[var(--ink-muted)]">
                            {tk.number}
                          </span>
                          <span className={`sp-spill sp-tone--${statusTone}`}>
                            <i />
                            {statusLabel}
                          </span>
                          <span className="ml-auto text-[12px] font-bold text-[var(--ink-muted)]">
                            {formatRelativeTime(tk.createdAt)}
                          </span>
                        </div>

                        <b className="text-[14px] font-semibold leading-snug">{tk.subject}</b>

                        <div className="flex flex-wrap items-center gap-1.5 text-[12px] font-bold">
                          <span className="sp-tag sp-tone--slate">{tk.category}</span>
                          <span className={`sp-tag sp-tone--${PRIORITY_TONE[tk.priority]}`}>
                            {tk.priority === "high"
                              ? "High priority"
                              : tk.priority === "low"
                              ? "Low priority"
                              : "Normal priority"}
                          </span>
                          <span className="ml-1 text-[var(--ink-muted)]">
                            {tk.replies.length} {tk.replies.length === 1 ? "reply" : "replies"}
                          </span>
                        </div>

                        {latestAgentReply ? (
                          <div className="sp-tk-reply">
                            <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-[var(--sp-teal)] text-white">
                              <LifeBuoy className="h-4 w-4" />
                            </span>
                            <span className="min-w-0">
                              <small>Priya · Dukaan Saathi support</small>
                              <span className="text-[var(--ink)]">{latestAgentReply.text}</span>
                            </span>
                          </div>
                        ) : (
                          <div className="flex items-center gap-1.5 text-[12.5px] font-semibold text-[var(--ink-muted)]">
                            <Hourglass className="h-3.5 w-3.5" />
                            <span>A person replies within 4 business hours.</span>
                          </div>
                        )}
                      </button>
                    </motion.li>
                  );
                })
              ) : (
                <li className="rounded-2xl border border-dashed border-[var(--sp-line-2)] px-4 py-8 text-center">
                  <div className="mx-auto flex h-9 w-9 items-center justify-center rounded-full bg-[var(--sp-well)] text-[var(--ink-muted)]">
                    <Filter className="h-4 w-4" />
                  </div>
                  <p className="mt-2 text-[14px] font-bold">
                    {tickets.length ? `No ${ticketFilter} tickets` : "No tickets yet"}
                  </p>
                  <p className="mt-1 text-[12.5px] text-[var(--ink-muted)]">
                    {tickets.length
                      ? "Nothing in this list — try another filter."
                      : "Questions you send the support team show up here with their replies."}
                  </p>
                </li>
              )}
            </ul>
          </section>

          {/* Common Questions (FAQ Accordion) */}
          <section className="sp-card" aria-labelledby="sp-faq-t">
            <header className="sp-card__head">
              <h2 id="sp-faq-t" className="sp-card__title">
                <span className="sp-card__ico">
                  <Info className="h-4 w-4" />
                </span>
                <span>Common questions</span>
              </h2>
            </header>

            <div className="grid divide-y divide-[var(--sp-line)]">
              {FAQS.map(([q, a], idx) => {
                const isOpen = openFaqIdx === idx;
                return (
                  <div key={q}>
                    <button
                      type="button"
                      aria-expanded={isOpen}
                      onClick={() => setOpenFaqIdx(isOpen ? null : idx)}
                      className="flex w-full items-center justify-between gap-3 py-3.5 px-0.5 text-left text-[14px] font-semibold transition hover:text-[#2d6cb0] cursor-pointer"
                    >
                      <span>{q}</span>
                      <motion.span
                        animate={{ rotate: isOpen ? 180 : 0 }}
                        transition={{ type: "spring", stiffness: 360, damping: 24 }}
                        className={`grid h-7 w-7 shrink-0 place-items-center rounded-[9px] transition-colors ${
                          isOpen
                            ? "bg-[#c7dbf7]/60 text-[#0f2942] dark:bg-[#1e3552] dark:text-[#dceafb]"
                            : "bg-[var(--sp-well)] text-[var(--ink-muted)]"
                        }`}
                      >
                        <ChevronDown className="h-4 w-4" />
                      </motion.span>
                    </button>

                    <AnimatePresence initial={false}>
                      {isOpen && (
                        <motion.div
                          initial={{ height: 0, opacity: 0 }}
                          animate={{ height: "auto", opacity: 1 }}
                          exit={{ height: 0, opacity: 0 }}
                          transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
                          className="overflow-hidden"
                        >
                          <p className="pb-4 pr-8 text-[13.5px] leading-relaxed text-[var(--ink-muted)]">
                            {a}
                          </p>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>
                );
              })}
            </div>
          </section>
        </div>

        {/* Right Column: Ask the team + System Status */}
        <div className="sp-col">
          {/* Ask the team */}
          <section
            ref={formSectionRef}
            id="sp-new"
            className="sp-card scroll-mt-20"
            aria-labelledby="sp-new-t"
          >
            {submittedTicket ? (
              <motion.div
                initial={{ opacity: 0, scale: 0.94 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ duration: 0.42, ease: [0.22, 1.3, 0.36, 1] }}
                className="grid justify-items-center gap-2.5 px-2 py-5 text-center"
              >
                <svg className="h-[76px] w-[76px]" viewBox="0 0 64 64" aria-hidden="true">
                  <motion.circle
                    cx="32"
                    cy="32"
                    r="28"
                    fill="color-mix(in srgb, var(--sp-good) 12%, transparent)"
                    stroke="var(--sp-good)"
                    strokeWidth="3"
                    initial={{ pathLength: 0 }}
                    animate={{ pathLength: 1 }}
                    transition={{ duration: 0.45 }}
                  />
                  <motion.path
                    d="m20 33 8 8 16-17"
                    fill="none"
                    stroke="var(--sp-good)"
                    strokeWidth="4.5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    initial={{ pathLength: 0 }}
                    animate={{ pathLength: 1 }}
                    transition={{ duration: 0.35, delay: 0.2 }}
                  />
                </svg>

                <h2 id="sp-new-t" className="text-[22px] font-semibold tracking-tight">
                  {submittedTicket.number} is in
                </h2>
                <p className="max-w-[340px] text-[13.5px] text-[var(--ink-muted)]">
                  {submittedTicket.priority === "high"
                    ? "Urgent — the on-call person has been paged. Expect a reply within the hour."
                    : "Priya or Arjun will reply within 4 business hours. You’ll see it under My tickets."}
                </p>

                <div className="mt-2 flex flex-wrap justify-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setSubmittedTicket(null);
                      window.setTimeout(() => subjectInputRef.current?.focus(), 60);
                    }}
                    className="inline-flex items-center gap-1.5 rounded-full border border-[var(--sp-line-2)] bg-[var(--surface-glass)] px-4 py-2 text-[13px] font-semibold transition hover:bg-[var(--sp-well)] cursor-pointer"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Ask something else
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setReplyText("");
                      setActiveTicketId(submittedTicket.id);
                    }}
                    className="inline-flex items-center gap-1.5 rounded-full bg-[#c7dbf7]/60 px-4 py-2 text-[13px] font-semibold text-[#0f2942] transition hover:bg-[#c7dbf7] dark:bg-[#1e3552] dark:text-[#dceafb] cursor-pointer"
                  >
                    <Eye className="h-3.5 w-3.5" />
                    View ticket
                  </button>
                </div>
              </motion.div>
            ) : (
              <>
                <header className="sp-card__head">
                  <div>
                    <h2 id="sp-new-t" className="sp-card__title">
                      <span className="sp-card__ico">
                        <MessageSquare className="h-4 w-4" />
                      </span>
                      <span>Ask the team</span>
                    </h2>
                    <p className="mt-1 text-[12.5px] font-semibold text-[var(--ink-muted)]">
                      Real support for small businesses, Mon–Sat 9 AM – 8 PM IST.
                    </p>
                  </div>
                </header>

                <form onSubmit={handleTicketSubmit} noValidate className="grid gap-3.5">
                  <motion.label
                    animate={shakeField === "subject" ? { x: [-8, 6, -4, 2, 0] } : { x: 0 }}
                    transition={{ duration: 0.35 }}
                    className="grid gap-1.5"
                  >
                    <span className="text-[12.5px] font-bold text-[var(--ink-muted)]">Subject</span>
                    <input
                      ref={subjectInputRef}
                      name="subject"
                      type="text"
                      value={subject}
                      maxLength={90}
                      onChange={(e) => {
                        setSubject(e.target.value);
                        if (errors.subject) setErrors((p) => ({ ...p, subject: undefined }));
                      }}
                      placeholder="e.g. Hindi voice missed pouch quantity"
                      autoComplete="off"
                      className="min-h-[44px] w-full rounded-xl border border-[var(--sp-line-2)] bg-[var(--sp-surface)] px-3.5 py-2.5 text-[14px] font-medium outline-none transition focus:border-[var(--ink)]"
                    />
                    {errors.subject && (
                      <span className="text-[12.5px] font-bold text-[var(--sp-bad)]">
                        {errors.subject}
                      </span>
                    )}
                  </motion.label>

                  <div className="grid grid-cols-1 items-end gap-3 sm:grid-cols-[minmax(0,1fr)_auto]">
                    <label className="grid gap-1.5">
                      <span className="text-[12.5px] font-bold text-[var(--ink-muted)]">Topic</span>
                      <select
                        value={topic}
                        onChange={(e) => setTopic(e.target.value)}
                        className="min-h-[44px] w-full rounded-xl border border-[var(--sp-line-2)] bg-[var(--sp-surface)] px-3 py-2 text-[14px] font-medium outline-none transition focus:border-[var(--ink)]"
                      >
                        {TICKET_TOPICS.map((item) => (
                          <option key={item} value={item}>
                            {item}
                          </option>
                        ))}
                      </select>
                    </label>

                    <div className="grid gap-1.5">
                      <span className="text-[12.5px] font-bold text-[var(--ink-muted)]">
                        Priority
                      </span>
                      <div
                        role="group"
                        aria-label="Priority"
                        className="relative inline-flex h-[44px] items-center rounded-full bg-[var(--sp-well)] p-1"
                      >
                        {(
                          [
                            ["low", "Low"],
                            ["normal", "Normal"],
                            ["high", "Urgent"],
                          ] as const
                        ).map(([val, label]) => {
                          const active = priority === val;
                          return (
                            <button
                              key={val}
                              type="button"
                              aria-pressed={active}
                              onClick={() => {
                                setPriority(val);
                                if (val === "high") {
                                  onToast("Urgent tickets page the on-call person");
                                }
                              }}
                              className={`relative z-10 flex-1 rounded-full px-3.5 py-1.5 text-[12.5px] font-semibold transition cursor-pointer ${
                                active ? "text-[var(--ink)]" : "text-[var(--ink-muted)]"
                              }`}
                            >
                              {active && (
                                <motion.span
                                  layoutId="support-priority-pill"
                                  transition={{ type: "spring", stiffness: 420, damping: 30 }}
                                  className="absolute inset-0 -z-10 rounded-full bg-[var(--sp-raised)] shadow-sm"
                                />
                              )}
                              {label}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </div>

                  <motion.label
                    animate={shakeField === "body" ? { x: [-8, 6, -4, 2, 0] } : { x: 0 }}
                    transition={{ duration: 0.35 }}
                    className="grid gap-1.5"
                  >
                    <span className="text-[12.5px] font-bold text-[var(--ink-muted)]">
                      What’s happening?
                    </span>
                    <textarea
                      name="body"
                      rows={5}
                      maxLength={1200}
                      value={body}
                      onChange={(e) => {
                        setBody(e.target.value);
                        if (errors.body) setErrors((p) => ({ ...p, body: undefined }));
                      }}
                      placeholder="What you expected, what happened instead, and any supplier or bill details."
                      className="w-full resize-y rounded-xl border border-[var(--sp-line-2)] bg-[var(--sp-surface)] px-3.5 py-2.5 text-[14px] font-medium outline-none transition focus:border-[var(--ink)]"
                    />
                    <span className="flex items-center justify-between gap-2">
                      {errors.body ? (
                        <span className="text-[12.5px] font-bold text-[var(--sp-bad)]">
                          {errors.body}
                        </span>
                      ) : (
                        <span />
                      )}
                      <small className="text-[12px] font-bold text-[var(--sp-faint)] tabular-nums">
                        {body.length} / 1200
                      </small>
                    </span>
                  </motion.label>

                  <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                    <p className="inline-flex items-center gap-1.5 text-[12px] font-semibold text-[var(--ink-muted)]">
                      <Lock className="h-3.5 w-3.5" />
                      <span>Includes your name and shop, nothing else.</span>
                    </p>
                    <motion.button
                      type="submit"
                      whileTap={{ scale: 0.96 }}
                      className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-[var(--hero-obsidian)] px-5 py-2.5 text-[13.5px] font-semibold text-[var(--hero-obsidian-ink)] shadow-sm transition hover:brightness-110 sm:w-auto cursor-pointer"
                    >
                      <Send className="h-3.5 w-3.5" />
                      <span>Send to support</span>
                    </motion.button>
                  </div>
                </form>
              </>
            )}
          </section>

          {/* System Status Card (.sp-status) — hidden until real-time health API is wired */}
          {SHOW_SYSTEM_STATUS && (
          <section className="sp-card" aria-labelledby="sp-st-t">
            <header className="sp-card__head">
              <h2 id="sp-st-t" className="sp-card__title">
                <span className="sp-card__ico">
                  <Gauge className="h-4 w-4" />
                </span>
                <span>System status</span>
              </h2>
              <span className="sp-live">
                <i />
                Live
              </span>
            </header>

            {globalStatus === "slow" && (
              <div className="sp-banner-slow">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[var(--sp-warn)]" />
                <span>
                  <b className="block text-[13.5px] font-semibold">
                    Voice Hindi AI is parsing slowly
                  </b>
                  <small className="block text-[12.5px] text-[var(--ink-muted)]">
                    Browser mic capture is instant; AI fallback may take 1–2s extra during evening rush.
                  </small>
                </span>
              </div>
            )}

            <ul className="grid gap-3.5">
              {SERVICES.map((svc) => {
                const uptime = 100 - svc.bad.length * 0.7 - svc.warn.length * 0.08;
                return (
                  <li key={svc.name} className="grid gap-1.5">
                    <div className="flex items-center gap-2 text-[13px]">
                      <ServiceIcon kind={svc.kind} className="h-4 w-4 text-[var(--ink-muted)]" />
                      <b className="font-semibold">{svc.name}</b>
                      <span
                        className={`ml-auto inline-flex items-center gap-1.5 text-[12px] font-bold ${
                          svc.state === "slow"
                            ? "text-[var(--sp-warn)]"
                            : "text-[var(--ink-muted)]"
                        }`}
                      >
                        <i
                          className={`h-1.5 w-1.5 rounded-full ${
                            svc.state === "slow" ? "bg-[var(--sp-amber)]" : "bg-[var(--sp-good)]"
                          }`}
                        />
                        {svc.note}
                      </span>
                    </div>

                    <span
                      className="sp-up"
                      role="img"
                      aria-label={`${svc.name}: ${uptime.toFixed(2)}% uptime over 30 days`}
                    >
                      {Array.from({ length: 30 }, (_, dayIdx) => {
                        const cls = svc.bad.includes(dayIdx)
                          ? "is-bad"
                          : svc.warn.includes(dayIdx)
                          ? "is-warn"
                          : "";
                        return (
                          <i
                            key={dayIdx}
                            className={cls}
                            style={{ animationDelay: `${dayIdx * 12}ms` }}
                            title={
                              svc.bad.includes(dayIdx)
                                ? "Minor incident"
                                : svc.warn.includes(dayIdx)
                                ? "Slight latency"
                                : "Operational"
                            }
                          />
                        );
                      })}
                    </span>

                    <div className="flex justify-between text-[11px] font-bold text-[var(--sp-faint)]">
                      <small>30 days ago</small>
                      <small className="tabular-nums">
                        <b className="text-[var(--ink)]">{uptime.toFixed(2)}</b>% uptime
                      </small>
                      <small>Today</small>
                    </div>
                  </li>
                );
              })}
            </ul>
          </section>
          )}
        </div>
      </div>

      {/* Slide-Over Drawer: Guide Reader OR Ticket Thread (Portaled above TopBar & Dock) */}
      {typeof document !== "undefined" &&
        createPortal(
          <AnimatePresence>
            {(activeGuide || activeTicket) && (
              <motion.div
                key="support-drawer-backdrop"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.24, ease: [0.2, 0.8, 0.2, 1] }}
                onClick={() => {
                  setActiveGuideId(null);
                  setActiveTicketId(null);
                }}
                className="fixed inset-0 z-[70] bg-[#0e1a1c]/30 backdrop-blur-[6px] dark:bg-black/60"
              >
                <motion.aside
                  initial={{ x: 40, opacity: 0, scale: 0.98 }}
                  animate={{ x: 0, opacity: 1, scale: 1 }}
                  exit={{ x: 40, opacity: 0, scale: 0.98 }}
                  transition={{ type: "spring", stiffness: 380, damping: 34 }}
                  onClick={(e) => e.stopPropagation()}
                  role="dialog"
                  aria-modal="true"
                  className="fixed inset-x-0 bottom-0 flex max-h-[88dvh] w-full flex-col overflow-hidden rounded-t-[26px] border border-[var(--sp-line)] bg-[var(--sp-raised)] shadow-[0_24px_60px_-18px_rgba(0,0,0,0.28),0_2px_6px_rgba(0,0,0,0.07)] md:inset-[12px_12px_12px_auto] md:max-h-[calc(100dvh-24px)] md:w-[min(500px,calc(100vw-24px))] md:rounded-[22px]"
                >
                  {/* Close button */}
                  <button
                    type="button"
                    onClick={() => {
                      setActiveGuideId(null);
                      setActiveTicketId(null);
                    }}
                    aria-label="Close drawer"
                    className="absolute right-4 top-4 z-10 inline-flex h-11 w-11 items-center justify-center rounded-full border border-[var(--sp-line)] bg-[var(--surface-glass)] text-[var(--ink-muted)] transition hover:text-[var(--ink)] md:h-9 md:w-9 cursor-pointer"
                  >
                    <X className="h-4 w-4" />
                  </button>

              {/* Drawer Body */}
              {activeGuide && (
                <>
                  <div className="flex-1 space-y-5 overflow-y-auto overscroll-contain p-6">
                    <div className="flex items-center gap-3.5 pr-10">
                      <span
                        className={`sp-res-ico sp-res-ico--lg sp-tone--${
                          TOPIC_MAP[activeGuide.cat].tone
                        }`}
                      >
                        <TopicIcon id={activeGuide.cat} className="h-6 w-6" />
                      </span>
                      <div>
                        <h2 className="text-[20px] font-bold leading-snug">{activeGuide.title}</h2>
                        <small className="text-[12.5px] font-semibold text-[var(--ink-muted)]">
                          {TOPIC_MAP[activeGuide.cat].name} · {activeGuide.mins} min read
                        </small>
                      </div>
                    </div>

                    <p className="text-[14.5px] leading-relaxed text-[var(--ink)]">
                      {activeGuide.summary}
                    </p>

                    <div>
                      <p className="mb-3 text-[11.5px] font-bold uppercase tracking-[0.08em] text-[var(--ink-muted)]">
                        Step by step
                      </p>
                      <ol className="grid gap-2.5">
                        {activeGuide.steps.map((step, idx) => (
                          <motion.li
                            key={step}
                            initial={{ opacity: 0, x: -10 }}
                            animate={{ opacity: 1, x: 0 }}
                            transition={{ delay: 0.08 + idx * 0.06 }}
                            className="flex items-start gap-3"
                          >
                            <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-[var(--hero-obsidian)] text-[12.5px] font-semibold text-[var(--hero-obsidian-ink)] tabular-nums">
                              {idx + 1}
                            </span>
                            <p className="pt-0.5 text-[14px] leading-snug">{step}</p>
                          </motion.li>
                        ))}
                      </ol>
                    </div>

                    <div className="flex items-start gap-2.5 rounded-xl border border-[var(--sp-line)] bg-[var(--sp-surface-2)] p-3 text-[13.5px] text-[var(--ink-muted)]">
                      <Sparkles className="mt-0.5 h-4 w-4 shrink-0 text-[#2d6cb0] dark:text-[#6aa6e8]" />
                      <span>
                        <b className="text-[var(--ink)]">Tip:</b> tap the{" "}
                        <kbd className="rounded border border-[var(--sp-line-2)] px-1.5 py-0.5 text-[11px] font-bold">
                          +
                        </kbd>{" "}
                        button anytime to add a purchase by voice in Hindi, Hinglish, or English.
                      </span>
                    </div>

                    {/* Related Guides */}
                    {GUIDES.some((g) => g.cat === activeGuide.cat && g.id !== activeGuide.id) && (
                      <div>
                        <p className="mb-2 text-[11.5px] font-bold uppercase tracking-[0.08em] text-[var(--ink-muted)]">
                          Related
                        </p>
                        <div className="grid gap-1.5">
                          {GUIDES.filter(
                            (g) => g.cat === activeGuide.cat && g.id !== activeGuide.id
                          ).map((rel) => (
                            <button
                              key={rel.id}
                              type="button"
                              onClick={() => setActiveGuideId(rel.id)}
                              className="flex w-full items-center gap-3 rounded-xl border border-[var(--sp-line)] p-2.5 text-left transition hover:bg-[var(--sp-well)] cursor-pointer"
                            >
                              <BookOpen className="h-4 w-4 shrink-0 text-[var(--ink-muted)]" />
                              <span className="min-w-0 flex-1">
                                <b className="block truncate text-[13.5px] font-semibold">
                                  {rel.title}
                                </b>
                                <small className="text-[12px] text-[var(--ink-muted)]">
                                  {rel.mins} min
                                </small>
                              </span>
                              <ChevronRight className="h-4 w-4 text-[var(--sp-faint)]" />
                            </button>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* Was this helpful? */}
                    <div className="flex flex-wrap items-center gap-2 rounded-xl bg-[var(--sp-surface-2)] p-3 text-[12.5px] font-bold">
                      {guideFeedback[activeGuide.id] === "yes" ? (
                        <span className="inline-flex items-center gap-2 text-[var(--sp-good)]">
                          <Heart className="h-4 w-4" />
                          <span>Thanks — that helps us keep the good guides on top.</span>
                        </span>
                      ) : guideFeedback[activeGuide.id] === "no" ? (
                        <span className="inline-flex items-center gap-2">
                          <MessageSquare className="h-4 w-4 text-[var(--ink-muted)]" />
                          <span>
                            Sorry about that.{" "}
                            <button
                              type="button"
                              onClick={() => {
                                setActiveGuideId(null);
                                scrollToFormWithQuery(`Clarification on: ${activeGuide.title}`);
                              }}
                              className="text-[#2d6cb0] underline cursor-pointer"
                            >
                              Tell us what was missing
                            </button>
                            .
                          </span>
                        </span>
                      ) : (
                        <>
                          <span className="mr-auto">Was this helpful?</span>
                          <button
                            type="button"
                            onClick={() =>
                              setGuideFeedback((p) => ({ ...p, [activeGuide.id]: "yes" }))
                            }
                            className="inline-flex items-center gap-1 rounded-full border border-[var(--sp-line-2)] px-2.5 py-1 text-[12px] font-semibold transition hover:bg-[var(--sp-well)] cursor-pointer"
                          >
                            <Check className="h-3.5 w-3.5" />
                            Yes
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setGuideFeedback((p) => ({ ...p, [activeGuide.id]: "no" }))
                            }
                            className="inline-flex items-center gap-1 rounded-full border border-[var(--sp-line-2)] px-2.5 py-1 text-[12px] font-semibold transition hover:bg-[var(--sp-well)] cursor-pointer"
                          >
                            <X className="h-3.5 w-3.5" />
                            Not really
                          </button>
                        </>
                      )}
                    </div>
                  </div>

                  {/* Sticky Action Bar */}
                  <div className="border-t border-[var(--sp-line)] bg-[var(--sp-raised)] px-6 py-4 pb-[max(16px,env(safe-area-inset-bottom))] md:pb-4">
                    <button
                      type="button"
                      onClick={() => {
                        const target = activeGuide.target;
                        setActiveGuideId(null);
                        onPerformAction(target);
                      }}
                      className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-[var(--hero-obsidian)] px-5 py-2.5 text-[14px] font-semibold text-[var(--hero-obsidian-ink)] transition hover:brightness-110 active:scale-98 cursor-pointer sm:w-auto"
                    >
                      <ArrowRight className="h-4 w-4" />
                      <span>{activeGuide.go}</span>
                    </button>
                  </div>
                </>
              )}

              {activeTicket && (
                <>
                  <div className="flex-1 space-y-5 overflow-y-auto overscroll-contain p-6">
                    <div className="flex items-center gap-3.5 pr-10">
                      <span className="sp-res-ico sp-res-ico--lg sp-tone--sky">
                        <MessageSquare className="h-6 w-6" />
                      </span>
                      <div>
                        <h2 className="text-[19px] font-bold leading-snug">
                          {activeTicket.subject}
                        </h2>
                        <small className="text-[12.5px] font-semibold text-[var(--ink-muted)]">
                          <span className="tabular-nums">{activeTicket.number}</span> ·{" "}
                          {activeTicket.category} · opened{" "}
                          {formatRelativeTime(activeTicket.createdAt)}
                        </small>
                      </div>
                    </div>

                    <div className="flex flex-wrap gap-1.5">
                      <span
                        className={`sp-spill sp-tone--${
                          STATUS_PILL_META[activeTicket.status][1]
                        }`}
                      >
                        <i />
                        {STATUS_PILL_META[activeTicket.status][0]}
                      </span>
                      <span className={`sp-tag sp-tone--${PRIORITY_TONE[activeTicket.priority]}`}>
                        {activeTicket.priority === "high"
                          ? "High priority"
                          : activeTicket.priority === "low"
                          ? "Low priority"
                          : "Normal priority"}
                      </span>
                    </div>

                    {/* Thread Bubbles */}
                    <ul className="grid gap-3">
                      {[
                        { who: "me" as const, text: activeTicket.body, at: activeTicket.createdAt },
                        ...activeTicket.replies,
                      ].map((msg, idx) => (
                        <motion.li
                          key={`${msg.at}-${idx}`}
                          initial={{ opacity: 0, scale: 0.96 }}
                          animate={{ opacity: 1, scale: 1 }}
                          className={`flex items-end gap-2.5 ${
                            msg.who === "me" ? "justify-end" : ""
                          }`}
                        >
                          {msg.who === "agent" && (
                            <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-[var(--sp-teal)] text-white">
                              <LifeBuoy className="h-4 w-4" />
                            </span>
                          )}
                          <div
                            className={`max-w-[85%] px-3.5 py-2.5 text-[13.5px] ${
                              msg.who === "me"
                                ? "rounded-[16px_16px_4px_16px] border border-[#2d6cb0]/25 bg-[#2d6cb0]/10"
                                : "rounded-[16px_16px_16px_4px] border border-[var(--sp-line)] bg-[var(--sp-surface-2)]"
                            }`}
                          >
                            <small className="mb-0.5 block text-[11.5px] font-bold text-[var(--ink-muted)]">
                              {msg.who === "me" ? firstName : "Priya · Dukaan Saathi support"} ·{" "}
                              {formatRelativeTime(msg.at)}
                            </small>
                            <p className="leading-relaxed">{msg.text}</p>
                          </div>
                        </motion.li>
                      ))}
                    </ul>

                    {activeTicket.status === "closed" ? (
                      <div className="flex items-start gap-2.5 rounded-xl border border-[var(--sp-line)] bg-[var(--sp-surface-2)] p-3 text-[13px] text-[var(--ink-muted)]">
                        <Check className="mt-0.5 h-4 w-4 shrink-0 text-[var(--sp-good)]" />
                        <span>This ticket is closed. Reopen it if the problem comes back.</span>
                      </div>
                    ) : (
                      <motion.label
                        animate={replyShake ? { x: [-6, 5, -3, 2, 0] } : { x: 0 }}
                        transition={{ duration: 0.35 }}
                        className="grid gap-1.5"
                      >
                        <span className="text-[12.5px] font-bold text-[var(--ink-muted)]">
                          Add to this ticket
                        </span>
                        <textarea
                          rows={3}
                          value={replyText}
                          onChange={(e) => setReplyText(e.target.value)}
                          placeholder="Anything else the team should know…"
                          className="w-full resize-y rounded-xl border border-[var(--sp-line-2)] bg-[var(--sp-surface)] px-3.5 py-2.5 text-[14px] outline-none transition focus:border-[var(--ink)]"
                        />
                      </motion.label>
                    )}
                  </div>

                  {/* Sticky Action Bar */}
                  <div className="flex flex-wrap gap-2 border-t border-[var(--sp-line)] bg-[var(--sp-raised)] px-6 py-4 pb-[max(16px,env(safe-area-inset-bottom))] md:pb-4">
                    {activeTicket.status === "closed" ? (
                      <button
                        type="button"
                        onClick={() => handleToggleTicketStatus(activeTicket, "open")}
                        className="inline-flex items-center gap-2 rounded-full border border-[var(--sp-line-2)] bg-[var(--surface-glass)] px-4 py-2 text-[13.5px] font-semibold transition hover:bg-[var(--sp-well)] cursor-pointer"
                      >
                        <RotateCcw className="h-4 w-4" />
                        <span>Reopen</span>
                      </button>
                    ) : (
                      <>
                        <button
                          type="button"
                          onClick={handleSendTicketReply}
                          className="inline-flex items-center gap-2 rounded-full bg-[var(--hero-obsidian)] px-5 py-2 text-[13.5px] font-semibold text-[var(--hero-obsidian-ink)] transition hover:brightness-110 active:scale-95 cursor-pointer"
                        >
                          <Send className="h-3.5 w-3.5" />
                          <span>Send</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleToggleTicketStatus(activeTicket, "closed")}
                          className="inline-flex items-center gap-2 rounded-full border border-[var(--sp-line-2)] bg-[var(--surface-glass)] px-4 py-2 text-[13.5px] font-semibold transition hover:bg-[var(--sp-well)] cursor-pointer"
                        >
                          <Check className="h-4 w-4" />
                          <span>Mark solved</span>
                        </button>
                      </>
                    )}
                  </div>
                  </>
                )}
                </motion.aside>
              </motion.div>
            )}
          </AnimatePresence>,
          document.body
        )}
    </div>
  );
}
