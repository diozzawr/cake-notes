import { useEffect, useMemo, useRef, useState } from 'react'
import type { ChangeEvent, FormEvent } from 'react'
import {
  ChartPie,
  Check,
  Copy,
  Download,
  RotateCcw,
  Save,
  ShieldCheck,
  Upload,
  X,
} from 'lucide-react'
import { formatSom, parseDecimalInput } from '../lib/orders.ts'
import {
  DEFAULT_PARTNER_NAMES,
  DEFAULT_SHARES,
  getPartnerName,
  MAX_PARTNER_NAME_LENGTH,
  PARTNERS,
} from '../lib/payouts.ts'
import { parseCakeNotesData, STORAGE_VERSION } from '../lib/storage.ts'
import {
  buildBackupFileName,
  buildSummaryReport,
  calculateSummary,
  formatShareSum,
  shareToInput,
  SUMMARY_PERIOD_OPTIONS,
  validatePartnerSettings,
} from '../lib/summary.ts'
import type { SummaryPeriod } from '../lib/summary.ts'
import type {
  CakeNotesData,
  PartnerId,
  PartnerNames,
  PayoutShares,
} from '../types.ts'
import './SummaryPage.css'

interface SummaryPageProps {
  orders: CakeNotesData['orders']
  shares: PayoutShares
  partnerNames: PartnerNames
  onSettingsChange: (shares: PayoutShares, partnerNames: PartnerNames) => void
  onImportData: (data: CakeNotesData) => void
}

interface SettingsDraft {
  names: PartnerNames
  shares: Record<PartnerId, string>
}

type ToastKind = 'success' | 'error'

interface ToastState {
  kind: ToastKind
  text: string
}

interface BackupMessage {
  kind: ToastKind
  text: string
}

function createSettingsDraft(
  shares: PayoutShares,
  partnerNames: PartnerNames,
): SettingsDraft {
  return {
    names: {
      sister: partnerNames.sister,
      aisuluu: partnerNames.aisuluu,
      begimai: partnerNames.begimai,
    },
    shares: {
      sister: shareToInput(shares.sister),
      aisuluu: shareToInput(shares.aisuluu),
      begimai: shareToInput(shares.begimai),
    },
  }
}

function getSettingsKey(
  shares: PayoutShares,
  partnerNames: PartnerNames,
): string {
  return [
    shares.sister,
    shares.aisuluu,
    shares.begimai,
    partnerNames.sister,
    partnerNames.aisuluu,
    partnerNames.begimai,
  ].join('\u0001')
}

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

interface SharesSettingsCardProps {
  shares: PayoutShares
  partnerNames: PartnerNames
  onSettingsChange: (shares: PayoutShares, partnerNames: PartnerNames) => void
  onShowToast: (kind: ToastKind, text: string) => void
}

function SharesSettingsCard({
  shares,
  partnerNames,
  onSettingsChange,
  onShowToast,
}: SharesSettingsCardProps) {
  const [draft, setDraft] = useState<SettingsDraft>(() =>
    createSettingsDraft(shares, partnerNames),
  )
  const [settingsError, setSettingsError] = useState<string | null>(null)

  const parsedShares = useMemo<PayoutShares>(
    () => ({
      sister: parseDecimalInput(draft.shares.sister),
      aisuluu: parseDecimalInput(draft.shares.aisuluu),
      begimai: parseDecimalInput(draft.shares.begimai),
    }),
    [draft.shares],
  )

  const parsedSum =
    parsedShares.sister + parsedShares.aisuluu + parsedShares.begimai
  const isParsedSumValid = Math.abs(parsedSum - 100) <= 1e-6

  function updateName(partnerId: PartnerId, value: string) {
    setDraft((previous) => ({
      ...previous,
      names: { ...previous.names, [partnerId]: value },
    }))
    setSettingsError(null)
  }

  function updateShare(partnerId: PartnerId, value: string) {
    setDraft((previous) => ({
      ...previous,
      shares: { ...previous.shares, [partnerId]: value },
    }))
    setSettingsError(null)
  }

  function handleSaveSettings(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()

    const names: PartnerNames = {
      sister: draft.names.sister.trim(),
      aisuluu: draft.names.aisuluu.trim(),
      begimai: draft.names.begimai.trim(),
    }
    const nextShares: PayoutShares = { ...parsedShares }
    const validationError = validatePartnerSettings(names, nextShares)

    if (validationError) {
      setSettingsError(validationError)
      return
    }

    setSettingsError(null)
    setDraft(createSettingsDraft(nextShares, names))
    onSettingsChange(nextShares, names)
    onShowToast('success', 'Настройки сохранены')
  }

  function handleResetShares() {
    const names: PartnerNames = {
      sister: partnerNames.sister,
      aisuluu: partnerNames.aisuluu,
      begimai: partnerNames.begimai,
    }

    setDraft(createSettingsDraft(DEFAULT_SHARES, names))
    setSettingsError(null)
    onSettingsChange({ ...DEFAULT_SHARES }, names)
    onShowToast('success', 'Сброшено на 50/30/20')
  }

  return (
    <form
      className="summary-card summary-shares"
      onSubmit={handleSaveSettings}
      noValidate
    >
      <h2 className="summary-card__title">Настройка долей</h2>
      <p className="summary-card__hint">
        Имена участниц и их доли в чистом остатке. Сумма долей должна быть
        ровно 100%.
      </p>

      <div className="summary-shares__head" aria-hidden="true">
        <span>Участница</span>
        <span>Доля, %</span>
      </div>

      <div className="summary-shares__rows">
        {PARTNERS.map((partner) => {
          const partnerId = partner.id
          const currentName = getPartnerName(partnerNames, partnerId)

          return (
            <div key={partnerId} className="summary-share-row">
              <input
                className="summary-input"
                type="text"
                autoComplete="off"
                maxLength={MAX_PARTNER_NAME_LENGTH}
                placeholder={DEFAULT_PARTNER_NAMES[partnerId]}
                aria-label={`Имя участницы: ${currentName}`}
                value={draft.names[partnerId]}
                onChange={(event) =>
                  updateName(partnerId, event.target.value)
                }
              />
              <div className="summary-share-percent">
                <input
                  className="summary-input summary-input--percent"
                  type="text"
                  inputMode="decimal"
                  autoComplete="off"
                  placeholder="0"
                  aria-label={`Доля: ${
                    draft.names[partnerId].trim() || currentName
                  }`}
                  value={draft.shares[partnerId]}
                  onChange={(event) =>
                    updateShare(partnerId, event.target.value)
                  }
                />
                <span aria-hidden="true">%</span>
              </div>
            </div>
          )
        })}
      </div>

      <p
        className={`summary-shares__sum${
          isParsedSumValid ? '' : ' is-invalid'
        }`}
        aria-live="polite"
      >
        <span>Сумма долей{!isParsedSumValid && ' · нужно ровно 100%'}</span>
        <strong>{formatShareSum(parsedSum)}%</strong>
      </p>

      {settingsError && (
        <p className="summary-error" role="alert">
          {settingsError}
        </p>
      )}

      <div className="summary-actions">
        <button
          type="submit"
          className="summary-button summary-button--primary"
        >
          <Save size={18} aria-hidden="true" />
          <span>Сохранить доли</span>
        </button>
        <button
          type="button"
          className="summary-button summary-button--secondary"
          onClick={handleResetShares}
        >
          <RotateCcw size={18} aria-hidden="true" />
          <span>Сбросить на 50/30/20</span>
        </button>
      </div>
    </form>
  )
}

export function SummaryPage({
  orders,
  shares,
  partnerNames,
  onSettingsChange,
  onImportData,
}: SummaryPageProps) {
  const [period, setPeriod] = useState<SummaryPeriod>('all')
  const [backupMessage, setBackupMessage] = useState<BackupMessage | null>(null)
  const [toast, setToast] = useState<ToastState | null>(null)
  const toastTimerRef = useRef<number | null>(null)
  const fileInputRef = useRef<HTMLInputElement | null>(null)

  useEffect(() => {
    return () => {
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current)
      }
    }
  }, [])

  const summary = useMemo(
    () => calculateSummary(orders, shares, period),
    [orders, shares, period],
  )

  const reportText = useMemo(
    () => buildSummaryReport(summary, partnerNames),
    [summary, partnerNames],
  )

  function showToast(kind: ToastKind, text: string) {
    setToast({ kind, text })

    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current)
    }

    toastTimerRef.current = window.setTimeout(() => {
      setToast(null)
    }, 2400)
  }

  async function handleCopySummary() {
    const copied = await copyTextToClipboard(reportText)
    showToast(
      copied ? 'success' : 'error',
      copied ? 'Скопировано' : 'Не удалось скопировать',
    )
  }

  function handleDownloadBackup() {
    const payload: CakeNotesData = {
      version: STORAGE_VERSION,
      orders,
      shares,
      partnerNames,
    }
    const fileName = buildBackupFileName()
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: 'application/json;charset=utf-8',
    })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = fileName
    link.style.display = 'none'
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
    window.setTimeout(() => URL.revokeObjectURL(url), 1000)

    setBackupMessage({
      kind: 'success',
      text: `Файл ${fileName} сохранён. Храните копию в «Файлах» или облаке.`,
    })
  }

  function openFilePicker() {
    setBackupMessage(null)

    if (fileInputRef.current) {
      fileInputRef.current.value = ''
      fileInputRef.current.click()
    }
  }

  async function handleFileChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]
    event.target.value = ''

    if (!file) {
      return
    }

    setBackupMessage(null)

    let text: string
    try {
      text = await file.text()
    } catch {
      setBackupMessage({
        kind: 'error',
        text: 'Не удалось прочитать файл. Попробуйте выбрать его ещё раз.',
      })
      return
    }

    let parsed: unknown
    try {
      parsed = JSON.parse(text)
    } catch {
      setBackupMessage({
        kind: 'error',
        text: 'Файл не является корректным JSON. Данные не изменены.',
      })
      return
    }

    const imported = parseCakeNotesData(parsed)
    if (!imported) {
      setBackupMessage({
        kind: 'error',
        text: 'Копия не подходит: это не файл Cake Notes или данные в нём повреждены. Текущие данные не изменены.',
      })
      return
    }

    const confirmed = window.confirm(
      `Заменить текущие данные копией?\n\nВ копии: заказов — ${imported.orders.length}, доли — ${imported.shares.sister}% / ${imported.shares.aisuluu}% / ${imported.shares.begimai}%.\n\nТекущие заказы, доли и имена участниц будут заменены.`,
    )

    if (!confirmed) {
      return
    }

    onImportData(imported)
    setBackupMessage({
      kind: 'success',
      text: `Копия загружена. Заказов из копии: ${imported.orders.length}.`,
    })
    showToast('success', 'Копия загружена')
  }

  return (
    <section className="page summary-page" aria-labelledby="summary-title">
      <header className="summary-header">
        <div className="summary-header__text">
          <h1 id="summary-title" className="page__title">
            Итоги
          </h1>
          <p className="page__lead">
            Сводка по заказам за период, выплаты участницам и резервная копия
            данных.
          </p>
        </div>
        <span className="summary-header__badge" aria-hidden="true">
          <ChartPie size={22} strokeWidth={2.1} />
        </span>
      </header>

      <div className="summary-period">
        <div
          className="summary-period__group"
          role="group"
          aria-label="Период"
        >
          {SUMMARY_PERIOD_OPTIONS.map((option) => {
            const isActive = period === option.id

            return (
              <button
                key={option.id}
                type="button"
                className={`summary-period__button${
                  isActive ? ' is-active' : ''
                }`}
                aria-pressed={isActive}
                onClick={() => setPeriod(option.id)}
              >
                {option.label}
              </button>
            )
          })}
        </div>
        <p className="summary-period__hint">
          Период: {summary.periodLabel} · по дате выдачи заказа
        </p>
      </div>

      <section
        className="summary-card summary-overview"
        aria-labelledby="summary-overview-title"
      >
        <div className="summary-card__head">
          <h2 id="summary-overview-title" className="summary-card__title">
            Сводка за период
          </h2>
          <span className="summary-overview__period">
            {summary.periodLabel}
          </span>
        </div>

        <div className="summary-stats">
          <div className="summary-stat">
            <span className="summary-stat__label">Заказов</span>
            <strong className="summary-stat__value">
              {summary.ordersCount}
            </strong>
          </div>
          <div className="summary-stat">
            <span className="summary-stat__label">Выручка</span>
            <strong className="summary-stat__value">
              {formatSom(summary.revenue)}
            </strong>
          </div>
        </div>

        {summary.ordersCount === 0 && (
          <p className="summary-overview__empty">
            За выбранный период нет активных заказов — суммы равны нулю.
          </p>
        )}

        <dl className="summary-breakdown" aria-label="Расходы за период">
          <div className="summary-breakdown__row">
            <dt>Продукты</dt>
            <dd>{formatSom(summary.expenses.products)}</dd>
          </div>
          <div className="summary-breakdown__row">
            <dt>Декор</dt>
            <dd>{formatSom(summary.expenses.decor)}</dd>
          </div>
          <div className="summary-breakdown__row">
            <dt>Упаковка</dt>
            <dd>{formatSom(summary.expenses.packaging)}</dd>
          </div>
          <div className="summary-breakdown__row summary-breakdown__row--total">
            <dt>Всего расходов</dt>
            <dd>{formatSom(summary.totalExpenses)}</dd>
          </div>
        </dl>

        <div className="summary-remainder">
          <span>Чистый остаток</span>
          <strong
            className={summary.remainder < 0 ? 'is-negative' : undefined}
            aria-live="polite"
          >
            {formatSom(summary.remainder)}
          </strong>
        </div>

        <ul
          className="summary-payouts"
          aria-label="Суммарные выплаты участницам"
        >
          {PARTNERS.map((partner) => {
            const payout = summary.payouts[partner.id]
            const name = getPartnerName(partnerNames, partner.id)
            const share = summary.shares[partner.id]

            return (
              <li key={partner.id} className="summary-payout">
                <span className="summary-payout__name">
                  {name}
                  <span className="summary-payout__share">{share}%</span>
                </span>
                <strong className={payout < 0 ? 'is-negative' : undefined}>
                  {formatSom(payout)}
                </strong>
              </li>
            )
          })}
        </ul>

        {summary.cancelledCount > 0 && (
          <p className="summary-overview__note">
            Отменённые заказы не учтены в суммах: {summary.cancelledCount}.
          </p>
        )}

        <button
          type="button"
          className="summary-copy"
          onClick={handleCopySummary}
        >
          <Copy size={19} aria-hidden="true" />
          <span>Скопировать итоги</span>
        </button>
        <p className="summary-copy__hint">
          Текст для WhatsApp: период, заказы, расходы, остаток и выплаты.
        </p>
      </section>

      <SharesSettingsCard
        key={getSettingsKey(shares, partnerNames)}
        shares={shares}
        partnerNames={partnerNames}
        onSettingsChange={onSettingsChange}
        onShowToast={showToast}
      />

      <section
        className="summary-card summary-backup"
        aria-labelledby="summary-backup-title"
      >
        <div className="summary-card__head">
          <h2 id="summary-backup-title" className="summary-card__title">
            Резервная копия
          </h2>
          <span className="summary-backup__icon" aria-hidden="true">
            <ShieldCheck size={20} />
          </span>
        </div>
        <p className="summary-card__hint">
          Safari на iPhone может очистить данные сайта. Скачайте копию в JSON
          и сохраните её в «Файлах» или облаке — из неё можно восстановить
          заказы, доли и имена.
        </p>

        <div className="summary-actions">
          <button
            type="button"
            className="summary-button summary-button--download"
            onClick={handleDownloadBackup}
          >
            <Download size={18} aria-hidden="true" />
            <span>Скачать копию (JSON)</span>
          </button>
          <button
            type="button"
            className="summary-button summary-button--secondary"
            onClick={openFilePicker}
          >
            <Upload size={18} aria-hidden="true" />
            <span>Загрузить копию (JSON)</span>
          </button>
        </div>

        <input
          ref={fileInputRef}
          className="summary-file-input"
          type="file"
          accept="application/json,.json"
          aria-label="Файл резервной копии JSON"
          tabIndex={-1}
          onChange={handleFileChange}
        />

        {backupMessage && (
          <p
            className={`summary-backup__status summary-backup__status--${backupMessage.kind}`}
            role={backupMessage.kind === 'error' ? 'alert' : 'status'}
          >
            {backupMessage.text}
          </p>
        )}
      </section>

      {toast && (
        <div
          className={`summary-toast summary-toast--${toast.kind}`}
          role="status"
          aria-live="polite"
        >
          {toast.kind === 'success' ? (
            <Check size={18} aria-hidden="true" />
          ) : (
            <X size={18} aria-hidden="true" />
          )}
          <span>{toast.text}</span>
        </div>
      )}
    </section>
  )
}
