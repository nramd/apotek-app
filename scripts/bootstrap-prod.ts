export {};
import "dotenv/config";
import {
  ApotekRole,
  CashAccountType,
  PaymentChannelId,
  Prisma,
  PrismaClient,
  SubscriptionPlan,
  SubscriptionStatus,
} from "@prisma/client";
import { hashPassword } from "../src/lib/auth/password";

const prisma = new PrismaClient();

async function main() {
  const email = process.env.BOOTSTRAP_OWNER_EMAIL?.trim().toLowerCase();
  const password = process.env.BOOTSTRAP_OWNER_PASSWORD;
  const apotekCode = (process.env.BOOTSTRAP_APOTEK_CODE?.trim() || "APT-001").toUpperCase();
  const apotekName = process.env.BOOTSTRAP_APOTEK_NAME?.trim() || "Apotek Utama";
  const ownerName = process.env.BOOTSTRAP_OWNER_NAME?.trim() || "Pemilik Apotek";

  if (!email || !email.includes("@")) {
    throw new Error(
      "Env BOOTSTRAP_OWNER_EMAIL wajib diisi dengan email yang valid.",
    );
  }
  if (!password || password.length < 8) {
    throw new Error(
      "Env BOOTSTRAP_OWNER_PASSWORD wajib diisi minimal 8 karakter.",
    );
  }

  console.log(`[bootstrap-prod] Menyiapkan tenant ${apotekCode} (${apotekName}) untuk ${email}...`);

  await prisma.$transaction(async (tx) => {
    const apotek = await tx.apotek.upsert({
      where: { code: apotekCode },
      update: {},
      create: {
        code: apotekCode,
        name: apotekName,
        timezone: "+07:00",
        planCode: SubscriptionPlan.FREE_INTERNAL,
        subscriptionStatus: SubscriptionStatus.ACTIVE,
        maxUsers: 10,
      },
    });

    await tx.apotekProfile.upsert({
      where: { apotekId: apotek.id },
      update: {},
      create: {
        apotekId: apotek.id,
        email,
        ownerName,
      },
    });

    const existingWh = await tx.warehouse.findFirst({
      where: { apotekId: apotek.id, isDefault: true },
    });
    if (!existingWh) {
      await tx.warehouse.create({
        data: {
          apotekId: apotek.id,
          code: "WH-UTAMA",
          name: "Gudang Utama",
          isDefault: true,
          isActive: true,
        },
      });
    }

    await tx.unitCatalog.createMany({
      data: [
        { apotekId: apotek.id, code: "STRIP", label: "Strip" },
        { apotekId: apotek.id, code: "BOX", label: "Box" },
        { apotekId: apotek.id, code: "BOTOL", label: "Botol" },
        { apotekId: apotek.id, code: "TUBE", label: "Tube" },
        { apotekId: apotek.id, code: "PCS", label: "Pcs" },
        { apotekId: apotek.id, code: "TABLET", label: "Tablet" },
        { apotekId: apotek.id, code: "KAPSUL", label: "Kapsul" },
      ],
      skipDuplicates: true,
    });

    await tx.tax.createMany({
      data: [
        {
          apotekId: apotek.id,
          code: "PPN11",
          label: "PPN 11%",
          percentage: new Prisma.Decimal("11.00"),
          isActive: true,
        },
        {
          apotekId: apotek.id,
          code: "NONPPN",
          label: "Tanpa Pajak 0%",
          percentage: new Prisma.Decimal("0.00"),
          isActive: true,
        },
      ],
      skipDuplicates: true,
    });

    await tx.category.createMany({
      data: [
        { apotekId: apotek.id, name: "Obat Bebas" },
        { apotekId: apotek.id, name: "Obat Keras" },
        { apotekId: apotek.id, name: "Vitamin & Suplemen" },
        { apotekId: apotek.id, name: "Alat Kesehatan" },
      ],
      skipDuplicates: true,
    });

    const defaultAccounts = [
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

    for (const acc of defaultAccounts) {
      await tx.cashAccount.upsert({
        where: { apotekId_code: { apotekId: apotek.id, code: acc.code } },
        update: {},
        create: {
          apotekId: apotek.id,
          code: acc.code,
          name: acc.name,
          accountType: acc.accountType,
          isDefault: acc.isDefault,
        },
      });
    }

    const accounts = await tx.cashAccount.findMany({
      where: { apotekId: apotek.id },
    });
    const accByCode = new Map(accounts.map((a) => [a.code, a]));
    const kasAcc = accByCode.get("KAS-UTAMA") ?? accounts[0] ?? null;
    const bankAcc = accByCode.get("BANK-OPS") ?? kasAcc;
    const qrisAcc = accByCode.get("EWALLET-QRIS") ?? bankAcc ?? kasAcc;

    const pmDefaults: Array<{
      channelId: PaymentChannelId;
      label: string;
      cashAccountId: string | null;
      mdrPercent: string;
    }> = [
      {
        channelId: PaymentChannelId.PETTYCASH,
        label: "Uang Tunai",
        cashAccountId: kasAcc?.id ?? null,
        mdrPercent: "0",
      },
      {
        channelId: PaymentChannelId.QRIS,
        label: "QRIS",
        cashAccountId: qrisAcc?.id ?? null,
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

    for (const pm of pmDefaults) {
      await tx.paymentMethodConfig.upsert({
        where: {
          apotekId_channelId: {
            apotekId: apotek.id,
            channelId: pm.channelId,
          },
        },
        update: {},
        create: {
          apotekId: apotek.id,
          channelId: pm.channelId,
          label: pm.label,
          cashAccountId: pm.cashAccountId,
          mdrPercent: new Prisma.Decimal(pm.mdrPercent),
          isActive: true,
        },
      });
    }

    const existingUser = await tx.user.findUnique({ where: { email } });
    const user =
      existingUser ??
      (await tx.user.create({
        data: {
          email,
          fullName: ownerName,
          passwordHash: hashPassword(password),
          isPlatformAdmin: true,
          isActive: true,
        },
      }));

    await tx.apotekMembership.upsert({
      where: {
        userId_apotekId: {
          userId: user.id,
          apotekId: apotek.id,
        },
      },
      update: { isActive: true, role: ApotekRole.OWNER },
      create: {
        userId: user.id,
        apotekId: apotek.id,
        role: ApotekRole.OWNER,
        isActive: true,
      },
    });
  });

  console.log(`[bootstrap-prod] Selesai. Silakan login menggunakan ${email} (tanpa data dummy).`);
}

main()
  .catch((err) => {
    console.error("[bootstrap-prod] ERROR:", err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
