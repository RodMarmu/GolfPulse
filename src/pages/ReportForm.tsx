import { useEffect, useRef, useState } from 'react'
import { CategoryIcon, Icon } from '../lib/icons'
import { Navigate, useNavigate, useSearchParams } from 'react-router-dom'
import { categoriesOf, categoryOf } from '../lib/categories'
import { supabase } from '../lib/supabase'
import { Camera } from './Camera'
import { useTenant } from '../lib/useTenant'
import { addReport, meToo } from '../lib/reports'
import { useOnline } from '../lib/useOnline'
import { getPreciseFix, USEFUL_ACCURACY_M, type Fix } from '../lib/geo'
import { guessHole, rememberHole } from '../lib/holeGuess'

type GeoState = { state: 'pending' } | { state: 'ok'; fix: Fix } | { state: 'off'; reason: string }
type Issue = { ticket_id: string; category: string; status: string; report_count: number; summary: string | null; urgent: boolean; public_note?: string | null }
const STATUS: Record<string, string> = { nouveau: 'Signalé', pris_en_compte: 'Pris en compte', en_cours: 'En cours de traitement' }

// Réduit la photo avant stockage pour rester léger hors-ligne.
async function compress(file: File, max = 1280): Promise<string> {
  const bmp = await createImageBitmap(file)
  const scale = Math.min(1, max / Math.max(bmp.width, bmp.height))
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(bmp.width * scale)
  canvas.height = Math.round(bmp.height * scale)
  canvas.getContext('2d')!.drawImage(bmp, 0, 0, canvas.width, canvas.height)
  return canvas.toDataURL('image/jpeg', 0.75)
}

export function ReportForm() {
  const online = useOnline()
  const tenant = useTenant()
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const fromQr = params.get('qr') === '1'
  const holes = tenant?.holes ?? 18
  // Trou pré-rempli : QR du départ, sinon deviné d'après le dernier trou connu. Sinon on le demande.
  const [initial] = useState(() => {
    const n = Number(params.get('trou'))
    if (n >= 1 && n <= holes) return { hole: n, how: fromQr ? 'qr' : 'lien' } as const
    const g = guessHole(tenant?.slug, holes)
    return g ? { hole: g, how: 'devine' } as const : { hole: null, how: 'aucun' } as const
  })
  const [hole, setHoleState] = useState<number | null>(initial.hole)
  const [holeTouched, setHoleTouched] = useState(false)
  const [pickHole, setPickHole] = useState(initial.hole === null)
  const setHole = (n: number) => { setHoleState(n); setHoleTouched(true); setPickHole(false) }

  // Position GPS jointe au signalement : demandée dès l'ouverture pour être prête à l'envoi.
  const [geo, setGeo] = useState<GeoState>({ state: 'pending' })
  const fixPromise = useRef<Promise<Fix | null>>(null)
  const locate = () => {
    setGeo({ state: 'pending' })
    const p = getPreciseFix().then(
      (fix) => {
        if (fix.accuracy > USEFUL_ACCURACY_M) { setGeo({ state: 'off', reason: 'trop imprécise' }); return null }
        setGeo({ state: 'ok', fix }); return fix
      },
      (e: Error) => { setGeo({ state: 'off', reason: e.message === 'refus' ? 'refusée' : 'introuvable' }); return null },
    )
    fixPromise.current = p
  }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { locate() }, [])
  useEffect(() => { if (fromQr && tenant?.slug && initial.hole) rememberHole(tenant.slug, initial.hole) }, [fromQr, tenant?.slug, initial.hole])
  const [category, setCategory] = useState<string | null>(null)
  const [description, setDescription] = useState('')
  const [photo, setPhoto] = useState<string>()
  const [camera, setCamera] = useState(false)
  const nativeCamera = useRef<HTMLInputElement>(null)
  const gallery = useRef<HTMLInputElement>(null)
  const [issues, setIssues] = useState<{ hole: number; list: Issue[] }>()
  const [busy, setBusy] = useState<string>()
  const [meTooError, setMeTooError] = useState<string>()
  const confirmIssue = async (i: Issue) => {
    setBusy(i.ticket_id); setMeTooError(undefined)
    try {
      const added = await meToo(i, hole!)
      if (slug) rememberHole(slug, hole!)
      navigate(added ? '/?merci=moi-aussi' : '/?merci=deja')
    } catch {
      setMeTooError('Impossible pour le moment. Réessaie avec du réseau.')
      setBusy(undefined)
    }
  }

  // Problèmes déjà signalés sur ce trou (si le réseau le permet).
  const slug = tenant?.slug
  useEffect(() => {
    if (!slug || !online || hole === null) return
    let alive = true
    supabase.rpc('open_issues', { p_tenant_slug: slug, p_hole: hole }).then(({ data }) => {
      if (alive) setIssues({ hole, list: (data as Issue[] | null) ?? [] })
    })
    return () => { alive = false }
  }, [slug, hole, online])
  const known = issues?.hole === hole ? issues.list : []
  const pickFile = async (f: File | undefined) => { if (f) setPhoto(await compress(f)) }

  const [sending, setSending] = useState(false)

  // Golf pas encore inscrit : l'accueil propose de le recommander.
  if (tenant && !tenant.active) return <Navigate to="/" replace />

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!category || hole === null || sending) return
    setSending(true)
    // Position pas encore trouvée : on l'attend au plus 3 secondes, puis on envoie sans.
    const fix = geo.state === 'ok' ? geo.fix
      : await Promise.race([fixPromise.current ?? Promise.resolve(null), new Promise<null>((r) => setTimeout(() => r(null), 3000))])
    addReport({ hole, category, description, photo, ...(fix ? { lat: fix.lat, lng: fix.lng, accuracy: fix.accuracy } : {}) })
    if (slug) rememberHole(slug, hole)
    navigate(online ? '/?merci=1' : '/?merci=hors-ligne')
  }

  const holeHint = holeTouched ? null
    : initial.how === 'qr' ? '📍 Trou rempli grâce au QR code du départ.'
    : initial.how === 'devine' ? 'Trou deviné d\'après ton dernier trou connu. Pas le bon ? Touche-le.'
    : null

  return (
    <form onSubmit={(e) => void submit(e)} className="form express">
      <div className="express-head">
        <h2>Signaler ici</h2>
        {hole !== null && (
          <button type="button" className={`hole-chip ${pickHole ? 'open' : ''}`} onClick={() => setPickHole(!pickHole)}
            aria-expanded={pickHole} aria-label={`Trou ${hole}, changer`}>
            Trou {hole} <span aria-hidden="true">✎</span>
          </button>
        )}
      </div>
      {holeHint && !pickHole && <p className="hint qr-hint">{holeHint}</p>}
      {pickHole && (
        <>
          <label id="hole-label">{hole === null ? 'Sur quel trou es-tu ?' : 'Changer de trou'}</label>
          <div className="hole-grid" role="group" aria-labelledby="hole-label">
            {Array.from({ length: holes }, (_, i) => (
              <button type="button" key={i + 1} className={`ball ${hole === i + 1 ? 'sel' : ''}`} aria-pressed={hole === i + 1}
                onClick={() => setHole(i + 1)}>{i + 1}</button>
            ))}
          </div>
        </>
      )}
      <p className={`geo-status small ${geo.state}`}>
        {geo.state === 'pending' ? '📍 Recherche de ta position…'
          : geo.state === 'ok' ? <>📍 Ta position sera jointe (± {geo.fix.accuracy} m) : la direction verra l'endroit exact.</>
          : <>📍 Position {geo.reason} : le signalement partira sans.{geo.reason !== 'refusée' && <> <button type="button" className="link small" onClick={locate}>Réessayer</button></>}</>}
      </p>

      {hole !== null && known.length > 0 && (
        <div className="card known">
          <strong>⚠️ Déjà signalé au trou {hole}</strong>
          <ul>
            {known.map((i) => (
              <li key={i.ticket_id} className={category === i.category ? 'match' : ''}>
                <span><CategoryIcon cat={categoryOf(i.category)} size={16} /> <strong>{categoryOf(i.category)?.label ?? i.category}</strong>
                  {i.summary ? ` : ${i.summary}` : ''}</span>
                <span className="small muted">
                  {i.report_count} signalement{i.report_count > 1 ? 's' : ''} · {STATUS[i.status] ?? i.status}
                </span>
                {i.public_note && <span className="small public-msg">💬 La direction : {i.public_note}</span>}
                {online && (
                  <button type="button" className="metoo" disabled={!!busy} onClick={() => void confirmIssue(i)}>
                    {busy === i.ticket_id ? '…' : '👍 Moi aussi'}
                  </button>
                )}
              </li>
            ))}
          </ul>
          {meTooError && <p className="error small">{meTooError}</p>}
          <p className="small">Même problème ? Touche <strong>👍 Moi aussi</strong> : ça suffit pour montrer à la direction que c'est important.</p>
        </div>
      )}

      <label>Quel problème ?</label>
      <div className="cat-grid">
        {categoriesOf(tenant).filter((c) => !c.hidden).map((c) => (
          <button
            type="button"
            key={c.id}
            className={`cat ${category === c.id ? 'sel' : ''} ${c.urgent ? 'urgent' : ''}`}
            onClick={() => setCategory(c.id)}
            aria-pressed={category === c.id}
          >
            <span className="ic"><CategoryIcon cat={c} size={26} /></span>
            {c.label}
          </button>
        ))}
      </div>

      <label>Photo et précisions <span className="optional">(facultatif)</span></label>
      {photo ? (
        <div className="photo-preview">
          <img src={photo} alt="Aperçu de la photo" className="preview" />
          <div className="row-gap">
            <button type="button" className="btn small" onClick={() => setCamera(true)}>📷 Reprendre</button>
            <button type="button" className="link small" onClick={() => setPhoto(undefined)}>Supprimer</button>
          </div>
        </div>
      ) : (
        <div className="photo-buttons">
          <button type="button" className="btn photo-take" onClick={() => setCamera(true)}><Icon name="camera" size={20} /> Prendre une photo</button>
          <button type="button" className="btn ghost" onClick={() => gallery.current?.click()}>Galerie</button>
        </div>
      )}
      <input ref={nativeCamera} type="file" accept="image/*" capture="environment" hidden
        onChange={(e) => void pickFile(e.target.files?.[0])} />
      <input ref={gallery} type="file" accept="image/*" hidden onChange={(e) => void pickFile(e.target.files?.[0])} />
      {camera && (
        <Camera
          onShot={(p) => { setPhoto(p); setCamera(false) }}
          onClose={() => setCamera(false)}
          onUnavailable={() => { setCamera(false); nativeCamera.current?.click() }}
        />
      )}

      <textarea id="desc" rows={2} aria-label="Précisions" className="desc-after-photo" value={description} onChange={(e) => setDescription(e.target.value)}
        placeholder="Ex. : sable manquant côté gauche du bunker" />

      <div className="send-bar">
        <button className="btn block pulse" disabled={!category || hole === null || sending}>
          {sending ? 'Envoi…' : !online ? 'Enregistrer (envoi au retour du réseau)'
            : hole === null ? 'Choisis le trou' : !category ? 'Choisis le problème' : `Envoyer · trou ${hole}`}
        </button>
      </div>
    </form>
  )
}
