// Devine le trou où se trouve le joueur, pour qu'il n'ait pas à le choisir :
// on part du dernier trou connu (signalement ou QR du départ) et du temps écoulé depuis.

const KEY = 'gp.lastHole.v1'
/** Temps moyen pour jouer un trou. */
const MINUTES_PER_HOLE = 14
/** Au-delà, ce n'est plus la même partie : on ne devine plus. */
const ROUND_MAX_MINUTES = 6 * 60

type Last = { slug: string; hole: number; at: number }

function read(): Last | null {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? 'null') as Last | null
  } catch {
    return null
  }
}

/** Mémorise le trou où l'on sait que le joueur se trouve maintenant. */
export function rememberHole(slug: string, hole: number) {
  try {
    localStorage.setItem(KEY, JSON.stringify({ slug, hole, at: Date.now() } satisfies Last))
  } catch { /* stockage plein ou privé : tant pis */ }
}

/** Trou probable, ou null si on n'en sait rien (le formulaire demande alors le trou). */
export function guessHole(slug: string | undefined, holes: number, now = Date.now()): number | null {
  const last = read()
  if (!slug || !last || last.slug !== slug) return null
  const minutes = (now - last.at) / 60_000
  if (minutes < 0 || minutes > ROUND_MAX_MINUTES) return null
  const hole = last.hole + Math.floor(minutes / MINUTES_PER_HOLE)
  // Sur un 9 trous on enchaîne souvent un second tour ; sinon on reste au dernier trou.
  if (hole > holes) return holes <= 9 ? ((hole - 1) % holes) + 1 : holes
  return hole
}
