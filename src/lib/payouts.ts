import type {
  ExpenseBreakdown,
  PartnerId,
  PartnerNames,
  PayoutAmounts,
  PayoutResult,
  PayoutShares,
} from '../types.ts'

export interface Partner {
  id: PartnerId
  name: string
}

export const PARTNERS: readonly Partner[] = [
  { id: 'sister', name: 'Калёма' },
  { id: 'aisuluu', name: 'Айсулуу' },
  { id: 'begimai', name: 'Бегимай' },
]

export const DEFAULT_SHARES: PayoutShares = {
  sister: 50,
  aisuluu: 30,
  begimai: 20,
}

export const DEFAULT_PARTNER_NAMES: PartnerNames = {
  sister: 'Калёма',
  aisuluu: 'Айсулуу',
  begimai: 'Бегимай',
}

export const MAX_PARTNER_NAME_LENGTH = 30

/** Возвращает сохранённое имя участницы или имя по умолчанию. */
export function getPartnerName(
  names: PartnerNames | null | undefined,
  partnerId: PartnerId,
): string {
  const name = names?.[partnerId]?.trim()
  return name ? name : DEFAULT_PARTNER_NAMES[partnerId]
}

const SHARES_SUM = 100
const SHARES_SUM_EPSILON = 1e-6

/** Округляет сумму до целых сомов по правилу Math.round. */
export function roundSom(value: number): number {
  if (!Number.isFinite(value)) {
    return 0
  }

  const rounded = Math.round(value)
  return rounded === 0 ? 0 : rounded
}

export function getTotalExpenses(expenses: ExpenseBreakdown): number {
  return (
    roundSom(expenses.products) +
    roundSom(expenses.decor) +
    roundSom(expenses.packaging)
  )
}

/** Возвращает текст ошибки, если доли некорректны, иначе null. */
export function validateShares(shares: PayoutShares): string | null {
  let sum = 0

  for (const partner of PARTNERS) {
    const share = shares[partner.id]

    if (!Number.isFinite(share) || share < 0 || share > 100) {
      return `Доля «${partner.name}» должна быть числом от 0 до 100%.`
    }

    sum += share
  }

  if (Math.abs(sum - SHARES_SUM) > SHARES_SUM_EPSILON) {
    return 'Сумма долей должна быть ровно 100%.'
  }

  return null
}

export function calculatePayouts(
  price: number,
  expenses: ExpenseBreakdown,
  shares: PayoutShares = DEFAULT_SHARES,
): PayoutResult {
  const sharesError = validateShares(shares)
  if (sharesError) {
    throw new Error(sharesError)
  }

  const roundedPrice = roundSom(price)
  const roundedExpenses: ExpenseBreakdown = {
    products: roundSom(expenses.products),
    decor: roundSom(expenses.decor),
    packaging: roundSom(expenses.packaging),
  }
  const totalExpenses = getTotalExpenses(roundedExpenses)
  const remainder = roundedPrice - totalExpenses

  const payouts: PayoutAmounts = {
    sister: roundSom((remainder * shares.sister) / 100),
    aisuluu: roundSom((remainder * shares.aisuluu) / 100),
    begimai: roundSom((remainder * shares.begimai) / 100),
  }

  // Корректировка округления: при сумме долей 100% сумма выплат
  // должна строго равняться остатку (расхождение не больше ±1 сом).
  const sharesSum = shares.sister + shares.aisuluu + shares.begimai
  if (Math.abs(sharesSum - SHARES_SUM) <= SHARES_SUM_EPSILON) {
    const payoutsSum = payouts.sister + payouts.aisuluu + payouts.begimai
    payouts.sister += remainder - payoutsSum
  }

  return {
    price: roundedPrice,
    expenses: roundedExpenses,
    totalExpenses,
    remainder,
    shares: { ...shares },
    payouts,
  }
}
