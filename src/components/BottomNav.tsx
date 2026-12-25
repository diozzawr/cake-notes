import { TABS } from '../tabs.ts'
import type { TabId } from '../types.ts'

interface BottomNavProps {
  activeTab: TabId
  onChange: (tab: TabId) => void
}

export function BottomNav({ activeTab, onChange }: BottomNavProps) {
  return (
    <nav className="bottom-nav" aria-label="Основная навигация">
      <ul className="bottom-nav__list">
        {TABS.map(({ id, label, icon: Icon }) => {
          const isActive = id === activeTab

          return (
            <li key={id} className="bottom-nav__item">
              <button
                type="button"
                className={`bottom-nav__button${isActive ? ' is-active' : ''}`}
                aria-current={isActive ? 'page' : undefined}
                onClick={() => onChange(id)}
              >
                <span className="bottom-nav__icon" aria-hidden="true">
                  <Icon size={22} strokeWidth={isActive ? 2.3 : 1.9} />
                </span>
                <span className="bottom-nav__label">{label}</span>
              </button>
            </li>
          )
        })}
      </ul>
    </nav>
  )
}
