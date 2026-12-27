export const planRules = {
  free: { name: 'Free', finance: true, priceLabel: '$0', billingPeriod: 'forever', manualExpensesLimit: null, activeSubscriptionsLimit: 5, aiReceiptScansPerMonthLimit: 5, budgetsAndAnalyticsEnabled: true, multiCurrencyEnabled: true, desktopRenewalRemindersEnabled: true, cloudEdgeSyncEnabled: false, multiDeviceSyncEnabled: false, canExportReportsCsvPdf: false, prioritySupport: false, earlyAccessFinance: false, maxExpenses: Infinity, maxSubscriptions: 5, maxAiScans: 5, allowAiScan: true, allowExport: false },
  starter: { name: 'Finance Starter', finance: true, priceLabel: '$4.99', billingPeriod: 'month', manualExpensesLimit: null, activeSubscriptionsLimit: null, aiReceiptScansPerMonthLimit: 30, budgetsAndAnalyticsEnabled: true, multiCurrencyEnabled: true, desktopRenewalRemindersEnabled: true, cloudEdgeSyncEnabled: true, multiDeviceSyncEnabled: false, canExportReportsCsvPdf: false, prioritySupport: false, earlyAccessFinance: false, maxExpenses: Infinity, maxSubscriptions: Infinity, maxAiScans: 30, allowAiScan: true, allowExport: false },
  pro: { name: 'Finance Pro', finance: true, priceLabel: '$9.99', billingPeriod: 'month', manualExpensesLimit: null, activeSubscriptionsLimit: null, aiReceiptScansPerMonthLimit: null, budgetsAndAnalyticsEnabled: true, multiCurrencyEnabled: true, desktopRenewalRemindersEnabled: true, cloudEdgeSyncEnabled: true, multiDeviceSyncEnabled: true, canExportReportsCsvPdf: true, prioritySupport: true, earlyAccessFinance: true, maxExpenses: Infinity, maxSubscriptions: Infinity, maxAiScans: Infinity, allowAiScan: true, allowExport: true },
} as const

export type Plan = keyof typeof planRules
export type PlanLimits = (typeof planRules)[Plan]

const planAliases: Record<string, Plan> = {
  free: 'free', trial: 'free', starter: 'starter', finance_starter: 'starter',
  pro: 'pro', finance_pro: 'pro', plus: 'pro', max: 'pro', finance_plus: 'pro', finance_max: 'pro',
}

export function normalizePlan(value: string | null | undefined): Plan {
  return value ? planAliases[value.toLowerCase()] || 'free' : 'free'
}
