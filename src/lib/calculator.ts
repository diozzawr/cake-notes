import type { PartnerNames, PayoutResult } from '../types.ts'
import { formatSom } from './orders.ts'
import {
  DEFAULT_PARTNER_NAMES,
  getPartnerName,
  PARTNERS,
  roundSom,
} from './payouts.ts'

export interface CalculatorExample {
  price: string
  products: string
  decor: string
  packaging: string
}

/** Контрольный пример: 3200 − (1800 + 50 + 0) = 1350 → 675 / 405 / 270 сом. */
export const CALCULATOR_EXAMPLE: CalculatorExample = {
  price: '3200',
  products: '1800',
  decor: '50',
  packaging: '0',
}

export interface DiameterInput {
  oldDiameter: number
  newDiameter: number
  baseWeight: number
  baseCost: number
}

export interface DiameterRecalc {
  coefficient: number
  percentChange: number
  newWeight: number | null
  newCost: number | null
}

/**
 * Пересчёт по диаметру формы: коэффициент = (D новый / D старый)².
 * Вес и себестоимость умножаются на коэффициент, если они заданы.
 */
export function calculateDiameterRecalc(
  input: DiameterInput,
): DiameterRecalc | null {
  if (input.oldDiameter <= 0 || input.newDiameter <= 0) {
    return null
  }

  const ratio = input.newDiameter / input.oldDiameter
  const coefficient = ratio * ratio

  return {
    coefficient,
    percentChange: (coefficient - 1) * 100,
    newWeight:
      input.baseWeight > 0
        ? Math.round(input.baseWeight * coefficient * 100) / 100
        : null,
    newCost:
      input.baseCost > 0 ? roundSom(input.baseCost * coefficient) : null,
  }
}

/** Дробное число для интерфейса: до двух знаков, с запятой. */
export function formatDecimal(value: number, fractionDigits = 2): string {
  if (!Number.isFinite(value)) {
    return '0'
  }

  const factor = 10 ** fractionDigits
  const rounded = Math.round(value * factor) / factor
  return String(rounded).replace('.', ',')
}

export function formatPercentChange(percent: number): string {
  const rounded = roundSom(percent)

  if (rounded === 0) {
    return '0%'
  }

  return rounded > 0 ? `+${rounded}%` : `−${Math.abs(rounded)}%`
}

/** Аккуратный текст расчёта для отправки в WhatsApp. */
export function buildCalculatorReport(
  result: PayoutResult,
  partnerNames: PartnerNames = DEFAULT_PARTNER_NAMES,
): string {
  return [
    '*Расчёт торта*',
    '',
    `Цена: ${formatSom(result.price)}`,
    '',
    'Расходы:',
    `• Продукты: ${formatSom(result.expenses.products)}`,
    `• Декор: ${formatSom(result.expenses.decor)}`,
    `• Упаковка / студия: ${formatSom(result.expenses.packaging)}`,
    `Всего расходов: ${formatSom(result.totalExpenses)}`,
    '',
    `Чистый остаток: ${formatSom(result.remainder)}`,
    '',
    'Выплаты:',
    ...PARTNERS.map(
      (partner) =>
        `• ${getPartnerName(partnerNames, partner.id)} (${result.shares[partner.id]}%): ${formatSom(result.payouts[partner.id])}`,
    ),
  ].join('\n')
}
