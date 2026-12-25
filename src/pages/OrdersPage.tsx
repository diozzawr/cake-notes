import { useCallback, useMemo, useState } from 'react'
import { ClipboardList, Search, X } from 'lucide-react'
import { OrderCard } from '../components/OrderCard.tsx'
import { OrderForm } from '../components/OrderForm.tsx'
import {
  filterAndSortOrders,
  getStatusLabel,
  STATUS_FILTER_OPTIONS,
} from '../lib/orders.ts'
import type { StatusFilter } from '../lib/orders.ts'
import type {
  Order,
  OrderStatus,
  PartnerNames,
  PayoutShares,
} from '../types.ts'
import './OrdersPage.css'

interface OrdersPageProps {
  orders: Order[]
  shares: PayoutShares
  partnerNames: PartnerNames
  onOrdersChange: (orders: Order[]) => void
}

export function OrdersPage({
  orders,
  shares,
  partnerNames,
  onOrdersChange,
}: OrdersPageProps) {
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all')
  const [formOpen, setFormOpen] = useState(false)
  const [editingOrder, setEditingOrder] = useState<Order | null>(null)

  const visibleOrders = useMemo(
    () => filterAndSortOrders(orders, search, statusFilter),
    [orders, search, statusFilter],
  )

  function openCreateForm() {
    setEditingOrder(null)
    setFormOpen(true)
  }

  const openEditForm = useCallback((order: Order) => {
    setEditingOrder(order)
    setFormOpen(true)
  }, [])

  const closeForm = useCallback(() => {
    setFormOpen(false)
  }, [])

  const handleSave = useCallback(
    (saved: Order) => {
      const exists = orders.some((order) => order.id === saved.id)
      onOrdersChange(
        exists
          ? orders.map((order) => (order.id === saved.id ? saved : order))
          : [saved, ...orders],
      )
    },
    [orders, onOrdersChange],
  )

  const handleDelete = useCallback(
    (orderId: string) => {
      onOrdersChange(orders.filter((order) => order.id !== orderId))
    },
    [orders, onOrdersChange],
  )

  const handleStatusChange = useCallback(
    (orderId: string, status: OrderStatus) => {
      const updatedAt = new Date().toISOString()
      onOrdersChange(
        orders.map((order) =>
          order.id === orderId ? { ...order, status, updatedAt } : order,
        ),
      )
    },
    [orders, onOrdersChange],
  )

  const hasActiveFilters = search.trim() !== '' || statusFilter !== 'all'

  function resetFilters() {
    setSearch('')
    setStatusFilter('all')
  }

  return (
    <section className="page orders-page" aria-labelledby="orders-title">
      <header className="orders-header">
        <div className="orders-header__text">
          <h1 id="orders-title" className="page__title">
            Заказы
          </h1>
          <p className="page__lead">
            Ближайшие выдачи — сверху. Статус меняется в один тап.
          </p>
        </div>
        <span
          className="orders-count"
          aria-label={`Всего заказов: ${orders.length}`}
        >
          {orders.length}
        </span>
      </header>

      <button type="button" className="orders-add" onClick={openCreateForm}>
        + Новый заказ
      </button>

      <div className="orders-controls">
        <div className="orders-search">
          <Search
            className="orders-search__icon"
            size={18}
            aria-hidden="true"
          />
          <input
            className="orders-search__input"
            type="search"
            inputMode="search"
            enterKeyHint="search"
            placeholder="Поиск по телефону или имени"
            aria-label="Поиск по телефону или имени"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />
          {search !== '' && (
            <button
              type="button"
              className="orders-search__clear"
              onClick={() => setSearch('')}
              aria-label="Очистить поиск"
            >
              <X size={16} aria-hidden="true" />
            </button>
          )}
        </div>

        <div
          className="orders-filters"
          role="group"
          aria-label="Фильтр по статусу"
        >
          {STATUS_FILTER_OPTIONS.map((option) => {
            const isActive = statusFilter === option.id

            return (
              <button
                key={option.id}
                type="button"
                className={`filter-chip${isActive ? ' is-active' : ''}`}
                aria-pressed={isActive}
                onClick={() => setStatusFilter(option.id)}
              >
                {option.label}
              </button>
            )
          })}
        </div>
      </div>

      {orders.length === 0 ? (
        <div className="orders-empty">
          <span className="orders-empty__icon" aria-hidden="true">
            <ClipboardList size={28} strokeWidth={2} />
          </span>
          <h2 className="orders-empty__title">Заказов пока нет</h2>
          <p className="orders-empty__text">
            Нажмите «+ Новый заказ», чтобы добавить первый заказ.
          </p>
        </div>
      ) : visibleOrders.length === 0 ? (
        <div className="orders-empty">
          <span className="orders-empty__icon" aria-hidden="true">
            <Search size={28} strokeWidth={2} />
          </span>
          <h2 className="orders-empty__title">Ничего не найдено</h2>
          <p className="orders-empty__text">
            Попробуйте изменить запрос или выбрать другой статус
            {statusFilter !== 'all'
              ? ` (сейчас: ${getStatusLabel(statusFilter)})`
              : ''}
            .
          </p>
          {hasActiveFilters && (
            <button
              type="button"
              className="orders-empty__reset"
              onClick={resetFilters}
            >
              Сбросить фильтры
            </button>
          )}
        </div>
      ) : (
        <div className="orders-list">
          {visibleOrders.map((order) => (
            <OrderCard
              key={order.id}
              order={order}
              shares={shares}
              partnerNames={partnerNames}
              onEdit={openEditForm}
              onStatusChange={handleStatusChange}
            />
          ))}
        </div>
      )}

      {formOpen && (
        <OrderForm
          order={editingOrder}
          shares={shares}
          partnerNames={partnerNames}
          onClose={closeForm}
          onSave={handleSave}
          onDelete={handleDelete}
        />
      )}
    </section>
  )
}
