export type TabId = 'orders' | 'calculator' | 'summary'

export type OrderStatus =
  | 'new'
  | 'in_progress'
  | 'ready'
  | 'delivered'
  | 'cancelled'

export type PartnerId = 'sister' | 'aisuluu' | 'begimai'

export interface ExpenseBreakdown {
  products: number
  decor: number
  packaging: number
}

export interface PayoutShares {
  sister: number
  aisuluu: number
  begimai: number
}

export type PartnerNames = Record<PartnerId, string>

export interface PayoutAmounts {
  sister: number
  aisuluu: number
  begimai: number
}

export interface Order {
  id: string
  phone: string
  customerName: string
  /** Краткое описание торта (формируется из параметров заказа). */
  cakeDescription: string
  /** Дата выдачи в формате YYYY-MM-DD. */
  dueDate: string
  /** Время выдачи в формате HH:MM. */
  dueTime: string
  /** Вес торта в килограммах. */
  weight: number
  biscuit: string
  fillings: string
  decor: string
  status: OrderStatus
  price: number
  prepayment: number
  expenses: ExpenseBreakdown
  comment: string
  createdAt: string
  updatedAt: string
}

export interface PayoutResult {
  price: number
  expenses: ExpenseBreakdown
  totalExpenses: number
  remainder: number
  shares: PayoutShares
  payouts: PayoutAmounts
}

export interface CakeNotesData {
  version: 1
  orders: Order[]
  shares: PayoutShares
  partnerNames: PartnerNames
}
