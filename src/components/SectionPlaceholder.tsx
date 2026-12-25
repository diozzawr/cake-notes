import type { LucideIcon } from 'lucide-react'

interface SectionPlaceholderProps {
  id: string
  step: number
  title: string
  lead: string
  icon: LucideIcon
  features: readonly string[]
}

export function SectionPlaceholder({
  id,
  step,
  title,
  lead,
  icon: Icon,
  features,
}: SectionPlaceholderProps) {
  const titleId = `${id}-title`

  return (
    <section className="page" aria-labelledby={titleId}>
      <header className="page__header">
        <span className="step-badge">Шаг {step}</span>
        <h1 id={titleId} className="page__title">
          {title}
        </h1>
        <p className="page__lead">{lead}</p>
      </header>

      <div className="soon-card">
        <span className="soon-card__icon" aria-hidden="true">
          <Icon size={28} strokeWidth={2} />
        </span>

        <div className="soon-card__body">
          <h2 className="soon-card__title">Раздел в разработке</h2>
          <p className="soon-card__text">В этой вкладке появятся:</p>
          <ul className="soon-card__list">
            {features.map((feature) => (
              <li key={feature}>{feature}</li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  )
}
