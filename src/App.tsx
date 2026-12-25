import { useCallback, useState } from 'react'
import { Cake } from 'lucide-react'
import { BottomNav } from './components/BottomNav.tsx'
import { useCakeNotes } from './hooks/useCakeNotes.ts'
import { CalculatorPage } from './pages/CalculatorPage.tsx'
import { OrdersPage } from './pages/OrdersPage.tsx'
import { SummaryPage } from './pages/SummaryPage.tsx'
import type {
  CakeNotesData,
  Order,
  PartnerNames,
  PayoutShares,
  TabId,
} from './types.ts'
import './App.css'

function App() {
  // Данные загружаются из localStorage при старте и сохраняются при изменениях.
  const [data, setData] = useCakeNotes()
  const [activeTab, setActiveTab] = useState<TabId>('orders')

  const handleOrdersChange = useCallback(
    (orders: Order[]) => {
      setData((previous) => ({ ...previous, orders }))
    },
    [setData],
  )

  const handleSettingsChange = useCallback(
    (shares: PayoutShares, partnerNames: PartnerNames) => {
      setData((previous) => ({ ...previous, shares, partnerNames }))
    },
    [setData],
  )

  const handleImportData = useCallback(
    (imported: CakeNotesData) => {
      setData(imported)
    },
    [setData],
  )

  return (
    <div className="app-shell">
      <header className="app-header">
        <div className="brand">
          <span className="brand__mark" aria-hidden="true">
            <Cake size={24} strokeWidth={2.1} />
          </span>
          <div className="brand__text">
            <p className="brand__eyebrow">Домашние торты</p>
            <p className="brand__name">Cake Notes</p>
          </div>
        </div>

        <span className="local-pill">
          <span className="local-pill__dot" aria-hidden="true" />
          На устройстве
        </span>
      </header>

      <main className="app-main">
        {activeTab === 'orders' && (
          <OrdersPage
            orders={data.orders}
            shares={data.shares}
            partnerNames={data.partnerNames}
            onOrdersChange={handleOrdersChange}
          />
        )}
        {activeTab === 'calculator' && (
          <CalculatorPage
            shares={data.shares}
            partnerNames={data.partnerNames}
          />
        )}
        {activeTab === 'summary' && (
          <SummaryPage
            orders={data.orders}
            shares={data.shares}
            partnerNames={data.partnerNames}
            onSettingsChange={handleSettingsChange}
            onImportData={handleImportData}
          />
        )}
      </main>

      <BottomNav activeTab={activeTab} onChange={setActiveTab} />
    </div>
  )
}

export default App
