import { useEffect, useState } from 'react'
import { Icon } from '../../lib/icons'
import { disablePush, enablePush, pushState, type PushState } from '../../lib/push'

// Activation des alertes « danger immédiat » sur ce téléphone.
export function AlertsCard({ tenantId }: { tenantId: string }) {
  const [state, setState] = useState<PushState>()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string>()

  useEffect(() => { void pushState(tenantId).then(setState).catch(() => setState('unsupported')) }, [tenantId])

  const run = async (fn: (t: string) => Promise<PushState>) => {
    setBusy(true)
    setError(undefined)
    try { setState(await fn(tenantId)) } catch (e) { setError(e instanceof Error ? e.message : String(e)) } finally { setBusy(false) }
  }

  if (!state) return null
  if (state === 'on') {
    return (
      <div className="card alerts on">
        <span className="ic"><Icon name="bell" /></span>
        <div className="grow small"><strong>Alertes danger activées</strong> sur cet appareil.</div>
        <button className="link small" disabled={busy} onClick={() => void run(disablePush)}>Désactiver</button>
      </div>
    )
  }
  if (state !== 'off') {
    // Rien à activer ici : une ligne repliée suffit, le détail s'ouvre au toucher.
    return (
      <details className="card alerts compact">
        <summary><Icon name="bell" size={18} /> Alertes danger indisponibles sur cet appareil</summary>
        <p className="small">
          {state === 'denied' && 'Les notifications sont bloquées pour ce site : autorisez-les dans les réglages du navigateur.'}
          {state === 'ios-install' && 'Sur iPhone : ajoutez d\'abord l\'appli à l\'écran d\'accueil (Partager → Sur l\'écran d\'accueil), puis ouvrez-la depuis l\'icône.'}
          {state === 'unsupported' && 'Ce navigateur ne permet pas les notifications. Essayez Chrome, ou l\'appli installée.'}
        </p>
      </details>
    )
  }
  return (
    <div className="card alerts">
      <span className="ic"><Icon name="bell" /></span>
      <div className="grow small">
        <strong>Être prévenu immédiatement d'un danger</strong>
        <div>Recevez une notification sur ce téléphone dès qu'un joueur signale un danger.</div>
        {error && <div className="error">{error}</div>}
      </div>
      <button className="btn small" disabled={busy} onClick={() => void run(enablePush)}>{busy ? '…' : 'Activer'}</button>
    </div>
  )
}
