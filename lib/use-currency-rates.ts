'use client'

import useSWR from 'swr'
import { DEFAULT_CURRENCY_RATES, type CurrencyRates } from './currency'
import { financeApi } from './finance-client'

export function useCurrencyRates() {
  const { data } = useSWR<CurrencyRates>('finance-currency-rates', financeApi.rates, {
    fallbackData: DEFAULT_CURRENCY_RATES,
    refreshInterval: 60 * 60 * 1000,
    revalidateOnFocus: false,
    shouldRetryOnError: false,
  })
  return data ?? DEFAULT_CURRENCY_RATES
}
