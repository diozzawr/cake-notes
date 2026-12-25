import type { Order, OrderStatus, PayoutResult, PayoutShares } from '../types.ts'
import { calculatePayouts, DEFAULT_SHARES, roundSom } from './payouts.ts'

export interface OrderStatusOption {
  id: OrderStatus
  label: string
}

export const ORDER_STATUS_OPTIONS: readonly OrderStatusOption[] = [
  { id: 'new', label: 'Новый' },
  { id: 'in_progress', label: 'В работе' },
  { id: 'ready', label: 'Готов' },
  { id: 'delivered', label: 'Отдан' },
  { id: 'cancelled', label: 'Отменён' },
]

export type StatusFilter = 'all' | OrderStatus

export interface StatusFilterOption {
  id: StatusFilter
  label: string
}

export const STATUS_FILTER_OPTIONS: readonly StatusFilterOption[] = [
  { id: 'all', label: 'Все' },
  { id: 'new', label: 'Новый' },
  { id: 'in_progress', label: 'В работе' },
  { id: 'ready', label: 'Готов' },
  { id: 'delivered', label: 'Отдан' },
  { id: 'cancelled', label: 'Отменён' },
]

export function getStatusLabel(status: OrderStatus): string {
  return (
    ORDER_STATUS_OPTIONS.find((option) => option.id === status)?.label ??
    'Новый'
  )
}

function pad2(value: number): string {
  return String(value).padStart(2, '0')
}

/** Локальная дата в формате YYYY-MM-DD (без сдвига по UTC). */
export function toLocalDateString(date: Date): string {
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`
}

export function getTodayDateString(): string {
  return toLocalDateString(new Date())
}

export function addDaysToDateString(baseDate: Date, days: number): string {
  const date = new Date(baseDate)
  date.setDate(date.getDate() + days)
  return toLocalDateString(date)
}

/** Разбирает десятичное поле ввода (точка или запятая), отрицательные -> 0. */
export function parseDecimalInput(value: string): number {
  const normalized = value.replace(/,/g, '.').replace(/[^\d.]/g, '')
  const parsed = Number.parseFloat(normalized)
  if (!Number.isFinite(parsed) || parsed < 0) {
    return 0
  }
  return parsed
}

export function numberToInput(value: number): string {
  if (!Number.isFinite(value) || value === 0) {
    return ''
  }
  return String(value).replace('.', ',')
}

export function formatWeight(weight: number): string {
  const rounded = Math.round(weight * 100) / 100
  return `${String(rounded).replace('.', ',')} кг`
}

export function formatSom(value: number): string {
  return `${roundSom(value)} сом`
}

export function calculateRemainingToPay(price: number, prepayment: number): number {
  return Math.max(0, roundSom(price) - roundSom(prepayment))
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

/** Форматирует дату и время выдачи: «25 дек, 12:00». */
export function formatDueDateTime(
  dueDate: string,
  dueTime: string,
  now: Date = new Date(),
): string {
  const date = dueDate.trim()
  const time = dueTime.trim()
  let dateLabel = ''

  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date)
  if (match) {
    const year = Number(match[1])
    const month = Number(match[2])
    const day = Number(match[3])
    if (month >= 1 && month <= 12 && day >= 1 && day <= 31) {
      dateLabel = `${day} ${MONTHS_SHORT[month - 1]}`
      if (year !== now.getFullYear()) {
        dateLabel += ` ${year}`
      }
    }
  }

  if (!dateLabel && date) {
    dateLabel = date
  }

  if (dateLabel && time) {
    return `${dateLabel}, ${time}`
  }
  if (dateLabel) {
    return dateLabel
  }
  if (time) {
    return `Время: ${time}`
  }
  return 'Дата не указана'
}

/** Ссылка для WhatsApp: локальные номера 0XXX переводятся в +996. */
export function getWhatsAppUrl(phone: string): string | null {
  let digits = phone.replace(/\D/g, '')
  if (digits === '') {
    return null
  }
  if (digits.length === 10 && digits.startsWith('0')) {
    digits = `996${digits.slice(1)}`
  } else if (digits.length === 9) {
    digits = `996${digits}`
  }
  return `https://wa.me/${digits}`
}

export function getTelUrl(phone: string): string | null {
  const trimmed = phone.trim()
  if (trimmed === '') {
    return null
  }
  const normalized = trimmed.replace(/[^\d+]/g, '')
  return normalized === '' ? null : `tel:${normalized}`
}

/** Собирает краткое описание торта из структурированных полей. */
export function buildCakeDescription(parts: {
  weight: number
  biscuit: string
  fillings: string
  decor: string
}): string {
  const items: string[] = []
  if (parts.weight > 0) {
    items.push(formatWeight(parts.weight))
  }
  if (parts.biscuit.trim() !== '') {
    items.push(parts.biscuit.trim())
  }
  if (parts.fillings.trim() !== '') {
    items.push(parts.fillings.trim())
  }
  if (parts.decor.trim() !== '') {
    items.push(`декор: ${parts.decor.trim()}`)
  }
  return items.join(', ')
}

export function createOrderId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID()
  }
  return `order-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`
}

export function createStarterOrders(now: Date = new Date()): Order[] {
  const timestamp = now.toISOString()

  return [
    {
      id: 'starter-order-1',
      phone: '0779000000',
      customerName: '',
      cakeDescription:
        '2 кг, шоколадный бисквит, без добавок, декор: мишка и шарики',
      dueDate: addDaysToDateString(now, 1),
      dueTime: '12:00',
      weight: 2,
      biscuit: 'шоколадный бисквит',
      fillings: 'без добавок',
      decor: 'мишка и шарики',
      status: 'new',
      price: 3200,
      prepayment: 0,
      expenses: {
        products: 1800,
        decor: 50,
        packaging: 0,
      },
      comment: '',
      createdAt: timestamp,
      updatedAt: timestamp,
    },
    {
      id: 'starter-order-2',
      phone: '0995989898',
      customerName: '',
      cakeDescription: '1 кг, без декора',
      dueDate: addDaysToDateString(now, 2),
      dueTime: '15:00',
      weight: 1,
      biscuit: '',
      fillings: '',
      decor: 'без декора',
      status: 'new',
      price: 0,
      prepayment: 0,
      expenses: {
        products: 0,
        decor: 0,
        packaging: 0,
      },
      comment: '',
      createdAt: timestamp,
      updatedAt: timestamp,
    },
  ]
}

/** Сначала ближайшие по дате и времени выдачи; заказы без даты — в конце. */
export function compareOrdersByDueDate(a: Order, b: Order): number {
  const aDate = a.dueDate.trim() || '9999-12-31'
  const bDate = b.dueDate.trim() || '9999-12-31'
  const aKey = `${aDate}T${a.dueTime.trim() || '23:59'}`
  const bKey = `${bDate}T${b.dueTime.trim() || '23:59'}`

  if (aKey < bKey) {
    return -1
  }
  if (aKey > bKey) {
    return 1
  }
  return a.createdAt.localeCompare(b.createdAt)
}

export function matchesOrderSearch(order: Order, query: string): boolean {
  const normalizedQuery = query.trim().toLowerCase()
  if (normalizedQuery === '') {
    return true
  }

  if (order.customerName.toLowerCase().includes(normalizedQuery)) {
    return true
  }

  const phone = order.phone.toLowerCase()
  if (phone.includes(normalizedQuery)) {
    return true
  }

  const queryDigits = normalizedQuery.replace(/\D/g, '')
  if (queryDigits === '') {
    return false
  }

  const phoneDigits = phone.replace(/\D/g, '')
  if (phoneDigits.includes(queryDigits)) {
    return true
  }

  // Сравниваем «0XXX...» и «996XXX...» в одном формате.
  const normalize = (digits: string) =>
    digits.length === 10 && digits.startsWith('0')
      ? `996${digits.slice(1)}`
      : digits

  return normalize(phoneDigits).includes(normalize(queryDigits))
}

export function filterAndSortOrders(
  orders: readonly Order[],
  query: string,
  statusFilter: StatusFilter,
): Order[] {
  return orders
    .filter((order) => {
      if (statusFilter !== 'all' && order.status !== statusFilter) {
        return false
      }
      return matchesOrderSearch(order, query)
    })
    .sort(compareOrdersByDueDate)
}

/** Безопасно считает выплаты: при некорректных долях берёт доли по умолчанию. */
export function getOrderPayouts(
  order: Pick<Order, 'price' | 'expenses'>,
  shares: PayoutShares,
): PayoutResult {
  try {
    return calculatePayouts(order.price, order.expenses, shares)
  } catch {
    return calculatePayouts(order.price, order.expenses, DEFAULT_SHARES)
  }
}

