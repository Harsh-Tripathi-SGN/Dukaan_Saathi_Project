import {
  AliasTargetType,
  DisambiguationOption,
  ProductDTO,
  ShopAliasDTO,
  SupplierDTO,
} from "../types";

export function normalizeAliasKey(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export interface EntityMatchResult {
  matchedId: string | null;
  matchedName: string;
  needsDisambiguation: boolean;
  candidates: DisambiguationOption[];
  learnedFromAlias: { alias: string; resolvedTo: string } | null;
}

export function resolveSupplierMatch(
  rawQuery: string,
  suppliers: SupplierDTO[],
  aliases: ShopAliasDTO[]
): EntityMatchResult {
  const norm = normalizeAliasKey(rawQuery);
  if (!norm) {
    return {
      matchedId: null,
      matchedName: "",
      needsDisambiguation: false,
      candidates: [],
      learnedFromAlias: null,
    };
  }

  // 1. Check tenant-specific learned alias first
  const aliasHit = aliases.find(
    (a) => a.targetType === "SUPPLIER" && a.aliasText === norm
  );
  if (aliasHit) {
    const supplier = suppliers.find((s) => s.id === aliasHit.targetId && s.isActive);
    if (supplier) {
      return {
        matchedId: supplier.id,
        matchedName: supplier.name,
        needsDisambiguation: false,
        candidates: [],
        learnedFromAlias: { alias: aliasHit.rawAlias, resolvedTo: supplier.name },
      };
    }
  }

  // 2. Exact case-insensitive match
  const exact = suppliers.find(
    (s) => s.isActive && normalizeAliasKey(s.name) === norm
  );
  if (exact) {
    return {
      matchedId: exact.id,
      matchedName: exact.name,
      needsDisambiguation: false,
      candidates: [],
      learnedFromAlias: null,
    };
  }

  // 3. Partial token / substring match
  const stripped = norm.replace(/\b(ji|bhai|sahab|traders|store|distributors|wholesale)\b/g, "").trim();
  const matches = suppliers.filter((s) => {
    if (!s.isActive) return false;
    const sNorm = normalizeAliasKey(s.name);
    return (
      sNorm.includes(norm) ||
      norm.includes(sNorm) ||
      (stripped.length >= 3 && sNorm.includes(stripped))
    );
  });

  if (matches.length === 1) {
    return {
      matchedId: matches[0].id,
      matchedName: matches[0].name,
      needsDisambiguation: false,
      candidates: [],
      learnedFromAlias: null,
    };
  }

  if (matches.length > 1) {
    return {
      matchedId: null,
      matchedName: rawQuery.trim(),
      needsDisambiguation: true,
      candidates: matches.map((m) => ({
        id: m.id,
        label: m.name,
        subtitle: m.currentDue > 0 ? `Due: ₹${m.currentDue}` : "No due",
      })),
      learnedFromAlias: null,
    };
  }

  // Not found -> allow creating new or selecting existing
  return {
    matchedId: null,
    matchedName: rawQuery.trim(),
    needsDisambiguation: false,
    candidates: [],
    learnedFromAlias: null,
  };
}

export function resolveProductMatch(
  rawQuery: string,
  products: ProductDTO[],
  aliases: ShopAliasDTO[]
): EntityMatchResult {
  const norm = normalizeAliasKey(rawQuery);
  if (!norm) {
    return {
      matchedId: null,
      matchedName: "",
      needsDisambiguation: false,
      candidates: [],
      learnedFromAlias: null,
    };
  }

  // 1. Check tenant-specific learned alias first
  const aliasHit = aliases.find(
    (a) => a.targetType === "PRODUCT" && a.aliasText === norm
  );
  if (aliasHit) {
    const product = products.find((p) => p.id === aliasHit.targetId && p.isActive);
    if (product) {
      return {
        matchedId: product.id,
        matchedName: product.name,
        needsDisambiguation: false,
        candidates: [],
        learnedFromAlias: { alias: aliasHit.rawAlias, resolvedTo: product.name },
      };
    }
  }

  // 2. Exact case-insensitive match
  const exact = products.find(
    (p) => p.isActive && normalizeAliasKey(p.name) === norm
  );
  if (exact) {
    return {
      matchedId: exact.id,
      matchedName: exact.name,
      needsDisambiguation: false,
      candidates: [],
      learnedFromAlias: null,
    };
  }

  // 3. Partial / ambiguity match (e.g., "Coke" -> Coke 250 ml, Coke 500 ml, Coke 1 litre)
  const queryTokens = norm.split(" ").filter((t) => t.length >= 2);
  const matches = products.filter((p) => {
    if (!p.isActive) return false;
    const pNorm = normalizeAliasKey(p.name);
    if (pNorm.includes(norm) || norm.includes(pNorm)) return true;
    return queryTokens.length > 0 && queryTokens.every((t) => pNorm.includes(t));
  });

  if (matches.length === 1) {
    return {
      matchedId: matches[0].id,
      matchedName: matches[0].name,
      needsDisambiguation: false,
      candidates: [],
      learnedFromAlias: null,
    };
  }

  if (matches.length > 1) {
    return {
      matchedId: null,
      matchedName: rawQuery.trim(),
      needsDisambiguation: true,
      candidates: matches.map((m) => ({
        id: m.id,
        label: m.name,
        subtitle: `In stock: ${m.currentStock} ${m.unit}`,
      })),
      learnedFromAlias: null,
    };
  }

  return {
    matchedId: null,
    matchedName: rawQuery.trim(),
    needsDisambiguation: false,
    candidates: [],
    learnedFromAlias: null,
  };
}

export function upsertAliasInMemory(
  existing: ShopAliasDTO[],
  params: {
    businessId: string;
    rawAlias: string;
    targetType: AliasTargetType;
    targetId: string;
    targetName: string;
    nowIso?: string;
  }
): ShopAliasDTO[] {
  const norm = normalizeAliasKey(params.rawAlias);
  const targetNorm = normalizeAliasKey(params.targetName);
  // Skip trivial identical aliases
  if (!norm || norm === targetNorm) return existing;

  const now = params.nowIso ?? new Date().toISOString();
  const idx = existing.findIndex(
    (a) =>
      a.businessId === params.businessId &&
      a.aliasText === norm &&
      a.targetType === params.targetType
  );

  if (idx >= 0) {
    const updated = [...existing];
    updated[idx] = {
      ...updated[idx],
      rawAlias: params.rawAlias.trim(),
      targetId: params.targetId,
      targetName: params.targetName,
      usageCount: updated[idx].usageCount + 1,
      confidence: Math.min(1, updated[idx].confidence + 0.05),
      lastUsedAt: now,
    };
    return updated;
  }

  return [
    ...existing,
    {
      id: `alias_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      businessId: params.businessId,
      aliasText: norm,
      rawAlias: params.rawAlias.trim(),
      targetType: params.targetType,
      targetId: params.targetId,
      targetName: params.targetName,
      usageCount: 1,
      confidence: 0.95,
      lastUsedAt: now,
    },
  ];
}
