import type {
  CakeNotesData,
  ExpenseBreakdown,
  Order,
  OrderStatus,
  PartnerNames,
  PayoutShares,
} from '../types.ts'
import { createStarterOrders } from './orders.ts'
import {
  DEFAULT_PARTNER_NAMES,
  DEFAULT_SHARES,
  MAX_PARTNER_NAME_LENGTH,
  PARTNERS,
  roundSom,
  validateShares,
} from './payouts.ts'

export const STORAGE_KEY = 'cake_notes_v1'
export const STORAGE_VERSION = 1

const ORDER_STATUSES: readonly OrderStatus[] = [
  'new',
  'in_progress',
  'ready',
  'delivered',
  'cancelled',
]

export function createDefaultData(): CakeNotesData {
  return {
    version: STORAGE_VERSION,
    orders: createStarterOrders(),
    shares: { ...DEFAULT_SHARES },
    partnerNames: { ...DEFAULT_PARTNER_NAMES },
  }
}

/** Пустые данные без стартовых заказов — для уже существующего ключа. */
function createEmptyData(): CakeNotesData {
  return {
    version: STORAGE_VERSION,
    orders: [],
    shares: { ...DEFAULT_SHARES },
    partnerNames: { ...DEFAULT_PARTNER_NAMES },
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function toNonNegativeSom(value: unknown): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    return 0
  }

  const rounded = roundSom(value)
  return rounded < 0 ? 0 : rounded
}

function toNonNegativeDecimal(value: unknown): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    return 0
  }

  const clamped = value < 0 ? 0 : value
  return Math.round(clamped * 100) / 100
}

function toText(value: unknown): string {
  return typeof value === 'string' ? value : ''
}

function sanitizeStatus(value: unknown): OrderStatus {
  return typeof value === 'string' &&
    ORDER_STATUSES.includes(value as OrderStatus)
    ? (value as OrderStatus)
    : 'new'
}

function sanitizeExpenses(value: unknown): ExpenseBreakdown {
  if (!isRecord(value)) {
    return { products: 0, decor: 0, packaging: 0 }
  }

  return {
    products: toNonNegativeSom(value.products),
    decor: toNonNegativeSom(value.decor),
    packaging: toNonNegativeSom(value.packaging),
  }
}

function sanitizePartnerNames(value: unknown): PartnerNames {
  const names: PartnerNames = { ...DEFAULT_PARTNER_NAMES }
  if (!isRecord(value)) {
    return names
  }

  for (const partner of PARTNERS) {
    const raw = value[partner.id]
    if (typeof raw !== 'string') {
      continue
    }

    const trimmed = raw.trim().slice(0, MAX_PARTNER_NAME_LENGTH)
    if (trimmed !== '') {
      names[partner.id] = trimmed
    }
  }

  return names
}

function parsePartnerNames(value: unknown): PartnerNames | null {
  // Старые копии без имён участниц считаются совместимыми.
  if (value === undefined) {
    return { ...DEFAULT_PARTNER_NAMES }
  }

  if (!isRecord(value)) {
    return null
  }

  const names: PartnerNames = { ...DEFAULT_PARTNER_NAMES }
  for (const partner of PARTNERS) {
    const raw = value[partner.id]
    if (typeof raw !== 'string') {
      return null
    }

    const trimmed = raw.trim()
    if (
      trimmed === '' ||
      trimmed.length > MAX_PARTNER_NAME_LENGTH
    ) {
      return null
    }

    names[partner.id] = trimmed
  }

  return names
}

function sanitizeShares(value: unknown): PayoutShares | null {
  if (!isRecord(value)) {
    return null
  }

  const { sister, aisuluu, begimai } = value
  if (
    typeof sister !== 'number' ||
    typeof aisuluu !== 'number' ||
    typeof begimai !== 'number'
  ) {
    return null
  }

  const shares: PayoutShares = { sister, aisuluu, begimai }
  return validateShares(shares) === null ? shares : null
}

function sanitizeOrder(value: unknown): Order | null {
  if (!isRecord(value) || typeof value.id !== 'string') {
    return null
  }

  const id = value.id.trim()
  if (id === '') {
    return null
  }

  const now = new Date().toISOString()
  const createdAt = toText(value.createdAt) || now

  return {
    id,
    phone: toText(value.phone),
    customerName: toText(value.customerName),
    cakeDescription: toText(value.cakeDescription),
    dueDate: toText(value.dueDate),
    dueTime: toText(value.dueTime),
    weight: toNonNegativeDecimal(value.weight),
    biscuit: toText(value.biscuit),
    fillings: toText(value.fillings),
    decor: toText(value.decor),
    status: sanitizeStatus(value.status),
    price: toNonNegativeSom(value.price),
    prepayment: toNonNegativeSom(value.prepayment),
    expenses: sanitizeExpenses(value.expenses),
    comment: toText(value.comment),
    createdAt,
    updatedAt: toText(value.updatedAt) || createdAt,
  }
}

function sanitizeOrders(value: unknown): Order[] {
  if (!Array.isArray(value)) {
    return []
  }

  const orders: Order[] = []
  const seenIds = new Set<string>()

  for (const item of value) {
    const order = sanitizeOrder(item)
    if (order && !seenIds.has(order.id)) {
      seenIds.add(order.id)
      orders.push(order)
    }
  }

  return orders
}

/**
 * Строгая проверка данных из localStorage или импортированного JSON.
 * Возвращает null, если структура или доли некорректны.
 */
export function parseCakeNotesData(raw: unknown): CakeNotesData | null {
  if (!isRecord(raw) || raw.version !== STORAGE_VERSION) {
    return null
  }

  if (!Array.isArray(raw.orders)) {
    return null
  }

  const shares = sanitizeShares(raw.shares)
  if (!shares) {
    return null
  }

  const partnerNames = parsePartnerNames(raw.partnerNames)
  if (!partnerNames) {
    return null
  }

  const orders: Order[] = []
  const seenIds = new Set<string>()

  for (const item of raw.orders) {
    const order = sanitizeOrder(item)
    if (!order || seenIds.has(order.id)) {
      return null
    }

    seenIds.add(order.id)
    orders.push(order)
  }

  return {
    version: STORAGE_VERSION,
    orders,
    shares,
    partnerNames,
  }
}

function salvageStoredData(raw: unknown): CakeNotesData {
  if (!isRecord(raw)) {
    return createEmptyData()
  }

  return {
    version: STORAGE_VERSION,
    orders: sanitizeOrders(raw.orders),
    shares: sanitizeShares(raw.shares) ?? { ...DEFAULT_SHARES },
    partnerNames: sanitizePartnerNames(raw.partnerNames),
  }
}

function getBrowserStorage(): Storage | null {
  if (typeof window === 'undefined') {
    return null
  }

  try {
    return window.localStorage
  } catch {
    return null
  }
}

export function loadCakeNotes(
  storage: Storage | null = getBrowserStorage(),
): CakeNotesData {
  if (!storage) {
    return createDefaultData()
  }

  let raw: string | null
  try {
    raw = storage.getItem(STORAGE_KEY)
  } catch {
    return createDefaultData()
  }

  // Стартовые заказы создаём только при первом запуске, когда ключа ещё нет.
  if (raw === null) {
    return createDefaultData()
  }

  try {
    const parsed: unknown = JSON.parse(raw)
    return parseCakeNotesData(parsed) ?? salvageStoredData(parsed)
  } catch {
    return createEmptyData()
  }
}

export function saveCakeNotes(
  data: CakeNotesData,
  storage: Storage | null = getBrowserStorage(),
): boolean {
  if (!storage) {
    return false
  }

  try {
    storage.setItem(STORAGE_KEY, JSON.stringify(data))
    return true
  } catch {
    return false
  }
}
