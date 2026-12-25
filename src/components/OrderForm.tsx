import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { Trash2, X } from 'lucide-react'
import {
  buildCakeDescription,
  calculateRemainingToPay,
  createOrderId,
  formatSom,
  getOrderPayouts,
  getTodayDateString,
  numberToInput,
  ORDER_STATUS_OPTIONS,
  parseDecimalInput,
} from '../lib/orders.ts'
import { getPartnerName, PARTNERS, roundSom } from '../lib/payouts.ts'
import type {
  Order,
  OrderStatus,
  PartnerNames,
  PayoutShares,
} from '../types.ts'

interface OrderFormProps {
  /** null — создание нового заказа, иначе редактирование переданного. */
  order: Order | null
  shares: PayoutShares
  partnerNames: PartnerNames
  onClose: () => void
  onSave: (order: Order) => void
  onDelete: (orderId: string) => void
}

interface OrderFormValues {
  phone: string
  customerName: string
  dueDate: string
  dueTime: string
  weight: string
  biscuit: string
  fillings: string
  decor: string
  comment: string
  status: OrderStatus
  price: string
  prepayment: string
  expenseProducts: string
  expenseDecor: string
  expensePackaging: string
}

function createInitialValues(order: Order | null): OrderFormValues {
  if (!order) {
    return {
      phone: '',
      customerName: '',
      dueDate: getTodayDateString(),
      dueTime: '',
      weight: '',
      biscuit: '',
      fillings: '',
      decor: '',
      comment: '',
      status: 'new',
      price: '',
      prepayment: '',
      expenseProducts: '',
      expenseDecor: '',
      expensePackaging: '',
    }
  }

  return {
    phone: order.phone,
    customerName: order.customerName,
    dueDate: order.dueDate,
    dueTime: order.dueTime,
    weight: numberToInput(order.weight),
    biscuit: order.biscuit,
    fillings: order.fillings,
    decor: order.decor,
    comment: order.comment,
    status: order.status,
    price: numberToInput(order.price),
    prepayment: numberToInput(order.prepayment),
    expenseProducts: numberToInput(order.expenses.products),
    expenseDecor: numberToInput(order.expenses.decor),
    expensePackaging: numberToInput(order.expenses.packaging),
  }
}

export function OrderForm({
  order,
  shares,
  partnerNames,
  onClose,
  onSave,
  onDelete,
}: OrderFormProps) {
  const [values, setValues] = useState<OrderFormValues>(() =>
    createInitialValues(order),
  )

  useEffect(() => {
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        onClose()
      }
    }

    window.addEventListener('keydown', handleKeyDown)

    return () => {
      document.body.style.overflow = previousOverflow
      window.removeEventListener('keydown', handleKeyDown)
    }
  }, [onClose])

  function updateField<K extends keyof OrderFormValues>(
    field: K,
    value: OrderFormValues[K],
  ) {
    setValues((previous) => ({ ...previous, [field]: value }))
  }

  const price = roundSom(parseDecimalInput(values.price))
  const prepayment = roundSom(parseDecimalInput(values.prepayment))
  const weight = Math.round(parseDecimalInput(values.weight) * 100) / 100
  const expenses = {
    products: roundSom(parseDecimalInput(values.expenseProducts)),
    decor: roundSom(parseDecimalInput(values.expenseDecor)),
    packaging: roundSom(parseDecimalInput(values.expensePackaging)),
  }
  const remainingToPay = calculateRemainingToPay(price, prepayment)
  const preview = getOrderPayouts({ price, expenses }, shares)
  const isEditing = order !== null
  const titleId = 'order-form-title'

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()

    const now = new Date().toISOString()
    const saved: Order = {
      id: order?.id ?? createOrderId(),
      phone: values.phone.trim(),
      customerName: values.customerName.trim(),
      cakeDescription: buildCakeDescription({
        weight,
        biscuit: values.biscuit,
        fillings: values.fillings,
        decor: values.decor,
      }),
      dueDate: values.dueDate,
      dueTime: values.dueTime,
      weight,
      biscuit: values.biscuit.trim(),
      fillings: values.fillings.trim(),
      decor: values.decor.trim(),
      status: values.status,
      price,
      prepayment,
      expenses,
      comment: values.comment.trim(),
      createdAt: order?.createdAt ?? now,
      updatedAt: now,
    }

    onSave(saved)
    onClose()
  }

  function handleDelete() {
    if (!order) {
      return
    }

    const label =
      order.customerName.trim() || order.phone.trim() || 'этот заказ'

    if (window.confirm(`Удалить заказ «${label}»?`)) {
      onDelete(order.id)
      onClose()
    }
  }

  return (
    <div
      className="sheet-backdrop"
      onClick={(event) => {
        if (event.currentTarget === event.target) {
          onClose()
        }
      }}
    >
      <section
        className="sheet"
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
      >
        <header className="sheet__header">
          <div className="sheet__heading">
            <p className="sheet__eyebrow">
              {isEditing ? 'Редактирование' : 'Новый заказ'}
            </p>
            <h2 id={titleId} className="sheet__title">
              {isEditing ? 'Изменить заказ' : 'Добавить заказ'}
            </h2>
          </div>
          <button
            type="button"
            className="sheet__close"
            onClick={onClose}
            aria-label="Закрыть форму"
          >
            <X size={20} aria-hidden="true" />
          </button>
        </header>

        <form className="order-form" onSubmit={handleSubmit} noValidate>
          <div className="order-form__body">
            <section className="form-section" aria-label="Клиент">
              <h3 className="form-section__title">Клиент</h3>

              <div className="form-field">
                <label className="form-field__label" htmlFor="order-phone">
                  Телефон
                </label>
                <input
                  id="order-phone"
                  className="form-input"
                  type="tel"
                  inputMode="tel"
                  autoComplete="tel"
                  placeholder="Например, 0779000000"
                  value={values.phone}
                  onChange={(event) => updateField('phone', event.target.value)}
                />
              </div>

              <div className="form-field">
                <label className="form-field__label" htmlFor="order-name">
                  Имя или ник Instagram
                </label>
                <input
                  id="order-name"
                  className="form-input"
                  type="text"
                  autoComplete="off"
                  placeholder="Например, Анна или @anna"
                  value={values.customerName}
                  onChange={(event) =>
                    updateField('customerName', event.target.value)
                  }
                />
              </div>

              <div className="form-grid form-grid--2">
                <div className="form-field">
                  <label className="form-field__label" htmlFor="order-date">
                    Дата выдачи
                  </label>
                  <input
                    id="order-date"
                    className="form-input"
                    type="date"
                    value={values.dueDate}
                    onChange={(event) =>
                      updateField('dueDate', event.target.value)
                    }
                  />
                </div>

                <div className="form-field">
                  <label className="form-field__label" htmlFor="order-time">
                    Время выдачи
                  </label>
                  <input
                    id="order-time"
                    className="form-input"
                    type="time"
                    value={values.dueTime}
                    onChange={(event) =>
                      updateField('dueTime', event.target.value)
                    }
                  />
                </div>
              </div>
            </section>

            <section className="form-section" aria-label="Торт">
              <h3 className="form-section__title">Торт</h3>

              <div className="form-field form-field--weight">
                <label className="form-field__label" htmlFor="order-weight">
                  Вес, кг
                </label>
                <input
                  id="order-weight"
                  className="form-input"
                  type="text"
                  inputMode="decimal"
                  placeholder="2"
                  value={values.weight}
                  onChange={(event) =>
                    updateField('weight', event.target.value)
                  }
                />
              </div>

              <div className="form-field">
                <label className="form-field__label" htmlFor="order-biscuit">
                  Бисквит
                </label>
                <input
                  id="order-biscuit"
                  className="form-input"
                  type="text"
                  placeholder="Например, шоколадный"
                  value={values.biscuit}
                  onChange={(event) =>
                    updateField('biscuit', event.target.value)
                  }
                />
              </div>

              <div className="form-field">
                <label className="form-field__label" htmlFor="order-fillings">
                  Начинки и добавки
                </label>
                <input
                  id="order-fillings"
                  className="form-input"
                  type="text"
                  placeholder="Например, без добавок"
                  value={values.fillings}
                  onChange={(event) =>
                    updateField('fillings', event.target.value)
                  }
                />
              </div>

              <div className="form-field">
                <label className="form-field__label" htmlFor="order-decor">
                  Декор
                </label>
                <input
                  id="order-decor"
                  className="form-input"
                  type="text"
                  placeholder="Например, мишка и шарики"
                  value={values.decor}
                  onChange={(event) => updateField('decor', event.target.value)}
                />
              </div>

              <div className="form-field">
                <label className="form-field__label" htmlFor="order-comment">
                  Заметка и пожелания
                </label>
                <textarea
                  id="order-comment"
                  className="form-textarea"
                  rows={3}
                  placeholder="Надпись, пожелания клиента, детали"
                  value={values.comment}
                  onChange={(event) =>
                    updateField('comment', event.target.value)
                  }
                />
              </div>
            </section>

            <section className="form-section" aria-label="Статус заказа">
              <h3 className="form-section__title">Статус</h3>
              <div
                className="status-picker"
                role="group"
                aria-label="Статус заказа"
              >
                {ORDER_STATUS_OPTIONS.map((option) => {
                  const isActive = values.status === option.id

                  return (
                    <button
                      key={option.id}
                      type="button"
                      className={`status-chip status-chip--${option.id}${
                        isActive ? ' is-active' : ''
                      }`}
                      aria-pressed={isActive}
                      onClick={() => updateField('status', option.id)}
                    >
                      {option.label}
                    </button>
                  )
                })}
              </div>
            </section>

            <section className="form-section" aria-label="Оплата и расходы">
              <h3 className="form-section__title">Оплата и расходы</h3>

              <div className="form-grid form-grid--2">
                <div className="form-field">
                  <label className="form-field__label" htmlFor="order-price">
                    Цена, сом
                  </label>
                  <input
                    id="order-price"
                    className="form-input"
                    type="text"
                    inputMode="decimal"
                    placeholder="0"
                    value={values.price}
                    onChange={(event) =>
                      updateField('price', event.target.value)
                    }
                  />
                </div>

                <div className="form-field">
                  <label
                    className="form-field__label"
                    htmlFor="order-prepayment"
                  >
                    Предоплата, сом
                  </label>
                  <input
                    id="order-prepayment"
                    className="form-input"
                    type="text"
                    inputMode="decimal"
                    placeholder="0"
                    value={values.prepayment}
                    onChange={(event) =>
                      updateField('prepayment', event.target.value)
                    }
                  />
                </div>
              </div>

              <div className="form-calc-row">
                <span>Остаток к доплате</span>
                <strong>{formatSom(remainingToPay)}</strong>
              </div>

              <div className="form-grid form-grid--3">
                <div className="form-field">
                  <label
                    className="form-field__label"
                    htmlFor="order-expense-products"
                  >
                    Продукты
                  </label>
                  <input
                    id="order-expense-products"
                    className="form-input"
                    type="text"
                    inputMode="decimal"
                    placeholder="0"
                    value={values.expenseProducts}
                    onChange={(event) =>
                      updateField('expenseProducts', event.target.value)
                    }
                  />
                </div>

                <div className="form-field">
                  <label
                    className="form-field__label"
                    htmlFor="order-expense-decor"
                  >
                    Декор
                  </label>
                  <input
                    id="order-expense-decor"
                    className="form-input"
                    type="text"
                    inputMode="decimal"
                    placeholder="0"
                    value={values.expenseDecor}
                    onChange={(event) =>
                      updateField('expenseDecor', event.target.value)
                    }
                  />
                </div>

                <div className="form-field">
                  <label
                    className="form-field__label"
                    htmlFor="order-expense-packaging"
                  >
                    Упаковка
                  </label>
                  <input
                    id="order-expense-packaging"
                    className="form-input"
                    type="text"
                    inputMode="decimal"
                    placeholder="0"
                    value={values.expensePackaging}
                    onChange={(event) =>
                      updateField('expensePackaging', event.target.value)
                    }
                  />
                </div>
              </div>

              <div
                className="form-summary"
                aria-label="Предварительный расчёт выплат"
              >
                <div className="form-summary__row form-summary__row--strong">
                  <span>Чистый остаток</span>
                  <strong
                    className={
                      preview.remainder < 0 ? 'is-negative' : undefined
                    }
                  >
                    {formatSom(preview.remainder)}
                  </strong>
                </div>

                <ul className="form-summary__payouts">
                  {PARTNERS.map((partner) => (
                    <li key={partner.id} className="form-summary__payout">
                      <span>
                        {getPartnerName(partnerNames, partner.id)} ·{' '}
                        {preview.shares[partner.id]}%
                      </span>
                      <strong>{formatSom(preview.payouts[partner.id])}</strong>
                    </li>
                  ))}
                </ul>
              </div>
            </section>
          </div>

          <div className="order-form__footer">
            {isEditing && (
              <button
                type="button"
                className="btn-danger"
                onClick={handleDelete}
              >
                <Trash2 size={18} aria-hidden="true" />
                <span>Удалить заказ</span>
              </button>
            )}
            <button type="submit" className="btn-primary">
              {isEditing ? 'Сохранить изменения' : 'Добавить заказ'}
            </button>
          </div>
        </form>
      </section>
    </div>
  )
}
