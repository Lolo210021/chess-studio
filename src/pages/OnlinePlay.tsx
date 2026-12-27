import { useEffect, useMemo, useRef, useState } from 'react'
import { Chess } from 'chess.js'
import { Board } from '../components/board/Board'
import { Button } from '../components/ui/Button'
import { useToast } from '../components/ui/Toast'
import { useStore } from '../store/useStore'
import { Fulgurance } from '../lib/fulgurance'
import { PageHeader } from '../components/ui/PageHeader'
import { Icon } from '../components/ui/Icon'
import { useI18n } from '../lib/i18n'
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

export default function OnlinePlayPage() {
  const { t } = useI18n()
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

  const resultText = (g: Chess): string => {
    if (g.isCheckmate()) return g.turn() === 'w' ? t('online.result.checkmateBlack') : t('online.result.checkmateWhite')
    if (g.isDraw()) return t('online.result.draw')
    if (g.isStalemate()) return t('online.result.stalemate')
    if (g.isThreefoldRepetition()) return t('online.result.repetition')
    if (g.isInsufficientMaterial()) return t('online.result.insufficient')
    return t('online.result.over')
  }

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
      setStatus(t('online.msg.oppNotTurn'))
      return
    }
    if (msg.ply !== current.history().length + 1) {
      setStatus(t('online.msg.desync'))
      return
    }
    const next = new Chess(current.fen())
    try {
      next.move({ from: msg.uci.slice(0, 2), to: msg.uci.slice(2, 4), promotion: msg.uci[4] || undefined })
    } catch {
      setStatus(t('online.msg.oppInvalid'))
      return
    }
    commitGame(next)
    if (next.isGameOver()) {
      setGameResult(resultText(next))
      setStatus(resultText(next))
    } else {
      setStatus(t('online.msg.moveReceived'))
    }
  }

  const attachChannel = (dc: RTCDataChannel) => {
    dcRef.current = dc
    dc.onopen = () => {
      setConnected(true)
      setStep('connecte')
      setStatus(t('online.msg.connectedWhite'))
      const sent = sendMessage(dc, { t: 'hello', v: PROTOCOL_VERSION, name: (account?.name ?? t('online.playerDefault')).slice(0, 32) })
      if (!sent) setStatus(t('online.msg.helloFailed'))
    }
    dc.onclose = () => {
      setConnected(false)
      setStatus(t('online.msg.peerClosed'))
    }
    dc.onerror = () => setStatus(t('online.msg.channelError'))
    dc.onmessage = (event) => {
      if (!allowIncoming()) {
        setStatus(t('online.msg.rateLimited'))
        return
      }
      const msg = parseGameMessage(event.data)
      if (!msg) return
      if (msg.t === 'hello') {
        setPeerName(msg.name)
        setStatus(t('online.msg.connectedWith', { name: msg.name }))
      } else if (msg.t === 'move') {
        onRemoteMove(msg)
      } else if (msg.t === 'resign') {
        setGameResult(t('online.msg.oppResigned'))
        setStatus(t('online.msg.oppResigned'))
      }
    }
  }

  const wirePeer = (pc: RTCPeerConnection) => {
    pc.onconnectionstatechange = () => {
      if (pc.connectionState === 'failed') setStatus(t('online.msg.connFailed'))
      else if (pc.connectionState === 'disconnected') setStatus(t('online.msg.connInterrupted'))
      else if (pc.connectionState === 'connected') setStatus(t('online.msg.connEstablished'))
      if (pc.remoteDescription?.sdp) setFingerprint(sdpFingerprint(pc.remoteDescription.sdp))
    }
    pc.oniceconnectionstatechange = () => {
      if (pc.iceConnectionState === 'failed') setStatus(t('online.msg.connNetwork'))
    }
  }

  const hostGame = async () => {
    cleanup()
    resetGame()
    myColorRef.current = 'w'
    setStep('hote-offre')
    setWaiting(true)
    setStatus(t('online.msg.preparingInvite'))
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
      setStatus(t('online.msg.inviteReady'))
    } catch {
      cleanup()
      setWaiting(false)
      setStep('choix')
      notify(t('online.toast.inviteFailed'), 'error')
    }
  }

  const acceptOffer = async () => {
    let offer: RTCSessionDescriptionInit
    try {
      offer = parseSignal(replyText, 'offer')
    } catch (e) {
      notify(e instanceof Error ? e.message : t('online.toast.invalidInvite'), 'error')
      return
    }
    cleanup()
    resetGame()
    myColorRef.current = 'b'
    setWaiting(true)
    setStatus(t('online.msg.preparingReply'))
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
      setStatus(t('online.msg.replyReady'))
    } catch {
      cleanup()
      setWaiting(false)
      setStep('choix')
      notify(t('online.toast.inviteInvalidBrowser'), 'error')
    }
  }

  const completeHost = async () => {
    let answer: RTCSessionDescriptionInit
    try {
      answer = parseSignal(replyText, 'answer')
    } catch (e) {
      notify(e instanceof Error ? e.message : t('online.toast.invalidReply'), 'error')
      return
    }
    try {
      await pcRef.current?.setRemoteDescription(answer)
      if (pcRef.current?.remoteDescription?.sdp) setFingerprint(sdpFingerprint(pcRef.current.remoteDescription.sdp))
      setStatus(t('online.msg.replyAccepted'))
    } catch {
      notify(t('online.toast.replyInvalidUsed'), 'error')
    }
  }

  const tryMove = (uci: string) => {
    if (!connected || result) return
    const current = gameRef.current
    if (current.isGameOver()) return
    if (current.turn() !== myColorRef.current) {
      notify(t('online.toast.notYourTurn'), 'info')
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
      setStatus(t('online.msg.connLostMove'))
      notify(t('online.toast.connLost'), 'error')
      return
    }
    if (next.isGameOver()) {
      setGameResult(resultText(next))
      setStatus(resultText(next))
    }
  }

  const resign = () => {
    sendMessage(dcRef.current, { t: 'resign', v: PROTOCOL_VERSION })
    setGameResult(t('online.msg.youResigned'))
    setStatus(t('online.msg.youResigned'))
    window.setTimeout(cleanup, 250)
  }

  const copy = async (text: string) => {
    if (!text) return
    try {
      await navigator.clipboard.writeText(text)
      notify(t('online.toast.copied'), 'success')
    } catch {
      notify(t('online.toast.copyFailed'), 'error')
    }
  }

  const myColor = myColorRef.current
  const canPlayHere = connected && !result && game.turn() === myColor

  return (
    <div className="mx-auto max-w-5xl space-y-4">
      <PageHeader
        eyebrow={t('online.eyebrow')}
        title={t('online.title')}
        subtitle={t('online.subtitle')}
        actions={<span className="chip chip-accent">Fulgurance</span>}
      />

      {step === 'choix' && (
        <div className="grid gap-4 sm:grid-cols-2">
          <section className="card flex flex-col">
            <span className="grid h-10 w-10 place-items-center rounded-xl" style={{ background: 'var(--accent-soft)', color: 'var(--accent)' }} aria-hidden>
              <Icon name="swords" size={19} />
            </span>
            <h3 className="mt-3 font-display text-[19px] font-semibold">{t('online.createTitle')}</h3>
            <p className="mt-1 flex-1 text-[12.5px] leading-relaxed text-[var(--text-soft)]">{t('online.createDesc')}</p>
            <Button variant="primary" className="mt-4 self-start" onClick={hostGame}>{t('online.createCta')}</Button>
          </section>
          <section className="card flex flex-col">
            <span className="grid h-10 w-10 place-items-center rounded-xl" style={{ background: 'var(--surface-2)', color: 'var(--text-soft)' }} aria-hidden>
              <Icon name="globe" size={19} />
            </span>
            <h3 className="mt-3 font-display text-[19px] font-semibold">{t('online.joinTitle')}</h3>
            <p className="mt-1 text-[12.5px] leading-relaxed text-[var(--text-soft)]">{t('online.joinDesc')}</p>
            <textarea className="input mt-2.5 h-24 font-mono text-[10px]" value={replyText} onChange={(e) => setReplyText(e.target.value)} placeholder={t('online.joinPlaceholder')} aria-label={t('online.joinAria')} />
            <Button variant="primary" className="mt-2 self-start" onClick={acceptOffer} disabled={!replyText.trim() || waiting}>{t('online.joinCta')}</Button>
          </section>
        </div>
      )}

      {(step === 'hote-offre' || step === 'invite-reponse') && (
        <section className="card space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h3 className="font-display text-[18px] font-semibold">{step === 'hote-offre' ? t('online.yourInvite') : t('online.yourReply')}</h3>
            <span className="chip">{step === 'hote-offre' ? t('online.step1') : t('online.step2')}</span>
          </div>
          <textarea
            className="input h-32 font-mono text-[10px]"
            readOnly
            value={waiting ? t('online.collecting') : sdpText}
            onFocus={(e) => (e.target as HTMLTextAreaElement).select()}
            aria-label={step === 'hote-offre' ? t('online.copyInviteAria') : t('online.copyReplyAria')}
          />
          <div className="flex flex-wrap gap-2">
            <Button variant="primary" onClick={() => copy(sdpText)} disabled={!sdpText || waiting}><Icon name="copy" size={13} /> {t('online.copy')}</Button>
            {step === 'hote-offre' && (
              <span className="self-center text-[11px] text-[var(--text-dim)]">{t('online.hostHint')}</span>
            )}
          </div>
          {step === 'hote-offre' && (
            <div>
              <label className="text-xs text-[var(--text-dim)]">{t('online.oppReply')}</label>
              <textarea className="input mt-0.5 h-24 font-mono text-[10px]" value={replyText} onChange={(e) => setReplyText(e.target.value)} placeholder={t('online.pasteReply')} />
              <Button variant="primary" className="mt-2" onClick={completeHost} disabled={!replyText.trim()}>{t('online.establish')}</Button>
            </div>
          )}
          <button className="btn-ghost" onClick={() => { cleanup(); setStep('choix'); setStatus('') }}>{t('online.cancel')}</button>
        </section>
      )}

      {step === 'invite-reponse' && (
        <p className="flex items-start gap-2 rounded-xl bg-[var(--surface)] px-3 py-2.5 text-[12.5px] leading-relaxed text-[var(--text-soft)]">
          <span className="mt-0.5 shrink-0 text-[var(--accent)]" aria-hidden><Icon name="info" size={14} /></span>
          {status} {t('online.waitHost')}
        </p>
      )}

      {step === 'connecte' && (
        <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_280px]">
          <div className="flex flex-col items-center">
            <div className="mb-2 flex w-full max-w-[600px] items-center justify-between gap-3 px-1 text-[12px]">
              <span className="flex min-w-0 items-center gap-2 text-[var(--text-soft)]"><span className="avatar shrink-0" aria-hidden><Icon name="user" size={14} /></span><span className="truncate">{t('online.you')}{peerName ? ` vs ${peerName}` : ''}</span></span>
              <span className="chip shrink-0">{result ? t('online.gameOver') : canPlayHere ? t('online.yourTurn') : t('online.oppTurn')}</span>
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
              {status} · {t('online.playingAs', { color: myColor === 'w' ? t('online.colorWhite') : t('online.colorBlack') })}
            </p>
            {fingerprint && (
              <p className="mt-1 max-w-[560px] break-all text-center text-[10px] leading-relaxed text-[var(--text-dim)]">
                {t('online.fingerprint')} <span className="mono">{fingerprint}</span> — {t('online.fingerprintHint')}
              </p>
            )}
            {result && (
              <p className="badge-pop mt-2 rounded-xl bg-[var(--surface-2)] px-4 py-2 text-sm font-semibold">{result}</p>
            )}
            {!result && (
              <Button variant="danger" className="mt-3" onClick={resign}><Icon name="flag" size={13} /> {t('online.resign')}</Button>
            )}
          </div>
          <aside className="card lg:sticky lg:top-6 lg:self-start">
            <div className="mb-2 flex items-center justify-between">
              <h3 className="label">{t('online.moves')}</h3>
              <span className="chip">{history.length}</span>
            </div>
            <div className="max-h-80 overflow-y-auto">
              {history.length === 0 && <p className="text-[12.5px] text-[var(--text-dim)]">{t('online.gameStarts')}</p>}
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
          {t('online.privacy1a')} <a className="underline" href="#/legal">{t('app.legal')}</a>{t('online.privacy1b')}
        </p>
        <p>
          {t('online.privacy2')}
        </p>
      </div>
    </div>
  )
}
