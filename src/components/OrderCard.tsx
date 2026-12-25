import { useEffect, useRef, useState } from 'react'
import type { MouseEvent } from 'react'
import {
  CalendarDays,
  Check,
  ChevronDown,
  Copy,
  MessageCircle,
  Pencil,
  Phone,
  Scale,
  Send,
  X,
} from 'lucide-react'
import {
  calculateRemainingToPay,
  formatDueDateTime,
  formatSom,
  formatWeight,
  getOrderPayouts,
  getStatusLabel,
  getTelUrl,
  getTodayDateString,
  getWhatsAppUrl,
  ORDER_STATUS_OPTIONS,
} from '../lib/orders.ts'
import type { OrderStatusOption } from '../lib/orders.ts'
import { getPartnerName, PARTNERS } from '../lib/payouts.ts'
import type {
  Order,
  OrderStatus,
  PartnerNames,
  PayoutResult,
  PayoutShares,
} from '../types.ts'

interface OrderCardProps {
  order: Order
  shares: PayoutShares
  partnerNames: PartnerNames
  onEdit: (order: Order) => void
  onStatusChange: (orderId: string, status: OrderStatus) => void
}

type CopyTarget = 'confirmation' | 'calculation'

interface CopyFeedback {
  target: CopyTarget
  ok: boolean
}

const WORK_STATUS_OPTIONS = ORDER_STATUS_OPTIONS.filter(
  (option) => option.id !== 'cancelled',
)

const CANCELLED_STATUS_OPTION = ORDER_STATUS_OPTIONS.find(
  (option) => option.id === 'cancelled',
)

async function copyTextToClipboard(text: string): Promise<boolean> {
  if (navigator.clipboard && window.isSecureContext) {
    try {
      await navigator.clipboard.writeText(text)
      return true
    } catch {
      // Переходим к запасному способу ниже.
    }
  }

  try {
    const textarea = document.createElement('textarea')
    textarea.value = text
    textarea.setAttribute('readonly', '')
    textarea.style.position = 'fixed'
    textarea.style.top = '0'
    textarea.style.left = '-9999px'
    textarea.style.opacity = '0'
    document.body.appendChild(textarea)
    textarea.focus()
    textarea.select()
    const copied = document.execCommand('copy')
    document.body.removeChild(textarea)
    return copied
  } catch {
    return false
  }
}

function getOrderDescription(order: Order): string {
  const description = order.cakeDescription.trim()
  if (description !== '') {
    return description
  }

  const parts: string[] = []
  if (order.biscuit.trim() !== '') {
    parts.push(order.biscuit.trim())
  }
  if (order.fillings.trim() !== '') {
    parts.push(order.fillings.trim())
  }
  if (order.decor.trim() !== '') {
    parts.push(`декор: ${order.decor.trim()}`)
  }
  return parts.join(', ')
}

function buildConfirmationText(order: Order): string {
  const name = order.customerName.trim()
  const lines: string[] = [
    name !== ''
      ? `Здравствуйте, ${name}! Подтверждаю заказ торта.`
      : 'Здравствуйте! Подтверждаю заказ торта.',
  ]

  if (order.dueDate.trim() !== '' || order.dueTime.trim() !== '') {
    lines.push(`Выдача: ${formatDueDateTime(order.dueDate, order.dueTime)}`)
  }
  if (order.weight > 0) {
    lines.push(`Вес: ${formatWeight(order.weight)}`)
  }

  const description = getOrderDescription(order)
  if (description !== '') {
    lines.push(`Торт: ${description}`)
  }

  lines.push(`Цена: ${formatSom(order.price)}`)
  if (order.prepayment > 0) {
    lines.push(`Предоплата: ${formatSom(order.prepayment)}`)
  }

  const remainingToPay = calculateRemainingToPay(order.price, order.prepayment)
  if (remainingToPay > 0) {
    lines.push(`К доплате: ${formatSom(remainingToPay)}`)
  }
  if (order.comment.trim() !== '') {
    lines.push(`Пожелания: ${order.comment.trim()}`)
  }

  return lines.join('\n')
}

function buildCalculationText(
  order: Order,
  result: PayoutResult,
  partnerNames: PartnerNames,
): string {
  const lines: string[] = []
  const title = [order.customerName.trim(), order.phone.trim()]
    .filter((part) => part !== '')
    .join(' · ')

  if (title !== '') {
    lines.push(`Заказ: ${title}`)
  }
  if (order.dueDate.trim() !== '' || order.dueTime.trim() !== '') {
    lines.push(`Выдача: ${formatDueDateTime(order.dueDate, order.dueTime)}`)
  }

  const description = getOrderDescription(order)
  if (description !== '') {
    lines.push(`Торт: ${description}`)
  }

  lines.push('')
  lines.push(`Цена: ${formatSom(result.price)}`)
  lines.push(
    `Расходы: ${formatSom(result.totalExpenses)} (продукты ${formatSom(result.expenses.products)}, декор ${formatSom(result.expenses.decor)}, упаковка ${formatSom(result.expenses.packaging)})`,
  )
  if (order.prepayment > 0) {
    const remainingToPay = calculateRemainingToPay(order.price, order.prepayment)
    lines.push(`Предоплата: ${formatSom(order.prepayment)}`)
    lines.push(`К доплате: ${formatSom(remainingToPay)}`)
  }
  lines.push(
    `Остаток: ${formatSom(result.price)} − ${formatSom(result.totalExpenses)} = ${formatSom(result.remainder)}`,
  )
  lines.push('')
  lines.push('Выплаты:')

  for (const partner of PARTNERS) {
    lines.push(
      `${getPartnerName(partnerNames, partner.id)} (${result.shares[partner.id]}%): ${formatSom(result.payouts[partner.id])}`,
    )
  }

  return lines.join('\n')
}

function getFeedbackClass(feedback: boolean | null): string {
  if (feedback === true) {
    return ' is-copied'
  }
  if (feedback === false) {
    return ' is-error'
  }
  return ''
}

export function OrderCard({
  order,
  shares,
  partnerNames,
  onEdit,
  onStatusChange,
}: OrderCardProps) {
  const [expanded, setExpanded] = useState(false)
  const [copyFeedback, setCopyFeedback] = useState<CopyFeedback | null>(null)
  const copyTimerRef = useRef<number | null>(null)

  useEffect(() => {
    return () => {
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current)
      }
    }
  }, [])

  const result = getOrderPayouts(order, shares)
  const remainingToPay = calculateRemainingToPay(order.price, order.prepayment)
  const telUrl = getTelUrl(order.phone)
  const whatsappUrl = getWhatsAppUrl(order.phone)
  const customerLabel = order.customerName.trim() || 'Клиент'
  const editLabel =
    order.phone.trim() !== ''
      ? `${customerLabel}, ${order.phone.trim()}`
      : customerLabel
  const isOverdue =
    order.dueDate !== '' &&
    order.dueDate < getTodayDateString() &&
    order.status !== 'delivered' &&
    order.status !== 'cancelled'
  const description = getOrderDescription(order)
  const detailsId = `order-card-extra-${order.id}`

  const confirmationFeedback =
    copyFeedback?.target === 'confirmation' ? copyFeedback.ok : null
  const calculationFeedback =
    copyFeedback?.target === 'calculation' ? copyFeedback.ok : null

  const details: Array<{ label: string; value: string }> = []
  if (order.biscuit.trim() !== '') {
    details.push({ label: 'Бисквит', value: order.biscuit })
  }
  if (order.fillings.trim() !== '') {
    details.push({ label: 'Начинки', value: order.fillings })
  }
  if (order.decor.trim() !== '') {
    details.push({ label: 'Декор', value: order.decor })
  }
  if (order.comment.trim() !== '') {
    details.push({ label: 'Заметка', value: order.comment })
  }
  if (details.length === 0 && order.cakeDescription.trim() !== '') {
    details.push({ label: 'Описание', value: order.cakeDescription })
  }

  function handleSummaryClick(event: MouseEvent<HTMLDivElement>) {
    const target = event.target as HTMLElement
    if (target.closest('a, button')) {
      return
    }
    setExpanded((value) => !value)
  }

  async function handleCopy(target: CopyTarget, text: string) {
    const ok = await copyTextToClipboard(text)
    setCopyFeedback({ target, ok })

    if (copyTimerRef.current !== null) {
      window.clearTimeout(copyTimerRef.current)
    }
    copyTimerRef.current = window.setTimeout(() => {
      setCopyFeedback(null)
    }, 2200)
  }

  function renderStatusChip(option: OrderStatusOption) {
    const isActive = order.status === option.id

    return (
      <button
        key={option.id}
        type="button"
        className={`status-chip status-chip--${option.id}${
          isActive ? ' is-active' : ''
        }`}
        aria-pressed={isActive}
        onClick={() => onStatusChange(order.id, option.id)}
      >
        {option.label}
      </button>
    )
  }

  return (
    <article className={`order-card order-card--${order.status}`}>
      <div className="order-card__summary" onClick={handleSummaryClick}>
        <div className="order-card__head">
          <div className="order-card__identity">
            <div className="order-card__title-row">
              <h2 className="order-card__name">{customerLabel}</h2>
              <span className={`status-badge status-badge--${order.status}`}>
                {getStatusLabel(order.status)}
              </span>
            </div>

            {order.phone.trim() !== '' && (
              <div className="order-card__contacts">
                {telUrl ? (
                  <a className="order-card__phone" href={telUrl}>
                    <Phone size={14} aria-hidden="true" />
                    <span>{order.phone}</span>
                  </a>
                ) : (
                  <span className="order-card__phone">
                    <Phone size={14} aria-hidden="true" />
                    <span>{order.phone}</span>
                  </span>
                )}
              </div>
            )}
          </div>

          {whatsappUrl && (
            <a
              className="order-card__whatsapp"
              href={whatsappUrl}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={`Написать в WhatsApp: ${order.phone}`}
            >
              <MessageCircle size={18} aria-hidden="true" />
            </a>
          )}

          <button
            type="button"
            className="order-card__edit"
            onClick={() => onEdit(order)}
            aria-label={`Редактировать заказ: ${editLabel}`}
          >
            <Pencil size={17} aria-hidden="true" />
          </button>
        </div>

        <div className="order-card__meta">
          <span
            className={`order-card__meta-item${isOverdue ? ' is-overdue' : ''}`}
          >
            <CalendarDays size={14} aria-hidden="true" />
            <span>
              {formatDueDateTime(order.dueDate, order.dueTime)}
              {isOverdue ? ' · просрочен' : ''}
            </span>
          </span>

          {order.weight > 0 && (
            <span className="order-card__meta-item">
              <Scale size={14} aria-hidden="true" />
              <span>{formatWeight(order.weight)}</span>
            </span>
          )}
        </div>

        {description !== '' && (
          <p className="order-card__description">{description}</p>
        )}
      </div>

      <button
        type="button"
        className="order-card__toggle"
        aria-expanded={expanded}
        aria-controls={detailsId}
        onClick={() => setExpanded((value) => !value)}
      >
        <span className="order-card__toggle-money">
          <span className="order-card__toggle-left">
            <span>
              Цена <strong>{formatSom(result.price)}</strong>
            </span>
            {remainingToPay > 0 && (
              <span className="order-card__toggle-due">
                К доплате <strong>{formatSom(remainingToPay)}</strong>
              </span>
            )}
          </span>

          <span className="order-card__toggle-right">
            <span>Чистый остаток</span>
            <strong className={result.remainder < 0 ? 'is-negative' : undefined}>
              {formatSom(result.remainder)}
            </strong>
          </span>
        </span>

        <span className="order-card__toggle-label">
          <span>{expanded ? 'Свернуть' : 'Подробнее'}</span>
          <ChevronDown
            className={expanded ? 'is-open' : undefined}
            size={16}
            aria-hidden="true"
          />
        </span>
      </button>

      {expanded && (
        <div id={detailsId} className="order-card__extra">
          {details.length > 0 && (
            <dl className="order-card__details">
              {details.map((item) => (
                <div key={item.label} className="order-card__detail">
                  <dt>{item.label}</dt>
                  <dd>{item.value}</dd>
                </div>
              ))}
            </dl>
          )}

          <div className="order-card__money">
            <div className="order-card__row">
              <span>Цена</span>
              <strong>{formatSom(result.price)}</strong>
            </div>
            <div className="order-card__row">
              <span>Предоплата</span>
              <strong>{formatSom(order.prepayment)}</strong>
            </div>
            <div className="order-card__row order-card__row--due">
              <span>Остаток к доплате</span>
              <strong>{formatSom(remainingToPay)}</strong>
            </div>
            <div className="order-card__row">
              <span>Расходы</span>
              <strong>{formatSom(result.totalExpenses)}</strong>
            </div>
            <p className="order-card__expenses-note">
              продукты {formatSom(result.expenses.products)} · декор{' '}
              {formatSom(result.expenses.decor)} · упаковка{' '}
              {formatSom(result.expenses.packaging)}
            </p>

            <div className="order-card__divider" aria-hidden="true" />

            <div className="order-card__remainder">
              <span>Чистый остаток</span>
              <strong
                className={result.remainder < 0 ? 'is-negative' : undefined}
              >
                {formatSom(result.remainder)}
              </strong>
            </div>

            <ul className="order-card__payouts" aria-label="Выплаты по долям">
              {PARTNERS.map((partner) => (
                <li key={partner.id} className="order-card__payout">
                  <span className="order-card__payout-name">
                    {getPartnerName(partnerNames, partner.id)}
                    <span className="order-card__share">
                      {result.shares[partner.id]}%
                    </span>
                  </span>
                  <strong>{formatSom(result.payouts[partner.id])}</strong>
                </li>
              ))}
            </ul>
          </div>

          <div className="order-card__actions">
            <button
              type="button"
              className={`order-card__action${getFeedbackClass(confirmationFeedback)}`}
              onClick={() =>
                handleCopy('confirmation', buildConfirmationText(order))
              }
            >
              {confirmationFeedback === true ? (
                <Check size={17} aria-hidden="true" />
              ) : confirmationFeedback === false ? (
                <X size={17} aria-hidden="true" />
              ) : (
                <Send size={17} aria-hidden="true" />
              )}
              <span>
                {confirmationFeedback === true
                  ? 'Скопировано'
                  : confirmationFeedback === false
                    ? 'Не удалось скопировать'
                    : 'Подтверждение клиенту'}
              </span>
            </button>

            <button
              type="button"
              className={`order-card__action${getFeedbackClass(calculationFeedback)}`}
              onClick={() =>
                handleCopy(
                  'calculation',
                  buildCalculationText(order, result, partnerNames),
                )
              }
            >
              {calculationFeedback === true ? (
                <Check size={17} aria-hidden="true" />
              ) : calculationFeedback === false ? (
                <X size={17} aria-hidden="true" />
              ) : (
                <Copy size={17} aria-hidden="true" />
              )}
              <span>
                {calculationFeedback === true
                  ? 'Скопировано'
                  : calculationFeedback === false
                    ? 'Не удалось скопировать'
                    : 'Скопировать расчёт'}
              </span>
            </button>
          </div>

          <div
            className="order-card__status"
            role="group"
            aria-label="Статус заказа"
          >
            {WORK_STATUS_OPTIONS.map(renderStatusChip)}
          </div>

          {CANCELLED_STATUS_OPTION && (
            <div className="order-card__cancel">
              {renderStatusChip(CANCELLED_STATUS_OPTION)}
            </div>
          )}
        </div>
      )}
    </article>
  )
}
