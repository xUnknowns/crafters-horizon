export const planRules = {
  free: {
    name: 'Free Trial Tier',
    finance: true,
    priceLabel: '$0',
    billingPeriod: 'no charge',
    maxExpenses: 15,
    maxSubscriptions: 2,
    allowAiScan: false,
    allowExport: false,
  },
  finance_starter: {
    name: 'Finance Starter',
    finance: true,
    priceLabel: 'From $1.29',
    billingPeriod: 'week',
    maxExpenses: 500,
    maxSubscriptions: 50,
    allowAiScan: true,
    allowExport: true,
  },
  finance_pro: {
    name: 'Finance Pro',
    finance: true,
    priceLabel: 'From $1.99',
    billingPeriod: 'week',
    maxExpenses: 5000,
    maxSubscriptions: 250,
    allowAiScan: true,
    allowExport: true,
  },
  finance_plus: {
    name: 'Finance Plus',
    finance: true,
    priceLabel: 'From $2.99',
    billingPeriod: 'week',
    maxExpenses: 15000,
    maxSubscriptions: 500,
    allowAiScan: true,
    allowExport: true,
  },
  finance_max: {
    name: 'Finance Max',
    finance: true,
    priceLabel: 'From $4.49',
    billingPeriod: 'week',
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
