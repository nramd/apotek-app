import "server-only";
import {
  CashAccountType,
  CashTransactionCategory,
  CashTransactionType,
  LedgerReferenceType,
  PaymentChannelId,
  Prisma,
} from "@prisma/client";
import type { ApotekContext } from "@/lib/apotek-context";
import { AppError } from "@/lib/api/errors";
import { D, roundMoney } from "@/lib/decimal";
import { prisma } from "@/lib/prisma";
import type {
  CashAccountCreateInput,
  CashAccountUpdateInput,
  PaymentMethodConfigsUpdateInput,
} from "@/lib/validation/finance";
import { recordCashMovement } from "@/server/finance/cashbook";
import type {
  CashAccountDto,
  PaymentMethodConfigDto,
} from "@/server/finance/dto";

const DEFAULT_ACCOUNTS: {
  code: string;
  name: string;
  accountType: CashAccountType;
  isDefault: boolean;
}[] = [
  {
    code: "KAS-UTAMA",
    name: "Kas Tunai Utama",
    accountType: CashAccountType.CASH,
    isDefault: true,
  },
  {
    code: "BANK-OPS",
    name: "Bank Operasional",
    accountType: CashAccountType.BANK,
    isDefault: false,
  },
  {
    code: "EWALLET-QRIS",
    name: "Dompet QRIS / EDC",
    accountType: CashAccountType.EWALLET,
    isDefault: false,
  },
];

/**
 * Memastikan akun kas & konfigurasi metode pembayaran default selalu tersedia secara idempoten.
 */
export async function ensureDefaultFinanceSetup(
  tx: Prisma.TransactionClient,
  apotekId: string,
) {
  let existingAccounts = await tx.cashAccount.findMany({
    where: { apotekId },
    orderBy: [{ isDefault: "desc" }, { createdAt: "asc" }],
  });

  if (existingAccounts.length === 0) {
    for (const def of DEFAULT_ACCOUNTS) {
      await tx.cashAccount.upsert({
        where: { apotekId_code: { apotekId, code: def.code } },
        update: {},
        create: {
          apotekId,
          code: def.code,
          name: def.name,
          accountType: def.accountType,
          isDefault: def.isDefault,
        },
      });
    }
    existingAccounts = await tx.cashAccount.findMany({
      where: { apotekId },
      orderBy: [{ isDefault: "desc" }, { createdAt: "asc" }],
    });
  }

  const byCode = new Map(existingAccounts.map((a) => [a.code, a]));
  const kasDefault =
    existingAccounts.find((a) => a.isDefault) ?? existingAccounts[0] ?? null;
  const bankAcc = byCode.get("BANK-OPS") ?? kasDefault;
  const ewalletAcc = byCode.get("EWALLET-QRIS") ?? bankAcc ?? kasDefault;

  const existingConfigs = await tx.paymentMethodConfig.findMany({
    where: { apotekId },
  });
  const configByChannel = new Set(existingConfigs.map((c) => c.channelId));

  const defaults: {
    channelId: PaymentChannelId;
    label: string;
    cashAccountId: string | null;
    mdrPercent: string;
  }[] = [
    {
      channelId: PaymentChannelId.PETTYCASH,
      label: "Uang Tunai",
      cashAccountId: kasDefault?.id ?? null,
      mdrPercent: "0",
    },
    {
      channelId: PaymentChannelId.QRIS,
      label: "QRIS",
      cashAccountId: ewalletAcc?.id ?? null,
      mdrPercent: "0.70",
    },
    {
      channelId: PaymentChannelId.BANK_TRANSFER,
      label: "Transfer Bank",
      cashAccountId: bankAcc?.id ?? null,
      mdrPercent: "0",
    },
    {
      channelId: PaymentChannelId.EDC,
      label: "Kartu Debit / EDC",
      cashAccountId: bankAcc?.id ?? null,
      mdrPercent: "0.15",
    },
    {
      channelId: PaymentChannelId.CREDIT,
      label: "Kredit (Piutang)",
      cashAccountId: null,
      mdrPercent: "0",
    },
  ];

  for (const cfg of defaults) {
    if (!configByChannel.has(cfg.channelId)) {
      await tx.paymentMethodConfig.upsert({
        where: { apotekId_channelId: { apotekId, channelId: cfg.channelId } },
        update: {},
        create: {
          apotekId,
          channelId: cfg.channelId,
          label: cfg.label,
          cashAccountId: cfg.cashAccountId,
          mdrPercent: D(cfg.mdrPercent),
          isActive: true,
        },
      });
    }
  }
}

export async function resolveCashAccountForChannel(
  tx: Prisma.TransactionClient,
  apotekId: string,
  channelId: PaymentChannelId,
): Promise<{ cashAccountId: string; mdrPercent: Prisma.Decimal } | null> {
  if (channelId === PaymentChannelId.CREDIT) return null;

  await ensureDefaultFinanceSetup(tx, apotekId);

  const cfg = await tx.paymentMethodConfig.findUnique({
    where: { apotekId_channelId: { apotekId, channelId } },
    include: { cashAccount: { select: { id: true, isActive: true } } },
  });

  if (cfg?.cashAccount && cfg.cashAccount.isActive) {
    return {
      cashAccountId: cfg.cashAccount.id,
      mdrPercent: cfg.mdrPercent,
    };
  }

  const fallback = await tx.cashAccount.findFirst({
    where: { apotekId, isActive: true },
    orderBy: [{ isDefault: "desc" }, { createdAt: "asc" }],
    select: { id: true },
  });
  if (!fallback) return null;

  return {
    cashAccountId: fallback.id,
    mdrPercent: cfg?.mdrPercent ?? D(0),
  };
}

function mapCashAccount(row: {
  id: string;
  code: string;
  name: string;
  accountType: CashAccountType;
  bankName: string | null;
  accountNumber: string | null;
  accountHolder: string | null;
  openingBalance: Prisma.Decimal;
  currentBalance: Prisma.Decimal;
  isDefault: boolean;
  isActive: boolean;
  notes: string | null;
}): CashAccountDto {
  return {
    id: row.id,
    code: row.code,
    name: row.name,
    accountType: row.accountType,
    bankName: row.bankName,
    accountNumber: row.accountNumber,
    accountHolder: row.accountHolder,
    openingBalance: row.openingBalance.toFixed(2),
    currentBalance: row.currentBalance.toFixed(2),
    isDefault: row.isDefault,
    isActive: row.isActive,
    notes: row.notes,
  };
}

export async function listCashAccounts(
  ctx: ApotekContext,
): Promise<CashAccountDto[]> {
  await prisma.$transaction((tx) => ensureDefaultFinanceSetup(tx, ctx.apotek.id));
  const rows = await prisma.cashAccount.findMany({
    where: { apotekId: ctx.apotek.id },
    orderBy: [{ isDefault: "desc" }, { accountType: "asc" }, { name: "asc" }],
  });
  return rows.map(mapCashAccount);
}

export async function createCashAccount(
  ctx: ApotekContext,
  input: CashAccountCreateInput,
): Promise<CashAccountDto> {
  const opening = roundMoney(D(input.openingBalance));

  const createdId = await prisma.$transaction(async (tx) => {
    await ensureDefaultFinanceSetup(tx, ctx.apotek.id);

    const dup = await tx.cashAccount.findUnique({
      where: { apotekId_code: { apotekId: ctx.apotek.id, code: input.code } },
      select: { id: true },
    });
    if (dup) {
      throw new AppError(
        409,
        "DUPLICATE_CODE",
        `Kode akun kas "${input.code}" sudah digunakan.`,
      );
    }

    if (input.isDefault) {
      await tx.cashAccount.updateMany({
        where: { apotekId: ctx.apotek.id, isDefault: true },
        data: { isDefault: false },
      });
    }

    const created = await tx.cashAccount.create({
      data: {
        apotekId: ctx.apotek.id,
        code: input.code,
        name: input.name,
        accountType: input.accountType,
        bankName: input.bankName ?? null,
        accountNumber: input.accountNumber ?? null,
        accountHolder: input.accountHolder ?? null,
        openingBalance: opening,
        currentBalance: D(0),
        isDefault: input.isDefault,
        isActive: true,
        notes: input.notes ?? null,
      },
      select: { id: true },
    });

    if (opening.gt(0)) {
      const now = new Date();
      const moved = await recordCashMovement(tx, {
        apotekId: ctx.apotek.id,
        cashAccountId: created.id,
        transactionType: CashTransactionType.IN,
        category: CashTransactionCategory.OPENING_BALANCE,
        amount: opening,
        transactionDate: now,
        description: `Saldo awal akun kas ${input.name} (${input.code})`,
        createdByUserId: ctx.userId,
      });

      await tx.ledgerEntry.createMany({
        data: [
          {
            apotekId: ctx.apotek.id,
            referenceType: LedgerReferenceType.CASH_TRANSACTION,
            accountPath: `asset/cash_account/${created.id}`,
            debit: opening,
            credit: D(0),
            notes: `${moved.code}: Saldo awal ${input.name}`,
            userCreatedAt: now,
          },
          {
            apotekId: ctx.apotek.id,
            referenceType: LedgerReferenceType.CASH_TRANSACTION,
            accountPath: "equity/opening_balance",
            debit: D(0),
            credit: opening,
            notes: `${moved.code}: Modal saldo awal ${input.name}`,
            userCreatedAt: now,
          },
        ],
      });
    }

    return created.id;
  });

  const row = await prisma.cashAccount.findUniqueOrThrow({
    where: { id: createdId },
  });
  return mapCashAccount(row);
}

export async function updateCashAccount(
  ctx: ApotekContext,
  id: string,
  input: CashAccountUpdateInput,
): Promise<CashAccountDto> {
  await prisma.$transaction(async (tx) => {
    const existing = await tx.cashAccount.findFirst({
      where: { id, apotekId: ctx.apotek.id },
      select: { id: true },
    });
    if (!existing) {
      throw new AppError(404, "CASH_ACCOUNT_NOT_FOUND", "Akun kas tidak ditemukan.");
    }

    if (input.isDefault) {
      await tx.cashAccount.updateMany({
        where: { apotekId: ctx.apotek.id, isDefault: true, id: { not: id } },
        data: { isDefault: false },
      });
    }

    await tx.cashAccount.update({
      where: { id },
      data: {
        name: input.name,
        accountType: input.accountType,
        bankName: input.bankName ?? null,
        accountNumber: input.accountNumber ?? null,
        accountHolder: input.accountHolder ?? null,
        isDefault: input.isDefault,
        isActive: input.isActive,
        notes: input.notes ?? null,
      },
    });
  });

  const updated = await prisma.cashAccount.findUniqueOrThrow({ where: { id } });
  return mapCashAccount(updated);
}

export async function listPaymentMethodConfigs(
  ctx: ApotekContext,
): Promise<PaymentMethodConfigDto[]> {
  await prisma.$transaction((tx) => ensureDefaultFinanceSetup(tx, ctx.apotek.id));
  const rows = await prisma.paymentMethodConfig.findMany({
    where: { apotekId: ctx.apotek.id },
    orderBy: { channelId: "asc" },
    include: { cashAccount: { select: { name: true } } },
  });

  return rows.map((r) => ({
    id: r.id,
    channelId: r.channelId,
    label: r.label,
    cashAccountId: r.cashAccountId,
    cashAccountName: r.cashAccount?.name ?? null,
    mdrPercent: r.mdrPercent.toFixed(2),
    isActive: r.isActive,
    notes: r.notes,
  }));
}

export async function updatePaymentMethodConfigs(
  ctx: ApotekContext,
  input: PaymentMethodConfigsUpdateInput,
): Promise<PaymentMethodConfigDto[]> {
  await prisma.$transaction(async (tx) => {
    await ensureDefaultFinanceSetup(tx, ctx.apotek.id);

    const accountIds = [
      ...new Set(
        input.items
          .map((i) => i.cashAccountId)
          .filter((id): id is string => Boolean(id)),
      ),
    ];
    if (accountIds.length > 0) {
      const validAccounts = await tx.cashAccount.findMany({
        where: { apotekId: ctx.apotek.id, id: { in: accountIds } },
        select: { id: true },
      });
      if (validAccounts.length !== accountIds.length) {
        throw new AppError(
          400,
          "INVALID_CASH_ACCOUNT",
          "Akun kas yang dipilih pada konfigurasi metode pembayaran tidak valid.",
        );
      }
    }

    for (const item of input.items) {
      await tx.paymentMethodConfig.upsert({
        where: {
          apotekId_channelId: {
            apotekId: ctx.apotek.id,
            channelId: item.channelId,
          },
        },
        update: {
          label: item.label,
          cashAccountId: item.cashAccountId ?? null,
          mdrPercent: D(item.mdrPercent),
          isActive: item.isActive,
          notes: item.notes ?? null,
        },
        create: {
          apotekId: ctx.apotek.id,
          channelId: item.channelId,
          label: item.label,
          cashAccountId: item.cashAccountId ?? null,
          mdrPercent: D(item.mdrPercent),
          isActive: item.isActive,
          notes: item.notes ?? null,
        },
      });
    }
  });

  return listPaymentMethodConfigs(ctx);
}
