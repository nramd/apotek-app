import type {
  CashAccountType,
  CashTransactionCategory,
  CashTransactionType,
  PaymentChannelId,
  PaymentMethod,
} from "@prisma/client";

export type CashAccountDto = {
  id: string;
  code: string;
  name: string;
  accountType: CashAccountType;
  bankName: string | null;
  accountNumber: string | null;
  accountHolder: string | null;
  openingBalance: string;
  currentBalance: string;
  isDefault: boolean;
  isActive: boolean;
  notes: string | null;
};

export type PaymentMethodConfigDto = {
  id: string;
  channelId: PaymentChannelId;
  label: string;
  cashAccountId: string | null;
  cashAccountName: string | null;
  mdrPercent: string;
  isActive: boolean;
  notes: string | null;
};

export type CashTransactionDto = {
  id: string;
  code: string;
  cashAccountId: string;
  cashAccountCode: string;
  cashAccountName: string;
  transactionType: CashTransactionType;
  category: CashTransactionCategory;
  amount: string;
  mdrFee: string;
  netAmount: string;
  balanceAfter: string;
  transactionDate: string;
  description: string;
  expenseCategory: string | null;
  referenceCode: string | null;
  transferGroupId: string | null;
  createdAt: string;
};

export type CashbookSummaryDto = {
  totalIn: string;
  totalOut: string;
  netFlow: string;
  totalOperatingExpense: string;
  totalMdrFee: string;
};

export type DebtSettlementStatus = "UNPAID" | "PARTIAL" | "PAID" | "OVERDUE";

export type PayablePaymentDto = {
  id: string;
  code: string;
  purchaseInvoiceId: string;
  invoiceCode: string;
  supplierId: string;
  supplierName: string;
  cashAccountId: string;
  cashAccountName: string;
  paymentDate: string;
  amount: string;
  paymentMethod: PaymentMethod;
  referenceNo: string | null;
  notes: string | null;
};

export type PayableInvoiceDto = {
  id: string;
  invoiceCode: string;
  supplierId: string;
  supplierName: string;
  invoiceDate: string;
  paymentDueDate: string;
  originalAmount: string;
  creditReturnAmount: string;
  paidAmount: string;
  remainingAmount: string;
  status: DebtSettlementStatus;
  payments: PayablePaymentDto[];
};

export type ReceivablePaymentDto = {
  id: string;
  code: string;
  saleInvoiceId: string;
  sysInvoiceCode: string;
  customerId: string;
  customerName: string;
  cashAccountId: string;
  cashAccountName: string;
  paymentDate: string;
  amount: string;
  channelId: PaymentChannelId;
  referenceNo: string | null;
  notes: string | null;
};

export type ReceivableInvoiceDto = {
  id: string;
  sysInvoiceCode: string;
  extInvoiceCode: string | null;
  customerId: string;
  customerName: string;
  customerPhone: string | null;
  saleDate: string;
  dueDate: string;
  creditOriginal: string;
  creditReturnAmount: string;
  paidAmount: string;
  remainingAmount: string;
  status: DebtSettlementStatus;
  payments: ReceivablePaymentDto[];
};

export type ReceivableTtpDto = {
  saleInvoiceId: string;
  sysInvoiceCode: string;
  extInvoiceCode: string | null;
  saleDate: string;
  dueDate: string;
  customerName: string;
  customerAddress: string | null;
  customerPhone: string | null;
  grandTotal: string;
  creditOriginal: string;
  creditReturnAmount: string;
  paidAmount: string;
  remainingAmount: string;
  status: DebtSettlementStatus;
  payments: ReceivablePaymentDto[];
};
