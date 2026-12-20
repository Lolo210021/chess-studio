import { useCallback, useEffect, useRef, useState } from 'react'
import { getSkin } from '../../lib/skins'
import { useStore } from '../../store/useStore'

/**
 * « The Queen Awakens » — scène d'accueil de Chess Studio.
 *
 * Une reine vectorielle est rendue sur Canvas 2D. Au survol (ou au toucher),
 * une énergie se concentre, la pièce se dissout en éclats géométriques qui
 * orbitent autour d'un noyau lumineux, puis se réassemblent au départ du
 * pointeur. Le calcul reste borné (≈ 140 particules, un seul RAF throttlé)
 * et la scène s'immobilise totalement si `prefers-reduced-motion` est actif.
 */

const QUEEN = {
  spikes: 'M29 25 L36 46 H64 L71 25 L63 38 L57 18 L50 38 L43 18 L37 38 Z',
  body: 'M35 45 C39 53 37 61 33 72 H67 C63 61 61 53 65 45 Z',
  base: 'M23 82 C30 80 38 80 50 80 C62 80 70 80 77 82 L74 91 H26 Z',
  stem: 'M35 70 C38 74 38 78 33 82 H67 C62 78 62 74 65 70 Z',
  crown: 'M28 25 L36 12 L44 25 L50 9 L56 25 L64 12 L72 25 Z',
  pearls: [
    [27, 21, 4],
    [38, 14, 4],
    [50, 11, 4.4],
    [62, 14, 4],
    [73, 21, 4],
  ] as const,
}

const PATH_STRINGS = [QUEEN.spikes, QUEEN.body, QUEEN.stem, QUEEN.base, QUEEN.crown]
const GOLDEN = Math.PI * (3 - Math.sqrt(5))

type Shard = {
  restX: number
  restY: number
  angle: number
  radius: number
  z: number
  size: number
  spin: number
  phase: number
  tone: number
  shape: number
}

function clamp01(v: number) {
  return Math.max(0, Math.min(1, v))
}

function easeInOut(v: number) {
  return v < 0.5 ? 2 * v * v : 1 - Math.pow(-2 * v + 2, 2) / 2
}

function seeded(n: number) {
  let t = n + 0x6d2b79f5
  t = Math.imul(t ^ (t >>> 15), t | 1)
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296
}

function drawPaths(ctx: CanvasRenderingContext2D, scale: number, x: number, y: number, alpha: number, fill: string, stroke: string, lineWidth: number) {
  if (alpha <= 0.01) return
  ctx.save()
  ctx.globalAlpha = alpha
  ctx.translate(x, y)
  ctx.scale(scale, scale)
  ctx.translate(-50, -50)
  const paths = PATH_STRINGS.map((d) => new Path2D(d))
  ctx.lineJoin = 'round'
  ctx.lineCap = 'round'
  for (const path of paths) {
    ctx.fillStyle = fill
    ctx.fill(path)
    ctx.strokeStyle = stroke
    ctx.lineWidth = lineWidth / scale
    ctx.stroke(path)
  }
  // Collerette et perles : les détails qui donnent la reine.
  ctx.strokeStyle = stroke
  ctx.lineWidth = Math.max(2.5, lineWidth / scale - 0.8)
  ctx.beginPath()
  ctx.moveTo(30, 43)
  ctx.bezierCurveTo(34, 40, 39, 38, 44, 38)
  ctx.lineTo(56, 38)
  ctx.bezierCurveTo(61, 38, 66, 40, 70, 43)
  ctx.stroke()
  for (const [px, py, r] of QUEEN.pearls) {
    ctx.beginPath()
    ctx.arc(px, py, r, 0, Math.PI * 2)
    ctx.fillStyle = fill
    ctx.fill()
    ctx.strokeStyle = stroke
    ctx.lineWidth = Math.max(1.8, lineWidth / scale - 1)
    ctx.stroke()
  }
  // Détails intérieurs : taille, joyau et collerette.
  ctx.strokeStyle = stroke
  ctx.globalAlpha = alpha * 0.42
  ctx.lineWidth = Math.max(1.4, lineWidth / scale - 1.8)
  ctx.beginPath()
  ctx.moveTo(40, 55)
  ctx.bezierCurveTo(46, 58, 54, 58, 60, 55)
  ctx.moveTo(36, 66)
  ctx.bezierCurveTo(43, 69, 57, 69, 64, 66)
  ctx.stroke()
  ctx.globalAlpha = alpha
  ctx.fillStyle = '#c7a66a'
  ctx.beginPath()
  ctx.arc(50, 49, 3.2, 0, Math.PI * 2)
  ctx.fill()
  ctx.restore()
}

function sampleShards(size: number, count: number): Shard[] {
  const maskSize = Math.max(80, Math.round(size))
  const off = document.createElement('canvas')
  off.width = maskSize
  off.height = maskSize
  const ctx = off.getContext('2d')
  if (!ctx) return []
  ctx.fillStyle = '#fff'
  ctx.strokeStyle = '#fff'
  ctx.lineWidth = 3
  const scale = maskSize / 100
  ctx.save()
  ctx.scale(scale, scale)
  for (const d of PATH_STRINGS) {
    const path = new Path2D(d)
    ctx.fill(path)
    ctx.stroke(path)
  }
  ctx.restore()
  const data = ctx.getImageData(0, 0, maskSize, maskSize).data
  const points: Array<[number, number]> = []
  const step = Math.max(2, Math.round(maskSize / 58))
  for (let y = 0; y < maskSize; y += step) {
    for (let x = 0; x < maskSize; x += step) {
      if (data[(y * maskSize + x) * 4 + 3] > 40) points.push([x / scale, y / scale])
    }
  }
  // Quelques points du contour suffisent : les plus petits détails sont
  // rendus par les perles et le trait de la reine elle-même.
  const picked: Shard[] = []
  const stride = Math.max(1, Math.floor(points.length / count))
  for (let i = 0; i < points.length && picked.length < count; i += stride) {
    const [rx, ry] = points[i]
    const jitter = seeded(i + 17)
    const angle = i * GOLDEN + Math.PI * 0.15
    const radius = 0.26 + (0.74 * (0.38 + seeded(i * 3 + 5) * 0.62))
    picked.push({
      restX: rx - 50,
      restY: ry - 50,
      angle,
      radius,
      z: (seeded(i * 7 + 11) - 0.5) * 2,
      size: 1.2 + seeded(i * 13 + 2) * 3.2 + (jitter > 0.86 ? 2.2 : 0),
      spin: (seeded(i * 19 + 3) - 0.5) * 0.012,
      phase: seeded(i * 23 + 9) * Math.PI * 2,
      tone: seeded(i * 29 + 4),
      shape: Math.floor(seeded(i * 31 + 7) * 3),
    })
  }
  return picked
}

export function QueenAwakens() {
  const settings = useStore((s) => s.settings)
  const skin = getSkin(settings.boardSkin)
  const stageRef = useRef<HTMLDivElement | null>(null)
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const shardsRef = useRef<Shard[]>([])
  const rafRef = useRef<number | null>(null)
  const lastRef = useRef(0)
  const progressRef = useRef(0)
  const hoverRef = useRef(false)
  const touchTimerRef = useRef<number | null>(null)
  const [reduced, setReduced] = useState(false)
  const [awake, setAwake] = useState(false)

  const draw = useCallback((now: number) => {
    const canvas = canvasRef.current
    const stage = stageRef.current
    if (!canvas || !stage) return
    const rect = stage.getBoundingClientRect()
    const size = Math.max(240, Math.min(440, rect.width))
    const dpr = Math.min(2, window.devicePixelRatio || 1)
    if (canvas.width !== Math.round(size * dpr) || canvas.height !== Math.round(size * dpr)) {
      canvas.width = Math.round(size * dpr)
      canvas.height = Math.round(size * dpr)
      shardsRef.current = sampleShards(size, size < 320 ? 90 : 140)
    }
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    const w = canvas.width / dpr
    const h = canvas.height / dpr
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    ctx.clearRect(0, 0, w, h)
    const cx = w / 2
    const cy = h / 2
    const hover = hoverRef.current
    const target = hover ? 1 : 0
    const t = now * 0.001
    // Progression lissée ; la vibration de charge n'apparaît qu'après un
    // petit délai pour laisser la reine « respirer » à l'arrivée.
    progressRef.current += (target - progressRef.current) * 0.085
    if (Math.abs(target - progressRef.current) < 0.001) progressRef.current = target
    const p = reduced ? 0 : clamp01(progressRef.current)
    const ease = easeInOut(p)
    stage.dataset.queenProgress = p.toFixed(2)
    const breathe = reduced ? 1 : 1 + Math.sin(t * 0.9) * 0.006
    const shake = hover ? Math.sin(t * 26) * 1.4 * Math.min(1, p * 5) : 0

    // Halo intérieur, anneaux et poussière orbitale.
    const glow = ctx.createRadialGradient(cx, cy, 8, cx, cy, size * 0.58)
    glow.addColorStop(0, `rgba(210, 182, 126, ${0.05 + p * 0.12})`)
    glow.addColorStop(0.45, `rgba(210, 182, 126, ${0.03 + p * 0.06})`)
    glow.addColorStop(1, 'rgba(210, 182, 126, 0)')
    ctx.fillStyle = glow
    ctx.fillRect(0, 0, w, h)

    if (p > 0.01) {
      ctx.save()
      ctx.translate(cx, cy)
      ctx.rotate(t * 0.08)
      for (let ring = 0; ring < 3; ring++) {
        const r = size * (0.22 + ring * 0.055)
        ctx.beginPath()
        ctx.ellipse(0, 0, r, r * 0.42, 0, 0, Math.PI * 2)
        ctx.strokeStyle = `rgba(216, 190, 139, ${0.045 + p * 0.13 - ring * 0.012})`
        ctx.lineWidth = 0.8
        ctx.stroke()
      }
      ctx.restore()
    }

    const scale = size / 100 * 0.78
    const queenAlpha = (1 - ease * 0.94) * (reduced ? 1 : 1)
    // Structure interne visible quand la reine s'ouvre.
    if (p > 0.08) {
      drawPaths(ctx, scale * (1 + ease * 0.045), cx + shake, cy + shake, (1 - ease) * 0.24, 'transparent', 'rgba(219, 190, 132, 0.8)', 1.1)
    }
    drawPaths(
      ctx,
      scale * breathe,
      cx + shake,
      cy + shake,
      queenAlpha,
      skin.whitePiece.fill,
      skin.whitePiece.stroke,
      4.5,
    )

    // Fragments : chaque éclat suit une orbite propre et retourne à sa place.
    const shards = shardsRef.current
    const orbit = size * (0.3 + ease * 0.28)
    for (let i = 0; i < shards.length; i++) {
      const shard = shards[i]
      if (p < 0.02) continue
      const orbitX = Math.cos(shard.angle + t * 0.16) * orbit * shard.radius
      const orbitY = Math.sin(shard.angle + t * 0.16) * orbit * shard.radius * 0.55 + shard.z * 26 * ease
      const x = cx + shard.restX * (1 - ease) + orbitX + Math.sin(t * 0.8 + shard.phase) * 3.5 * ease
      const y = cy + shard.restY * (1 - ease) + orbitY + Math.cos(t * 0.68 + shard.phase) * 3.5 * ease
      const alpha = Math.min(1, p * 2.6) * (0.55 + (1 - Math.abs(shard.z)) * 0.45)
      const s = shard.size * (0.75 + ease * 0.55) * (1 + shard.z * 0.18)
      ctx.save()
      ctx.translate(x, y)
      ctx.rotate(shard.angle + t * shard.spin * 60)
      ctx.globalAlpha = alpha
      ctx.fillStyle = shard.tone > 0.52 ? '#d7b77c' : shard.tone > 0.22 ? '#e8e3d8' : skin.whitePiece.fill
      ctx.strokeStyle = 'rgba(92, 74, 49, 0.55)'
      ctx.lineWidth = 0.45
      if (shard.shape === 0) {
        ctx.beginPath()
        ctx.moveTo(0, -s)
        ctx.lineTo(s * 0.9, s * 0.55)
        ctx.lineTo(-s * 0.8, s * 0.4)
        ctx.closePath()
        ctx.fill()
      } else if (shard.shape === 1) {
        ctx.beginPath()
        ctx.arc(0, 0, s * 0.62, 0, Math.PI * 2)
        ctx.fill()
        ctx.stroke()
      } else {
        ctx.fillRect(-s * 0.55, -s * 0.55, s * 1.1, s * 1.1)
      }
      ctx.restore()
    }

    // Petit noyau lumineux, uniquement pendant l'ouverture.
    if (p > 0.2) {
      ctx.beginPath()
      ctx.arc(cx, cy, 4 + p * 5, 0, Math.PI * 2)
      ctx.fillStyle = `rgba(255, 244, 213, ${0.2 + p * 0.35})`
      ctx.fill()
    }
  }, [reduced, skin.whitePiece.fill, skin.whitePiece.stroke])

  const loop = useCallback((now: number) => {
    if (now - lastRef.current < 40) {
      rafRef.current = requestAnimationFrame(loop)
      return
    }
    lastRef.current = now
    draw(now)
    // En veille, la respiration est portée par CSS (aucun RAF permanent).
    // Le RAF ne tourne que pendant la charge, le survol et le retour.
    if (!hoverRef.current && progressRef.current < 0.01) {
      progressRef.current = 0
      draw(now)
      rafRef.current = null
      return
    }
    rafRef.current = requestAnimationFrame(loop)
  }, [draw, reduced])

  const start = useCallback(() => {
    if (rafRef.current != null || reduced) return
    lastRef.current = 0
    rafRef.current = requestAnimationFrame(loop)
  }, [loop, reduced])

  useEffect(() => {
    if (typeof window.matchMedia !== 'function') return
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)')
    const onChange = () => setReduced(mq.matches)
    onChange()
    mq.addEventListener?.('change', onChange)
    return () => mq.removeEventListener?.('change', onChange)
  }, [])

  useEffect(() => {
    const stage = stageRef.current
    if (!stage) return
    const resize = () => { start() }
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(resize) : null
    ro?.observe(stage)
    const onVisibility = () => {
      if (document.hidden) {
        if (rafRef.current != null) cancelAnimationFrame(rafRef.current)
        rafRef.current = null
      } else start()
    }
    document.addEventListener('visibilitychange', onVisibility)
    start()
    return () => {
      ro?.disconnect()
      document.removeEventListener('visibilitychange', onVisibility)
      if (rafRef.current != null) cancelAnimationFrame(rafRef.current)
      rafRef.current = null
      if (touchTimerRef.current != null) window.clearTimeout(touchTimerRef.current)
    }
  }, [start])

  useEffect(() => {
    // Une nouvelle peau doit redessiner la reine immédiatement.
    start()
  }, [skin.whitePiece.fill, start])

  useEffect(() => {
    if (!reduced) {
      start()
      return
    }
    if (rafRef.current != null) cancelAnimationFrame(rafRef.current)
    rafRef.current = null
    progressRef.current = 0
    draw(performance.now())
  }, [draw, reduced, start])

  const enter = () => {
    if (reduced) return
    hoverRef.current = true
    setAwake(true)
    start()
  }
  const leave = (e?: React.PointerEvent) => {
    if (reduced) return
    // Sur un écran tactile, le pointerleave suit immédiatement le doigt levé ;
    // on laisse l'animation se dérouler jusqu'à la fin du délai tactile.
    if (e?.pointerType === 'touch' && touchTimerRef.current != null) return
    hoverRef.current = false
    setAwake(false)
    start()
  }
  const touch = (e: React.PointerEvent) => {
    if (reduced || e.pointerType !== 'touch') return
    hoverRef.current = true
    setAwake(true)
    start()
    if (touchTimerRef.current != null) window.clearTimeout(touchTimerRef.current)
    touchTimerRef.current = window.setTimeout(() => leave(), 3600)
  }

  return (
    <div
      ref={stageRef}
      className="queen-stage relative mx-auto w-full max-w-[390px] select-none"
      role="img"
      tabIndex={0}
      aria-label="La reine s’éveille : survolez-la, focalisez-la ou touchez-la pour la voir se dissoudre en éclats lumineux puis se reformer."
      onPointerEnter={enter}
      onPointerLeave={leave}
      onPointerDown={touch}
      onFocus={enter}
      onBlur={() => leave()}
      data-queen-awake={awake ? 'true' : 'false'}
    >
      <canvas ref={canvasRef} className="queen-canvas block h-auto w-full" aria-hidden />
      <div className="queen-caption pointer-events-none absolute inset-x-0 bottom-2 flex justify-center">
        <span className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[10px] font-medium tracking-[0.12em] uppercase">
          <span className="queen-spark" aria-hidden /> {reduced ? 'Reine · animation réduite' : awake ? 'La reine s’éveille' : 'Reine · survolez'}
        </span>
      </div>
    </div>
  )
}
