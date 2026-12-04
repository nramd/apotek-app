"use client";

import {
  DiscountType,
  DrugClassification,
  LostSaleReason,
  PaymentChannelId,
  PriceSellType,
} from "@prisma/client";
import {
  AlertTriangle,
  Banknote,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  CreditCard,
  FileText,
  Keyboard,
  Landmark,
  Layers,
  Minus,
  Package,
  PauseCircle,
  Pill,
  Plus,
  Printer,
  QrCode,
  RotateCcw,
  Search,
  ShieldAlert,
  ShoppingCart,
  Tag,
  TicketPercent,
  Trash2,
  UserRound,
  Warehouse,
  X,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  Badge,
  DrugClassBadge,
  ExpiryBadge,
  StockStatusBadge,
} from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input, Select } from "@/components/ui/form-controls";
import { DecimalInput, MoneyInput } from "@/components/ui/money-input";
import { formatIndonesianNumber, formatRupiah } from "@/lib/currency";
import { D, roundMoney, toBaseQty } from "@/lib/decimal";
import {
  formatPhysicianName,
  getExpiryUrgency,
} from "@/lib/pharmacy-semantics";
import { resolveSellTierPrice } from "@/lib/selling-pricing";
import type { VoucherValidationResultDto } from "@/server/promo/dto";
import type {
  HeldSaleCartDto,
  KasirPosLookups,
  SaleInvoiceDetail,
} from "@/server/selling/dto";

type CartLine = {
  key: string;
  productId: string;
  packagingUnitId: string;
  qty: string;
  discountPerPackage: string;
  manualPricePerPackage?: string;
};

type LeftPaneTab = "catalog" | "rx" | "bundles" | "held";
type CatalogFilter = "all" | "ready" | "expiring" | "controlled";
type PaymentMode = "cash" | "qris" | "transfer" | "edc" | "split";

const SIPNAP_SET = new Set<DrugClassification>([
  DrugClassification.NARKOTIKA,
  DrugClassification.PSIKOTROPIKA,
]);

const CONTROLLED_FILTER_SET = new Set<DrugClassification>([
  DrugClassification.KERAS,
  DrugClassification.NARKOTIKA,
  DrugClassification.PSIKOTROPIKA,
]);

export function KasirPos({ lookups }: { lookups: KasirPosLookups }) {
  const router = useRouter();
  const searchInputRef = useRef<HTMLInputElement>(null);
  const customerSelectRef = useRef<HTMLSelectElement>(null);
  const physicianSelectRef = useRef<HTMLSelectElement>(null);
  const rowRefs = useRef<(HTMLDivElement | null)[]>([]);

  const [leftTab, setLeftTab] = useState<LeftPaneTab>("catalog");
  const [catalogFilter, setCatalogFilter] = useState<CatalogFilter>("all");
  const [search, setSearch] = useState("");
  const [highlightedIndex, setHighlightedIndex] = useState(0);

  const [cart, setCart] = useState<CartLine[]>([]);
  const [expandedLineKey, setExpandedLineKey] = useState<string | null>(null);
  const [selectedBundles, setSelectedBundles] = useState<
    { bundleId: string; qty: number }[]
  >([]);
  const [selectedRxIds, setSelectedRxIds] = useState<string[]>([]);

  const [showIdentityEditor, setShowIdentityEditor] = useState(false);
  const [customerSearch, setCustomerSearch] = useState("");
  const [physicianSearch, setPhysicianSearch] = useState("");
  const [customerId, setCustomerId] = useState("");
  const [physicianId, setPhysicianId] = useState("");

  const [showExtrasEditor, setShowExtrasEditor] = useState(false);
  const [voucherInput, setVoucherInput] = useState("");
  const [appliedVoucher, setAppliedVoucher] =
    useState<VoucherValidationResultDto | null>(null);
  const [voucherError, setVoucherError] = useState<string | null>(null);
  const [validatingVoucher, setValidatingVoucher] = useState(false);
  const [discountType, setDiscountType] = useState<DiscountType>(
    DiscountType.FIXED,
  );
  const [discountPercentage, setDiscountPercentage] = useState("0");
  const [priceDiscount, setPriceDiscount] = useState("0");
  const [priceShipping, setPriceShipping] = useState("0");
  const [priceEmbalase, setPriceEmbalase] = useState("0");
  const [priceService, setPriceService] = useState("0");
  const [notes, setNotes] = useState("");

  const [heldCarts, setHeldCarts] = useState<HeldSaleCartDto[]>(
    lookups.heldCarts ?? [],
  );
  const [pendingRecall, setPendingRecall] = useState<HeldSaleCartDto | null>(
    null,
  );
  const [holding, setHolding] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);
  const [showShortcutHelp, setShowShortcutHelp] = useState(false);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [outOfStockPrompt, setOutOfStockPrompt] = useState<{
    productId: string | null;
    name: string;
  } | null>(null);

  // Quick & split payment channels
  const [paymentMode, setPaymentMode] = useState<PaymentMode>("cash");
  const [payCash, setPayCash] = useState("0");
  const [payQris, setPayQris] = useState("0");
  const [qrisRef, setQrisRef] = useState("");
  const [payTransfer, setPayTransfer] = useState("0");
  const [payEdc, setPayEdc] = useState("0");
  const [payCredit, setPayCredit] = useState("0");

  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [edWarningMsg, setEdWarningMsg] = useState<string | null>(null);
  const [completedSale, setCompletedSale] = useState<SaleInvoiceDetail | null>(
    null,
  );

  const productMap = useMemo(
    () => new Map(lookups.products.map((p) => [p.id, p])),
    [lookups.products],
  );
  const bundleMap = useMemo(
    () => new Map((lookups.activeBundles ?? []).map((b) => [b.id, b])),
    [lookups.activeBundles],
  );
  const selectedCustomer = useMemo(
    () => lookups.customers.find((c) => c.id === customerId) ?? null,
    [lookups.customers, customerId],
  );
  const selectedPhysician = useMemo(
    () => lookups.physicians.find((p) => p.id === physicianId) ?? null,
    [lookups.physicians, physicianId],
  );

  const filteredCustomers = useMemo(() => {
    const q = customerSearch.trim().toLowerCase();
    if (!q) return lookups.customers;
    return lookups.customers.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        c.contactCode.toLowerCase().includes(q) ||
        c.medicalRecordCode.toLowerCase().includes(q) ||
        c.id === customerId,
    );
  }, [lookups.customers, customerSearch, customerId]);

  const filteredPhysicians = useMemo(() => {
    const q = physicianSearch.trim().toLowerCase();
    if (!q) return lookups.physicians;
    return lookups.physicians.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        p.sip.toLowerCase().includes(q) ||
        p.id === physicianId,
    );
  }, [lookups.physicians, physicianSearch, physicianId]);

  const filteredProducts = useMemo(() => {
    const q = search.trim().toLowerCase();
    let base = lookups.products;

    if (catalogFilter === "ready") {
      base = base.filter((p) => D(p.stockTotalBase).gt(0));
    } else if (catalogFilter === "expiring") {
      base = base.filter((p) => {
        const exp = getExpiryUrgency(
          p.fefoLots?.[0]?.expireDate ?? p.nearestExpireDate,
        );
        return (
          exp.level === "EXPIRED" ||
          exp.level === "CRITICAL" ||
          exp.level === "WARNING"
        );
      });
    } else if (catalogFilter === "controlled") {
      base = base.filter((p) =>
        CONTROLLED_FILTER_SET.has(p.drugClassification),
      );
    }

    if (!q) return base.slice(0, 24);
    return base
      .filter(
        (p) =>
          p.name.toLowerCase().includes(q) ||
          (p.zatAktif?.toLowerCase().includes(q) ?? false) ||
          (p.sku?.toLowerCase().includes(q) ?? false) ||
          (p.barcode?.toLowerCase() === q),
      )
      .slice(0, 30);
  }, [lookups.products, search, catalogFilter]);

  const safeHighlightedIndex =
    filteredProducts.length === 0
      ? 0
      : Math.min(highlightedIndex, filteredProducts.length - 1);

  useEffect(() => {
    rowRefs.current[safeHighlightedIndex]?.scrollIntoView({
      block: "nearest",
    });
  }, [safeHighlightedIndex]);

  useEffect(() => {
    if (!confirmReset) return;
    const timer = window.setTimeout(() => setConfirmReset(false), 3500);
    return () => window.clearTimeout(timer);
  }, [confirmReset]);

  function addProductToCart(productId: string, packagingUnitId?: string) {
    const product = productMap.get(productId);
    if (!product) return;
    if (D(product.stockTotalBase).lte(0)) {
      setOutOfStockPrompt({ productId: product.id, name: product.name });
      setToastMsg(
        `Stok "${product.name}" habis di gudang ${lookups.warehouse.name}.`,
      );
      return;
    }

    const chosenUnit =
      (packagingUnitId
        ? product.units.find((u) => u.id === packagingUnitId)
        : undefined) ??
      product.units.find((u) => u.isDefault) ??
      product.units[0];
    if (!chosenUnit) return;

    setCompletedSale(null);
    setErrorMsg(null);
    setEdWarningMsg(null);
    setOutOfStockPrompt(null);
    setConfirmReset(false);

    setCart((prev) => {
      const idx = prev.findIndex(
        (line) =>
          line.productId === productId &&
          line.packagingUnitId === chosenUnit.id,
      );
      if (idx >= 0) {
        return prev.map((line, i) =>
          i === idx ? { ...line, qty: D(line.qty).add(1).toFixed() } : line,
        );
      }
      return [
        ...prev,
        {
          key: `${productId}:${chosenUnit.id}:${Date.now()}`,
          productId,
          packagingUnitId: chosenUnit.id,
          qty: "1",
          discountPerPackage: "0",
        },
      ];
    });
  }

  function addBundleToCart(bundleId: string) {
    const bundle = bundleMap.get(bundleId);
    if (!bundle) return;
    setCompletedSale(null);
    setErrorMsg(null);
    setEdWarningMsg(null);
    setConfirmReset(false);
    setSelectedBundles((prev) => {
      const idx = prev.findIndex((b) => b.bundleId === bundleId);
      if (idx >= 0) {
        return prev.map((b, i) => (i === idx ? { ...b, qty: b.qty + 1 } : b));
      }
      return [...prev, { bundleId, qty: 1 }];
    });
  }

  function handleSearchFormSubmit(e: React.FormEvent) {
    e.preventDefault();
    const q = search.trim();
    if (!q) {
      if (leftTab === "catalog" && filteredProducts.length > 0) {
        const picked = filteredProducts[safeHighlightedIndex];
        if (picked) addProductToCart(picked.id);
      }
      return;
    }

    const exactBarcode = lookups.products.find(
      (p) => p.barcode?.toLowerCase() === q.toLowerCase(),
    );
    if (exactBarcode) {
      addProductToCart(exactBarcode.id);
      setSearch("");
      setHighlightedIndex(0);
      return;
    }

    if (filteredProducts.length > 0) {
      const picked = filteredProducts[safeHighlightedIndex] ?? filteredProducts[0];
      addProductToCart(picked.id);
      setSearch("");
      setHighlightedIndex(0);
      return;
    }

    setOutOfStockPrompt({ productId: null, name: q });
  }

  const computedCart = cart.map((line) => {
    const product = productMap.get(line.productId)!;
    const unit =
      product.units.find((u) => u.id === line.packagingUnitId) ??
      product.units[0];
    const qtyDec = D(line.qty || "0");
    const baseQty = toBaseQty(qtyDec, unit);
    const resolved = resolveSellTierPrice({
      priceSellType: product.priceSellType,
      manualPricePerPackage: line.manualPricePerPackage,
      unit,
      allUnits: product.units,
      tiers: product.tiers,
      qty: qtyDec,
      membershipCode: selectedCustomer?.membershipCode ?? null,
    });
    const gross = roundMoney(resolved.priceSellPerPackage.mul(qtyDec));
    const manualDisc = roundMoney(D(line.discountPerPackage || "0"));
    const matchingPromos = (lookups.activePromos ?? []).filter(
      (pr) =>
        pr.productId === line.productId &&
        (pr.packagingUnitId === null || pr.packagingUnitId === unit.id) &&
        qtyDec.gte(D(pr.minQty)),
    );
    let bestPromoDisc = D(0);
    let appliedPromo: (typeof matchingPromos)[number] | null = null;
    for (const pr of matchingPromos) {
      const candidate =
        pr.discountType === DiscountType.PERCENT
          ? roundMoney(
              resolved.priceSellPerPackage.mul(D(pr.discountValue)).div(100),
            )
          : roundMoney(D(pr.discountValue));
      const clamped = candidate.gt(resolved.priceSellPerPackage)
        ? resolved.priceSellPerPackage
        : candidate;
      if (clamped.gt(bestPromoDisc)) {
        bestPromoDisc = clamped;
        appliedPromo = pr;
      }
    }
    const effectiveDiscPerPkg = bestPromoDisc.gt(manualDisc)
      ? bestPromoDisc
      : manualDisc;
    const disc = roundMoney(effectiveDiscPerPkg.mul(qtyDec));
    const subtotalRaw = roundMoney(gross.sub(disc));
    const subtotal = subtotalRaw.lt(0) ? D(0) : subtotalRaw;

    const fefoLots = product.fefoLots ?? [];
    const primaryLot = fefoLots[0] ?? null;
    const willSplitLots =
      Boolean(primaryLot) && baseQty.gt(D(primaryLot.qtyRemaining));
    const exceedsTotalStock = baseQty.gt(D(product.stockTotalBase));

    return {
      line,
      product,
      unit,
      baseQty,
      resolved,
      appliedPromo: bestPromoDisc.gt(manualDisc) ? appliedPromo : null,
      bestPromoDisc,
      subtotal,
      primaryLot,
      willSplitLots,
      exceedsTotalStock,
    };
  });

  const itemsSubtotal = computedCart.reduce(
    (sum, item) => roundMoney(sum.add(item.subtotal)),
    D(0),
  );
  const computedBundles = selectedBundles
    .map((sb) => {
      const bundle = bundleMap.get(sb.bundleId);
      if (!bundle) return null;
      return {
        ...sb,
        bundle,
        subtotal: roundMoney(D(bundle.bundlePrice).mul(sb.qty)),
      };
    })
    .filter((b): b is NonNullable<typeof b> => b !== null);
  const bundlesSubtotal = computedBundles.reduce(
    (sum, b) => roundMoney(sum.add(b.subtotal)),
    D(0),
  );
  const selectedPrescriptions = lookups.openPrescriptions.filter((rx) =>
    selectedRxIds.includes(rx.id),
  );
  const rxSubtotal = selectedPrescriptions.reduce(
    (sum, rx) => roundMoney(sum.add(D(rx.grandTotal))),
    D(0),
  );
  const grossSubtotal = roundMoney(
    itemsSubtotal.add(bundlesSubtotal).add(rxSubtotal),
  );
  const computedDiscountAmount =
    discountType === DiscountType.PERCENT
      ? roundMoney(grossSubtotal.mul(D(discountPercentage || "0")).div(100))
      : roundMoney(D(priceDiscount || "0"));
  const effectiveDiscountAmount = computedDiscountAmount.gt(grossSubtotal)
    ? grossSubtotal
    : computedDiscountAmount;

  const afterHeaderDiscRaw = roundMoney(
    grossSubtotal.sub(effectiveDiscountAmount),
  );
  const afterHeaderDisc = afterHeaderDiscRaw.lt(0) ? D(0) : afterHeaderDiscRaw;
  const effectiveVoucherDiscount = (() => {
    if (!appliedVoucher || afterHeaderDisc.lte(0)) return D(0);
    let disc =
      appliedVoucher.discountType === DiscountType.PERCENT
        ? roundMoney(
            afterHeaderDisc.mul(D(appliedVoucher.discountValue)).div(100),
          )
        : roundMoney(D(appliedVoucher.discountValue));
    if (
      appliedVoucher.maxDiscountValue &&
      disc.gt(D(appliedVoucher.maxDiscountValue))
    ) {
      disc = roundMoney(D(appliedVoucher.maxDiscountValue));
    }
    return disc.gt(afterHeaderDisc) ? afterHeaderDisc : disc;
  })();

  const extraFeesTotal = roundMoney(
    D(priceEmbalase || "0")
      .add(D(priceService || "0"))
      .add(D(priceShipping || "0")),
  );
  const totalDiscountApplied = roundMoney(
    effectiveDiscountAmount.add(effectiveVoucherDiscount),
  );

  const grandTotal = roundMoney(
    afterHeaderDisc
      .sub(effectiveVoucherDiscount)
      .add(D(priceShipping || "0"))
      .add(D(priceEmbalase || "0"))
      .add(D(priceService || "0")),
  );
  const grandTotalExactStr = grandTotal.toFixed(2);

  function selectPaymentMode(mode: PaymentMode) {
    setPaymentMode(mode);
  }

  function setCashQuickAmount(amountStr: string) {
    setPaymentMode("cash");
    setPayCash(amountStr);
    setPayQris("0");
    setPayTransfer("0");
    setPayEdc("0");
    setPayCredit("0");
  }

  const effPayCash =
    paymentMode === "cash" || paymentMode === "split" ? payCash || "0" : "0";
  const effPayQris =
    paymentMode === "qris"
      ? grandTotalExactStr
      : paymentMode === "split"
        ? payQris || "0"
        : "0";
  const effPayTransfer =
    paymentMode === "transfer"
      ? grandTotalExactStr
      : paymentMode === "split"
        ? payTransfer || "0"
        : "0";
  const effPayEdc =
    paymentMode === "edc"
      ? grandTotalExactStr
      : paymentMode === "split"
        ? payEdc || "0"
        : "0";
  const effPayCredit = paymentMode === "split" ? payCredit || "0" : "0";

  const totalPayment = roundMoney(
    D(effPayCash)
      .add(D(effPayQris))
      .add(D(effPayTransfer))
      .add(D(effPayEdc))
      .add(D(effPayCredit)),
  );
  const balanceDiff = roundMoney(totalPayment.sub(grandTotal));

  const requiresSipnap =
    computedCart.some((c) => SIPNAP_SET.has(c.product.drugClassification)) ||
    computedBundles.some((b) =>
      b.bundle.items.some((it) => {
        const prod = productMap.get(it.productId);
        return prod ? SIPNAP_SET.has(prod.drugClassification) : false;
      }),
    ) ||
    selectedPrescriptions.some((rx) => rx.hasSipnapItem);

  const hasCustomerAddress = Boolean(selectedCustomer?.address?.trim());
  const hasPhysicianAddress = Boolean(selectedPhysician?.address?.trim());
  const hasPhysicianSip = Boolean(selectedPhysician?.sip?.trim());
  const sipnapReady =
    hasCustomerAddress && hasPhysicianAddress && hasPhysicianSip;

  const hasCartContent =
    cart.length > 0 ||
    selectedBundles.length > 0 ||
    selectedRxIds.length > 0;

  const hasOutOfStockLine = computedCart.some((c) => c.exceedsTotalStock);

  const canCheckout =
    !submitting &&
    hasCartContent &&
    Boolean(lookups.cashierSession) &&
    balanceDiff.gte(0) &&
    totalPayment.gt(0) &&
    !hasOutOfStockLine &&
    (!requiresSipnap || sipnapReady);

  async function validateVoucherByCode(rawCode: string) {
    const code = rawCode.trim().toUpperCase();
    if (!code) {
      setVoucherError("Masukkan kode voucher terlebih dahulu.");
      return;
    }
    setValidatingVoucher(true);
    setVoucherError(null);
    try {
      const res = await fetch("/api/promo/vouchers/validate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          code,
          subtotal: afterHeaderDisc.toFixed(2),
          customerId: customerId || null,
        }),
      });
      const json = (await res.json()) as {
        data?: VoucherValidationResultDto;
        error?: { message?: string };
      };
      if (!res.ok || !json.data) {
        setAppliedVoucher(null);
        setVoucherError(
          json.error?.message ??
            "Kode voucher tidak valid atau tidak memenuhi syarat.",
        );
        return;
      }
      setAppliedVoucher(json.data);
      setVoucherInput(json.data.code);
    } catch {
      setVoucherError("Gagal memvalidasi kode voucher.");
    } finally {
      setValidatingVoucher(false);
    }
  }

  async function submitCheckout(ignoreEd = false) {
    setSubmitting(true);
    setErrorMsg(null);
    setEdWarningMsg(null);

    try {
      const res = await fetch("/api/selling", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          warehouseId: lookups.warehouse.id,
          sessionId: lookups.cashierSession?.id,
          customerId: customerId || null,
          physicianId: physicianId || null,
          discountType,
          discountPercentage:
            discountType === DiscountType.PERCENT ? discountPercentage : "0",
          priceDiscount:
            discountType === DiscountType.FIXED ? priceDiscount : "0",
          priceShipping,
          priceEmbalase,
          priceService,
          voucherCode: appliedVoucher?.code ?? null,
          ignoreMinimumEdWarning: ignoreEd,
          notes,
          items: cart.map((c) => ({
            productId: c.productId,
            packagingUnitId: c.packagingUnitId,
            qty: c.qty,
            discountPerPackage: c.discountPerPackage,
            ...(c.manualPricePerPackage !== undefined
              ? { manualPricePerPackage: c.manualPricePerPackage }
              : {}),
          })),
          bundles: selectedBundles,
          prescriptionIds: selectedRxIds,
          payments: [
            {
              channelId: PaymentChannelId.PETTYCASH,
              label: "Uang Tunai",
              amount: effPayCash,
            },
            {
              channelId: PaymentChannelId.QRIS,
              label: "QRIS",
              amount: effPayQris,
              ...(qrisRef.trim() ? { qrisRef: qrisRef.trim() } : {}),
            },
            {
              channelId: PaymentChannelId.BANK_TRANSFER,
              label: "Transfer Bank",
              amount: effPayTransfer,
            },
            {
              channelId: PaymentChannelId.EDC,
              label: "Kartu Debit / EDC",
              amount: effPayEdc,
            },
            {
              channelId: PaymentChannelId.CREDIT,
              label: "Kredit",
              amount: effPayCredit,
            },
          ],
        }),
      });

      const json = (await res.json()) as {
        data?: SaleInvoiceDetail;
        error?: { code: string; message: string };
      };

      if (!res.ok) {
        if (json.error?.code === "EXPIRED_BATCH_WARNING") {
          setEdWarningMsg(json.error.message);
          return;
        }
        setErrorMsg(
          json.error?.message ?? "Gagal memproses transaksi penjualan.",
        );
        return;
      }

      if (json.data) {
        setCompletedSale(json.data);
        resetDraft();
        setCustomerId("");
        setPhysicianId("");
        router.refresh();
        window.setTimeout(() => {
          searchInputRef.current?.focus();
        }, 50);
      }
    } catch {
      setErrorMsg("Gagal terhubung ke server.");
    } finally {
      setSubmitting(false);
    }
  }

  function resetDraft() {
    setCart([]);
    setExpandedLineKey(null);
    setSelectedBundles([]);
    setSelectedRxIds([]);
    setVoucherInput("");
    setAppliedVoucher(null);
    setVoucherError(null);
    setPaymentMode("cash");
    setPayCash("0");
    setPayQris("0");
    setQrisRef("");
    setPayTransfer("0");
    setPayEdc("0");
    setPayCredit("0");
    setDiscountType(DiscountType.FIXED);
    setDiscountPercentage("0");
    setPriceDiscount("0");
    setPriceShipping("0");
    setPriceEmbalase("0");
    setPriceService("0");
    setNotes("");
    setErrorMsg(null);
    setEdWarningMsg(null);
    setConfirmReset(false);
  }

  async function handleHoldCart(): Promise<boolean> {
    if (!hasCartContent) return false;
    setHolding(true);
    setErrorMsg(null);
    try {
      const custName = selectedCustomer?.name;
      const totalCount =
        cart.length + selectedBundles.length + selectedRxIds.length;
      const defaultLabel = custName
        ? `Antrean ${custName}`
        : `Antrean ${totalCount} item`;
      const res = await fetch("/api/selling/held", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          label: defaultLabel,
          warehouseId: lookups.warehouse.id,
          customerId: customerId || null,
          physicianId: physicianId || null,
          grandTotalPreview: grandTotal.toFixed(2),
          itemCount: totalCount,
          payload: {
            cart,
            selectedBundles,
            selectedRxIds,
            voucherCode: appliedVoucher?.code ?? "",
            discountType,
            discountPercentage,
            priceDiscount,
            priceShipping,
            priceEmbalase,
            priceService,
            notes,
          },
        }),
      });
      const json = (await res.json()) as {
        data?: HeldSaleCartDto;
        error?: { message?: string };
      };
      if (!res.ok || !json.data) {
        setErrorMsg(json.error?.message ?? "Gagal menunda transaksi.");
        return false;
      }
      setHeldCarts((prev) => [json.data!, ...prev]);
      resetDraft();
      setCustomerId("");
      setPhysicianId("");
      setToastMsg(`Transaksi ditunda sebagai ${json.data.code}.`);
      setLeftTab("held");
      return true;
    } catch {
      setErrorMsg("Gagal terhubung ke server saat menunda transaksi.");
      return false;
    } finally {
      setHolding(false);
    }
  }

  async function applyRecallHeld(held: HeldSaleCartDto) {
    const p = held.payload;
    if (Array.isArray(p.cart)) setCart(p.cart as CartLine[]);
    if (Array.isArray(p.selectedBundles)) {
      setSelectedBundles(
        p.selectedBundles as { bundleId: string; qty: number }[],
      );
    } else {
      setSelectedBundles([]);
    }
    if (Array.isArray(p.selectedRxIds)) {
      setSelectedRxIds(p.selectedRxIds as string[]);
    }
    setAppliedVoucher(null);
    setVoucherError(null);
    const vCode = typeof p.voucherCode === "string" ? p.voucherCode : "";
    setVoucherInput(vCode);
    if (
      p.discountType === DiscountType.PERCENT ||
      p.discountType === DiscountType.FIXED
    ) {
      setDiscountType(p.discountType);
    }
    if (typeof p.discountPercentage === "string") {
      setDiscountPercentage(p.discountPercentage);
    }
    if (typeof p.priceDiscount === "string") setPriceDiscount(p.priceDiscount);
    if (typeof p.priceShipping === "string") setPriceShipping(p.priceShipping);
    if (typeof p.priceEmbalase === "string") setPriceEmbalase(p.priceEmbalase);
    if (typeof p.priceService === "string") setPriceService(p.priceService);
    if (typeof p.notes === "string") setNotes(p.notes);
    setCustomerId(held.customerId ?? "");
    setPhysicianId(held.physicianId ?? "");

    await fetch(`/api/selling/held/${held.id}`, { method: "DELETE" }).catch(
      () => undefined,
    );
    setHeldCarts((prev) => prev.filter((h) => h.id !== held.id));
    setPendingRecall(null);
    setToastMsg(`Antrean ${held.code} dipanggil kembali ke keranjang.`);
    if (vCode) {
      void validateVoucherByCode(vCode);
    }
  }

  async function handleRecallHeld(held: HeldSaleCartDto) {
    if (hasCartContent) {
      setPendingRecall(held);
      return;
    }
    await applyRecallHeld(held);
  }

  async function handleDeleteHeld(heldId: string) {
    await fetch(`/api/selling/held/${heldId}`, { method: "DELETE" }).catch(
      () => undefined,
    );
    setHeldCarts((prev) => prev.filter((h) => h.id !== heldId));
    if (pendingRecall?.id === heldId) setPendingRecall(null);
  }

  async function handleQuickLostSale(opts: {
    productId?: string | null;
    productName: string;
    packagingLabel?: string | null;
    estimatedUnitPrice?: string;
    reason: LostSaleReason;
  }) {
    setErrorMsg(null);
    try {
      const res = await fetch("/api/selling/lost-sales", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          productId: opts.productId ?? null,
          productName: opts.productName,
          packagingLabel: opts.packagingLabel ?? null,
          requestedQty: "1",
          estimatedUnitPrice: opts.estimatedUnitPrice ?? "0",
          reason: opts.reason,
          customerId: customerId || null,
          notes: "Dicatat cepat dari Kasir POS",
        }),
      });
      const json = (await res.json()) as {
        data?: { code: string };
        error?: { message?: string };
      };
      if (!res.ok) {
        setErrorMsg(json.error?.message ?? "Gagal mencatat penjualan tertolak.");
        return;
      }
      setOutOfStockPrompt(null);
      setToastMsg(
        `Penjualan tertolak ${json.data?.code ?? ""} (${opts.productName}) tercatat.`,
      );
    } catch {
      setErrorMsg("Gagal terhubung ke server.");
    }
  }

  // Keyboard shortcuts POS:
  // F1 (Panduan), F3/Ctrl+K/Shift+Enter (Cari), ArrowDown/Up + Enter (Pilih produk),
  // F2/F8 (Bayar), F10 (Tunai Pas), F4 (Tunda aktif), Shift+F4 (Antrean Tunda),
  // Ctrl+D (Tebus Resep), F7/F6 (Pasien/Dokter), Esc (Tutup modal / bersihkan cari)
  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "F1") {
        e.preventDefault();
        setShowShortcutHelp((v) => !v);
        return;
      }
      if (e.key === "Escape") {
        if (showShortcutHelp) {
          e.preventDefault();
          setShowShortcutHelp(false);
          return;
        }
        if (edWarningMsg) {
          e.preventDefault();
          setEdWarningMsg(null);
          return;
        }
        if (pendingRecall) {
          e.preventDefault();
          setPendingRecall(null);
          return;
        }
        if (confirmReset) {
          e.preventDefault();
          setConfirmReset(false);
          return;
        }
        if (search) {
          e.preventDefault();
          setSearch("");
          setHighlightedIndex(0);
          return;
        }
        return;
      }

      if (
        (e.shiftKey && e.key === "Enter") ||
        e.key === "F3" ||
        ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k")
      ) {
        e.preventDefault();
        setLeftTab("catalog");
        searchInputRef.current?.focus();
        searchInputRef.current?.select();
        return;
      }

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "d") {
        e.preventDefault();
        setLeftTab((prev) => (prev === "rx" ? "catalog" : "rx"));
        return;
      }

      if (e.key === "F6") {
        e.preventDefault();
        setShowIdentityEditor(true);
        window.setTimeout(() => physicianSelectRef.current?.focus(), 20);
        return;
      }
      if (e.key === "F7") {
        e.preventDefault();
        setShowIdentityEditor(true);
        window.setTimeout(() => customerSelectRef.current?.focus(), 20);
        return;
      }

      if (e.key === "F10") {
        e.preventDefault();
        setCashQuickAmount(grandTotal.toFixed(0));
        setToastMsg("Nominal tunai diisi pas.");
        return;
      }

      if (e.key === "F2" || e.key === "F8") {
        e.preventDefault();
        if (canCheckout) {
          void submitCheckout(false);
        }
        return;
      }

      if (e.key === "F4" && e.shiftKey) {
        e.preventDefault();
        setLeftTab((prev) => (prev === "held" ? "catalog" : "held"));
        return;
      }

      if (e.key === "F4") {
        e.preventDefault();
        void handleHoldCart();
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    canCheckout,
    cart,
    selectedRxIds,
    payCash,
    payQris,
    payTransfer,
    payEdc,
    payCredit,
    customerId,
    physicianId,
    discountType,
    discountPercentage,
    priceDiscount,
    priceShipping,
    priceEmbalase,
    priceService,
    notes,
    grandTotal,
    showShortcutHelp,
    edWarningMsg,
    pendingRecall,
    confirmReset,
    search,
  ]);

  const totalLineCount =
    cart.length + selectedBundles.length + selectedRxIds.length;

  return (
    <div className="space-y-2.5">
      {!lookups.cashierSession && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-rose-300 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-900">
          <span>
            Tidak ada sesi kasir aktif. Buka shift terlebih dahulu sebelum menerima pembayaran.
          </span>
          <Link
            href="/kasir/sesi"
            className="rounded-lg border border-rose-300 bg-surface px-2.5 py-1 font-semibold text-rose-800 hover:bg-rose-100"
          >
            Buka Sesi Kasir
          </Link>
        </div>
      )}

      {(toastMsg || outOfStockPrompt) && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-emerald-300 bg-emerald-50/90 px-3.5 py-2 text-xs font-medium text-emerald-950">
          <span>{toastMsg ?? `Produk "${outOfStockPrompt?.name}" tidak tersedia / stok 0.`}</span>
          <div className="flex items-center gap-2">
            {outOfStockPrompt && (
              <button
                type="button"
                onClick={() =>
                  void handleQuickLostSale({
                    productId: outOfStockPrompt.productId,
                    productName: outOfStockPrompt.name,
                    reason: outOfStockPrompt.productId
                      ? LostSaleReason.OUT_OF_STOCK
                      : LostSaleReason.NOT_AVAILABLE,
                  })
                }
                className="cursor-pointer rounded-md border border-amber-400 bg-amber-50 px-2.5 py-1 text-[11px] font-semibold text-amber-950 hover:bg-amber-100"
              >
                Catat Penjualan Tertolak
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                setToastMsg(null);
                setOutOfStockPrompt(null);
              }}
              className="cursor-pointer text-[11px] font-semibold text-emerald-800 hover:underline"
            >
              Tutup
            </button>
          </div>
        </div>
      )}

      {completedSale && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-emerald-300 bg-emerald-50/90 px-4 py-3 text-xs text-emerald-950">
          <div className="flex items-start gap-2.5">
            <CheckCircle2
              className="mt-0.5 h-4 w-4 shrink-0 text-primary"
              aria-hidden="true"
            />
            <div className="space-y-1">
              <div className="font-bold">
                Transaksi{" "}
                <span className="font-mono tabular-nums">
                  {completedSale.sysInvoiceCode}
                </span>{" "}
                berhasil disimpan
              </div>
              <div className="flex flex-wrap items-center gap-x-4 gap-y-0.5 tabular-nums text-emerald-900">
                <span>
                  Total:{" "}
                  <strong className="font-mono">
                    {formatRupiah(completedSale.grandTotal)}
                  </strong>
                </span>
                <span>
                  Bayar:{" "}
                  <strong className="font-mono">
                    {formatRupiah(completedSale.totalPayment)}
                  </strong>
                </span>
                <span>
                  Kembalian:{" "}
                  <strong className="font-mono">
                    {formatRupiah(completedSale.changeAmount)}
                  </strong>
                </span>
              </div>
              {completedSale.mutations.length > 0 && (
                <div className="flex flex-wrap items-center gap-1.5 pt-0.5 text-[11px] text-emerald-900">
                  <span className="font-semibold">Batch FEFO terpotong:</span>
                  {completedSale.mutations.map((m) => (
                    <span
                      key={m.id}
                      className="rounded border border-emerald-300 bg-surface px-1.5 py-0.5 font-mono tabular-nums"
                    >
                      {m.batchCode} ({m.expireDate}, {D(m.qtyDelta).abs().toFixed()})
                    </span>
                  ))}
                </div>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Link
              href={`/penjualan/${completedSale.id}/struk`}
              className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-primary px-3 font-semibold text-white hover:bg-primary-hover"
            >
              <Printer className="h-3.5 w-3.5" aria-hidden="true" />
              Cetak Struk
            </Link>
            <Link
              href={`/penjualan/${completedSale.id}/etiket`}
              className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-emerald-400 bg-surface px-3 font-semibold text-emerald-900 hover:bg-emerald-100"
            >
              <FileText className="h-3.5 w-3.5" aria-hidden="true" />
              Cetak Etiket
            </Link>
            <Button
              size="sm"
              variant="ghost"
              onClick={() => setCompletedSale(null)}
            >
              Selesai
            </Button>
          </div>
        </div>
      )}

      {/* Split-Pane Workstation (Square POS × Linear) */}
      <div className="grid gap-3 rounded-2xl border border-border bg-muted/45 p-2.5 sm:p-3 lg:h-[calc(100dvh-152px)] lg:min-h-[600px] lg:grid-cols-[minmax(0,1.28fr)_430px] xl:grid-cols-[minmax(0,1.35fr)_460px]">
        {/* ================= PANE KIRI: SEARCH, NAVIGASI PANAH, SATUAN & BATCH FEFO ================= */}
        <section
          aria-label="Katalog dan Pencarian Obat"
          className="erp-card flex min-h-0 flex-col overflow-hidden"
        >
          {/* Search / Scan Bar (autoFocus) + Mode Tabs */}
          <div className="space-y-2.5 border-b border-border bg-surface-subtle p-3">
            <form onSubmit={handleSearchFormSubmit} className="relative">
              <Search
                className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-muted-foreground"
                aria-hidden="true"
              />
              <input
                ref={searchInputRef}
                type="text"
                autoFocus
                aria-label="Cari nama obat, zat aktif, SKU, atau scan barcode"
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setHighlightedIndex(0);
                  if (leftTab !== "catalog") setLeftTab("catalog");
                }}
                onKeyDown={(e) => {
                  if (leftTab !== "catalog" || filteredProducts.length === 0) {
                    return;
                  }
                  if (e.key === "ArrowDown") {
                    e.preventDefault();
                    setHighlightedIndex((i) =>
                      i + 1 >= filteredProducts.length ? 0 : i + 1,
                    );
                  } else if (e.key === "ArrowUp") {
                    e.preventDefault();
                    setHighlightedIndex((i) =>
                      i - 1 < 0 ? filteredProducts.length - 1 : i - 1,
                    );
                  }
                }}
                placeholder="Scan barcode atau ketik nama obat / zat aktif / SKU [F3 · ↑↓ · Enter]..."
                className="h-9.5 w-full rounded-lg border border-border-strong bg-surface pl-9 pr-24 text-sm text-foreground placeholder:text-quiet focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
              />
              <div className="absolute right-2 top-1.5 flex items-center gap-1">
                {search && (
                  <button
                    type="button"
                    aria-label="Bersihkan pencarian"
                    onClick={() => {
                      setSearch("");
                      setHighlightedIndex(0);
                      searchInputRef.current?.focus();
                    }}
                    className="cursor-pointer rounded px-1.5 py-1 text-[11px] font-semibold text-muted-foreground hover:bg-muted hover:text-foreground"
                  >
                    Bersihkan
                  </button>
                )}
                <kbd className="hidden rounded border border-border-strong bg-muted px-1.5 py-0.5 font-mono text-[10px] font-semibold text-foreground-secondary sm:inline">
                  ↑↓ ↵
                </kbd>
              </div>
            </form>

            {/* Segmented Mode Switcher */}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div
                role="tablist"
                aria-label="Sumber Item POS"
                className="inline-flex flex-wrap items-center gap-1 rounded-lg border border-border bg-muted p-0.5 text-xs"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={leftTab === "catalog"}
                  onClick={() => setLeftTab("catalog")}
                  className={`cursor-pointer rounded-md px-2.5 py-1 font-semibold transition-colors ${
                    leftTab === "catalog"
                      ? "bg-surface text-primary shadow-2xs ring-1 ring-border"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  Katalog Obat ({lookups.products.length})
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={leftTab === "rx"}
                  onClick={() => setLeftTab("rx")}
                  className={`inline-flex cursor-pointer items-center gap-1.5 rounded-md px-2.5 py-1 font-semibold transition-colors ${
                    leftTab === "rx"
                      ? "bg-surface text-primary shadow-2xs ring-1 ring-border"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  <Pill className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
                  Tebus Resep ({lookups.openPrescriptions.length})
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={leftTab === "bundles"}
                  onClick={() => setLeftTab("bundles")}
                  className={`inline-flex cursor-pointer items-center gap-1.5 rounded-md px-2.5 py-1 font-semibold transition-colors ${
                    leftTab === "bundles"
                      ? "bg-surface text-primary shadow-2xs ring-1 ring-border"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  <Package className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
                  Paket ({lookups.activeBundles?.length ?? 0})
                </button>
              </div>

              <button
                type="button"
                onClick={() =>
                  setLeftTab((prev) => (prev === "held" ? "catalog" : "held"))
                }
                className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-semibold transition-colors ${
                  leftTab === "held"
                    ? "border-amber-400 bg-amber-50 text-amber-950"
                    : "border-border-strong bg-surface text-foreground-secondary hover:bg-muted"
                }`}
              >
                <Clock className="h-3.5 w-3.5 text-amber-700" aria-hidden="true" />
                <span className="tabular-nums">Antrean Tunda ({heldCarts.length})</span>
                <kbd className="hidden rounded border border-border-strong bg-muted px-1 py-0.5 font-mono text-[10px] text-foreground-secondary sm:inline">
                  ⇧F4
                </kbd>
              </button>
            </div>

            {leftTab === "catalog" && (
              <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                <div className="flex flex-wrap items-center gap-1.5">
                  {(
                    [
                      { id: "all", label: "Semua" },
                      { id: "ready", label: "Stok Tersedia" },
                      { id: "expiring", label: "ED ≤90h" },
                      { id: "controlled", label: "Keras / SIPNAP" },
                    ] as const
                  ).map((f) => (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => {
                        setCatalogFilter(f.id);
                        setHighlightedIndex(0);
                      }}
                      className={`cursor-pointer rounded-full border px-2.5 py-0.5 font-semibold transition-colors ${
                        catalogFilter === f.id
                          ? "border-primary bg-primary text-white"
                          : "border-border-strong bg-surface text-muted-foreground hover:border-border-strong hover:text-foreground"
                      }`}
                    >
                      {f.label}
                    </button>
                  ))}
                </div>
                <span className="tabular-nums text-muted-foreground">
                  Menampilkan {filteredProducts.length} produk
                </span>
              </div>
            )}
          </div>

          {/* Left Body: Independent Scroll Area */}
          <div className="chrome-scroll min-h-0 flex-1 overflow-y-auto p-2.5">
            {leftTab === "catalog" && (
              <div className="space-y-1.5">
                {filteredProducts.length === 0 ? (
                  <div className="flex flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-border-strong bg-surface-subtle px-4 py-10 text-center text-xs text-muted-foreground">
                    <p>
                      {search.trim()
                        ? `Produk "${search.trim()}" tidak ditemukan pada filter aktif.`
                        : "Tidak ada produk pada filter ini."}
                    </p>
                    {search.trim() && (
                      <Button
                        size="sm"
                        variant="secondary"
                        onClick={() =>
                          void handleQuickLostSale({
                            productName: search.trim(),
                            reason: LostSaleReason.NOT_AVAILABLE,
                          })
                        }
                      >
                        Catat &quot;{search.trim()}&quot; sebagai Penjualan Tertolak
                      </Button>
                    )}
                  </div>
                ) : (
                  filteredProducts.map((p, index) => {
                    const isHighlighted = index === safeHighlightedIndex;
                    const stockBase = D(p.stockTotalBase);
                    const hasStock = stockBase.gt(0);
                    const defaultUnit =
                      p.units.find((u) => u.isDefault) ?? p.units[0];
                    const fefoLots = p.fefoLots ?? [];
                    const primaryLot = fefoLots[0] ?? null;

                    return (
                      <div
                        key={p.id}
                        ref={(el) => {
                          rowRefs.current[index] = el;
                        }}
                        onMouseEnter={() => setHighlightedIndex(index)}
                        className={`rounded-xl border px-3 py-2.5 transition-colors ${
                          isHighlighted
                            ? "border-primary/70 bg-[var_primary_soft]"
                            : "border-border bg-surface hover:border-border-strong"
                        } ${!hasStock ? "opacity-80" : ""}`}
                      >
                        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                          {/* Info Obat & Batch FEFO */}
                          <div className="min-w-0 flex-1 space-y-1">
                            <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                              <span className="text-[13px] font-bold leading-snug text-foreground">
                                {p.name}
                              </span>
                              {p.zatAktif && (
                                <span className="text-[11px] font-medium text-muted-foreground">
                                  · {p.zatAktif}
                                </span>
                              )}
                            </div>

                            <div className="flex flex-wrap items-center gap-1.5">
                              <DrugClassBadge
                                classification={p.drugClassification}
                              />
                              <StockStatusBadge
                                stockBase={p.stockTotalBase}
                                unitLabel={
                                  defaultUnit &&
                                  D(defaultUnit.dividend).eq(D(defaultUnit.divisor))
                                    ? defaultUnit.label
                                    : null
                                }
                              />
                              {hasStock && (primaryLot || p.nearestExpireDate) && (
                                <ExpiryBadge
                                  expireDate={
                                    primaryLot?.expireDate ?? p.nearestExpireDate
                                  }
                                  batchCode={primaryLot?.batchCode}
                                />
                              )}
                              {fefoLots.length > 1 && (
                                <span className="text-[11px] font-medium tabular-nums text-muted-foreground">
                                  +{fefoLots.length - 1} batch lain
                                </span>
                              )}
                              {(p.sku || p.barcode) && (
                                <span className="font-mono text-[11px] tabular-nums text-muted-foreground">
                                  {p.sku ?? p.barcode}
                                </span>
                              )}
                            </div>
                          </div>

                          {/* Pilihan Satuan Jual Cepat (1-Klik) */}
                          <div className="flex shrink-0 flex-wrap items-center gap-1.5 sm:justify-end">
                            {hasStock ? (
                              p.units.map((unit) => {
                                const unitPrice = resolveSellTierPrice({
                                  priceSellType: p.priceSellType,
                                  unit,
                                  allUnits: p.units,
                                  tiers: p.tiers,
                                  qty: D(1),
                                  membershipCode:
                                    selectedCustomer?.membershipCode ?? null,
                                });
                                return (
                                  <button
                                    key={unit.id}
                                    type="button"
                                    onClick={() =>
                                      addProductToCart(p.id, unit.id)
                                    }
                                    className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-left text-xs transition-colors ${
                                      unit.isDefault
                                        ? "border-primary/45 bg-surface font-semibold text-foreground hover:border-primary hover:bg-primary hover:text-white"
                                        : "border-border-strong bg-surface-subtle font-medium text-foreground-secondary hover:border-primary hover:bg-primary hover:text-white"
                                    }`}
                                  >
                                    <span>{unit.label}</span>
                                    <span className="font-mono font-bold tabular-nums">
                                      {formatRupiah(unitPrice.priceSellPerPackage)}
                                    </span>
                                  </button>
                                );
                              })
                            ) : (
                              <button
                                type="button"
                                onClick={() =>
                                  void handleQuickLostSale({
                                    productId: p.id,
                                    productName: p.name,
                                    packagingLabel: defaultUnit?.label ?? null,
                                    reason: LostSaleReason.OUT_OF_STOCK,
                                  })
                                }
                                className="cursor-pointer rounded-lg border border-rose-300 bg-rose-50 px-2.5 py-1.5 text-[11px] font-semibold text-rose-900 hover:bg-rose-100"
                              >
                                Catat Tertolak
                              </button>
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            )}

            {leftTab === "rx" && (
              <div className="space-y-2">
                {lookups.openPrescriptions.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-border-strong bg-surface-subtle px-4 py-10 text-center text-xs text-muted-foreground">
                    Tidak ada resep berstatus OPEN saat ini.{" "}
                    <Link
                      href="/resep/baru"
                      className="font-semibold text-primary hover:underline"
                    >
                      Buat draft resep baru →
                    </Link>
                  </div>
                ) : (
                  lookups.openPrescriptions.map((rx) => {
                    const checked = selectedRxIds.includes(rx.id);
                    return (
                      <label
                        key={rx.id}
                        className={`flex cursor-pointer items-start justify-between gap-3 rounded-xl border p-3 text-xs transition-colors ${
                          checked
                            ? "border-primary bg-[var_primary_soft]"
                            : "border-border bg-surface hover:border-border-strong"
                        }`}
                      >
                        <div className="flex items-start gap-2.5">
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={(e) => {
                              if (e.target.checked) {
                                setSelectedRxIds((prev) => [...prev, rx.id]);
                                if (!customerId) setCustomerId(rx.customerId);
                                if (!physicianId) setPhysicianId(rx.physicianId);
                              } else {
                                setSelectedRxIds((prev) =>
                                  prev.filter((id) => id !== rx.id),
                                );
                              }
                            }}
                            className="mt-0.5 h-4 w-4 rounded accent-primary"
                          />
                          <div className="space-y-0.5">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="font-mono font-bold tabular-nums text-foreground">
                                {rx.prescriptionCode}
                              </span>
                              <span className="font-semibold text-foreground">
                                · {rx.customerName}
                              </span>
                              {rx.hasSipnapItem && (
                                <Badge tone="crimson">Wajib SIPNAP</Badge>
                              )}
                            </div>
                            <p className="text-[11px] text-muted-foreground">
                              {formatPhysicianName(rx.physicianName)} ·{" "}
                              {rx.summaryText}
                            </p>
                          </div>
                        </div>
                        <span className="shrink-0 font-mono font-bold tabular-nums text-primary">
                          {formatRupiah(rx.grandTotal)}
                        </span>
                      </label>
                    );
                  })
                )}
              </div>
            )}

            {leftTab === "bundles" && (
              <div className="grid gap-2 sm:grid-cols-2">
                {(lookups.activeBundles?.length ?? 0) === 0 ? (
                  <div className="col-span-full rounded-xl border border-dashed border-border-strong bg-surface-subtle px-4 py-10 text-center text-xs text-muted-foreground">
                    Belum ada paket bundling aktif.
                  </div>
                ) : (
                  lookups.activeBundles.map((b) => (
                    <button
                      key={b.id}
                      type="button"
                      onClick={() => addBundleToCart(b.id)}
                      className="flex cursor-pointer flex-col justify-between gap-2 rounded-xl border border-border bg-surface p-3 text-left transition-colors hover:border-primary hover:bg-[var_primary_soft]"
                    >
                      <div>
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-bold text-foreground">
                            {b.name}
                          </span>
                          <span className="font-mono text-xs font-bold tabular-nums text-primary">
                            {formatRupiah(b.bundlePrice)}
                          </span>
                        </div>
                        <p className="mt-1 text-[11px] text-muted-foreground">
                          {b.items
                            .map(
                              (it) =>
                                `${it.qty} ${it.packagingUnitLabel} ${it.productName}`,
                            )
                            .join(" + ")}
                        </p>
                      </div>
                      <span className="text-[11px] font-semibold text-primary">
                        + Tambah Paket ke Keranjang
                      </span>
                    </button>
                  ))
                )}
              </div>
            )}

            {leftTab === "held" && (
              <div className="space-y-2">
                {pendingRecall && (
                  <div className="rounded-xl border border-amber-300 bg-amber-50 p-3 text-xs text-amber-950">
                    <p className="font-bold">
                      Keranjang aktif masih berisi {totalLineCount} item.
                    </p>
                    <p className="mt-0.5 text-[11px]">
                      Pilih tindakan sebelum memanggil antrean{" "}
                      <span className="font-mono font-semibold">
                        {pendingRecall.code}
                      </span>
                      :
                    </p>
                    <div className="mt-2 flex flex-wrap gap-2">
                      <Button
                        size="sm"
                        variant="primary"
                        disabled={holding}
                        onClick={async () => {
                          const heldOk = await handleHoldCart();
                          if (heldOk) {
                            await applyRecallHeld(pendingRecall);
                          }
                        }}
                      >
                        Tunda Keranjang Aktif &amp; Panggil
                      </Button>
                      <Button
                        size="sm"
                        variant="danger"
                        onClick={() => void applyRecallHeld(pendingRecall)}
                      >
                        Timpa Keranjang Aktif
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => setPendingRecall(null)}
                      >
                        Batal
                      </Button>
                    </div>
                  </div>
                )}

                {heldCarts.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-border-strong bg-surface-subtle px-4 py-10 text-center text-xs text-muted-foreground">
                    Belum ada transaksi yang ditunda. Tekan{" "}
                    <kbd className="rounded border border-border-strong bg-muted px-1.5 py-0.5 font-mono text-[10px]">
                      F4
                    </kbd>{" "}
                    saat keranjang terisi untuk menahan transaksi.
                  </div>
                ) : (
                  heldCarts.map((h) => (
                    <div
                      key={h.id}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border bg-surface px-3 py-2.5 text-xs"
                    >
                      <div>
                        <div className="font-semibold text-foreground">
                          <span className="font-mono tabular-nums">{h.code}</span>{" "}
                          · {h.label}
                        </div>
                        <div className="tabular-nums text-[11px] text-muted-foreground">
                          {h.itemCount} item · Estimasi{" "}
                          <strong className="font-mono text-foreground">
                            {formatRupiah(h.grandTotalPreview)}
                          </strong>
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <Button
                          size="sm"
                          variant="primary"
                          onClick={() => void handleRecallHeld(h)}
                        >
                          Panggil
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => void handleDeleteHeld(h.id)}
                          aria-label={`Hapus antrean ${h.code}`}
                        >
                          <Trash2 className="h-3.5 w-3.5 text-rose-700" />
                        </Button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            )}
          </div>
        </section>

        {/* ================= PANE KANAN: KERANJANG & PEMBAYARAN CEPAT ================= */}
        <aside
          aria-label="Keranjang dan Pembayaran POS"
          className="erp-card flex min-h-0 flex-col overflow-hidden"
        >
          {/* 1. Compact Identity Bar + Inline Searchable Selectors */}
          <div className="border-b border-border bg-surface-subtle px-3 py-2">
            <div className="flex items-center justify-between gap-2 text-xs">
              <div className="flex min-w-0 flex-1 flex-wrap items-center gap-x-3 gap-y-1">
                <button
                  type="button"
                  onClick={() => setShowIdentityEditor((v) => !v)}
                  className="inline-flex min-w-0 cursor-pointer items-center gap-1.5 text-left hover:text-primary"
                >
                  <UserRound
                    className="h-3.5 w-3.5 shrink-0 text-primary"
                    aria-hidden="true"
                  />
                  <span className="truncate font-semibold text-foreground">
                    {selectedCustomer
                      ? selectedCustomer.name
                      : "Umum (Walk-in)"}
                  </span>
                </button>
                {selectedPhysician && (
                  <span className="truncate text-[11px] text-muted-foreground">
                    · {formatPhysicianName(selectedPhysician.name)}
                  </span>
                )}
              </div>
              <button
                type="button"
                onClick={() => setShowIdentityEditor((v) => !v)}
                className="inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-md border border-border-strong bg-surface px-2 py-0.5 text-[11px] font-semibold text-foreground-secondary hover:bg-muted"
              >
                <span>{showIdentityEditor ? "Tutup" : "Pasien / Dokter"}</span>
                {showIdentityEditor ? (
                  <ChevronUp className="h-3 w-3" aria-hidden="true" />
                ) : (
                  <ChevronDown className="h-3 w-3" aria-hidden="true" />
                )}
              </button>
            </div>

            {(showIdentityEditor || requiresSipnap) && (
              <div className="mt-2 grid gap-2 border-t border-border pt-2 sm:grid-cols-2">
                <div className="space-y-1">
                  <div className="flex items-center justify-between text-[11px] font-semibold text-foreground-secondary">
                    <label htmlFor="pos-customer-select">Pelanggan [F7]</label>
                    {selectedCustomer?.membershipCode && (
                      <Badge tone="sky">
                        Member {selectedCustomer.membershipCode}
                      </Badge>
                    )}
                  </div>
                  <Input
                    value={customerSearch}
                    onChange={(e) => setCustomerSearch(e.target.value)}
                    placeholder="Filter nama / RM pasien..."
                    className="h-7 text-[11px]"
                    aria-label="Filter daftar pasien"
                  />
                  <Select
                    id="pos-customer-select"
                    ref={customerSelectRef}
                    value={customerId}
                    onChange={(e) => setCustomerId(e.target.value)}
                    className="h-8 text-xs"
                  >
                    <option value="">Umum (Walk-in)</option>
                    {filteredCustomers.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name} ({c.contactCode})
                      </option>
                    ))}
                  </Select>
                </div>

                <div className="space-y-1">
                  <label
                    htmlFor="pos-physician-select"
                    className="block text-[11px] font-semibold text-foreground-secondary"
                  >
                    Dokter Peresep [F6]
                  </label>
                  <Input
                    value={physicianSearch}
                    onChange={(e) => setPhysicianSearch(e.target.value)}
                    placeholder="Filter nama / SIP dokter..."
                    className="h-7 text-[11px]"
                    aria-label="Filter daftar dokter"
                  />
                  <Select
                    id="pos-physician-select"
                    ref={physicianSelectRef}
                    value={physicianId}
                    onChange={(e) => setPhysicianId(e.target.value)}
                    className="h-8 text-xs"
                  >
                    <option value="">Tanpa Dokter</option>
                    {filteredPhysicians.map((d) => (
                      <option key={d.id} value={d.id}>
                        {formatPhysicianName(d.name)} · SIP {d.sip}
                      </option>
                    ))}
                  </Select>
                </div>
              </div>
            )}

            {/* 3-Point SIPNAP Guardrail Checklist */}
            {requiresSipnap && (
              <div
                className={`mt-2 rounded-lg border px-2.5 py-2 text-[11px] ${
                  sipnapReady
                    ? "border-emerald-300 bg-emerald-50 text-emerald-950"
                    : "border-red-300 bg-red-50 text-red-950"
                }`}
              >
                <div className="flex items-center justify-between gap-2 font-bold">
                  <span className="inline-flex items-center gap-1">
                    <ShieldAlert className="h-3.5 w-3.5" aria-hidden="true" />
                    Wajib Kelengkapan SIPNAP (Narkotika / Psikotropika)
                  </span>
                  {!sipnapReady && (
                    <Link
                      href="/master/kontak?tab=pasien"
                      className="underline hover:text-red-800"
                    >
                      Lengkapi di Kontak →
                    </Link>
                  )}
                </div>
                <div className="mt-1 flex flex-wrap gap-x-3 gap-y-0.5 font-medium">
                  <span>{hasCustomerAddress ? "✓" : "✕"} Pasien &amp; Alamat</span>
                  <span>{hasPhysicianAddress ? "✓" : "✕"} Dokter &amp; Alamat</span>
                  <span>{hasPhysicianSip ? "✓" : "✕"} No. SIP Dokter</span>
                </div>
              </div>
            )}
          </div>

          {/* 2. Scrollable Cart Items */}
          <div className="chrome-scroll min-h-0 flex-1 overflow-y-auto px-3 py-2">
            {!hasCartContent ? (
              <div className="flex h-full min-h-[130px] flex-col items-center justify-center gap-1.5 rounded-xl border border-dashed border-border-strong bg-surface-subtle px-4 py-6 text-center text-xs text-muted-foreground">
                <ShoppingCart
                  className="h-5 w-5 text-muted-foreground"
                  aria-hidden="true"
                />
                <p className="font-semibold text-foreground">
                  Keranjang masih kosong
                </p>
                <p className="text-[11px]">
                  Scan barcode atau pilih satuan obat di panel kiri untuk memulai.
                </p>
              </div>
            ) : (
              <div className="space-y-2">
                {computedCart.map(
                  ({
                    line,
                    product,
                    unit,
                    baseQty,
                    resolved,
                    appliedPromo,
                    bestPromoDisc,
                    subtotal,
                    primaryLot,
                    willSplitLots,
                    exceedsTotalStock,
                  }) => {
                    const showLineExtras = expandedLineKey === line.key;
                    const hasManualOverride =
                      D(line.discountPerPackage || "0").gt(0) ||
                      line.manualPricePerPackage !== undefined;

                    return (
                      <div
                        key={line.key}
                        className={`rounded-xl border px-2.5 py-2 text-xs ${
                          exceedsTotalStock
                            ? "border-rose-300 bg-rose-50/70"
                            : "border-border bg-surface-subtle"
                        }`}
                      >
                        {/* Row 1: Title + Subtotal + Remove */}
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <p className="font-bold leading-snug text-foreground">
                              {product.name}
                            </p>
                            <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[11px] text-muted-foreground">
                              <span className="font-mono tabular-nums">
                                @ {formatRupiah(resolved.priceSellPerPackage)}
                              </span>
                              {resolved.isWholesaleTier && (
                                <Badge tone="sky">Grosir</Badge>
                              )}
                              {appliedPromo && (
                                <Badge tone="amber">
                                  Promo -{formatRupiah(bestPromoDisc)}/pkg
                                </Badge>
                              )}
                            </div>
                          </div>

                          <div className="flex shrink-0 items-center gap-1.5">
                            <span className="font-mono text-sm font-bold tabular-nums text-foreground">
                              {formatRupiah(subtotal)}
                            </span>
                            <button
                              type="button"
                              aria-label={`Hapus ${product.name}`}
                              onClick={() =>
                                setCart((prev) =>
                                  prev.filter((c) => c.key !== line.key),
                                )
                              }
                              className="cursor-pointer rounded p-1 text-muted-foreground hover:bg-rose-100 hover:text-rose-800"
                            >
                              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                            </button>
                          </div>
                        </div>

                        {/* Row 2: Unit Select, Stepper Qty, Inline Discount/Manual Price */}
                        <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-1.5">
                            <select
                              aria-label={`Satuan ${product.name}`}
                              value={line.packagingUnitId}
                              onChange={(e) =>
                                setCart((prev) =>
                                  prev.map((c) =>
                                    c.key === line.key
                                      ? { ...c, packagingUnitId: e.target.value }
                                      : c,
                                  ),
                                )
                              }
                              className="h-7 cursor-pointer rounded-md border border-border-strong bg-surface pl-2 pr-7 bg-[right_0.45rem_center] text-xs font-medium text-foreground"
                            >
                              {product.units.map((u) => (
                                <option key={u.id} value={u.id}>
                                  {u.label}
                                </option>
                              ))}
                            </select>

                            <div className="inline-flex items-center rounded-lg border border-border-strong bg-surface">
                              <button
                                type="button"
                                aria-label={`Kurangi qty ${product.name}`}
                                onClick={() =>
                                  setCart((prev) =>
                                    prev.map((c) =>
                                      c.key === line.key && D(c.qty).gt(1)
                                        ? {
                                            ...c,
                                            qty: D(c.qty).sub(1).toFixed(),
                                          }
                                        : c,
                                    ),
                                  )
                                }
                                className="cursor-pointer px-1.5 py-1 text-foreground-secondary hover:text-foreground"
                              >
                                <Minus className="h-3 w-3" aria-hidden="true" />
                              </button>
                              <DecimalInput
                                aria-label={`Qty ${product.name}`}
                                value={line.qty}
                                onChange={(val) =>
                                  setCart((prev) =>
                                    prev.map((c) =>
                                      c.key === line.key
                                        ? { ...c, qty: val || "0" }
                                        : c,
                                    ),
                                  )
                                }
                                className="h-7 w-12 border-0 bg-transparent px-1 text-center font-mono text-xs font-bold tabular-nums"
                              />
                              <button
                                type="button"
                                aria-label={`Tambah qty ${product.name}`}
                                onClick={() =>
                                  setCart((prev) =>
                                    prev.map((c) =>
                                      c.key === line.key
                                        ? {
                                            ...c,
                                            qty: D(c.qty).add(1).toFixed(),
                                          }
                                        : c,
                                    ),
                                  )
                                }
                                className="cursor-pointer px-1.5 py-1 text-foreground-secondary hover:text-foreground"
                              >
                                <Plus className="h-3 w-3" aria-hidden="true" />
                              </button>
                            </div>
                          </div>

                          <button
                            type="button"
                            onClick={() =>
                              setExpandedLineKey((k) =>
                                k === line.key ? null : line.key,
                              )
                            }
                            className={`cursor-pointer rounded-md border px-2 py-0.5 text-[11px] font-semibold transition-colors ${
                              hasManualOverride
                                ? "border-sky-300 bg-sky-50 text-sky-900"
                                : "border-border-strong bg-surface text-muted-foreground hover:text-foreground"
                            }`}
                          >
                            {product.priceSellType === PriceSellType.MANUAL
                              ? "Harga / Diskon"
                              : "Diskon Item"}
                          </button>
                        </div>

                        {/* Inline Item Discount / Manual Price */}
                        {showLineExtras && (
                          <div className="mt-2 grid grid-cols-2 gap-2 border-t border-border pt-2">
                            {product.priceSellType === PriceSellType.MANUAL && (
                              <div>
                                <span className="block text-[10px] font-semibold text-muted-foreground">
                                  Harga Manual / {unit.label}
                                </span>
                                <MoneyInput
                                  aria-label={`Harga manual ${product.name}`}
                                  value={
                                    line.manualPricePerPackage ??
                                    resolved.priceSellPerPackage.toFixed(0)
                                  }
                                  onChange={(val) =>
                                    setCart((prev) =>
                                      prev.map((c) =>
                                        c.key === line.key
                                          ? { ...c, manualPricePerPackage: val }
                                          : c,
                                      ),
                                    )
                                  }
                                  className="mt-0.5 h-7 text-xs tabular-nums"
                                />
                              </div>
                            )}
                            <div>
                              <span className="block text-[10px] font-semibold text-muted-foreground">
                                Diskon / {unit.label}
                              </span>
                              <MoneyInput
                                aria-label={`Diskon item ${product.name}`}
                                value={line.discountPerPackage}
                                onChange={(val) =>
                                  setCart((prev) =>
                                    prev.map((c) =>
                                      c.key === line.key
                                        ? { ...c, discountPerPackage: val }
                                        : c,
                                    ),
                                  )
                                }
                                className="mt-0.5 h-7 text-xs tabular-nums"
                              />
                            </div>
                          </div>
                        )}

                        {/* Row 3: FEFO Batch Preview & Stock Guard */}
                        <div className="mt-1.5 flex flex-wrap items-center justify-between gap-1 text-[11px] tabular-nums text-muted-foreground">
                          <span>
                            Potong:{" "}
                            <strong className="font-mono text-foreground">
                              {formatIndonesianNumber(baseQty, 2)}
                            </strong>{" "}
                            / Stok{" "}
                            <strong className="font-mono text-foreground">
                              {formatIndonesianNumber(product.stockTotalBase, 2)}
                            </strong>
                          </span>
                          <div className="flex flex-wrap items-center gap-1">
                            {primaryLot && (
                              <span className="font-mono text-[11px] text-foreground-secondary">
                                FEFO: {primaryLot.batchCode} ({primaryLot.expireDate})
                              </span>
                            )}
                            {willSplitLots && !exceedsTotalStock && (
                              <Badge tone="amber">
                                <Layers className="h-3 w-3" aria-hidden="true" />
                                Split batch
                              </Badge>
                            )}
                            {exceedsTotalStock && (
                              <Badge tone="rose">Stok kurang!</Badge>
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  },
                )}

                {computedBundles.map((b) => (
                  <div
                    key={b.bundleId}
                    className="flex items-center justify-between gap-2 rounded-xl border border-border bg-surface-subtle px-2.5 py-2 text-xs"
                  >
                    <div className="min-w-0">
                      <p className="font-bold text-foreground">
                        [Paket] {b.bundle.name}
                      </p>
                      <p className="text-[11px] tabular-nums text-muted-foreground">
                        Qty {b.qty} × {formatRupiah(b.bundle.bundlePrice)}
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <span className="font-mono font-bold tabular-nums text-foreground">
                        {formatRupiah(b.subtotal)}
                      </span>
                      <button
                        type="button"
                        aria-label={`Hapus paket ${b.bundle.name}`}
                        onClick={() =>
                          setSelectedBundles((prev) =>
                            prev.filter((sb) => sb.bundleId !== b.bundleId),
                          )
                        }
                        className="cursor-pointer rounded p-1 text-muted-foreground hover:bg-rose-100 hover:text-rose-800"
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                ))}

                {selectedPrescriptions.map((rx) => (
                  <div
                    key={rx.id}
                    className="flex items-center justify-between gap-2 rounded-xl border border-primary/35 bg-[var_primary_soft] px-2.5 py-2 text-xs"
                  >
                    <div className="min-w-0">
                      <p className="font-bold text-foreground">
                        [Resep]{" "}
                        <span className="font-mono tabular-nums">
                          {rx.prescriptionCode}
                        </span>{" "}
                        · {rx.customerName}
                      </p>
                      <p className="text-[11px] text-muted-foreground">
                        {formatPhysicianName(rx.physicianName)} ·{" "}
                        {rx.summaryText}
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <span className="font-mono font-bold tabular-nums text-primary">
                        {formatRupiah(rx.grandTotal)}
                      </span>
                      <button
                        type="button"
                        aria-label={`Lepas resep ${rx.prescriptionCode}`}
                        onClick={() =>
                          setSelectedRxIds((prev) =>
                            prev.filter((id) => id !== rx.id),
                          )
                        }
                        className="cursor-pointer rounded p-1 text-muted-foreground hover:bg-rose-100 hover:text-rose-800"
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* 3. Collapsible Extras (Diskon, Voucher, Tuslah/Embalase, Ongkir, Catatan) */}
          <div className="border-t border-border bg-surface-subtle px-3 py-1.5">
            <button
              type="button"
              onClick={() => setShowExtrasEditor((v) => !v)}
              className="flex w-full cursor-pointer items-center justify-between gap-2 py-0.5 text-left text-xs font-semibold text-foreground-secondary hover:text-primary"
            >
              <span className="inline-flex items-center gap-1.5">
                <Tag className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
                <span>Diskon, Voucher &amp; Tuslah / Embalase</span>
              </span>
              <span className="inline-flex items-center gap-1.5 tabular-nums text-[11px] text-muted-foreground">
                {totalDiscountApplied.gt(0) && (
                  <span className="font-mono text-rose-700">
                    -{formatRupiah(totalDiscountApplied)}
                  </span>
                )}
                {extraFeesTotal.gt(0) && (
                  <span className="font-mono text-primary">
                    +{formatRupiah(extraFeesTotal)}
                  </span>
                )}
                {showExtrasEditor ? (
                  <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
                ) : (
                  <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
                )}
              </span>
            </button>

            {showExtrasEditor && (
              <div className="mt-2 space-y-2 border-t border-border pb-1 pt-2 text-xs">
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <span className="block text-[10px] font-semibold text-muted-foreground">
                      Diskon Nota
                    </span>
                    <div className="mt-0.5 flex gap-1">
                      <select
                        aria-label="Tipe diskon nota"
                        value={discountType}
                        onChange={(e) =>
                          setDiscountType(e.target.value as DiscountType)
                        }
                        className="h-8 cursor-pointer rounded-lg border border-border-strong bg-surface pl-2 pr-7 bg-[right_0.45rem_center] text-xs text-foreground"
                      >
                        <option value={DiscountType.FIXED}>Rp</option>
                        <option value={DiscountType.PERCENT}>%</option>
                      </select>
                      {discountType === DiscountType.PERCENT ? (
                        <DecimalInput
                          aria-label="Persentase diskon nota"
                          value={discountPercentage}
                          onChange={setDiscountPercentage}
                          className="h-8 text-xs tabular-nums"
                        />
                      ) : (
                        <MoneyInput
                          aria-label="Nominal diskon nota"
                          value={priceDiscount}
                          onChange={setPriceDiscount}
                          className="h-8 text-xs tabular-nums"
                        />
                      )}
                    </div>
                  </div>

                  <div>
                    <span className="block text-[10px] font-semibold text-muted-foreground">
                      Kode Voucher
                    </span>
                    <div className="mt-0.5 flex gap-1">
                      <Input
                        value={voucherInput}
                        onChange={(e) => setVoucherInput(e.target.value)}
                        placeholder="Kode voucher"
                        className="h-8 font-mono text-xs uppercase"
                        aria-label="Kode voucher promo"
                      />
                      <Button
                        size="sm"
                        variant="secondary"
                        disabled={validatingVoucher}
                        onClick={() => void validateVoucherByCode(voucherInput)}
                        className="h-8 shrink-0 px-2"
                      >
                        <TicketPercent className="h-3.5 w-3.5" aria-hidden="true" />
                      </Button>
                    </div>
                  </div>
                </div>

                {(voucherError || appliedVoucher) && (
                  <div className="flex items-center justify-between text-[11px]">
                    {voucherError ? (
                      <span className="text-rose-700">{voucherError}</span>
                    ) : (
                      <span className="font-semibold tabular-nums text-emerald-800">
                        Voucher {appliedVoucher?.code}: -
                        {formatRupiah(effectiveVoucherDiscount)}
                      </span>
                    )}
                    {appliedVoucher && (
                      <button
                        type="button"
                        onClick={() => {
                          setAppliedVoucher(null);
                          setVoucherInput("");
                        }}
                        className="cursor-pointer text-rose-700 hover:underline"
                      >
                        Lepas
                      </button>
                    )}
                  </div>
                )}

                <div className="grid grid-cols-3 gap-2">
                  <div>
                    <span className="block text-[10px] font-semibold text-muted-foreground">
                      Embalase
                    </span>
                    <MoneyInput
                      aria-label="Biaya embalase"
                      value={priceEmbalase}
                      onChange={setPriceEmbalase}
                      className="mt-0.5 h-8 text-xs tabular-nums"
                    />
                  </div>
                  <div>
                    <span className="block text-[10px] font-semibold text-muted-foreground">
                      Tuslah / Servis
                    </span>
                    <MoneyInput
                      aria-label="Biaya tuslah atau servis"
                      value={priceService}
                      onChange={setPriceService}
                      className="mt-0.5 h-8 text-xs tabular-nums"
                    />
                  </div>
                  <div>
                    <span className="block text-[10px] font-semibold text-muted-foreground">
                      Ongkir
                    </span>
                    <MoneyInput
                      aria-label="Biaya ongkir"
                      value={priceShipping}
                      onChange={setPriceShipping}
                      className="mt-0.5 h-8 text-xs tabular-nums"
                    />
                  </div>
                </div>

                <Input
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Catatan struk (opsional)..."
                  className="h-8 text-xs"
                  aria-label="Catatan struk"
                />
              </div>
            )}
          </div>

          {/* 4. Quick Payment Channel Selector & Instant Amount Controls (Square POS Style) */}
          <div className="space-y-2 border-t border-border bg-surface px-3 py-2.5">
            <div
              role="tablist"
              aria-label="Metode Pembayaran Cepat"
              className="grid grid-cols-5 gap-1 rounded-lg border border-border bg-muted p-0.5 text-[11px]"
            >
              {(
                [
                  { id: "cash", label: "Tunai", icon: Banknote },
                  { id: "qris", label: "QRIS", icon: QrCode },
                  { id: "transfer", label: "Transfer", icon: Landmark },
                  { id: "edc", label: "EDC", icon: CreditCard },
                  { id: "split", label: "Split", icon: Layers },
                ] as const
              ).map(({ id, label, icon: Icon }) => (
                <button
                  key={id}
                  type="button"
                  role="tab"
                  aria-selected={paymentMode === id}
                  onClick={() => selectPaymentMode(id)}
                  className={`inline-flex cursor-pointer items-center justify-center gap-1 rounded-md px-1.5 py-1.5 font-semibold transition-colors ${
                    paymentMode === id
                      ? "bg-surface text-primary shadow-2xs ring-1 ring-border"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>{label}</span>
                </button>
              ))}
            </div>

            {paymentMode === "cash" && (
              <div className="space-y-1.5">
                <div className="flex items-center gap-2">
                  <MoneyInput
                    aria-label="Nominal uang tunai diterima"
                    value={payCash}
                    onChange={setPayCash}
                    className="h-9 flex-1 font-mono text-sm font-bold tabular-nums"
                  />
                  <button
                    type="button"
                    onClick={() => setCashQuickAmount(grandTotal.toFixed(0))}
                    className="h-9 shrink-0 cursor-pointer rounded-lg border border-primary-border bg-primary-soft px-2.5 text-xs font-bold text-primary transition-colors hover:bg-primary hover:text-[#fdfcfa]"
                  >
                    Pas (F10)
                  </button>
                </div>
                <div className="grid grid-cols-4 gap-1.5 text-[11px] font-semibold tabular-nums">
                  {[
                    { label: "10rb", val: "10000" },
                    { label: "20rb", val: "20000" },
                    { label: "50rb", val: "50000" },
                    { label: "100rb", val: "100000" },
                  ].map((chip) => (
                    <button
                      key={chip.val}
                      type="button"
                      onClick={() => setCashQuickAmount(chip.val)}
                      className="cursor-pointer rounded-md border border-border-strong bg-surface-subtle py-1 font-mono text-foreground transition-colors hover:border-primary hover:bg-[var_primary_soft]"
                    >
                      {chip.label}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {paymentMode === "qris" && (
              <div className="space-y-1.5 text-xs">
                <div className="flex items-center justify-between rounded-lg border border-border-strong bg-surface-subtle px-3 py-2">
                  <span className="font-semibold text-foreground-secondary">
                    Nominal QRIS Pas
                  </span>
                  <span className="font-mono text-sm font-bold tabular-nums text-foreground">
                    {formatRupiah(effPayQris)}
                  </span>
                </div>
                <Input
                  value={qrisRef}
                  onChange={(e) => setQrisRef(e.target.value)}
                  placeholder="No. Ref / RRN QRIS (opsional)..."
                  className="h-8 font-mono text-xs"
                  aria-label="Referensi QRIS"
                />
              </div>
            )}

            {(paymentMode === "transfer" || paymentMode === "edc") && (
              <div className="flex items-center justify-between rounded-lg border border-border-strong bg-surface-subtle px-3 py-2 text-xs">
                <span className="font-semibold text-foreground-secondary">
                  {paymentMode === "transfer"
                    ? "Nominal Transfer Bank Pas"
                    : "Nominal Kartu Debit / EDC Pas"}
                </span>
                <span className="font-mono text-sm font-bold tabular-nums text-foreground">
                  {formatRupiah(
                    paymentMode === "transfer" ? effPayTransfer : effPayEdc,
                  )}
                </span>
              </div>
            )}

            {paymentMode === "split" && (
              <div className="grid grid-cols-2 gap-1.5 text-[11px]">
                <div>
                  <span className="block font-semibold text-muted-foreground">
                    Tunai
                  </span>
                  <MoneyInput
                    aria-label="Split tunai"
                    value={payCash}
                    onChange={setPayCash}
                    className="mt-0.5 h-7 text-xs tabular-nums"
                  />
                </div>
                <div>
                  <span className="block font-semibold text-muted-foreground">
                    QRIS
                  </span>
                  <MoneyInput
                    aria-label="Split QRIS"
                    value={payQris}
                    onChange={setPayQris}
                    className="mt-0.5 h-7 text-xs tabular-nums"
                  />
                </div>
                <div>
                  <span className="block font-semibold text-muted-foreground">
                    Transfer Bank
                  </span>
                  <MoneyInput
                    aria-label="Split transfer"
                    value={payTransfer}
                    onChange={setPayTransfer}
                    className="mt-0.5 h-7 text-xs tabular-nums"
                  />
                </div>
                <div>
                  <span className="block font-semibold text-muted-foreground">
                    EDC / Kredit
                  </span>
                  <div className="mt-0.5 flex gap-1">
                    <MoneyInput
                      aria-label="Split EDC"
                      value={payEdc}
                      onChange={setPayEdc}
                      className="h-7 text-xs tabular-nums"
                    />
                    <MoneyInput
                      aria-label="Split kredit"
                      value={payCredit}
                      onChange={setPayCredit}
                      className="h-7 text-xs tabular-nums"
                    />
                  </div>
                </div>
              </div>
            )}

            {errorMsg && (
              <div className="rounded-lg border border-rose-300 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-900">
                {errorMsg}
              </div>
            )}
          </div>

          {/* 5. Sticky High-Contrast Checkout Footer */}
          <div className="space-y-2 border-t border-rail-border bg-slab px-3.5 py-3 text-slab-ink">
            <div className="flex items-end justify-between gap-2">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wide text-slab-muted">
                  Total Tagihan ({totalLineCount} baris)
                </p>
                <p className="font-mono text-2xl font-bold leading-none tracking-tight tabular-nums text-slab-ink">
                  {formatRupiah(grandTotal.toFixed(2))}
                </p>
              </div>
              <div className="text-right tabular-nums">
                <p className="text-[11px] font-medium text-slab-muted">
                  {balanceDiff.lt(0) ? "Kurang Bayar" : "Kembalian"}
                </p>
                <p
                  className={`font-mono text-base font-bold ${
                    balanceDiff.lt(0)
                      ? "text-rose-300"
                      : "text-emerald-300"
                  }`}
                >
                  {formatRupiah(balanceDiff.abs().toFixed(2))}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <Button
                type="button"
                variant="primary"
                disabled={!canCheckout}
                onClick={() => void submitCheckout(false)}
                className="h-10 flex-1 !bg-[#2563eb] hover:!bg-[#1d4ed8] text-sm font-bold shadow-[0_2px_10px_rgba(37,99,235,0.35)]"
              >
                <ShoppingCart className="h-4 w-4" aria-hidden="true" />
                {submitting ? "Memproses..." : "Bayar · F2"}
              </Button>

              <button
                type="button"
                disabled={holding || !hasCartContent}
                onClick={() => void handleHoldCart()}
                className="inline-flex h-10 shrink-0 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-lg border border-rail-border bg-slab-elevated px-3 text-xs font-semibold text-slab-ink transition-colors hover:bg-[#313440] disabled:cursor-not-allowed disabled:opacity-45"
              >
                <PauseCircle className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{holding ? "..." : "Tunda · F4"}</span>
              </button>

              {confirmReset ? (
                <button
                  type="button"
                  onClick={resetDraft}
                  className="inline-flex h-10 shrink-0 cursor-pointer items-center whitespace-nowrap rounded-lg bg-rose-600 px-2.5 text-xs font-bold text-white hover:bg-rose-700"
                >
                  Yakin?
                </button>
              ) : (
                <button
                  type="button"
                  disabled={!hasCartContent && totalPayment.eq(0)}
                  onClick={() => setConfirmReset(true)}
                  title="Reset keranjang & pembayaran"
                  aria-label="Reset keranjang dan pembayaran"
                  className="inline-flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-lg border border-rail-border bg-transparent text-slab-muted transition-colors hover:bg-slab-elevated hover:text-slab-ink disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <RotateCcw className="h-4 w-4" aria-hidden="true" />
                </button>
              )}
            </div>
          </div>
        </aside>
      </div>

      {/* Footer Status & Shortcut Trigger */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border bg-surface px-3 py-1.5 text-[11px] text-muted-foreground">
        <div className="flex flex-wrap items-center gap-3">
          <span>
            Gudang aktif:{" "}
            <strong className="inline-flex items-center gap-1 text-foreground">
              <Warehouse className="h-3 w-3 text-primary" aria-hidden="true" />
              {lookups.warehouse.name}
            </strong>
          </span>
          <span className="hidden md:inline">
            Navigasi Cepat: <b>F3 / Ctrl+K</b> Cari · <b>↑↓ + ↵</b> Tambah ·{" "}
            <b>F10</b> Tunai Pas · <b>F2</b> Bayar · <b>F4</b> Tunda
          </span>
        </div>

        <button
          type="button"
          onClick={() => setShowShortcutHelp(true)}
          className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-border-strong bg-surface-subtle px-2.5 py-1 font-semibold text-foreground hover:bg-muted"
        >
          <Keyboard className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
          <span>Shortcut (F1)</span>
        </button>
      </div>

      {/* Alert Dialog: Konfirmasi Batch Mendekati / Lewat ED */}
      {edWarningMsg && (
        <div
          role="alertdialog"
          aria-modal="true"
          aria-labelledby="ed-alert-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slab/55 backdrop-blur-[2px] p-4"
        >
          <div className="w-full max-w-md space-y-4 rounded-2xl border border-amber-300 bg-surface p-5 shadow-xl">
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-100 text-amber-800">
                <AlertTriangle className="h-5 w-5" aria-hidden="true" />
              </div>
              <div className="space-y-1">
                <h2
                  id="ed-alert-title"
                  className="text-sm font-bold text-foreground"
                >
                  Peringatan Batch Kedaluwarsa / ED Dekat
                </h2>
                <p className="text-xs leading-relaxed text-muted-foreground">
                  {edWarningMsg}
                </p>
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <Button
                size="sm"
                variant="secondary"
                onClick={() => setEdWarningMsg(null)}
              >
                Batalkan &amp; Periksa Batch
              </Button>
              <Button
                size="sm"
                variant="danger"
                disabled={submitting}
                onClick={() => void submitCheckout(true)}
              >
                Konfirmasi &amp; Tetap Proses
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Modal Panduan Shortcut Keyboard POS */}
      {showShortcutHelp && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="pos-shortcut-title"
          onClick={() => setShowShortcutHelp(false)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-slab/55 backdrop-blur-[2px] p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md space-y-4 rounded-2xl border border-border bg-surface p-5 shadow-xl"
          >
            <div className="flex items-center justify-between border-b border-border pb-3">
              <div className="flex items-center gap-2">
                <Keyboard className="h-4 w-4 text-primary" aria-hidden="true" />
                <h2
                  id="pos-shortcut-title"
                  className="text-sm font-bold text-foreground"
                >
                  Panduan Shortcut Keyboard POS
                </h2>
              </div>
              <button
                type="button"
                aria-label="Tutup panduan shortcut"
                onClick={() => setShowShortcutHelp(false)}
                className="cursor-pointer rounded-md p-1 text-muted-foreground hover:bg-muted hover:text-foreground"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <div className="divide-y divide-border text-xs">
              {[
                {
                  key: "F3 / Ctrl+K / Shift+↵",
                  desc: "Fokus & blok kolom pencarian / scan barcode",
                },
                {
                  key: "↑ / ↓ lalu Enter",
                  desc: "Pilih obat di katalog & tambah ke keranjang",
                },
                {
                  key: "F10",
                  desc: "Isi nominal Tunai pas sesuai Total Tagihan",
                },
                {
                  key: "F2 / F8",
                  desc: "Proses Bayar & simpan transaksi checkout",
                },
                {
                  key: "F4",
                  desc: "Tunda keranjang aktif ke antrean",
                },
                {
                  key: "Shift + F4",
                  desc: "Buka / tutup daftar Antrean Tunda",
                },
                {
                  key: "F7 / F6",
                  desc: "Pilih Pelanggan / Dokter",
                },
                {
                  key: "Ctrl + D",
                  desc: "Buka / tutup tab Tebus Resep",
                },
                {
                  key: "F1 / Esc",
                  desc: "Buka panduan ini / tutup dialog & bersihkan cari",
                },
              ].map((item) => (
                <div
                  key={item.key}
                  className="flex items-center justify-between gap-3 py-2"
                >
                  <span className="text-foreground-secondary">{item.desc}</span>
                  <kbd className="shrink-0 rounded border border-border-strong bg-muted px-2 py-0.5 font-mono text-[11px] font-semibold text-foreground">
                    {item.key}
                  </kbd>
                </div>
              ))}
            </div>

            <div className="flex justify-end">
              <Button
                type="button"
                size="sm"
                onClick={() => setShowShortcutHelp(false)}
              >
                Tutup (Esc)
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
