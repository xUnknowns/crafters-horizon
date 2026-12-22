export const planRules = {
  free: {
    name: 'Free Trial',
    finance: true,
    priceLabel: '$0',
    billingPeriod: 'no charge',
    maxExpenses: 15,
    maxSubscriptions: 2,
    allowAiScan: false,
    allowExport: false,
  },
  finance_weekly: {
    name: 'Finance Weekly',
    finance: true,
    priceLabel: '$1.99',
    billingPeriod: 'week',
    maxExpenses: 500,
    maxSubscriptions: 50,
    allowAiScan: true,
    allowExport: true,
  },
  finance_monthly: {
    name: 'Finance Monthly',
    finance: true,
    priceLabel: '$4.99',
    billingPeriod: 'month',
    maxExpenses: 5000,
    maxSubscriptions: 250,
    allowAiScan: true,
    allowExport: true,
  },
  finance_quarterly: {
    name: 'Finance Quarterly',
    finance: true,
    priceLabel: '$12.99',
    billingPeriod: 'quarter',
    maxExpenses: 15000,
    maxSubscriptions: 500,
    allowAiScan: true,
    allowExport: true,
  },
  finance_annual: {
    name: 'Finance Annual',
    finance: true,
    priceLabel: '$39.99',
    billingPeriod: 'year',
    maxExpenses: 60000,
    maxSubscriptions: 1000,
    allowAiScan: true,
    allowExport: true,
  },
} as const

export type Plan = keyof typeof planRules
export type PlanLimits = (typeof planRules)[Plan]

export function normalizePlan(value: string | null | undefined): Plan {
  return value && Object.hasOwn(planRules, value) ? value as Plan : 'free'
}
