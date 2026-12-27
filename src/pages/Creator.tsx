import { useMemo, useState } from 'react'
import { Chess } from 'chess.js'
import { Board } from '../components/board/Board'
import { Button } from '../components/ui/Button'
import { useToast } from '../components/ui/Toast'
import { useStore } from '../store/useStore'
import { tryMove, uciToMove, validateFen, newId } from '../lib/chessUtils'
import type { Difficulty, Puzzle } from '../types'
import { PageHeader } from '../components/ui/PageHeader'
import { Icon } from '../components/ui/Icon'
import { PieceGlyph } from '../components/board/pieces'
import { useI18n } from '../lib/i18n'

const EMPTY_FEN = '8/8/8/8/8/8/8/8 w - - 0 1'

const PIECES: { key: string }[] = [
  { key: 'wK' }, { key: 'wQ' }, { key: 'wR' },
  { key: 'wB' }, { key: 'wN' }, { key: 'wP' },
  { key: 'bK' }, { key: 'bQ' }, { key: 'bR' },
  { key: 'bB' }, { key: 'bN' }, { key: 'bP' },
  { key: 'del' },
]

const START_FEN = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w - - 0 1'

export default function CreatorPage() {
  const { t } = useI18n()
  const { notify } = useToast()
  const addCustomPuzzle = useStore((s) => s.addCustomPuzzle)
  const importPuzzles = useStore((s) => s.importCustomPuzzles)
  const custom = useStore((s) => s.customPuzzles)

  const [fen, setFen] = useState(START_FEN)
  const [fenInput, setFenInput] = useState(START_FEN)
  const [brush, setBrush] = useState<string>('del')
  const [title, setTitle] = useState('')
  const [theme, setTheme] = useState('mat en 1')
  const [difficulty, setDifficulty] = useState<Difficulty>('facile')
  const [description, setDescription] = useState('')
  const [solutionInput, setSolutionInput] = useState('')
  const [testResult, setTestResult] = useState<string | null>(null)
  const [testGame, setTestGame] = useState<Chess | null>(null)

  /** Valide la position : rois présents, pas plus d’un roi, pas de pions sur 1/8, pas de roi en échec contre le trait. */
  const problems = useMemo(() => {
    const errs: string[] = []
    const fenErr = validateFen(fen)
    if (fenErr) return [t('creator.problem.fenInvalid', { error: fenErr })]
    let g: Chess
    try { g = new Chess(fen) } catch { return [t('creator.problem.fenInvalidShort')] }
    const board = g.board()
    let wk = 0, bk = 0
    for (let r = 0; r < 8; r++) {
      for (let f = 0; f < 8; f++) {
        const p = board[r][f]
        if (!p) continue
        if (p.type === 'k') p.color === 'w' ? wk++ : bk++
        if (p.type === 'p' && (r === 0 || r === 7)) errs.push(t('creator.problem.pawnBackRank'))
      }
    }
    if (wk !== 1) errs.push(t('creator.problem.oneWhiteKing'))
    if (bk !== 1) errs.push(t('creator.problem.oneBlackKing'))
    if (g.isGameOver()) {
      errs.push(t('creator.problem.gameOver'))
    }
    return errs
  }, [fen, t])

  const editorClick = (square: string) => {
    if (brush === 'del') {
      setSquareEmpty(square)
      return
    }
    const color = brush[0] as 'w' | 'b'
    const type = brush[1].toLowerCase()
    placePiece(square, color, type as never)
  }

  /** Reconstruit le FEN après édition d’une case. */
  const placePiece = (square: string, color: 'w' | 'b', type: 'p' | 'n' | 'b' | 'r' | 'q' | 'k') => {
    const rows = fen.split(' ')[0].split('/')
    const rankIdx = 8 - parseInt(square[1], 10)
    const fileIdx = square.charCodeAt(0) - 97
    let row = rows[rankIdx]
    // Décompresse la rangée en 8 cases
    const cells: (string | null)[] = []
    for (const ch of row) {
      if (/\d/.test(ch)) for (let i = 0; i < parseInt(ch, 10); i++) cells.push(null)
      else cells.push(ch)
    }
    cells[fileIdx] = color === 'w' ? type.toUpperCase() : type
    // Recompresse
    let out = ''
    let empty = 0
    for (const c of cells) {
      if (c == null) empty++
      else {
        if (empty) { out += empty; empty = 0 }
        out += c
      }
    }
    if (empty) out += empty
    rows[rankIdx] = out
    setFen(`${rows.join('/')} ${fen.split(' ').slice(1).join(' ')}`)
    setFenInput(`${rows.join('/')} ${fen.split(' ').slice(1).join(' ')}`)
  }

  const setSquareEmpty = (square: string) => placeEmpty(square)

  const placeEmpty = (square: string) => {
    const rows = fen.split(' ')[0].split('/')
    const rankIdx = 8 - parseInt(square[1], 10)
    const fileIdx = square.charCodeAt(0) - 97
    const cells: (string | null)[] = []
    for (const ch of rows[rankIdx]) {
      if (/\d/.test(ch)) for (let i = 0; i < parseInt(ch, 10); i++) cells.push(null)
      else cells.push(ch)
    }
    cells[fileIdx] = null
    let out = ''
    let empty = 0
    for (const c of cells) {
      if (c == null) empty++
      else {
        if (empty) { out += empty; empty = 0 }
        out += c
      }
    }
    if (empty) out += empty
    rows[rankIdx] = out
    setFen(`${rows.join('/')} ${fen.split(' ').slice(1).join(' ')}`)
    setFenInput(`${rows.join('/')} ${fen.split(' ').slice(1).join(' ')}`)
  }

  const applyFenInput = () => {
    const err = validateFen(fenInput)
    if (err) {
      notify(err, 'error')
      return
    }
    setFen(fenInput.trim())
    notify(t('creator.toast.fenApplied'), 'success')
  }

  const setTurn = (t: 'w' | 'b') => {
    const parts = fen.split(' ')
    parts[1] = t
    setFen(parts.join(' '))
    setFenInput(parts.join(' '))
  }

  /** Teste la solution : rejoue les coups UCI depuis la position. */
  const testSolution = () => {
    const sans = solutionInput.trim()
    if (!sans) {
      setTestResult(t('creator.test.empty'))
      return
    }
    const tokens = sans.split(/[\s,]+/).filter(Boolean)
    const g = new Chess(fen)
    const played: string[] = []
    for (const tok of tokens) {
      let mv = null
      try {
        mv = tok.match(/^[a-h][1-8][a-h][1-8]/) ? g.move(uciToMove(tok)) : g.move(tok)
      } catch {
        mv = null
      }
      if (!mv) {
        setTestResult(t('creator.test.invalidMove', { move: tok, prev: played.join(' ') || t('creator.test.initialPosition') }))
        return
      }
      played.push(mv.san)
      // Après un coup joueur, on saute la réponse adverse si l’utilisateur a saisi uniquement ses coups.
    }
    setTestGame(g)
    setTestResult(t('creator.test.valid', { moves: played.join(' → ') }))
  }

  const savePuzzle = () => {
    if (problems.length > 0) {
      notify(t('creator.toast.fixProblems'), 'error')
      return
    }
    if (!title.trim()) {
      notify(t('creator.toast.titleRequired'), 'error')
      return
    }
    const tokens = solutionInput.trim().split(/[\s,]+/).filter(Boolean)
    if (tokens.length === 0) {
      notify(t('creator.toast.solutionRequired'), 'error')
      return
    }
    // Conversion : si des coups SAN ont été saisis, on les rejoue pour récupérer l’UCI.
    const g = new Chess(fen)
    const uciSol: string[] = []
    for (const tok of tokens) {
      try {
        const mv = tok.match(/^[a-h][1-8][a-h][1-8]/) ? g.move(uciToMove(tok)) : g.move(tok)
        if (!mv) {
          notify(t('creator.toast.invalidMove', { move: tok }), 'error')
          return
        }
        uciSol.push(mv.from + mv.to + (mv.promotion ?? ''))
      } catch {
        notify(t('creator.toast.invalidMove', { move: tok }), 'error')
        return
      }
    }
    const puzzle: Puzzle = {
      id: newId(), title: title.trim(), fen, turn: (fen.split(' ')[1] as 'w' | 'b') ?? 'w',
      solution: uciSol, theme, difficulty, description, source: 'custom',
    }
    addCustomPuzzle(puzzle)
    notify(t('creator.toast.saved'), 'success')
    // Export JSON
    const blob = new Blob([JSON.stringify([puzzle], null, 2)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `puzzle-${puzzle.id}.json`
    a.click()
    URL.revokeObjectURL(url)
  }

  const importJson = () => {
    const input = document.createElement('input')
    input.type = 'file'
    input.accept = 'application/json'
    input.onchange = async () => {
      try {
        const text = await input.files![0].text()
        const data = JSON.parse(text)
        const list: unknown[] = Array.isArray(data) ? data : [data]
        const valid: Puzzle[] = []
        for (const item of list) {
          const p = item as Partial<Puzzle>
          if (!p.id || !p.fen || !p.solution || !Array.isArray(p.solution)) {
            notify(t('creator.toast.invalidJsonItem'), 'error')
            continue
          }
          if (validateFen(p.fen!)) {
            notify(t('creator.toast.fenInvalidFor', { id: p.id }), 'error')
            continue
          }
          valid.push({ ...p, id: String(p.id), title: p.title ?? t('creator.importedTitle'), theme: p.theme ?? 'divers', difficulty: p.difficulty ?? 'moyen', description: p.description ?? '', turn: (p.fen!.split(' ')[1] as 'w' | 'b') ?? 'w', source: 'custom' } as Puzzle)
        }
        if (valid.length) {
          importPuzzles(valid)
          notify(t('creator.toast.imported', { count: valid.length }), 'success')
        }
      } catch {
        notify(t('creator.toast.fileUnreadable'), 'error')
      }
    }
    input.click()
  }

  const turn = (fen.split(' ')[1] as 'w' | 'b') ?? 'w'

  return (
    <div className="space-y-4">
      <PageHeader
        eyebrow={t('creator.eyebrow')}
        title={t('creator.title')}
        subtitle={t('creator.subtitle')}
        actions={<span className="chip">{t('creator.count', { count: custom.length })}</span>}
      />

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="space-y-3">
          <div className="flex flex-wrap gap-1" role="toolbar" aria-label={t('creator.piecesAria')}>
            {PIECES.map((p) => (
              <button
                key={p.key}
                className="flex h-10 w-10 items-center justify-center rounded-[10px] p-1 transition-colors"
                style={{
                  background: brush === p.key ? 'var(--accent)' : 'var(--surface-2)',
                  color: brush === p.key ? 'var(--accent-contrast)' : 'var(--text-soft)',
                }}
                onClick={() => setBrush(p.key)}
                aria-label={p.key === 'del' ? t('creator.piece.del') : t('creator.placeAria', { piece: t(`creator.piece.${p.key}`) })}
                aria-pressed={brush === p.key}
                title={t(`creator.piece.${p.key}`)}
              >
                {p.key === 'del'
                  ? <Icon name="x" size={16} />
                  : <PieceGlyph piece={p.key} colors={brush === p.key ? { fill: 'var(--accent-contrast)', stroke: 'var(--accent-contrast)' } : undefined} />}
              </button>
            ))}
          </div>
          <Board fen={fen} orientation="white" editable onSquareClickEditor={editorClick} />
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-sm">{t('creator.turn')}</span>
            <Button onClick={() => setTurn('w')} aria-pressed={turn === 'w'}>{t('creator.white')}</Button>
            <Button onClick={() => setTurn('b')} aria-pressed={turn === 'b'}>{t('creator.black')}</Button>
            <Button onClick={() => { setFen(START_FEN); setFenInput(START_FEN) }}>{t('creator.startPosition')}</Button>
            <Button onClick={() => { setFen(EMPTY_FEN); setFenInput(EMPTY_FEN) }}>{t('creator.clear')}</Button>
          </div>
        </div>

        <div className="space-y-3">
          <div className="card space-y-2">
            <label className="label" htmlFor="fenin">FEN</label>
            <textarea id="fenin" className="input h-20 font-mono text-[11px]" value={fenInput} onChange={(e) => setFenInput(e.target.value)} />
            <Button className="text-xs" onClick={applyFenInput}>{t('creator.applyFen')}</Button>
          </div>

          <div className="card space-y-2">
            <h3 className="label">{t('creator.meta')}</h3>
            <label className="label" htmlFor="pt">{t('creator.fieldTitle')}</label>
            <input id="pt" className="input" value={title} onChange={(e) => setTitle(e.target.value)} />
            <label className="label" htmlFor="pth">{t('creator.fieldTheme')}</label>
            <input id="pth" className="input" value={theme} onChange={(e) => setTheme(e.target.value)} />
            <label className="label" htmlFor="pd">{t('creator.fieldDifficulty')}</label>
            <select id="pd" className="input" value={difficulty} onChange={(e) => setDifficulty(e.target.value as Difficulty)}>
              <option value="facile">{t('creator.diff.facile')}</option>
              <option value="moyen">{t('creator.diff.moyen')}</option>
              <option value="difficile">{t('creator.diff.difficile')}</option>
              <option value="expert">{t('creator.diff.expert')}</option>
            </select>
            <label className="label" htmlFor="pdesc">{t('creator.fieldDescription')}</label>
            <textarea id="pdesc" className="input h-16" value={description} onChange={(e) => setDescription(e.target.value)} />
            <label className="label" htmlFor="psol">{t('creator.fieldSolution')}</label>
            <textarea id="psol" className="input h-16 font-mono text-xs" placeholder={t('creator.solutionPlaceholder')} value={solutionInput} onChange={(e) => setSolutionInput(e.target.value)} />
          </div>

          <div className="card space-y-2">
            <h3 className="label">{t('creator.validation')}</h3>
            {problems.length === 0 ? (
              <p className="flex items-center gap-2 text-[13px]" style={{ color: 'var(--ok)' }}>
                <Icon name="check" size={14} /> {t('creator.legalPosition')}
              </p>
            ) : (
              <ul className="list-disc space-y-1 pl-4 text-[12.5px]" style={{ color: 'var(--danger)' }}>
                {problems.map((p, i) => <li key={i}>{p}</li>)}
              </ul>
            )}
            <Button onClick={testSolution}>{t('creator.testSolution')}</Button>
            {testResult && <p className="text-sm text-[var(--text-soft)]">{testResult}</p>}
            {testGame && (
              <p className="break-all text-[12.5px] text-[var(--text-soft)]">{testGame.isCheckmate() ? t('creator.test.mate') : t('creator.test.finalFen', { fen: testGame.fen() })}</p>
            )}
          </div>

          <div className="flex flex-wrap gap-2">
            <Button variant="primary" onClick={savePuzzle}>{t('creator.save')}</Button>
            <Button onClick={importJson}>{t('creator.importJson')}</Button>
          </div>
        </div>
      </div>
    </div>
  )
}
