import { it } from 'vitest'
import { searchBestMove } from './search'
it('dbg kiwipete', () => {
  const fen = 'r3k2r/p1ppqpb1/bn2pnp1/3PN3/1p2P3/2N2Q1p/PPPBBPPP/R3K2R w KQkq - 0 1'
  for (const d of [1, 2]) {
    const t0 = Date.now()
    const res = searchBestMove(fen, { depth: d, timeMs: 30000 })
    console.log('KW d' + d, res.bestMoveUci, 'nodes', res.nodes, 'depth', res.depth, 'ms', Date.now() - t0)
  }
}, 90000)
