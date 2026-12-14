// Icônes « golf » au trait, sobres, qui prennent la couleur du texte.
import type { CSSProperties, ReactNode } from 'react'

const PATHS: Record<string, ReactNode> = {
  flag: <><path d="M12 17V3l7 3-7 3" /><ellipse cx="12" cy="18" rx="8" ry="3" /></>,
  pin: <><path d="M12 21s-7-6.2-7-11a7 7 0 0 1 14 0c0 4.8-7 11-7 11z" /><circle cx="12" cy="10" r="2.5" /></>,
  house: <><path d="M3 11l9-6 9 6" /><path d="M5 10v10h14V10" /><path d="M10 20v-5h4v5" /></>,
  trophy: <><path d="M8 4h8v5a4 4 0 0 1-8 0z" /><path d="M8 6H5a3 3 0 0 0 3 4M16 6h3a3 3 0 0 1-3 4" /><path d="M12 13v4M9 20h6" /></>,
  card: <><rect x="5" y="3" width="14" height="18" rx="2" /><path d="M9 8h6M9 12h6M9 16h3" /></>,
  rake: <><path d="M3 18c3-3.5 15-3.5 18 0" /><path d="M15 3l-4.5 11" /><path d="M8 12.5l5 2" /></>,
  drop: <path d="M12 3s6 7 6 11a6 6 0 0 1-12 0c0-4 6-11 6-11z" />,
  tree: <><path d="M12 3l6 9H6z" /><path d="M12 12v9" /></>,
  sign: <><path d="M12 21V3" /><path d="M5 5h11l3 3-3 3H5z" /></>,
  alert: <><path d="M12 3l10 18H2z" /><path d="M12 10v5M12 18v.5" /></>,
  teeball: <><circle cx="12" cy="7" r="4" /><path d="M8.5 12.5h7l-2 2V21h-3v-6.5z" /></>,
  camera: <><path d="M4 8h3l2-3h6l2 3h3v11H4z" /><circle cx="12" cy="13" r="3.5" /></>,
  power: <><path d="M12 3v8" /><path d="M6.3 6.8a8 8 0 1 0 11.4 0" /></>,
  bell: <><path d="M6 16V11a6 6 0 0 1 12 0v5l2 2H4z" /><path d="M10 20a2 2 0 0 0 4 0" /></>,
  users: <><circle cx="9" cy="8" r="3.5" /><path d="M2.5 20a6.5 6.5 0 0 1 13 0" /><path d="M16 4.5a3.5 3.5 0 0 1 0 7M18 14a6 6 0 0 1 3.5 6" /></>,
  chev: <path d="M9 6l6 6-6 6" />,
}

export type IconName = keyof typeof PATHS

export function Icon({ name, size = 22, stroke = 1.8, style }: { name: IconName; size?: number; stroke?: number; style?: CSSProperties }) {
  return (
    <svg className="svg-ic" aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor"
      strokeWidth={stroke} strokeLinecap="round" strokeLinejoin="round" style={style}>
      {PATHS[name]}
    </svg>
  )
}

// Catégories par défaut → icône au trait. Une catégorie créée par le golf garde son emoji.
const CATEGORY_ICONS: Record<string, IconName> = {
  bunker: 'rake', green: 'flag', arrosage: 'drop', arbre: 'tree', signaletique: 'sign', danger: 'alert',
}

export function CategoryIcon({ cat, size = 22 }: { cat?: { id: string; icon: string } | null; size?: number }) {
  const name = cat ? CATEGORY_ICONS[cat.id] : undefined
  if (name) return <Icon name={name} size={size} />
  return <>{cat?.icon ?? '📌'}</>
}

/** Numéro de trou dessiné comme une balle de golf. */
export function HoleBall({ hole, size }: { hole: number | string; size?: 'sm' | 'lg' }) {
  return <span className={`hole-ball ${size ?? ''}`} aria-label={`Trou ${hole}`}>{hole}</span>
}
