/**
 * Protocole et durcissement du jeu en ligne (WebRTC).
 *
 * Tout ce qui entre par le canal de données ou par un collage manuel est
 * traité comme non fiable : taille bornée, schéma vérifié, types stricts,
 * coups légaux vérifiés sur la position locale.
 */

export const SIGNAL_MAX_CHARS = 200_000
export const MESSAGE_MAX_CHARS = 4_096
export const PROTOCOL_VERSION = 1

export type SignalKind = 'offer' | 'answer'

export class SignalError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'SignalError'
  }
}

/** Analyse une invitation/réponse SDP collée. Refuse tout ce qui n'est pas du type attendu. */
export function parseSignal(raw: string, expected: SignalKind): RTCSessionDescriptionInit {
  const text = raw.trim()
  if (!text) throw new SignalError('Le texte est vide.')
  if (text.length > SIGNAL_MAX_CHARS) throw new SignalError('Ce texte est trop long pour être une invitation.')
  let value: unknown
  try {
    value = JSON.parse(text)
  } catch {
    throw new SignalError('Ce texte n’est pas une invitation Chess Studio valide (JSON attendu).')
  }
  if (!value || typeof value !== 'object') throw new SignalError('Invitation invalide.')
  const obj = value as Record<string, unknown>
  if (obj.type !== expected) {
    throw new SignalError(
      expected === 'offer'
        ? 'Ce texte est une réponse, pas une invitation. Collez l’invitation de l’hôte.'
        : 'Ce texte est une invitation, pas une réponse. Collez la réponse de l’invité.',
    )
  }
  if (typeof obj.sdp !== 'string' || !obj.sdp.startsWith('v=0')) {
    throw new SignalError('Le contenu SDP est invalide.')
  }
  return { type: expected, sdp: obj.sdp }
}

export type GameMessage =
  | { t: 'hello'; v: number; name: string }
  | { t: 'move'; v: number; uci: string; ply: number }
  | { t: 'resign'; v: number }

const UCI_RE = /^[a-h][1-8][a-h][1-8][qrbn]?$/

/** Nettoie un pseudo reçu du réseau : longueur bornée, caractères de contrôle retirés. */
export function sanitizeName(input: unknown): string {
  if (typeof input !== 'string') return 'Joueur'
  const clean = input
    .replace(/[\u0000-\u001f\u007f]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 32)
  return clean || 'Joueur'
}

/** Valide un message du canal de données. Retourne null si le message est hors protocole. */
export function parseGameMessage(raw: unknown): GameMessage | null {
  if (typeof raw !== 'string' || raw.length === 0 || raw.length > MESSAGE_MAX_CHARS) return null
  let value: unknown
  try {
    value = JSON.parse(raw)
  } catch {
    return null
  }
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null
  const msg = value as Record<string, unknown>
  if (msg.v !== PROTOCOL_VERSION) return null
  if (msg.t === 'hello') return { t: 'hello', v: PROTOCOL_VERSION, name: sanitizeName(msg.name) }
  if (msg.t === 'resign') return { t: 'resign', v: PROTOCOL_VERSION }
  if (msg.t === 'move') {
    if (typeof msg.uci !== 'string' || !UCI_RE.test(msg.uci)) return null
    if (!Number.isInteger(msg.ply) || (msg.ply as number) < 1 || (msg.ply as number) > 10_000) return null
    return { t: 'move', v: PROTOCOL_VERSION, uci: msg.uci, ply: msg.ply as number }
  }
  return null
}

/** Envoi sûr : jamais d'exception non gérée, jamais de message géant. */
export function sendMessage(dc: RTCDataChannel | null, msg: GameMessage): boolean {
  if (!dc || dc.readyState !== 'open') return false
  const raw = JSON.stringify(msg)
  if (raw.length > MESSAGE_MAX_CHARS) return false
  try {
    dc.send(raw)
    return true
  } catch {
    return false
  }
}

/** Attend la fin de la collecte ICE (ou un délai) avant d'afficher le SDP. */
export function waitForIceGathering(pc: RTCPeerConnection, timeoutMs = 4_000): Promise<void> {
  if (pc.iceGatheringState === 'complete') return Promise.resolve()
  return new Promise((resolve) => {
    let done = false
    const finish = () => {
      if (done) return
      done = true
      pc.removeEventListener('icegatheringstatechange', onChange)
      window.clearTimeout(timer)
      resolve()
    }
    const onChange = () => {
      if (pc.iceGatheringState === 'complete') finish()
    }
    const timer = window.setTimeout(finish, timeoutMs)
    pc.addEventListener('icegatheringstatechange', onChange)
  })
}

/** Connexion pair-à-pair : un seul STUN public, aucun TURN (aucun relais de données). */
export function createPeerConnection(): RTCPeerConnection {
  return new RTCPeerConnection({
    iceServers: [{ urls: 'stun:stun.l.google.com:19302' }],
    iceCandidatePoolSize: 2,
  })
}

/** Empreinte DTLS du SDP distant, à comparer de vive voix avec l'adversaire. */
export function sdpFingerprint(sdp: string | undefined): string | null {
  if (!sdp) return null
  const match = /^a=fingerprint:sha-256\s+([0-9A-F:]+)/im.exec(sdp)
  if (!match) return null
  return match[1].toUpperCase()
}
