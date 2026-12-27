export const currencies = ['USD', 'CLP', 'EUR', 'MXN'] as const
export type Currency = typeof currencies[number]
export type CurrencyRates = {
  base: 'USD'
  rates: Record<Currency, number>
}

export const DEFAULT_CURRENCY_RATES: CurrencyRates = {
  base: 'USD',
  rates: { USD: 1, CLP: 950, EUR: 0.92, MXN: 20.1 },
}

function rateFor(currency: Currency, rates: CurrencyRates) {
  const rate = rates.rates[currency]
  return Number.isFinite(rate) && rate > 0 ? rate : DEFAULT_CURRENCY_RATES.rates[currency]
}

export function amountInUsd(amount: number, sourceCurrency: Currency, rates: CurrencyRates) {
  return amount / rateFor(sourceCurrency, rates)
}

export function formatConvertedMoney(
  amount: number,
  sourceCurrency: Currency,
  displayCurrency: Currency,
  rates: CurrencyRates,
  locale: 'en' | 'es' | 'pt-BR',
) {
  const converted = amountInUsd(amount, sourceCurrency, rates) * rateFor(displayCurrency, rates)
  return new Intl.NumberFormat(locale === 'es' ? 'es-CL' : locale === 'pt-BR' ? 'pt-BR' : 'en-US', {
    style: 'currency',
    currency: displayCurrency,
    maximumFractionDigits: 2,
  }).format(converted)
}
