import { useEffect, useMemo, useRef, useState } from 'react'
import {
  Calculator,
  Check,
  ChevronDown,
  Copy,
  RotateCcw,
  Sparkles,
  X,
} from 'lucide-react'
import {
  buildCalculatorReport,
  CALCULATOR_EXAMPLE,
  calculateDiameterRecalc,
  formatDecimal,
  formatPercentChange,
} from '../lib/calculator.ts'
import { formatSom, formatWeight, parseDecimalInput } from '../lib/orders.ts'
import {
  calculatePayouts,
  DEFAULT_SHARES,
  getPartnerName,
  PARTNERS,
  roundSom,
} from '../lib/payouts.ts'
import type {
  PartnerNames,
  PayoutResult,
  PayoutShares,
} from '../types.ts'
import './CalculatorPage.css'

interface CalculatorPageProps {
  shares: PayoutShares
  partnerNames: PartnerNames
}

interface CalculatorValues {
  price: string
  products: string
  decor: string
  packaging: string
}

interface DiameterValues {
  oldDiameter: string
  newDiameter: string
  baseWeight: string
  baseCost: string
}

const EMPTY_VALUES: CalculatorValues = {
  price: '',
  products: '',
  decor: '',
  packaging: '',
}

const EMPTY_DIAMETER_VALUES: DiameterValues = {
  oldDiameter: '',
  newDiameter: '',
  baseWeight: '',
  baseCost: '',
}

type CopyStatus = 'idle' | 'copied' | 'error'

function calculateSafePayouts(
  price: number,
  expenses: { products: number; decor: number; packaging: number },
  shares: PayoutShares,
): PayoutResult {
  try {
    return calculatePayouts(price, expenses, shares)
  } catch {
    return calculatePayouts(price, expenses, DEFAULT_SHARES)
  }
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

export function CalculatorPage({
  shares,
  partnerNames,
}: CalculatorPageProps) {
  const [values, setValues] = useState<CalculatorValues>(EMPTY_VALUES)
  const [diameter, setDiameter] =
    useState<DiameterValues>(EMPTY_DIAMETER_VALUES)
  const [diameterOpen, setDiameterOpen] = useState(false)
  const [copyStatus, setCopyStatus] = useState<CopyStatus>('idle')
  const copyTimerRef = useRef<number | null>(null)

  useEffect(() => {
    return () => {
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current)
      }
    }
  }, [])

  const price = roundSom(parseDecimalInput(values.price))

  const expenses = useMemo(
    () => ({
      products: roundSom(parseDecimalInput(values.products)),
      decor: roundSom(parseDecimalInput(values.decor)),
      packaging: roundSom(parseDecimalInput(values.packaging)),
    }),
    [values.products, values.decor, values.packaging],
  )

  const result = useMemo(
    () => calculateSafePayouts(price, expenses, shares),
    [price, expenses, shares],
  )

  const reportText = useMemo(
    () => buildCalculatorReport(result, partnerNames),
    [result, partnerNames],
  )

  const diameterResult = useMemo(
    () =>
      calculateDiameterRecalc({
        oldDiameter: parseDecimalInput(diameter.oldDiameter),
        newDiameter: parseDecimalInput(diameter.newDiameter),
        baseWeight: parseDecimalInput(diameter.baseWeight),
        baseCost: parseDecimalInput(diameter.baseCost),
      }),
    [diameter],
  )

  function updateField(field: keyof CalculatorValues, value: string) {
    setValues((previous) => ({ ...previous, [field]: value }))
  }

  function updateDiameter(field: keyof DiameterValues, value: string) {
    setDiameter((previous) => ({ ...previous, [field]: value }))
  }

  function applyExample() {
    setValues({ ...CALCULATOR_EXAMPLE })
  }

  function resetCalculator() {
    setValues(EMPTY_VALUES)
  }

  async function handleCopyReport() {
    const copied = await copyTextToClipboard(reportText)
    setCopyStatus(copied ? 'copied' : 'error')

    if (copyTimerRef.current !== null) {
      window.clearTimeout(copyTimerRef.current)
    }

    copyTimerRef.current = window.setTimeout(() => {
      setCopyStatus('idle')
    }, 2200)
  }

  return (
    <section className="page calculator-page" aria-labelledby="calculator-title">
      <header className="calculator-header">
        <div className="calculator-header__text">
          <h1 id="calculator-title" className="page__title">
            Калькулятор
          </h1>
          <p className="page__lead">
            Быстрый расчёт торта: расходы, чистый остаток и выплаты по долям.
          </p>
        </div>
        <span className="calculator-header__badge" aria-hidden="true">
          <Calculator size={22} strokeWidth={2.1} />
        </span>
      </header>

      <section className="calc-card" aria-label="Параметры расчёта">
        <div className="calc-field">
          <label className="calc-label" htmlFor="calc-price">
            Цена продажи, сом
          </label>
          <input
            id="calc-price"
            className="calc-input"
            type="text"
            inputMode="decimal"
            placeholder="0"
            autoComplete="off"
            value={values.price}
            onChange={(event) => updateField('price', event.target.value)}
          />
        </div>

        <div className="calc-grid calc-grid--2">
          <div className="calc-field">
            <label className="calc-label" htmlFor="calc-products">
              Продукты, сом
            </label>
            <input
              id="calc-products"
              className="calc-input"
              type="text"
              inputMode="decimal"
              placeholder="0"
              autoComplete="off"
              value={values.products}
              onChange={(event) => updateField('products', event.target.value)}
            />
          </div>

          <div className="calc-field">
            <label className="calc-label" htmlFor="calc-decor">
              Декор, сом
            </label>
            <input
              id="calc-decor"
              className="calc-input"
              type="text"
              inputMode="decimal"
              placeholder="0"
              autoComplete="off"
              value={values.decor}
              onChange={(event) => updateField('decor', event.target.value)}
            />
          </div>
        </div>

        <div className="calc-field">
          <label className="calc-label" htmlFor="calc-packaging">
            Упаковка / студия, сом
          </label>
          <input
            id="calc-packaging"
            className="calc-input"
            type="text"
            inputMode="decimal"
            placeholder="0"
            autoComplete="off"
            value={values.packaging}
            onChange={(event) => updateField('packaging', event.target.value)}
          />
        </div>

        <div className="calc-actions">
          <button
            type="button"
            className="calc-button calc-button--example"
            onClick={applyExample}
          >
            <Sparkles size={18} aria-hidden="true" />
            <span>Подставить пример (3200 / 1850)</span>
          </button>
          <button
            type="button"
            className="calc-button calc-button--reset"
            onClick={resetCalculator}
          >
            <RotateCcw size={18} aria-hidden="true" />
            <span>Сбросить</span>
          </button>
        </div>
      </section>

      <section
        className="calc-card calc-result"
        aria-labelledby="calc-result-title"
      >
        <h2 id="calc-result-title" className="calc-card__title">
          Расчёт
        </h2>

        <dl className="calc-result__list">
          <div className="calc-result__row">
            <dt>Цена продажи</dt>
            <dd>{formatSom(result.price)}</dd>
          </div>
          <div className="calc-result__row">
            <dt>Продукты</dt>
            <dd>{formatSom(result.expenses.products)}</dd>
          </div>
          <div className="calc-result__row">
            <dt>Декор</dt>
            <dd>{formatSom(result.expenses.decor)}</dd>
          </div>
          <div className="calc-result__row">
            <dt>Упаковка / студия</dt>
            <dd>{formatSom(result.expenses.packaging)}</dd>
          </div>
          <div className="calc-result__row calc-result__row--total">
            <dt>Общие расходы</dt>
            <dd>{formatSom(result.totalExpenses)}</dd>
          </div>
        </dl>

        <div className="calc-result__remainder">
          <span>Чистый остаток</span>
          <strong
            className={result.remainder < 0 ? 'is-negative' : undefined}
            aria-live="polite"
          >
            {formatSom(result.remainder)}
          </strong>
        </div>

        <ul className="calc-result__payouts" aria-label="Выплаты по долям">
          {PARTNERS.map((partner) => {
            const payout = result.payouts[partner.id]

            return (
              <li key={partner.id} className="calc-result__payout">
                <span className="calc-result__payout-name">
                  {getPartnerName(partnerNames, partner.id)}
                  <span className="calc-result__share">
                    {result.shares[partner.id]}%
                  </span>
                </span>
                <strong className={payout < 0 ? 'is-negative' : undefined}>
                  {formatSom(payout)}
                </strong>
              </li>
            )
          })}
        </ul>

        <button
          type="button"
          className="calc-copy"
          onClick={handleCopyReport}
        >
          {copyStatus === 'copied' ? (
            <Check size={19} aria-hidden="true" />
          ) : (
            <Copy size={19} aria-hidden="true" />
          )}
          <span>Скопировать отчёт</span>
        </button>
        <p className="calc-copy__hint">
          Текст для WhatsApp: цена, расходы, остаток и выплаты каждой.
        </p>
      </section>

      <section className="calc-card calc-diameter">
        <button
          type="button"
          className="calc-diameter__toggle"
          aria-expanded={diameterOpen}
          aria-controls="calc-diameter-panel"
          onClick={() => setDiameterOpen((open) => !open)}
        >
          <span className="calc-diameter__toggle-text">
            <span className="calc-diameter__title">
              Пересчёт по диаметру формы
            </span>
            <span className="calc-diameter__formula">
              (D новый / D старый)²
            </span>
          </span>
          <ChevronDown
            className={`calc-diameter__chevron${diameterOpen ? ' is-open' : ''}`}
            size={20}
            aria-hidden="true"
          />
        </button>

        {diameterOpen && (
          <div id="calc-diameter-panel" className="calc-diameter__body">
            <div className="calc-grid calc-grid--2">
              <div className="calc-field">
                <label className="calc-label" htmlFor="calc-old-diameter">
                  Старый диаметр, см
                </label>
                <input
                  id="calc-old-diameter"
                  className="calc-input"
                  type="text"
                  inputMode="decimal"
                  placeholder="Например, 20"
                  autoComplete="off"
                  value={diameter.oldDiameter}
                  onChange={(event) =>
                    updateDiameter('oldDiameter', event.target.value)
                  }
                />
              </div>

              <div className="calc-field">
                <label className="calc-label" htmlFor="calc-new-diameter">
                  Новый диаметр, см
                </label>
                <input
                  id="calc-new-diameter"
                  className="calc-input"
                  type="text"
                  inputMode="decimal"
                  placeholder="Например, 28"
                  autoComplete="off"
                  value={diameter.newDiameter}
                  onChange={(event) =>
                    updateDiameter('newDiameter', event.target.value)
                  }
                />
              </div>
            </div>

            <div className="calc-grid calc-grid--2">
              <div className="calc-field">
                <label className="calc-label" htmlFor="calc-base-weight">
                  Вес старого торта, кг
                </label>
                <input
                  id="calc-base-weight"
                  className="calc-input"
                  type="text"
                  inputMode="decimal"
                  placeholder="Например, 2"
                  autoComplete="off"
                  value={diameter.baseWeight}
                  onChange={(event) =>
                    updateDiameter('baseWeight', event.target.value)
                  }
                />
              </div>

              <div className="calc-field">
                <label className="calc-label" htmlFor="calc-base-cost">
                  Себестоимость, сом
                </label>
                <input
                  id="calc-base-cost"
                  className="calc-input"
                  type="text"
                  inputMode="decimal"
                  placeholder="Например, 1850"
                  autoComplete="off"
                  value={diameter.baseCost}
                  onChange={(event) =>
                    updateDiameter('baseCost', event.target.value)
                  }
                />
              </div>
            </div>

            <div className="calc-diameter__result" aria-live="polite">
              {diameterResult ? (
                <>
                  <div className="calc-diameter__row">
                    <span>Коэффициент</span>
                    <strong>
                      {formatDecimal(diameterResult.coefficient)}
                    </strong>
                  </div>
                  <div className="calc-diameter__row">
                    <span>Во сколько раз больше продуктов</span>
                    <strong>
                      × {formatDecimal(diameterResult.coefficient)}
                    </strong>
                  </div>
                  <div className="calc-diameter__row">
                    <span>Изменение расхода</span>
                    <strong>
                      {formatPercentChange(diameterResult.percentChange)}
                    </strong>
                  </div>
                  <div className="calc-diameter__row">
                    <span>Новый вес</span>
                    <strong>
                      {diameterResult.newWeight !== null
                        ? formatWeight(diameterResult.newWeight)
                        : '—'}
                    </strong>
                  </div>
                  <div className="calc-diameter__row">
                    <span>Новая себестоимость</span>
                    <strong>
                      {diameterResult.newCost !== null
                        ? formatSom(diameterResult.newCost)
                        : '—'}
                    </strong>
                  </div>
                  {(diameterResult.newWeight === null ||
                    diameterResult.newCost === null) && (
                    <p className="calc-diameter__hint">
                      Укажите вес и себестоимость старого торта, чтобы оценить
                      новые значения.
                    </p>
                  )}
                </>
              ) : (
                <p className="calc-diameter__hint">
                  Введите старый и новый диаметр формы (больше 0), чтобы увидеть
                  коэффициент.
                </p>
              )}
            </div>
          </div>
        )}
      </section>

      {copyStatus !== 'idle' && (
        <div className="calc-toast" role="status" aria-live="polite">
          {copyStatus === 'copied' ? (
            <>
              <Check size={18} aria-hidden="true" />
              <span>Скопировано</span>
            </>
          ) : (
            <>
              <X size={18} aria-hidden="true" />
              <span>Не удалось скопировать</span>
            </>
          )}
        </div>
      )}
    </section>
  )
}
