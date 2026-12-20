import { useEffect, useState } from 'react'
import { checkStockfish, engineDisplayName } from '../engine'

export function useEngineStatus() {
  const [stockfish, setStockfish] = useState<boolean | null>(null)
  useEffect(() => {
    let alive = true
    checkStockfish().then((ok) => {
      if (alive) setStockfish(ok)
    })
    return () => {
      alive = false
    }
  }, [])
  return {
    stockfishAvailable: stockfish === true,
    checking: stockfish === null,
    displayName: stockfish ? engineDisplayName() : 'Moteur simple intégré',
  }
}
