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
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  FileText,
  Keyboard,
  Minus,
  Package,
  PauseCircle,
  Pill,
  Plus,
  Printer,
  Search,
  ShoppingCart,
  Stethoscope,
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
import { Badge, DrugClassBadge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Field, Input, Select } from "@/components/ui/form-controls";
import { DecimalInput, MoneyInput } from "@/components/ui/money-input";
import { formatIndonesianNumber, formatRupiah } from "@/lib/currency";
import { D, roundMoney, toBaseQty } from "@/lib/decimal";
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

const SIPNAP_SET = new Set<DrugClassification>([
  DrugClassification.NARKOTIKA,
  DrugClassification.PSIKOTROPIKA,
]);

export function KasirPos({ lookups }: { lookups: KasirPosLookups }) {
  const router = useRouter();
  const searchInputRef = useRef<HTMLInputElement>(null);
  const customerSelectRef = useRef<HTMLSelectElement>(null);
  const physicianSelectRef = useRef<HTMLSelectElement>(null);

  const [search, setSearch] = useState("");
  const [showCatalog, setShowCatalog] = useState(true);
  const [showRxDrawer, setShowRxDrawer] = useState(
    lookups.openPrescriptions.length > 0,
  );
  const [cart, setCart] = useState<CartLine[]>([]);
  const [selectedBundles, setSelectedBundles] = useState<
    { bundleId: string; qty: number }[]
  >([]);
  const [selectedRxIds, setSelectedRxIds] = useState<string[]>([]);
  const [voucherInput, setVoucherInput] = useState("");
  const [appliedVoucher, setAppliedVoucher] =
    useState<VoucherValidationResultDto | null>(null);
  const [voucherError, setVoucherError] = useState<string | null>(null);
  const [validatingVoucher, setValidatingVoucher] = useState(false);
  const [customerId, setCustomerId] = useState("");
  const [physicianId, setPhysicianId] = useState("");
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
  const [showHeldDrawer, setShowHeldDrawer] = useState(false);
  const [showShortcutHelp, setShowShortcutHelp] = useState(false);
  const [holding, setHolding] = useState(false);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  // Split payment channels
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

  const filteredProducts = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return lookups.products.slice(0, 12);
    return lookups.products
      .filter(
        (p) =>
          p.name.toLowerCase().includes(q) ||
          (p.zatAktif?.toLowerCase().includes(q) ?? false) ||
          (p.sku?.toLowerCase().includes(q) ?? false) ||
          p.barcode?.toLowerCase() === q,
      )
      .slice(0, 20);
  }, [lookups.products, search]);

  function addProductToCart(productId: string) {
    const product = productMap.get(productId);
    if (!product || D(product.stockTotalBase).lte(0)) return;
    const defaultUnit =
      product.units.find((u) => u.isDefault) ?? product.units[0];
    if (!defaultUnit) return;

    setCompletedSale(null);
    setErrorMsg(null);
    setEdWarningMsg(null);

    setCart((prev) => {
      const idx = prev.findIndex(
        (line) =>
          line.productId === productId &&
          line.packagingUnitId === defaultUnit.id,
      );
      if (idx >= 0) {
        return prev.map((line, i) =>
          i === idx ? { ...line, qty: D(line.qty).add(1).toFixed() } : line,
        );
      }
      return [
        ...prev,
        {
          key: `${productId}:${Date.now()}:${Math.random()}`,
          productId,
          packagingUnitId: defaultUnit.id,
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
    setSelectedBundles((prev) => {
      const idx = prev.findIndex((b) => b.bundleId === bundleId);
      if (idx >= 0) {
        return prev.map((b, i) => (i === idx ? { ...b, qty: b.qty + 1 } : b));
      }
      return [...prev, { bundleId, qty: 1 }];
    });
  }

  function handleBarcodeEnter(e: React.FormEvent) {
    e.preventDefault();
    const q = search.trim();
    if (!q) return;
    const exactBarcode = lookups.products.find((p) => p.barcode === q);
    if (exactBarcode) {
      addProductToCart(exactBarcode.id);
      setSearch("");
      return;
    }
    if (filteredProducts.length === 1) {
      addProductToCart(filteredProducts[0].id);
      setSearch("");
    }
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

    return {
      line,
      product,
      unit,
      baseQty,
      resolved,
      appliedPromo: bestPromoDisc.gt(manualDisc) ? appliedPromo : null,
      bestPromoDisc,
      subtotal,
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

  const afterHeaderDiscRaw = roundMoney(grossSubtotal.sub(effectiveDiscountAmount));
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

  const grandTotal = roundMoney(
    afterHeaderDisc
      .sub(effectiveVoucherDiscount)
      .add(D(priceShipping || "0"))
      .add(D(priceEmbalase || "0"))
      .add(D(priceService || "0")),
  );

  const totalPayment = roundMoney(
    D(payCash || "0")
      .add(D(payQris || "0"))
      .add(D(payTransfer || "0"))
      .add(D(payEdc || "0"))
      .add(D(payCredit || "0")),
  );
  const balanceDiff = roundMoney(totalPayment.sub(grandTotal));

  const requiresSipnap =
    computedCart.some((c) => SIPNAP_SET.has(c.product.drugClassification)) ||
    computedBundles.some((b) =>
      b.bundle.items.some((it) => {
        const prod = productMap.get(it.productId);
        return prod ? SIPNAP_SET.has(prod.drugClassification) : false;
      }),
    );
  const sipnapReady = Boolean(
    selectedCustomer?.address?.trim() &&
      selectedPhysician?.address?.trim() &&
      selectedPhysician?.sip?.trim(),
  );

  const canCheckout =
    !submitting &&
    (cart.length > 0 ||
      selectedBundles.length > 0 ||
      selectedRxIds.length > 0) &&
    Boolean(lookups.cashierSession) &&
    balanceDiff.gte(0) &&
    totalPayment.gt(0);

  async function handleApplyVoucher() {
    const code = voucherInput.trim().toUpperCase();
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
          json.error?.message ?? "Kode voucher tidak valid atau tidak memenuhi syarat.",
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
              amount: payCash || "0",
            },
            {
              channelId: PaymentChannelId.QRIS,
              label: "QRIS",
              amount: payQris || "0",
              ...(qrisRef.trim() ? { qrisRef: qrisRef.trim() } : {}),
            },
            {
              channelId: PaymentChannelId.BANK_TRANSFER,
              label: "Transfer Bank",
              amount: payTransfer || "0",
            },
            {
              channelId: PaymentChannelId.EDC,
              label: "Kartu Debit / EDC",
              amount: payEdc || "0",
            },
            {
              channelId: PaymentChannelId.CREDIT,
              label: "Kredit",
              amount: payCredit || "0",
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
        setCart([]);
        setSelectedBundles([]);
        setSelectedRxIds([]);
        setVoucherInput("");
        setAppliedVoucher(null);
        setVoucherError(null);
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
        router.refresh();
      }
    } catch {
      setErrorMsg("Gagal terhubung ke server.");
    } finally {
      setSubmitting(false);
    }
  }

  function resetDraft() {
    setCart([]);
    setSelectedBundles([]);
    setSelectedRxIds([]);
    setVoucherInput("");
    setAppliedVoucher(null);
    setVoucherError(null);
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
  }

  async function handleHoldCart() {
    if (
      cart.length === 0 &&
      selectedBundles.length === 0 &&
      selectedRxIds.length === 0
    ) {
      return;
    }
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
        return;
      }
      setHeldCarts((prev) => [json.data!, ...prev]);
      resetDraft();
      setCustomerId("");
      setPhysicianId("");
      setToastMsg(`Transaksi ditunda sebagai ${json.data.code}.`);
      setShowHeldDrawer(true);
    } catch {
      setErrorMsg("Gagal terhubung ke server saat menunda transaksi.");
    } finally {
      setHolding(false);
    }
  }

  async function handleRecallHeld(held: HeldSaleCartDto) {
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
    if (typeof p.voucherCode === "string" && p.voucherCode) {
      setVoucherInput(p.voucherCode);
    } else {
      setVoucherInput("");
    }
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
    setToastMsg(`Antrean ${held.code} dipanggil kembali ke keranjang.`);
  }

  async function handleDeleteHeld(heldId: string) {
    await fetch(`/api/selling/held/${heldId}`, { method: "DELETE" }).catch(
      () => undefined,
    );
    setHeldCarts((prev) => prev.filter((h) => h.id !== heldId));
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
      setToastMsg(
        `Penjualan tertolak ${json.data?.code ?? ""} (${opts.productName}) tercatat.`,
      );
    } catch {
      setErrorMsg("Gagal terhubung ke server.");
    }
  }

  // Keyboard shortcuts POS: F1 (Panduan), F3/Ctrl+K/Shift+Enter (Cari), F2/F8 (Bayar), F4/F9 (Tunda), F10 (Tunai Pas), F6/F7 (Dokter/Pasien), Ctrl+D (Resep), Esc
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
        if (showHeldDrawer) {
          e.preventDefault();
          setShowHeldDrawer(false);
          return;
        }
        if (document.activeElement === searchInputRef.current && search) {
          e.preventDefault();
          setSearch("");
        }
        return;
      }
      if (
        (e.shiftKey && e.key === "Enter") ||
        e.key === "F3" ||
        ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k")
      ) {
        e.preventDefault();
        searchInputRef.current?.focus();
        searchInputRef.current?.select();
        return;
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "d") {
        e.preventDefault();
        setShowRxDrawer((v) => !v);
        return;
      }
      if (e.key === "F6") {
        e.preventDefault();
        physicianSelectRef.current?.focus();
        return;
      }
      if (e.key === "F7") {
        e.preventDefault();
        customerSelectRef.current?.focus();
        return;
      }
      if (e.key === "F10") {
        e.preventDefault();
        setPayCash(grandTotal.toFixed(0));
        setPayQris("0");
        setPayTransfer("0");
        setPayEdc("0");
        setPayCredit("0");
        setToastMsg("Nominal tunai diisi pas");
        return;
      }
      if (e.key === "F2" || e.key === "F8") {
        e.preventDefault();
        if (canCheckout) {
          void submitCheckout(false);
        }
        return;
      }
      if (e.key === "F4" || e.key === "F9") {
        e.preventDefault();
        void handleHoldCart();
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [canCheckout, cart, selectedRxIds, payCash, payQris, payTransfer, payEdc, payCredit, customerId, physicianId, discountType, discountPercentage, priceDiscount, priceShipping, priceEmbalase, priceService, notes, grandTotal, showShortcutHelp, showHeldDrawer, edWarningMsg, search]);

  return (
    <div className="space-y-3">
      {!lookups.cashierSession && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-800">
          Tidak ada sesi kasir aktif. Transaksi POS akan ditolak sampai sesi kasir dibuka.
        </div>
      )}

      {toastMsg && (
        <div className="flex items-center justify-between rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2 text-xs font-medium text-emerald-800">
          <span>{toastMsg}</span>
          <button
            type="button"
            onClick={() => setToastMsg(null)}
            className="text-[11px] font-semibold text-emerald-700 hover:underline"
          >
            Tutup
          </button>
        </div>
      )}

      {completedSale && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-xs text-emerald-950 shadow-xs">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="space-y-1">
              <div className="flex items-center gap-2 font-bold text-emerald-900">
                <CheckCircle2 className="h-4 w-4 text-primary" aria-hidden="true" />
                <span>
                  Transaksi Berhasil: {completedSale.sysInvoiceCode} (PIN:{" "}
                  {completedSale.accessCode})
                </span>
              </div>
              <p>
                Total:{" "}
                <span className="font-semibold">
                  {formatRupiah(completedSale.grandTotal)}
                </span>{" "}
                · Dibayar:{" "}
                <span className="font-semibold">
                  {formatRupiah(completedSale.totalPayment)}
                </span>{" "}
                · Kembalian:{" "}
                <span className="font-bold">
                  {formatRupiah(completedSale.changeAmount)}
                </span>
              </p>
              <p className="text-[11px] text-emerald-800">
                Alokasi FEFO:{" "}
                {completedSale.mutations
                  .map(
                    (m) =>
                      `${m.productName} [Batch ${m.batchCode} · ED ${m.expireDate}: ${formatIndonesianNumber(m.qtyDelta, 2)}]`,
                  )
                  .join(", ")}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <Link
                href={`/penjualan/${completedSale.id}/struk`}
                className="inline-flex h-8 items-center gap-1 rounded-lg border border-emerald-300 bg-white px-2.5 font-semibold text-emerald-800 hover:bg-emerald-100"
              >
                <Printer className="h-3.5 w-3.5" />
                Cetak Struk
              </Link>
              <Link
                href={`/penjualan/${completedSale.id}/etiket`}
                className="inline-flex h-8 items-center gap-1 rounded-lg border border-emerald-300 bg-white px-2.5 font-semibold text-emerald-800 hover:bg-emerald-100"
              >
                <Pill className="h-3.5 w-3.5" />
                Cetak Etiket
              </Link>
              <Link
                href={`/penjualan/${completedSale.id}`}
                className="inline-flex h-8 items-center rounded-lg border border-emerald-300 bg-white px-2.5 font-semibold text-emerald-800 hover:bg-emerald-100"
              >
                Detail
              </Link>
              <Button size="sm" onClick={() => setCompletedSale(null)}>
                Transaksi Baru
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Top Search & Live Grand Total Strip */}
      <div className="grid gap-3 xl:grid-cols-[1fr_320px]">
        <form
          onSubmit={handleBarcodeEnter}
          className="erp-card flex items-center gap-2 px-3 py-2"
        >
          <Search
            className="h-4 w-4 shrink-0 text-heading"
            aria-hidden="true"
          />
          <input
            ref={searchInputRef}
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              if (e.target.value.trim()) setShowCatalog(true);
            }}
            placeholder="Tulis nama, kode SKU, zat aktif, atau scan barcode produk [Shift + ↵]..."
            className="h-9 flex-1 bg-transparent text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none"
          />
          {search && (
            <button
              type="button"
              onClick={() => setSearch("")}
              className="rounded px-2 py-1 text-xs font-medium text-slate-500 hover:bg-slate-100"
            >
              Clear
            </button>
          )}
          <button
            type="button"
            onClick={() => setShowCatalog((v) => !v)}
            className="inline-flex h-8 cursor-pointer items-center gap-1 rounded-lg border border-slate-200 bg-surface-subtle px-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-100"
          >
            <span>Katalog Cepat</span>
            {showCatalog ? (
              <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
            ) : (
              <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
            )}
          </button>
        </form>

        <div className="flex items-center justify-between rounded-xl border border-chrome-border bg-chrome px-4 py-2.5 text-chrome-ink shadow-[0_2px_10px_rgba(16,73,48,0.08)]">
          <div>
            <p className="text-[10px] font-semibold uppercase tracking-wider text-chrome-muted">
              Grand Total Tagihan
            </p>
            <p className="text-[11px] text-chrome-muted">
              {cart.length} item · {selectedRxIds.length} resep
            </p>
          </div>
          <p className="text-2xl font-extrabold tracking-tight tabular-nums text-heading">
            {formatRupiah(grandTotal.toFixed(2))}
          </p>
        </div>
      </div>

      {/* Main 2-Column POS Workspace */}
      <div className="grid gap-3 xl:grid-cols-[minmax(0,1fr)_356px]">
        {/* Kiri: Katalog Cepat + Keranjang Kasir */}
        <div className="min-w-0 space-y-3">
          {showCatalog && (
            <div className="erp-card p-3">
              <div className="mb-2 flex items-center justify-between">
                <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  Pilih Produk Cepat ({filteredProducts.length} tampil)
                </p>
                <span className="text-[11px] text-slate-400">
                  Klik item atau tekan Enter pada barcode presisi
                </span>
              </div>
              <div className="grid max-h-36 gap-2 overflow-y-auto pr-1 sm:grid-cols-2 lg:grid-cols-3">
                {filteredProducts.length === 0 && search.trim().length >= 2 && (
                  <div className="col-span-full flex flex-wrap items-center justify-between gap-2 rounded-lg border border-amber-200 bg-amber-50/70 px-3 py-2 text-xs text-amber-900">
                    <span>
                      Produk &quot;{search.trim()}&quot; tidak ditemukan di katalog aktif.
                    </span>
                    <Button
                      type="button"
                      size="sm"
                      variant="secondary"
                      onClick={() =>
                        handleQuickLostSale({
                          productName: search.trim(),
                          reason: LostSaleReason.NOT_AVAILABLE,
                        })
                      }
                    >
                      Catat Penjualan Tertolak
                    </Button>
                  </div>
                )}
                {filteredProducts.map((product) => {
                  const stock = D(product.stockTotalBase);
                  const defaultUnit =
                    product.units.find((u) => u.isDefault) ?? product.units[0];
                  const basePrice = defaultUnit
                    ? resolveSellTierPrice({
                        priceSellType: product.priceSellType,
                        unit: defaultUnit,
                        allUnits: product.units,
                        tiers: product.tiers,
                        qty: "1",
                        membershipCode: selectedCustomer?.membershipCode ?? null,
                      }).priceSellPerPackage
                    : D(0);
                  const activePromo = (lookups.activePromos ?? []).find(
                    (pr) => pr.productId === product.id,
                  );

                  return (
                    <div
                      key={product.id}
                      className={`flex items-center justify-between gap-2 rounded-lg border p-2 text-left transition-all ${
                        stock.lte(0)
                          ? "border-slate-200 bg-slate-50/80"
                          : "border-slate-200/90 bg-white hover:border-primary hover:bg-primary-soft/50"
                      }`}
                    >
                      <button
                        type="button"
                        disabled={stock.lte(0)}
                        onClick={() => addProductToCart(product.id)}
                        className="min-w-0 flex-1 cursor-pointer text-left disabled:cursor-not-allowed disabled:opacity-65"
                      >
                        <div className="flex items-center gap-1.5">
                          <span className="truncate text-xs font-semibold text-slate-900">
                            {product.name}
                          </span>
                        </div>
                        <div className="mt-0.5 flex flex-wrap items-center gap-1">
                          <DrugClassBadge
                            classification={product.drugClassification}
                          />
                          {activePromo && (
                            <Badge tone="emerald">
                              Promo{" "}
                              {activePromo.discountType === DiscountType.PERCENT
                                ? `${formatIndonesianNumber(activePromo.discountValue, 0)}%`
                                : formatRupiah(activePromo.discountValue)}
                            </Badge>
                          )}
                          <span className="text-[10px] tabular-nums text-slate-500">
                            Stok: {formatIndonesianNumber(product.stockTotalBase, 0)}{" "}
                            {defaultUnit?.label ?? "Unit"}
                          </span>
                        </div>
                      </button>

                      <div className="shrink-0 text-right">
                        <p className="text-xs font-bold tabular-nums text-primary">
                          {formatRupiah(basePrice.toFixed(2))}
                        </p>
                        {stock.lte(0) ? (
                          <button
                            type="button"
                            onClick={() =>
                              handleQuickLostSale({
                                productId: product.id,
                                productName: product.name,
                                packagingLabel: defaultUnit?.label ?? null,
                                estimatedUnitPrice: basePrice.toFixed(2),
                                reason: LostSaleReason.OUT_OF_STOCK,
                              })
                            }
                            className="cursor-pointer text-[10px] font-semibold text-amber-700 hover:underline"
                          >
                            Catat Tertolak
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => addProductToCart(product.id)}
                            className="cursor-pointer text-[10px] font-semibold text-heading"
                          >
                            + Tambah
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Paket Bundling Aktif */}
          {(lookups.activeBundles?.length ?? 0) > 0 && (
            <div className="erp-card p-3 space-y-2">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-1.5 text-xs font-bold text-heading">
                  <Package className="h-4 w-4 text-primary" aria-hidden="true" />
                  <span>Paket Bundling Aktif</span>
                </div>
                <Link
                  href="/promo/paket"
                  className="text-[11px] font-semibold text-primary hover:underline"
                >
                  Kelola Paket
                </Link>
              </div>
              <div className="grid gap-2 sm:grid-cols-2">
                {lookups.activeBundles.map((bundle) => (
                  <div
                    key={bundle.id}
                    className="flex items-center justify-between gap-2 rounded-lg border border-slate-200 bg-white p-2 text-xs"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className="font-mono text-[10px] font-bold text-primary">
                          {bundle.code}
                        </span>
                        <span className="truncate font-semibold text-slate-900">
                          {bundle.name}
                        </span>
                      </div>
                      <p className="truncate text-[10px] text-slate-500">
                        {bundle.items
                          .map(
                            (it) =>
                              `${formatIndonesianNumber(it.qty, 0)} ${it.packagingUnitLabel} ${it.productName}`,
                          )
                          .join(" + ")}
                      </p>
                    </div>
                    <div className="shrink-0 text-right">
                      <p className="font-bold tabular-nums text-primary">
                        {formatRupiah(bundle.bundlePrice)}
                      </p>
                      <button
                        type="button"
                        onClick={() => addBundleToCart(bundle.id)}
                        className="cursor-pointer text-[10px] font-semibold text-heading hover:underline"
                      >
                        + Tambah Paket
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Tabel Keranjang Belanja */}
          <div className="erp-card overflow-hidden">
            <div className="flex items-center justify-between border-b border-slate-100 bg-surface-subtle px-4 py-2.5">
              <div className="flex items-center gap-2 text-xs font-bold text-heading">
                <ShoppingCart className="h-4 w-4 text-primary" aria-hidden="true" />
                <span>
                  Daftar Item Kasir ({cart.length + computedBundles.length} baris)
                </span>
              </div>
              {(cart.length > 0 || computedBundles.length > 0) && (
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => {
                    setCart([]);
                    setSelectedBundles([]);
                  }}
                >
                  Kosongkan Keranjang
                </Button>
              )}
            </div>

            {computedBundles.length > 0 && (
              <div className="border-b border-slate-100 bg-emerald-50/40 px-4 py-2.5 space-y-2">
                <p className="flex items-center gap-1.5 text-[11px] font-bold text-emerald-800">
                  <Package className="h-3.5 w-3.5" aria-hidden="true" />
                  Paket Bundling Terpilih
                </p>
                <div className="space-y-1.5">
                  {computedBundles.map((cb) => (
                    <div
                      key={cb.bundleId}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-emerald-200 bg-white px-3 py-2 text-xs"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="font-semibold text-slate-900">
                          {cb.bundle.name}{" "}
                          <span className="font-mono text-[10px] text-primary">
                            ({cb.bundle.code})
                          </span>
                        </div>
                        <div className="text-[10px] text-slate-500">
                          {cb.bundle.items
                            .map(
                              (it) =>
                                `${formatIndonesianNumber(it.qty, 0)} ${it.packagingUnitLabel} ${it.productName}`,
                            )
                            .join(" + ")}
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          aria-label="Kurangi qty paket"
                          onClick={() =>
                            setSelectedBundles((prev) =>
                              prev
                                .map((item) =>
                                  item.bundleId === cb.bundleId
                                    ? { ...item, qty: item.qty - 1 }
                                    : item,
                                )
                                .filter((item) => item.qty > 0),
                            )
                          }
                          className="inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded border border-slate-200 bg-surface-subtle hover:bg-slate-100"
                        >
                          <Minus className="h-3 w-3" />
                        </button>
                        <span className="w-6 text-center font-bold tabular-nums">
                          {cb.qty}
                        </span>
                        <button
                          type="button"
                          aria-label="Tambah qty paket"
                          onClick={() =>
                            setSelectedBundles((prev) =>
                              prev.map((item) =>
                                item.bundleId === cb.bundleId
                                  ? { ...item, qty: item.qty + 1 }
                                  : item,
                              ),
                            )
                          }
                          className="inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded border border-slate-200 bg-surface-subtle hover:bg-slate-100"
                        >
                          <Plus className="h-3 w-3" />
                        </button>
                        <span className="w-24 text-right font-bold tabular-nums text-slate-900">
                          {formatRupiah(cb.subtotal.toFixed(2))}
                        </span>
                        <button
                          type="button"
                          aria-label="Hapus paket"
                          onClick={() =>
                            setSelectedBundles((prev) =>
                              prev.filter((item) => item.bundleId !== cb.bundleId),
                            )
                          }
                          className="cursor-pointer p-1 text-rose-600 hover:text-rose-700"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {computedCart.length === 0 && computedBundles.length === 0 ? (
              <div className="flex min-h-[170px] flex-col items-center justify-center px-4 py-8 text-center">
                <div className="flex h-11 w-11 items-center justify-center rounded-full bg-muted text-heading">
                  <ShoppingCart className="h-5 w-5" aria-hidden="true" />
                </div>
                <p className="mt-2.5 text-sm font-semibold text-slate-800">
                  Keranjang Kasir Masih Kosong
                </p>
                <p className="mt-1 max-w-sm text-xs text-slate-500">
                  Scan barcode, cari obat di kolom atas (<kbd className="rounded border border-slate-200 bg-slate-100 px-1 py-0.5 font-mono text-[10px]">Shift + ↵</kbd>), atau klik produk pada Katalog Cepat.
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="min-w-full divide-y divide-slate-100 text-xs">
                  <thead className="bg-white text-left text-[11px] font-semibold text-slate-500">
                    <tr>
                      <th className="w-8 px-2 py-2.5 text-center">No.</th>
                      <th className="px-2 py-2.5">Produk</th>
                      <th className="px-2 py-2.5 text-center">Kuantitas</th>
                      <th className="px-2 py-2.5">Satuan</th>
                      <th className="px-2 py-2.5 text-right">Harga Jual</th>
                      <th className="px-2 py-2.5 text-right">Diskon/Unit</th>
                      <th className="px-2 py-2.5 text-right">Sub Total</th>
                      <th className="w-8 px-1.5 py-2.5" />
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {computedCart.map((row, idx) => (
                      <tr
                        key={row.line.key}
                        className="align-top transition-colors hover:bg-surface-subtle/70"
                      >
                        <td className="px-2 py-3 text-center font-mono text-slate-400">
                          {idx + 1}
                        </td>
                        <td className="min-w-[140px] px-2 py-2.5">
                          <div className="font-semibold text-slate-900">
                            {row.product.name}
                          </div>
                          <div className="mt-0.5 flex flex-wrap items-center gap-1 text-[10px]">
                            <span className="text-slate-500">
                              Stok:{" "}
                              {formatIndonesianNumber(
                                row.product.stockTotalBase,
                                2,
                              )}{" "}
                              · Potong:{" "}
                              {formatIndonesianNumber(row.baseQty.toFixed(4), 2)}
                            </span>
                            {row.resolved.isWholesaleTier && (
                              <Badge tone="sky">Otomatis (Grosir)</Badge>
                            )}
                            {row.appliedPromo && (
                              <Badge tone="emerald">
                                <Tag className="mr-0.5 h-2.5 w-2.5" aria-hidden="true" />
                                Promo {row.appliedPromo.code}: -{formatRupiah(row.bestPromoDisc.toFixed(2))}/unit
                              </Badge>
                            )}
                            {SIPNAP_SET.has(row.product.drugClassification) && (
                              <Badge tone="purple">SIPNAP</Badge>
                            )}
                          </div>
                        </td>

                        <td className="min-w-[136px] px-2 py-2">
                          <div className="flex items-center justify-center gap-1">
                            <button
                              type="button"
                              aria-label="Kurangi qty"
                              onClick={() =>
                                setCart((prev) =>
                                  prev.map((item, i) => {
                                    if (i !== idx) return item;
                                    const next = D(item.qty).sub(1);
                                    return next.gt(0)
                                      ? { ...item, qty: next.toFixed() }
                                      : item;
                                  }),
                                )
                              }
                              className="inline-flex h-9 w-7 shrink-0 cursor-pointer items-center justify-center rounded-lg border border-slate-200 bg-surface-subtle hover:bg-slate-100"
                            >
                              <Minus className="h-3 w-3" />
                            </button>
                            <div className="w-16 shrink-0">
                              <DecimalInput
                                dp={2}
                                value={row.line.qty}
                                onChange={(val) =>
                                  setCart((prev) =>
                                    prev.map((item, i) =>
                                      i === idx ? { ...item, qty: val } : item,
                                    ),
                                  )
                                }
                              />
                            </div>
                            <button
                              type="button"
                              aria-label="Tambah qty"
                              onClick={() =>
                                setCart((prev) =>
                                  prev.map((item, i) =>
                                    i === idx
                                      ? {
                                          ...item,
                                          qty: D(item.qty).add(1).toFixed(),
                                        }
                                      : item,
                                  ),
                                )
                              }
                              className="inline-flex h-9 w-7 shrink-0 cursor-pointer items-center justify-center rounded-lg border border-slate-200 bg-surface-subtle hover:bg-slate-100"
                            >
                              <Plus className="h-3 w-3" />
                            </button>
                          </div>
                        </td>

                        <td className="min-w-[96px] px-2 py-2">
                          <Select
                            value={row.line.packagingUnitId}
                            onChange={(e) => {
                              const nextUnitId = e.target.value;
                              setCart((prev) =>
                                prev.map((item, i) =>
                                  i === idx
                                    ? { ...item, packagingUnitId: nextUnitId }
                                    : item,
                                ),
                              );
                            }}
                          >
                            {row.product.units.map((u) => (
                              <option key={u.id} value={u.id}>
                                {u.label}
                              </option>
                            ))}
                          </Select>
                        </td>

                        <td className="min-w-[100px] px-2 py-2 text-right tabular-nums">
                          {row.product.priceSellType === PriceSellType.MANUAL ? (
                            <MoneyInput
                              value={
                                row.line.manualPricePerPackage ??
                                row.resolved.priceSellPerPackage.toFixed(2)
                              }
                              onChange={(val) =>
                                setCart((prev) =>
                                  prev.map((item, i) =>
                                    i === idx
                                      ? { ...item, manualPricePerPackage: val }
                                      : item,
                                  ),
                                )
                              }
                            />
                          ) : (
                            <div className="pt-2 font-semibold text-slate-800">
                              {formatRupiah(
                                row.resolved.priceSellPerPackage.toFixed(2),
                              )}
                            </div>
                          )}
                        </td>

                        <td className="min-w-[105px] px-2 py-2">
                          <MoneyInput
                            value={row.line.discountPerPackage}
                            onChange={(val) =>
                              setCart((prev) =>
                                prev.map((item, i) =>
                                  i === idx
                                    ? { ...item, discountPerPackage: val }
                                    : item,
                                ),
                              )
                            }
                          />
                        </td>

                        <td className="whitespace-nowrap px-2 py-3 text-right font-bold tabular-nums text-slate-900">
                          {formatRupiah(row.subtotal.toFixed(2))}
                        </td>

                        <td className="px-1.5 py-2.5 text-right">
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() =>
                              setCart((prev) =>
                                prev.filter((_, i) => i !== idx),
                              )
                            }
                            aria-label="Hapus item"
                          >
                            <Trash2 className="h-3.5 w-3.5 text-rose-600" />
                          </Button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* Drawer Daftar Antrean Tunda (F4) */}
          {showHeldDrawer && (
            <section className="erp-card p-3.5 space-y-2.5">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Clock className="h-4 w-4 text-amber-600" aria-hidden="true" />
                  <h2 className="text-xs font-bold uppercase tracking-wider text-heading">
                    Daftar Antrean Tunda Kasir ({heldCarts.length})
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => setShowHeldDrawer(false)}
                  className="text-xs font-medium text-slate-500 hover:text-slate-800"
                >
                  Tutup
                </button>
              </div>
              {heldCarts.length === 0 ? (
                <p className="rounded-lg bg-surface-subtle px-3 py-3 text-center text-xs text-slate-500">
                  Belum ada antrean tunda. Tekan <b>Tunda (F4)</b> untuk menyimpan transaksi sementara.
                </p>
              ) : (
                <div className="grid max-h-40 gap-2 overflow-y-auto sm:grid-cols-2">
                  {heldCarts.map((h) => (
                    <div
                      key={h.id}
                      className="flex items-center justify-between gap-2 rounded-lg border border-slate-200 bg-surface-subtle/60 p-2.5 text-xs"
                    >
                      <div className="min-w-0">
                        <p className="truncate font-semibold text-slate-900">
                          {h.code} · {h.label}
                        </p>
                        <p className="text-[11px] tabular-nums text-slate-500">
                          {h.itemCount} item · {formatRupiah(h.grandTotalPreview)}
                        </p>
                      </div>
                      <div className="flex shrink-0 items-center gap-1">
                        <Button
                          size="sm"
                          onClick={() => void handleRecallHeld(h)}
                        >
                          Panggil
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => void handleDeleteHeld(h.id)}
                          aria-label="Hapus tunda"
                        >
                          <Trash2 className="h-3.5 w-3.5 text-rose-600" />
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>
          )}

          {/* Drawer Tebus Resep Terbuka (Ctrl + D) */}
          {showRxDrawer && (
            <section className="erp-card p-3.5 space-y-2.5">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Pill className="h-4 w-4 text-primary" aria-hidden="true" />
                  <h2 className="text-xs font-bold uppercase tracking-wider text-heading">
                    Tebus Resep Terbuka ({lookups.openPrescriptions.length})
                  </h2>
                </div>
                <div className="flex items-center gap-3">
                  <Link
                    href="/resep"
                    className="text-xs font-semibold text-primary hover:underline"
                  >
                    Kelola Semua Resep
                  </Link>
                  <button
                    type="button"
                    onClick={() => setShowRxDrawer(false)}
                    className="text-xs font-medium text-slate-500 hover:text-slate-800"
                  >
                    Tutup
                  </button>
                </div>
              </div>

              {lookups.openPrescriptions.length === 0 ? (
                <p className="rounded-lg bg-surface-subtle px-3 py-4 text-center text-xs text-slate-500">
                  Belum ada resep berstatus OPEN.{" "}
                  <Link href="/resep/baru" className="font-semibold text-primary hover:underline">
                    Buat resep baru
                  </Link>{" "}
                  terlebih dahulu.
                </p>
              ) : (
                <div className="grid max-h-44 gap-2 overflow-y-auto sm:grid-cols-2">
                  {lookups.openPrescriptions.map((rx) => {
                    const active = selectedRxIds.includes(rx.id);
                    return (
                      <div
                        key={rx.id}
                        className={`flex items-center justify-between gap-2 rounded-lg border p-2.5 text-xs transition-colors ${
                          active
                            ? "border-primary bg-primary-soft/70"
                            : "border-slate-200 bg-surface-subtle/60"
                        }`}
                      >
                        <div className="min-w-0">
                          <p className="font-mono font-bold text-slate-900">
                            {rx.prescriptionCode} · {rx.customerName}
                          </p>
                          <p className="truncate text-[11px] text-slate-500">
                            dr. {rx.physicianName} · {rx.summaryText}
                          </p>
                        </div>
                        <div className="flex shrink-0 items-center gap-2">
                          <span className="font-bold tabular-nums text-slate-800">
                            {formatRupiah(rx.grandTotal)}
                          </span>
                          <Button
                            variant={active ? "primary" : "secondary"}
                            size="sm"
                            onClick={() => {
                              setSelectedRxIds((prev) =>
                                active
                                  ? prev.filter((id) => id !== rx.id)
                                  : [...prev, rx.id],
                              );
                              if (!active) {
                                if (!customerId) setCustomerId(rx.customerId);
                                if (!physicianId) setPhysicianId(rx.physicianId);
                              }
                            }}
                          >
                            {active ? "Terpilih" : "Pilih"}
                          </Button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>
          )}
        </div>

        {/* Kanan: Panel Ringkasan, Pasien/Dokter & Pembayaran */}
        <div className="space-y-3">
          {errorMsg && (
            <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-800">
              {errorMsg}
            </div>
          )}

          {edWarningMsg && (
            <div className="space-y-2 rounded-xl border border-amber-300 bg-amber-50 p-3 text-xs text-amber-950">
              <div className="flex items-start gap-2">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
                <span>{edWarningMsg}</span>
              </div>
              <Button
                variant="secondary"
                size="sm"
                disabled={submitting}
                onClick={() => submitCheckout(true)}
              >
                Konfirmasi &amp; Tetap Jual Batch ED
              </Button>
            </div>
          )}

          {requiresSipnap && !sipnapReady && (
            <div className="rounded-xl border border-purple-200 bg-purple-50 px-3.5 py-2.5 text-xs text-purple-900">
              <span className="font-bold">Wajib Data SIPNAP:</span> Keranjang memuat produk Narkotika/Psikotropika. Lengkapi Pasien (alamat terisi) dan Dokter (alamat &amp; SIP terisi).
            </div>
          )}

          {/* Ringkasan Biaya & Tombol Aksi Utama (Bayar F2 / Tunda F4 / Reset) */}
          <section className="erp-card p-3.5 space-y-2.5">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-slate-600">Sub-total Item</span>
              <span className="font-bold tabular-nums text-slate-900">
                {formatRupiah(grossSubtotal.toFixed(2))}
              </span>
            </div>

            <div className="grid grid-cols-[120px_1fr] items-center gap-2 text-xs">
              <div className="flex items-center gap-1">
                <span className="font-semibold text-slate-600">Diskon</span>
                <div className="inline-flex overflow-hidden rounded border border-slate-200 text-[10px]">
                  <button
                    type="button"
                    onClick={() => setDiscountType(DiscountType.FIXED)}
                    className={`cursor-pointer px-1.5 py-0.5 font-semibold ${
                      discountType === DiscountType.FIXED
                        ? "bg-primary text-white"
                        : "bg-white text-slate-600"
                    }`}
                  >
                    Rp
                  </button>
                  <button
                    type="button"
                    onClick={() => setDiscountType(DiscountType.PERCENT)}
                    className={`cursor-pointer px-1.5 py-0.5 font-semibold ${
                      discountType === DiscountType.PERCENT
                        ? "bg-primary text-white"
                        : "bg-white text-slate-600"
                    }`}
                  >
                    %
                  </button>
                </div>
              </div>
              {discountType === DiscountType.PERCENT ? (
                <DecimalInput
                  dp={2}
                  value={discountPercentage}
                  onChange={setDiscountPercentage}
                />
              ) : (
                <MoneyInput value={priceDiscount} onChange={setPriceDiscount} />
              )}
            </div>

            <div className="grid grid-cols-[120px_1fr] items-center gap-2 text-xs">
              <span className="font-semibold text-slate-600">Ongkos Kirim</span>
              <MoneyInput value={priceShipping} onChange={setPriceShipping} />
            </div>

            <div className="grid grid-cols-[120px_1fr] items-center gap-2 text-xs">
              <span className="font-semibold text-slate-600">Biaya Servis</span>
              <MoneyInput value={priceService} onChange={setPriceService} />
            </div>

            <div className="grid grid-cols-[120px_1fr] items-center gap-2 text-xs">
              <span className="font-semibold text-slate-600">Biaya Embalase</span>
              <MoneyInput value={priceEmbalase} onChange={setPriceEmbalase} />
            </div>

            <div className="space-y-1.5 border-t border-slate-100 pt-2 text-xs">
              <div className="flex items-center gap-1.5">
                <TicketPercent className="h-3.5 w-3.5 shrink-0 text-primary" aria-hidden="true" />
                <Input
                  value={voucherInput}
                  onChange={(e) => setVoucherInput(e.target.value.toUpperCase())}
                  placeholder="Kode voucher (opsional)"
                  className="h-8 text-xs"
                />
                <Button
                  type="button"
                  size="sm"
                  variant="secondary"
                  disabled={validatingVoucher || !voucherInput.trim()}
                  onClick={() => void handleApplyVoucher()}
                >
                  {validatingVoucher ? "..." : "Pakai"}
                </Button>
                {appliedVoucher && (
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    aria-label="Hapus voucher"
                    onClick={() => {
                      setAppliedVoucher(null);
                      setVoucherInput("");
                      setVoucherError(null);
                    }}
                    className="h-8 px-1.5 text-rose-600"
                  >
                    <X className="h-3.5 w-3.5" />
                  </Button>
                )}
              </div>
              {voucherError && (
                <p className="text-[11px] font-medium text-rose-600">
                  {voucherError}
                </p>
              )}
              {appliedVoucher && (
                <div className="flex items-center justify-between rounded bg-emerald-50 px-2 py-1 text-[11px] font-semibold text-emerald-800">
                  <span>
                    Voucher {appliedVoucher.code} ({appliedVoucher.name})
                  </span>
                  <span className="tabular-nums">
                    -{formatRupiah(effectiveVoucherDiscount.toFixed(2))}
                  </span>
                </div>
              )}
            </div>

            <div className="grid grid-cols-3 gap-2 pt-1">
              <Button
                className="col-span-3 h-10 text-xs font-bold sm:col-span-1"
                disabled={!canCheckout}
                onClick={() => submitCheckout(false)}
              >
                {submitting ? "Proses..." : "Bayar (F2)"}
              </Button>
              <Button
                type="button"
                variant="secondary"
                className="h-10 text-xs font-bold"
                disabled={
                  holding ||
                  submitting ||
                  (cart.length === 0 &&
                    selectedBundles.length === 0 &&
                    selectedRxIds.length === 0)
                }
                onClick={() => void handleHoldCart()}
              >
                <PauseCircle className="h-3.5 w-3.5" />
                Tunda (F4)
              </Button>
              <Button
                variant="cobalt"
                className="h-10 text-xs font-bold"
                onClick={resetDraft}
                disabled={submitting}
              >
                Reset
              </Button>
            </div>
          </section>

          {/* Pelanggan [F7] & Dokter [F6] */}
          <section className="erp-card p-3.5 space-y-2.5">
            <Field label="Pelanggan [F7]">
              <div className="flex items-center gap-2">
                <UserRound className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
                <Select
                  ref={customerSelectRef}
                  value={customerId}
                  onChange={(e) => setCustomerId(e.target.value)}
                >
                  <option value="">Umum (Walk-in)</option>
                  {lookups.customers.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name} ({c.medicalRecordCode})
                    </option>
                  ))}
                </Select>
              </div>
            </Field>

            <Field label="Dokter [F6]">
              <div className="flex items-center gap-2">
                <Stethoscope className="h-4 w-4 shrink-0 text-heading" aria-hidden="true" />
                <Select
                  ref={physicianSelectRef}
                  value={physicianId}
                  onChange={(e) => setPhysicianId(e.target.value)}
                >
                  <option value="">Tanpa Dokter</option>
                  {lookups.physicians.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.name} (SIP: {d.sip})
                    </option>
                  ))}
                </Select>
              </div>
            </Field>

            <Field label="Catatan Struk">
              <div className="flex items-center gap-2">
                <FileText className="h-4 w-4 shrink-0 text-slate-400" aria-hidden="true" />
                <Input
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Catatan opsional pasien / resep..."
                />
              </div>
            </Field>
          </section>

          {/* Multi-Channel Pembayaran */}
          <section className="erp-card p-3.5 space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-slate-700">
                Pembayaran Tunai
              </span>
              <div className="flex gap-1">
                <button
                  type="button"
                  onClick={() => setPayCash(grandTotal.toFixed(2))}
                  className="cursor-pointer rounded-md border border-primary/30 bg-primary-soft px-2 py-0.5 text-[11px] font-semibold text-primary hover:bg-emerald-100"
                >
                  Uang Pas
                </button>
                <button
                  type="button"
                  onClick={() => setPayCash("50000.00")}
                  className="cursor-pointer rounded-md border border-slate-200 bg-surface-subtle px-2 py-0.5 text-[11px] font-medium text-slate-700 hover:bg-slate-100"
                >
                  50rb
                </button>
                <button
                  type="button"
                  onClick={() => setPayCash("100000.00")}
                  className="cursor-pointer rounded-md border border-slate-200 bg-surface-subtle px-2 py-0.5 text-[11px] font-medium text-slate-700 hover:bg-slate-100"
                >
                  100rb
                </button>
              </div>
            </div>
            <MoneyInput value={payCash} onChange={setPayCash} />

            <div className="grid gap-2 sm:grid-cols-2">
              <Field label="QRIS">
                <MoneyInput value={payQris} onChange={setPayQris} />
              </Field>
              <Field label="Transfer Bank">
                <MoneyInput value={payTransfer} onChange={setPayTransfer} />
              </Field>
              <Field label="EDC / Debit">
                <MoneyInput value={payEdc} onChange={setPayEdc} />
              </Field>
              <Field label="Kredit (Piutang)">
                <MoneyInput value={payCredit} onChange={setPayCredit} />
              </Field>
            </div>
            {D(payQris || "0").gt(0) && (
              <Field label="Nomor Referensi / Approval QRIS (Opsional)">
                <Input
                  value={qrisRef}
                  onChange={(e) => setQrisRef(e.target.value)}
                  placeholder="Mis. QRIS-RRN / ID transaksi merchant"
                />
              </Field>
            )}

            <div className="space-y-1 border-t border-slate-100 pt-2 text-xs">
              <div className="flex justify-between text-slate-600">
                <span>Total Dibayar</span>
                <span className="font-semibold tabular-nums text-slate-900">
                  {formatRupiah(totalPayment.toFixed(2))}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="font-bold text-slate-700">
                  {balanceDiff.lt(0) ? "Kurang Bayar" : "Kembalian"}
                </span>
                <span
                  className={`text-sm font-extrabold tabular-nums ${
                    balanceDiff.lt(0) ? "text-rose-600" : "text-primary"
                  }`}
                >
                  {formatRupiah(balanceDiff.abs().toFixed(2))}
                </span>
              </div>
            </div>
          </section>
        </div>
      </div>

      {/* Bottom POS Utility Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-chrome-border bg-chrome px-4 py-2 text-xs text-chrome-ink shadow-xs">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setShowRxDrawer((v) => !v)}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-primary px-3 py-1.5 text-xs font-bold text-white shadow-xs transition-colors hover:bg-primary-hover"
          >
            <Pill className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Tebus Resep ({lookups.openPrescriptions.length})</span>
            <kbd className="rounded bg-white/90 px-1.5 py-0.5 font-mono text-[10px] text-heading">
              Ctrl + D
            </kbd>
          </button>

          <button
            type="button"
            onClick={() => setShowHeldDrawer((v) => !v)}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-chrome-border bg-white/90 px-2.5 py-1.5 text-xs font-semibold text-chrome-ink hover:bg-white"
          >
            <Clock className="h-3.5 w-3.5 text-amber-600" aria-hidden="true" />
            <span>Tunda ({heldCarts.length})</span>
            <kbd className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[10px] text-slate-700">
              F4
            </kbd>
          </button>

          <Link
            href="/resep/baru"
            className="rounded-lg border border-chrome-border bg-white/80 px-2.5 py-1.5 text-xs font-semibold text-chrome-ink hover:bg-white"
          >
            + Resep Baru
          </Link>

          <span className="hidden rounded-md bg-amber-300/90 px-2 py-0.5 text-[11px] font-bold text-slate-950 sm:inline-block">
            FEFO Otomatis
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-3 text-[11px] text-chrome-muted">
          <span className="hidden lg:inline">
            Shortcut: <b>F3 / Ctrl+K</b> Cari · <b>F10</b> Tunai Pas · <b>F4 / F9</b> Tunda · <b>F2 / F8</b> Bayar
          </span>
          <button
            type="button"
            onClick={() => setShowShortcutHelp(true)}
            className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-chrome-border bg-white px-2.5 py-1 font-semibold text-chrome-ink hover:bg-slate-50"
          >
            <Keyboard className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
            <span>Shortcut (F1)</span>
          </button>
          <span className="inline-flex items-center gap-1.5 rounded-lg border border-chrome-border bg-white px-2.5 py-1 font-semibold text-chrome-ink">
            <Warehouse className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
            {lookups.warehouse.name}
          </span>
        </div>
      </div>

      {showShortcutHelp && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="pos-shortcut-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
        >
          <div className="erp-card w-full max-w-md space-y-4 p-5 shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2">
                <Keyboard className="h-4 w-4 text-primary" aria-hidden="true" />
                <h2 id="pos-shortcut-title" className="text-sm font-bold text-heading">
                  Panduan Shortcut Keyboard POS
                </h2>
              </div>
              <button
                type="button"
                aria-label="Tutup panduan shortcut"
                onClick={() => setShowShortcutHelp(false)}
                className="rounded-md p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <div className="divide-y divide-slate-100 text-xs">
              {[
                { key: "F3 / Ctrl+K / Shift+↵", desc: "Fokus & blok kolom pencarian / scan barcode" },
                { key: "F2 / F8", desc: "Proses Bayar & cetak struk checkout" },
                { key: "F10", desc: "Isi nominal Tunai pas sesuai Grand Total" },
                { key: "F4 / F9", desc: "Tunda transaksi aktif ke antrean" },
                { key: "F7 / F6", desc: "Fokus pilihan Pasien / Dokter" },
                { key: "Ctrl + D", desc: "Buka / tutup panel Tebus Resep" },
                { key: "F1", desc: "Buka / tutup panduan shortcut ini" },
                { key: "Esc", desc: "Tutup modal/drawer atau bersihkan kolom cari" },
              ].map((item) => (
                <div
                  key={item.key}
                  className="flex items-center justify-between gap-3 py-2"
                >
                  <span className="text-slate-600">{item.desc}</span>
                  <kbd className="shrink-0 rounded border border-slate-200 bg-surface-subtle px-2 py-0.5 font-mono text-[11px] font-semibold text-slate-800">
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
