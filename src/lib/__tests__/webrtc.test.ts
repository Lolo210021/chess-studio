import { describe, it, expect } from 'vitest'
import {
  parseSignal,
  parseGameMessage,
  sanitizeName,
  sendMessage,
  sdpFingerprint,
  SignalError,
  PROTOCOL_VERSION,
  MESSAGE_MAX_CHARS,
  SIGNAL_MAX_CHARS,
} from '../webrtc'

const OFFER_SDP = 'v=0\r\no=- 1 2 IN IP4 127.0.0.1\r\na=fingerprint:sha-256 AB:CD:EF:01:02:03:04:05:06:07:08:09:0A:0B:0C:0D:0E:0F:10:11:12:13:14:15:16:17:18:19:1A:1B:1C:1D'

describe('parseSignal — signaux WebRTC entrants', () => {
  it('accepte une offre SDP valide', () => {
    const parsed = parseSignal(JSON.stringify({ type: 'offer', sdp: OFFER_SDP }), 'offer')
    expect(parsed.type).toBe('offer')
    expect(parsed.sdp).toContain('v=0')
  })

  it('accepte une réponse SDP valide', () => {
    const parsed = parseSignal(JSON.stringify({ type: 'answer', sdp: OFFER_SDP }), 'answer')
    expect(parsed.type).toBe('answer')
  })

  it('refuse une réponse quand une offre est attendue (et inversement)', () => {
    expect(() => parseSignal(JSON.stringify({ type: 'answer', sdp: OFFER_SDP }), 'offer')).toThrow(SignalError)
    expect(() => parseSignal(JSON.stringify({ type: 'offer', sdp: OFFER_SDP }), 'answer')).toThrow(SignalError)
  })

  it('refuse un JSON invalide', () => {
    expect(() => parseSignal('pas du json {', 'offer')).toThrow(SignalError)
  })

  it('refuse un JSON non-objet', () => {
    expect(() => parseSignal('[1,2,3]', 'offer')).toThrow(SignalError)
    expect(() => parseSignal('42', 'offer')).toThrow(SignalError)
    expect(() => parseSignal('null', 'offer')).toThrow(SignalError)
  })

  it('refuse une chaîne vide', () => {
    expect(() => parseSignal('   ', 'offer')).toThrow(SignalError)
  })

  it('refuse un SDP sans en-tête v=0', () => {
    expect(() => parseSignal(JSON.stringify({ type: 'offer', sdp: 'gibberish' }), 'offer')).toThrow(SignalError)
    expect(() => parseSignal(JSON.stringify({ type: 'offer', sdp: 42 }), 'offer')).toThrow(SignalError)
    expect(() => parseSignal(JSON.stringify({ type: 'offer' }), 'offer')).toThrow(SignalError)
  })

  it('refuse un signal dépassant SIGNAL_MAX_CHARS', () => {
    const gros = 'x'.repeat(SIGNAL_MAX_CHARS + 1)
    expect(() => parseSignal(gros, 'offer')).toThrow(SignalError)
  })
})

describe('parseGameMessage — protocole v1', () => {
  it('accepte un coup UCI valide avec ply', () => {
    const m = parseGameMessage(JSON.stringify({ v: PROTOCOL_VERSION, t: 'move', uci: 'e2e4', ply: 1 }))
    expect(m).toEqual({ v: PROTOCOL_VERSION, t: 'move', uci: 'e2e4', ply: 1 })
  })

  it('accepte une promotion', () => {
    expect(parseGameMessage(JSON.stringify({ v: 1, t: 'move', uci: 'a7a8q', ply: 5 }))?.t).toBe('move')
  })

  it('assainit le nom du hello', () => {
    const m = parseGameMessage(JSON.stringify({ v: 1, t: 'hello', name: '  Bob  ' }))
    expect(m?.t).toBe('hello')
    if (m?.t === 'hello') expect(m.name).toBe('Bob')
  })

  it('accepte resign', () => {
    expect(parseGameMessage(JSON.stringify({ v: 1, t: 'resign' }))).toEqual({ t: 'resign', v: 1 })
  })

  it('refuse une mauvaise version de protocole', () => {
    expect(parseGameMessage(JSON.stringify({ v: 2, t: 'resign' }))).toBeNull()
    expect(parseGameMessage(JSON.stringify({ t: 'resign' }))).toBeNull()
  })

  it('refuse un type inconnu', () => {
    expect(parseGameMessage(JSON.stringify({ v: 1, t: 'shutdown' }))).toBeNull()
  })

  it('refuse un coup UCI malformé', () => {
    expect(parseGameMessage(JSON.stringify({ v: 1, t: 'move', uci: 'DROP TABLE', ply: 1 }))).toBeNull()
    expect(parseGameMessage(JSON.stringify({ v: 1, t: 'move', uci: 'e9e9', ply: 1 }))).toBeNull()
    expect(parseGameMessage(JSON.stringify({ v: 1, t: 'move', uci: 'i2i3', ply: 1 }))).toBeNull()
    expect(parseGameMessage(JSON.stringify({ v: 1, t: 'move', uci: 'e2e4x9', ply: 1 }))).toBeNull()
  })

  it('refuse un move sans uci ou avec ply hors bornes', () => {
    expect(parseGameMessage(JSON.stringify({ v: 1, t: 'move', ply: 1 }))).toBeNull()
    expect(parseGameMessage(JSON.stringify({ v: 1, t: 'move', uci: 'e2e4', ply: 0 }))).toBeNull()
    expect(parseGameMessage(JSON.stringify({ v: 1, t: 'move', uci: 'e2e4', ply: 1.5 }))).toBeNull()
    expect(parseGameMessage(JSON.stringify({ v: 1, t: 'move', uci: 'e2e4', ply: 20_000 }))).toBeNull()
  })

  it('borne le nom du hello à 32 caractères même si le message dépasse', () => {
    const m = parseGameMessage(JSON.stringify({ v: 1, t: 'hello', name: 'a'.repeat(60) }))
    if (m?.t === 'hello') expect(m.name.length).toBeLessThanOrEqual(32)
    else expect(m).toBeNull()
  })

  it('refuse un message dépassant MESSAGE_MAX_CHARS', () => {
    const gros = 'x'.repeat(MESSAGE_MAX_CHARS + 1)
    expect(parseGameMessage(gros)).toBeNull()
  })

  it('refuse du JSON invalide ou non-chaîne', () => {
    expect(parseGameMessage('{{{')).toBeNull()
    expect(parseGameMessage(undefined)).toBeNull()
    expect(parseGameMessage({ v: 1, t: 'resign' } as unknown as string)).toBeNull()
  })
})

describe('sanitizeName', () => {
  it('tronque à 32 caractères', () => {
    expect(sanitizeName('a'.repeat(100)).length).toBe(32)
  })

  it('retire les caractères de contrôle', () => {
    const n = sanitizeName('Al\u0000ice\u001f\u007f')
    expect(n).toBe('Alice')
  })

  it('retourne Joueur pour une entrée non-chaîne ou vide', () => {
    expect(sanitizeName(42 as unknown as string)).toBe('Joueur')
    expect(sanitizeName(null as unknown as string)).toBe('Joueur')
    expect(sanitizeName('   ')).toBe('Joueur')
  })
})

describe('sdpFingerprint', () => {
  it('extrait et normalise l’empreinte DTLS', () => {
    const fp = sdpFingerprint(OFFER_SDP)
    expect(fp).toBe('AB:CD:EF:01:02:03:04:05:06:07:08:09:0A:0B:0C:0D:0E:0F:10:11:12:13:14:15:16:17:18:19:1A:1B:1C:1D')
  })

  it('retourne null sans fingerprint ou sans sdp', () => {
    expect(sdpFingerprint('v=0\r\ns=-')).toBeNull()
    expect(sdpFingerprint(undefined)).toBeNull()
  })
})

describe('sendMessage', () => {
  it('refuse un canal null, fermé ou connectant', () => {
    expect(sendMessage(null, { t: 'resign', v: 1 })).toBe(false)
    const closed = { readyState: 'closed', send: () => {} } as unknown as RTCDataChannel
    expect(sendMessage(closed, { t: 'resign', v: 1 })).toBe(false)
  })

  it('envoie sur un canal ouvert et retourne true', () => {
    let sent = ''
    const dc = { readyState: 'open', send: (raw: string) => { sent = raw } } as unknown as RTCDataChannel
    expect(sendMessage(dc, { t: 'resign', v: 1 })).toBe(true)
    expect(sent).toBe(JSON.stringify({ t: 'resign', v: 1 }))
  })

  it('avale les exceptions du canal (canal coupé)', () => {
    const dc = { readyState: 'open', send: () => { throw new Error('broken pipe') } } as unknown as RTCDataChannel
    expect(sendMessage(dc, { t: 'resign', v: 1 })).toBe(false)
  })
})
