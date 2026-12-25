import {
  CalendarDays,
  MessageCircle,
  Pencil,
  Phone,
  Scale,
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
import { getPartnerName, PARTNERS } from '../lib/payouts.ts'
import type {
  Order,
  OrderStatus,
  PartnerNames,
  PayoutShares,
} from '../types.ts'

interface OrderCardProps {
  order: Order
  shares: PayoutShares
  partnerNames: PartnerNames
  onEdit: (order: Order) => void
  onStatusChange: (orderId: string, status: OrderStatus) => void
}

export function OrderCard({
  order,
  shares,
  partnerNames,
  onEdit,
  onStatusChange,
}: OrderCardProps) {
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

  return (
    <article className={`order-card order-card--${order.status}`}>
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
                  <Phone size={16} aria-hidden="true" />
                  <span>{order.phone}</span>
                </a>
              ) : (
                <span className="order-card__phone">
                  <Phone size={16} aria-hidden="true" />
                  <span>{order.phone}</span>
                </span>
              )}

              {whatsappUrl && (
                <a
                  className="order-card__whatsapp"
                  href={whatsappUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={`Написать в WhatsApp: ${order.phone}`}
                >
                  <MessageCircle size={17} aria-hidden="true" />
                  <span>WhatsApp</span>
                </a>
              )}
            </div>
          )}
        </div>

        <button
          type="button"
          className="order-card__edit"
          onClick={() => onEdit(order)}
          aria-label={`Редактировать заказ: ${editLabel}`}
        >
          <Pencil size={18} aria-hidden="true" />
        </button>
      </div>

      <div className="order-card__meta">
        <span
          className={`order-card__meta-item${isOverdue ? ' is-overdue' : ''}`}
        >
          <CalendarDays size={15} aria-hidden="true" />
          <span>
            {formatDueDateTime(order.dueDate, order.dueTime)}
            {isOverdue ? ' · просрочен' : ''}
          </span>
        </span>

        {order.weight > 0 && (
          <span className="order-card__meta-item">
            <Scale size={15} aria-hidden="true" />
            <span>{formatWeight(order.weight)}</span>
          </span>
        )}
      </div>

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
          <strong className={result.remainder < 0 ? 'is-negative' : undefined}>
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

      <div
        className="order-card__status"
        role="group"
        aria-label="Статус заказа"
      >
        {ORDER_STATUS_OPTIONS.map((option) => {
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
        })}
      </div>
    </article>
  )
}
