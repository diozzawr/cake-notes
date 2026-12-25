import { Calculator, ChartPie, ClipboardList } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import type { TabId } from './types.ts'

export interface TabDefinition {
  id: TabId
  label: string
  icon: LucideIcon
}

export const TABS: readonly TabDefinition[] = [
  { id: 'orders', label: 'Заказы', icon: ClipboardList },
  { id: 'calculator', label: 'Калькулятор', icon: Calculator },
  { id: 'summary', label: 'Итоги', icon: ChartPie },
]
