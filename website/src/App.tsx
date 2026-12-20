import { Nav } from './components/Nav'
import { Hero } from './components/Hero'
import { Playing, Analysis, Personalities, Customization } from './sections/Showcase'
import { Multiplayer } from './sections/Online'
import { Experience } from './sections/Experience'
import { Closing } from './sections/Closing'
import { Puzzle } from './sections/Puzzle'
import { Ticker } from './components/Ticker'
import { Footer } from './components/Footer'
import { Reveal, useGlobalMotion } from './hooks/motion'

function Rule() {
  return <Reveal as="div" className="rule" aria-hidden />
}

export default function App() {
  useGlobalMotion()

  return (
    <>
      <div className="aurora" aria-hidden />
      <div className="cursor-glow" aria-hidden />
      <Nav />
      <main id="contenu">
        <Hero />
        <Ticker />
        <Playing />
        <Rule />
        <Puzzle />
        <Rule />
        <Analysis />
        <Rule />
        <Personalities />
        <Rule />
        <Multiplayer />
        <Rule />
        <Customization />
        <Rule />
        <Experience />
        <Rule />
        <Closing />
      </main>
      <Footer />
    </>
  )
}
