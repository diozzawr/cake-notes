import type {
  ExpenseBreakdown,
  Order,
  PartnerNames,
  PayoutAmounts,
  PayoutResult,
  PayoutShares,
} from '../types.ts'
import { formatSom, toLocalDateString } from './orders.ts'
import {
  calculatePayouts,
  DEFAULT_SHARES,
  getPartnerName,
  MAX_PARTNER_NAME_LENGTH,
  PARTNERS,
  roundSom,
} from './payouts.ts'

export type SummaryPeriod = 'week' | 'month' | 'all'

export interface SummaryPeriodOption {
  id: SummaryPeriod
  label: string
}

export const SUMMARY_PERIOD_OPTIONS: readonly SummaryPeriodOption[] = [
  { id: 'week', label: 'Неделя' },
  { id: 'month', label: 'Этот месяц' },
  { id: 'all', label: 'Всё время' },
]

export interface PeriodRange {
  /** Начало периода включительно, YYYY-MM-DD. */
  start: string
  /** Конец периода включительно, YYYY-MM-DD. */
  end: string
}

export interface SummaryStats {
  period: SummaryPeriod
  range: PeriodRange | null
  periodLabel: string
  ordersCount: number
  cancelledCount: number
  revenue: number
  expenses: ExpenseBreakdown
  totalExpenses: number
  remainder: number
  shares: PayoutShares
  payouts: PayoutAmounts
}

const MONTHS_SHORT = [
  'янв',
  'фев',
  'мар',
  'апр',
  'мая',
  'июн',
  'июл',
  'авг',
  'сен',
  'окт',
  'ноя',
  'дек',
] as const

const MONTHS_FULL = [
  'январь',
  'февраль',
  'март',
  'апрель',
  'май',
  'июнь',
  'июль',
  'август',
  'сентябрь',
  'октябрь',
  'ноябрь',
  'декабрь',
] as const

function pad2(value: number): string {
  return String(value).padStart(2, '0')
}

function parseLocalDate(value: string): Date | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value.trim())
  if (!match) {
    return null
  }

  const year = Number(match[1])
  const month = Number(match[2])
  const day = Number(match[3])
  const date = new Date(year, month - 1, day)

  if (
    date.getFullYear() !== year ||
    date.getMonth() !== month - 1 ||
    date.getDate() !== day
  ) {
    return null
  }

  return date
}

function formatShortDate(date: Date): string {
  return `${date.getDate()} ${MONTHS_SHORT[date.getMonth()]}`
}

/** Календарные границы периода: неделя с понедельника по воскресенье. */
export function getPeriodRange(
  period: SummaryPeriod,
  now: Date = new Date(),
): PeriodRange | null {
  if (period === 'all') {
    return null
  }

  if (period === 'week') {
    const start = new Date(now.getFullYear(), now.getMonth(), now.getDate())
    const weekday = start.getDay()
    const offset = weekday === 0 ? -6 : 1 - weekday
    start.setDate(start.getDate() + offset)

    const end = new Date(start)
    end.setDate(start.getDate() + 6)

    return {
      start: toLocalDateString(start),
      end: toLocalDateString(end),
    }
  }

  const start = new Date(now.getFullYear(), now.getMonth(), 1)
  const end = new Date(now.getFullYear(), now.getMonth() + 1, 0)

  return {
    start: toLocalDateString(start),
    end: toLocalDateString(end),
  }
}

function getRangeLabel(
  period: SummaryPeriod,
  range: PeriodRange | null,
  now: Date,
): string {
  if (period === 'all' || !range) {
    return 'За всё время'
  }

  if (period === 'month') {
    return `${MONTHS_FULL[now.getMonth()]} ${now.getFullYear()}`
  }

  const start = parseLocalDate(range.start) ?? now
  const end = parseLocalDate(range.end) ?? now

  if (start.getFullYear() !== end.getFullYear()) {
    return `${formatShortDate(start)} ${start.getFullYear()} — ${formatShortDate(end)} ${end.getFullYear()}`
  }

  if (start.getMonth() !== end.getMonth()) {
    return `${formatShortDate(start)} — ${formatShortDate(end)}`
  }

  return `${start.getDate()}–${end.getDate()} ${MONTHS_SHORT[end.getMonth()]}`
}

/** Дата заказа для фильтра: дата выдачи, иначе дата создания. */
function getOrderPeriodDate(order: Order): string | null {
  const dueDate = parseLocalDate(order.dueDate)
  if (dueDate) {
    return toLocalDateString(dueDate)
  }

  if (order.createdAt.trim() === '') {
    return null
  }

  const created = new Date(order.createdAt)
  if (Number.isNaN(created.getTime())) {
    return null
  }

  return toLocalDateString(created)
}

function isOrderInRange(order: Order, range: PeriodRange | null): boolean {
  if (!range) {
    return true
  }

  const date = getOrderPeriodDate(order)
  if (!date) {
    return false
  }

  return date >= range.start && date <= range.end
}

function calculateSafePayouts(
  price: number,
  expenses: ExpenseBreakdown,
  shares: PayoutShares,
): PayoutResult {
  try {
    return calculatePayouts(price, expenses, shares)
  } catch {
    return calculatePayouts(price, expenses, DEFAULT_SHARES)
  }
}

/** Сводка по неотменённым заказам за выбранный период. */
export function calculateSummary(
  orders: readonly Order[],
  shares: PayoutShares,
  period: SummaryPeriod,
  now: Date = new Date(),
): SummaryStats {
  const range = getPeriodRange(period, now)
  const periodOrders = orders.filter((order) =>
    isOrderInRange(order, range),
  )

  let ordersCount = 0
  let cancelledCount = 0
  let revenue = 0
  let products = 0
  let decor = 0
  let packaging = 0

  for (const order of periodOrders) {
    if (order.status === 'cancelled') {
      cancelledCount += 1
      continue
    }

    ordersCount += 1
    revenue += roundSom(order.price)
    products += roundSom(order.expenses.products)
    decor += roundSom(order.expenses.decor)
    packaging += roundSom(order.expenses.packaging)
  }

  const expenses: ExpenseBreakdown = { products, decor, packaging }
  const result = calculateSafePayouts(revenue, expenses, shares)

  return {
    period,
    range,
    periodLabel: getRangeLabel(period, range, now),
    ordersCount,
    cancelledCount,
    revenue: result.price,
    expenses: result.expenses,
    totalExpenses: result.totalExpenses,
    remainder: result.remainder,
    shares: result.shares,
    payouts: result.payouts,
  }
}

/** Текст сводки для WhatsApp. */
export function buildSummaryReport(
  summary: SummaryStats,
  partnerNames: PartnerNames,
): string {
  const lines = [
    '*Итоги Cake Notes*',
    `Период: ${summary.periodLabel}`,
    `Заказов: ${summary.ordersCount}`,
    '',
    `Выручка: ${formatSom(summary.revenue)}`,
    'Расходы:',
    `• Продукты: ${formatSom(summary.expenses.products)}`,
    `• Декор: ${formatSom(summary.expenses.decor)}`,
    `• Упаковка: ${formatSom(summary.expenses.packaging)}`,
    `Всего расходов: ${formatSom(summary.totalExpenses)}`,
    '',
    `Чистый остаток: ${formatSom(summary.remainder)}`,
    '',
    'К выплате:',
    ...PARTNERS.map(
      (partner) =>
        `• ${getPartnerName(partnerNames, partner.id)} (${summary.shares[partner.id]}%): ${formatSom(summary.payouts[partner.id])}`,
    ),
  ]

  if (summary.cancelledCount > 0) {
    lines.push(
      '',
      `Отменённые заказы не учтены: ${summary.cancelledCount}`,
    )
  }

  return lines.join('\n')
}

/** Проверяет имена и доли перед сохранением. */
export function validatePartnerSettings(
  names: PartnerNames,
  shares: PayoutShares,
): string | null {
  for (const partner of PARTNERS) {
    const name = names[partner.id].trim()
    if (name === '') {
      return `Укажите имя для участницы «${getPartnerName(null, partner.id)}».`
    }
    if (name.length > MAX_PARTNER_NAME_LENGTH) {
      return `Имя «${name.slice(0, MAX_PARTNER_NAME_LENGTH)}…» слишком длинное (максимум ${MAX_PARTNER_NAME_LENGTH} символов).`
    }
  }

  let sum = 0
  for (const partner of PARTNERS) {
    const share = shares[partner.id]
    if (!Number.isFinite(share) || share < 0 || share > 100) {
      return `Доля «${names[partner.id].trim()}» должна быть числом от 0 до 100%.`
    }
    sum += share
  }

  if (Math.abs(sum - 100) > 1e-6) {
    return `Сумма долей должна быть ровно 100% (сейчас ${formatShareSum(sum)}%).`
  }

  return null
}

export function formatShareSum(value: number): string {
  const rounded = Math.round(value * 100) / 100
  return String(rounded).replace('.', ',')
}

export function shareToInput(value: number): string {
  if (!Number.isFinite(value)) {
    return '0'
  }

  return formatShareSum(value)
}

export function buildBackupFileName(now: Date = new Date()): string {
  const date = `${now.getFullYear()}-${pad2(now.getMonth() + 1)}-${pad2(now.getDate())}`
  return `cake-notes-backup-${date}.json`
}
