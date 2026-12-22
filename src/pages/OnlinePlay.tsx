import { useEffect, useMemo, useRef, useState } from 'react'
import { Chess } from 'chess.js'
import { Board } from '../components/board/Board'
import { Button } from '../components/ui/Button'
import { useToast } from '../components/ui/Toast'
import { useStore } from '../store/useStore'
import { Fulgurance } from '../lib/fulgurance'
import { PageHeader } from '../components/ui/PageHeader'
import { Icon } from '../components/ui/Icon'
import {
  PROTOCOL_VERSION,
  createPeerConnection,
  parseGameMessage,
  parseSignal,
  sdpFingerprint,
  sendMessage,
  waitForIceGathering,
  type GameMessage,
} from '../lib/webrtc'

/**
 * Jouer en ligne — pair-à-pair WebRTC, sans serveur de jeu.
 *
 * Le signaling est manuel : l'hôte copie une offre SDP, l'invité renvoie une
 * réponse SDP. Une fois le DataChannel ouvert, seuls des messages JSON bornés
 * et validés circulent. Les coups sont rejoués sur la position locale par
 * chess.js : un pair ne peut donc jamais imposer un coup illégal.
 *
 * Limites de sécurité assumées et documentées dans docs/WEBRTC.md :
 * — pas d'identité de pair vérifiée par un serveur (comparer l'empreinte DTLS) ;
 * — l'offre et la réponse sont des secrets de connexion ;
 * — un serveur STUN public voit l'adresse IP publique des deux pairs ;
 * — pas de TURN : certains NAT symétriques ne pourront pas se connecter.
 */
type Step = 'choix' | 'hote-offre' | 'invite-reponse' | 'connecte'

const fulgurance = new Fulgurance()

function resultText(g: Chess): string {
  if (g.isCheckmate()) return `Échec et mat — les ${g.turn() === 'w' ? 'noirs' : 'blancs'} gagnent.`
  if (g.isDraw()) return 'Partie nulle.'
  if (g.isStalemate()) return 'Pat — partie nulle.'
  if (g.isThreefoldRepetition()) return 'Nulle par triple répétition.'
  if (g.isInsufficientMaterial()) return 'Nulle par matériel insuffisant.'
  return 'Partie terminée.'
}

export default function OnlinePlayPage() {
  const account = useStore((s) => s.account)
  const { notify } = useToast()
  const [step, setStep] = useState<Step>('choix')
  const [game, setGame] = useState(() => new Chess())
  const [connected, setConnected] = useState(false)
  const [sdpText, setSdpText] = useState('')
  const [replyText, setReplyText] = useState('')
  const [status, setStatus] = useState('')
  const [waiting, setWaiting] = useState(false)
  const [result, setResult] = useState<string | null>(null)
  const [peerName, setPeerName] = useState<string | null>(null)
  const [fingerprint, setFingerprint] = useState<string | null>(null)
  const pcRef = useRef<RTCPeerConnection | null>(null)
  const dcRef = useRef<RTCDataChannel | null>(null)
  const myColorRef = useRef<'w' | 'b'>('w')
  const gameRef = useRef(game)
  const rateRef = useRef({ windowStart: 0, count: 0 })
  const resultRef = useRef<string | null>(null)

  const history = useMemo(() => game.history(), [game])
  // FULGURANCE : pré-chauffe des coups légaux de la position affichée ET de
  // chaque position fille — le prochain clic ne déclenche aucun calcul.
  useMemo(() => fulgurance.prewarm(game), [game])
  const lastUci = useMemo(() => {
    const h = game.history({ verbose: true })
    return h.length ? h[h.length - 1].from + h[h.length - 1].to : null
  }, [game])

  const commitGame = (next: Chess) => {
    gameRef.current = next
    setGame(next)
  }

  const setGameResult = (text: string | null) => {
    resultRef.current = text
    setResult(text)
  }

  const cleanup = () => {
    const dc = dcRef.current
    if (dc) {
      dc.onopen = null
      dc.onclose = null
      dc.onerror = null
      dc.onmessage = null
      try { dc.close() } catch { /* déjà fermé */ }
    }
    try { pcRef.current?.close() } catch { /* déjà fermé */ }
    dcRef.current = null
    pcRef.current = null
    setConnected(false)
  }

  // Ferme la connexion si l'utilisateur quitte la page.
  useEffect(() => () => {
    try { dcRef.current?.close() } catch { /* ignore */ }
    try { pcRef.current?.close() } catch { /* ignore */ }
  }, [])

  const resetGame = () => {
    const fresh = new Chess()
    commitGame(fresh)
    setGameResult(null)
    setPeerName(null)
    setFingerprint(null)
    setReplyText('')
    setSdpText('')
  }

  const allowIncoming = (): boolean => {
    const now = performance.now()
    if (now - rateRef.current.windowStart > 1_000) {
      rateRef.current = { windowStart: now, count: 0 }
    }
    rateRef.current.count += 1
    return rateRef.current.count <= 20
  }

  const onRemoteMove = (msg: Extract<GameMessage, { t: 'move' }>) => {
    const current = gameRef.current
    if (resultRef.current) return
    if (current.isGameOver()) return
    // Un pair ne peut jouer que son propre camp, à son tour.
    if (current.turn() === myColorRef.current) {
      setStatus('Coup adverse ignoré : ce n’est pas son tour.')
      return
    }
    if (msg.ply !== current.history().length + 1) {
      setStatus('Désynchronisation détectée — relancez une partie.')
      return
    }
    const next = new Chess(current.fen())
    try {
      next.move({ from: msg.uci.slice(0, 2), to: msg.uci.slice(2, 4), promotion: msg.uci[4] || undefined })
    } catch {
      setStatus('Coup adverse invalide ignoré.')
      return
    }
    commitGame(next)
    if (next.isGameOver()) {
      setGameResult(resultText(next))
      setStatus(resultText(next))
    } else {
      setStatus('Coup reçu.')
    }
  }

  const attachChannel = (dc: RTCDataChannel) => {
    dcRef.current = dc
    dc.onopen = () => {
      setConnected(true)
      setStep('connecte')
      setStatus('Connecté — les blancs jouent.')
      const sent = sendMessage(dc, { t: 'hello', v: PROTOCOL_VERSION, name: (account?.name ?? 'Joueur').slice(0, 32) })
      if (!sent) setStatus('Canal ouvert, mais le message d’accueil n’a pas pu être envoyé.')
    }
    dc.onclose = () => {
      setConnected(false)
      setStatus('L’adversaire a fermé la connexion.')
    }
    dc.onerror = () => setStatus('Erreur du canal de données — connexion interrompue.')
    dc.onmessage = (event) => {
      if (!allowIncoming()) {
        setStatus('Messages trop rapides : certains ont été ignorés.')
        return
      }
      const msg = parseGameMessage(event.data)
      if (!msg) return
      if (msg.t === 'hello') {
        setPeerName(msg.name)
        setStatus(`Connecté avec ${msg.name}.`)
      } else if (msg.t === 'move') {
        onRemoteMove(msg)
      } else if (msg.t === 'resign') {
        setGameResult('L’adversaire a abandonné — vous gagnez.')
        setStatus('L’adversaire a abandonné — vous gagnez.')
      }
    }
  }

  const wirePeer = (pc: RTCPeerConnection) => {
    pc.onconnectionstatechange = () => {
      if (pc.connectionState === 'failed') setStatus('Connexion échouée — relancez une partie.')
      else if (pc.connectionState === 'disconnected') setStatus('Connexion interrompue…')
      else if (pc.connectionState === 'connected') setStatus('Connexion établie.')
      if (pc.remoteDescription?.sdp) setFingerprint(sdpFingerprint(pc.remoteDescription.sdp))
    }
    pc.oniceconnectionstatechange = () => {
      if (pc.iceConnectionState === 'failed') setStatus('Connexion réseau impossible (NAT ou pare-feu).')
    }
  }

  const hostGame = async () => {
    cleanup()
    resetGame()
    myColorRef.current = 'w'
    setStep('hote-offre')
    setWaiting(true)
    setStatus('Préparation de l’invitation…')
    try {
      const pc = createPeerConnection()
      pcRef.current = pc
      wirePeer(pc)
      attachChannel(pc.createDataChannel('chess', { ordered: true }))
      const offer = await pc.createOffer()
      await pc.setLocalDescription(offer)
      await waitForIceGathering(pc)
      setSdpText(JSON.stringify(pc.localDescription))
      setWaiting(false)
      setStatus('Invitation prête — envoyez-la à votre adversaire par un canal privé.')
    } catch {
      cleanup()
      setWaiting(false)
      setStep('choix')
      notify('Impossible de créer l’invitation WebRTC.', 'error')
    }
  }

  const acceptOffer = async () => {
    let offer: RTCSessionDescriptionInit
    try {
      offer = parseSignal(replyText, 'offer')
    } catch (e) {
      notify(e instanceof Error ? e.message : 'Invitation invalide.', 'error')
      return
    }
    cleanup()
    resetGame()
    myColorRef.current = 'b'
    setWaiting(true)
    setStatus('Préparation de la réponse…')
    try {
      const pc = createPeerConnection()
      pcRef.current = pc
      wirePeer(pc)
      pc.ondatachannel = (e) => attachChannel(e.channel)
      await pc.setRemoteDescription(offer)
      setFingerprint(sdpFingerprint(pc.remoteDescription?.sdp))
      const answer = await pc.createAnswer()
      await pc.setLocalDescription(answer)
      await waitForIceGathering(pc)
      setStep('invite-reponse')
      setSdpText(JSON.stringify(pc.localDescription))
      setWaiting(false)
      setStatus('Réponse prête — renvoyez-la à l’hôte par le même canal privé.')
    } catch {
      cleanup()
      setWaiting(false)
      setStep('choix')
      notify('Invitation invalide ou navigateur incompatible avec WebRTC.', 'error')
    }
  }

  const completeHost = async () => {
    let answer: RTCSessionDescriptionInit
    try {
      answer = parseSignal(replyText, 'answer')
    } catch (e) {
      notify(e instanceof Error ? e.message : 'Réponse invalide.', 'error')
      return
    }
    try {
      await pcRef.current?.setRemoteDescription(answer)
      if (pcRef.current?.remoteDescription?.sdp) setFingerprint(sdpFingerprint(pcRef.current.remoteDescription.sdp))
      setStatus('Réponse acceptée — connexion en cours…')
    } catch {
      notify('Réponse invalide ou déjà utilisée.', 'error')
    }
  }

  const tryMove = (uci: string) => {
    if (!connected || result) return
    const current = gameRef.current
    if (current.isGameOver()) return
    if (current.turn() !== myColorRef.current) {
      notify('Ce n’est pas votre tour.', 'info')
      return
    }
    if (!fulgurance.canPlayInstantly(current.fen(), uci)) return
    const next = new Chess(current.fen())
    try {
      next.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] || undefined })
    } catch {
      return
    }
    commitGame(next)
    const sent = sendMessage(dcRef.current, { t: 'move', v: PROTOCOL_VERSION, uci, ply: next.history().length })
    if (!sent) {
      // Ne jamais laisser le plateau local diverger silencieusement.
      commitGame(current)
      setStatus('Connexion perdue : le coup n’a pas été envoyé.')
      notify('Connexion perdue : coup annulé.', 'error')
      return
    }
    if (next.isGameOver()) {
      setGameResult(resultText(next))
      setStatus(resultText(next))
    }
  }

  const resign = () => {
    sendMessage(dcRef.current, { t: 'resign', v: PROTOCOL_VERSION })
    setGameResult('Vous avez abandonné.')
    setStatus('Vous avez abandonné.')
    window.setTimeout(cleanup, 250)
  }

  const copy = async (text: string) => {
    if (!text) return
    try {
      await navigator.clipboard.writeText(text)
      notify('Copié !', 'success')
    } catch {
      notify('Copie impossible — sélectionnez le texte manuellement.', 'error')
    }
  }

  const myColor = myColorRef.current
  const canPlayHere = connected && !result && game.turn() === myColor

  return (
    <div className="mx-auto max-w-5xl space-y-4">
      <PageHeader
        eyebrow="Sans serveur"
        title="Jouer en ligne"
        subtitle="Un duel direct entre deux navigateurs, pair-à-pair (WebRTC). Les coups sont validés localement par les règles du jeu."
        actions={<span className="chip chip-accent">Fulgurance</span>}
      />

      {step === 'choix' && (
        <div className="grid gap-4 sm:grid-cols-2">
          <section className="card flex flex-col">
            <span className="grid h-10 w-10 place-items-center rounded-xl" style={{ background: 'var(--accent-soft)', color: 'var(--accent)' }} aria-hidden>
              <Icon name="swords" size={19} />
            </span>
            <h3 className="mt-3 font-display text-[19px] font-semibold">Créer une partie</h3>
            <p className="mt-1 flex-1 text-[12.5px] leading-relaxed text-[var(--text-soft)]">Vous jouez les blancs. Une invitation est générée : envoyez-la à votre adversaire par un canal privé (messagerie, e-mail…).</p>
            <Button variant="primary" className="mt-4 self-start" onClick={hostGame}>Créer l’invitation</Button>
          </section>
          <section className="card flex flex-col">
            <span className="grid h-10 w-10 place-items-center rounded-xl" style={{ background: 'var(--surface-2)', color: 'var(--text-soft)' }} aria-hidden>
              <Icon name="globe" size={19} />
            </span>
            <h3 className="mt-3 font-display text-[19px] font-semibold">Rejoindre une partie</h3>
            <p className="mt-1 text-[12.5px] leading-relaxed text-[var(--text-soft)]">Vous jouez les noirs. Collez l’invitation reçue de l’hôte.</p>
            <textarea className="input mt-2.5 h-24 font-mono text-[10px]" value={replyText} onChange={(e) => setReplyText(e.target.value)} placeholder="Collez l’invitation ici" aria-label="Invitation reçue" />
            <Button variant="primary" className="mt-2 self-start" onClick={acceptOffer} disabled={!replyText.trim() || waiting}>Rejoindre</Button>
          </section>
        </div>
      )}

      {(step === 'hote-offre' || step === 'invite-reponse') && (
        <section className="card space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h3 className="font-display text-[18px] font-semibold">{step === 'hote-offre' ? 'Votre invitation' : 'Votre réponse'}</h3>
            <span className="chip">{step === 'hote-offre' ? 'Étape 1 / 2' : 'Étape 2 / 2'}</span>
          </div>
          <textarea
            className="input h-32 font-mono text-[10px]"
            readOnly
            value={waiting ? 'Collecte des adresses réseau…' : sdpText}
            onFocus={(e) => (e.target as HTMLTextAreaElement).select()}
            aria-label={step === 'hote-offre' ? 'Invitation à copier' : 'Réponse à copier'}
          />
          <div className="flex flex-wrap gap-2">
            <Button variant="primary" onClick={() => copy(sdpText)} disabled={!sdpText || waiting}><Icon name="copy" size={13} /> Copier</Button>
            {step === 'hote-offre' && (
              <span className="self-center text-[11px] text-[var(--text-dim)]">Envoyez cette invitation, puis collez la réponse ci-dessous.</span>
            )}
          </div>
          {step === 'hote-offre' && (
            <div>
              <label className="text-xs text-[var(--text-dim)]">Réponse de l’adversaire</label>
              <textarea className="input mt-0.5 h-24 font-mono text-[10px]" value={replyText} onChange={(e) => setReplyText(e.target.value)} placeholder="Collez ici la réponse reçue" />
              <Button variant="primary" className="mt-2" onClick={completeHost} disabled={!replyText.trim()}>Établir la connexion</Button>
            </div>
          )}
          <button className="btn-ghost" onClick={() => { cleanup(); setStep('choix'); setStatus('') }}>← Annuler</button>
        </section>
      )}

      {step === 'invite-reponse' && (
        <p className="flex items-start gap-2 rounded-xl bg-[var(--surface)] px-3 py-2.5 text-[12.5px] leading-relaxed text-[var(--text-soft)]">
          <span className="mt-0.5 shrink-0 text-[var(--accent)]" aria-hidden><Icon name="info" size={14} /></span>
          {status} La connexion s’établira dès que l’hôte collera votre réponse.
        </p>
      )}

      {step === 'connecte' && (
        <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_280px]">
          <div className="flex flex-col items-center">
            <div className="mb-2 flex w-full max-w-[600px] items-center justify-between gap-3 px-1 text-[12px]">
              <span className="flex items-center gap-2 text-[var(--text-soft)]"><span className="avatar" aria-hidden><Icon name="user" size={14} /></span> Vous{peerName ? ` vs ${peerName}` : ''}</span>
              <span className="chip">{result ? 'Partie terminée' : canPlayHere ? 'À vous de jouer' : 'Tour de l’adversaire'}</span>
            </div>
            <Board
              fen={game.fen()}
              orientation={myColor === 'w' ? 'white' : 'black'}
              showLegalMoves={false}
              lastMove={lastUci}
              onMove={tryMove}
              interactiveSides={canPlayHere ? [myColor] : []}
            />
            <p className="mt-3 text-sm text-[var(--text-soft)]" role="status">
              {status} · Vous jouez les {myColor === 'w' ? 'blancs' : 'noirs'}
            </p>
            {fingerprint && (
              <p className="mt-1 max-w-[560px] break-all text-center text-[10px] leading-relaxed text-[var(--text-dim)]">
                Empreinte DTLS de l’adversaire : <span className="mono">{fingerprint}</span> — comparez-la de vive voix avec votre adversaire.
              </p>
            )}
            {result && (
              <p className="badge-pop mt-2 rounded-xl bg-[var(--surface-2)] px-4 py-2 text-sm font-semibold">{result}</p>
            )}
            {!result && (
              <Button variant="danger" className="mt-3" onClick={resign}><Icon name="flag" size={13} /> Abandonner</Button>
            )}
          </div>
          <aside className="card lg:sticky lg:top-6 lg:self-start">
            <div className="mb-2 flex items-center justify-between">
              <h3 className="label">Coups</h3>
              <span className="chip">{history.length}</span>
            </div>
            <div className="max-h-80 overflow-y-auto">
              {history.length === 0 && <p className="text-[12.5px] text-[var(--text-dim)]">La partie commence — les blancs jouent.</p>}
              {Array.from({ length: Math.ceil(history.length / 2) }, (_, row) => (
                <div key={row} className="flex items-center gap-1 px-1 py-[3px] text-[13px] hover:bg-[var(--surface-2)]">
                  <span className="mono w-7 text-right text-[11px] text-[var(--text-dim)]">{row + 1}.</span>
                  <span className="font-mono">{history[row * 2]}</span>
                  <span className="font-mono text-[var(--text-soft)]">{history[row * 2 + 1] ?? ''}</span>
                </div>
              ))}
            </div>
          </aside>
        </div>
      )}

      <div className="space-y-1 text-[11px] leading-relaxed text-[var(--text-dim)]">
        <p>
          Vie privée : aucun serveur de jeu n’existe — les coups passent par une connexion directe chiffrée entre les deux
          navigateurs (WebRTC/DTLS). Le seul échange externe est la découverte d’adresses réseau via le serveur STUN public de
          Google, qui voit l’adresse IP publique des deux pairs. Voir les <a className="underline" href="#/legal">mentions légales</a>.
        </p>
        <p>
          Sécurité : l’invitation et la réponse SDP sont des secrets de connexion ; ne les publiez pas. Toute personne qui
          possède les deux peut ouvrir le canal. Chess Studio n’a pas de serveur d’identité : pour écarter un intermédiaire,
          comparez l’empreinte DTLS affichée avec votre adversaire par un autre canal (voix).
        </p>
      </div>
    </div>
  )
}
