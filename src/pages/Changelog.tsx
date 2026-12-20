import { CHANGELOG, ENGINE_CHANGELOG, MAESTRO_VERSION, APP_VERSION, APP_VERSION_SUFFIX, APP_CODENAME } from '../lib/version'
import { STUDIO_ENGINE_VERSION } from '../engine/studio/types'
import { Icon } from '../components/ui/Icon'
import type { IconName } from '../components/ui/Icon'

const COMPONENTS: { name: string; version: string; icon: IconName; note: string }[] = [
  { name: 'Chess Studio', version: `${APP_VERSION} ${APP_VERSION_SUFFIX}`, icon: 'knight', note: `« ${APP_CODENAME} » — l’application complète` },
  { name: 'Studio Engine', version: STUDIO_ENGINE_VERSION, icon: 'bolt', note: `moteur maison ${STUDIO_ENGINE_VERSION} : évaluation taperée, PVS, LMP, TT dédiée, quiescence fail-soft` },
  { name: 'Maestro', version: MAESTRO_VERSION, icon: 'hat', note: 'le salon d’analyse' },
]

export default function ChangelogPage() {
  return (
    <div className="mx-auto max-w-3xl space-y-6 pb-10">
      <header>
        <h2 className="page-title">Journal des versions</h2>
        <p className="page-subtitle">
          L’historique complet et public de Chess Studio, application et moteur. Politique du moteur : une refonte incrémente
          la version majeure de Studio Engine, une amélioration sa version mineure.
          Politique de Chess Studio (alpha) : corrections → dernier chiffre (0.6.0 → 0.6.1),
          fonctionnalité majeure → chiffre du milieu (0.6.0 → 0.7.0), majeur figé à 0 tant que le
          projet n’est pas déclaré stable. Chaque livraison est archivée (backup) avant publication.
        </p>
      </header>

      <section className="card">
        <h3 className="label mb-3">Versions actuelles</h3>
        <div className="grid gap-2 sm:grid-cols-3">
          {COMPONENTS.map((c) => (
            <div key={c.name} className="panel p-3.5">
              <p className="flex items-center gap-2 text-sm font-semibold">
                <Icon name={c.icon} size={16} /> {c.name}
              </p>
              <p className="mono text-xl font-semibold text-[var(--accent)]">v{c.version}</p>
              <p className="text-xs text-[var(--text-dim)]">{c.note}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="space-y-4">
        {CHANGELOG.map((entry, i) => (
          <article key={entry.version} className="card">
            <div className="mb-2 flex flex-wrap items-center gap-2">
              <h3 className="font-mono text-lg font-bold">v{entry.version}</h3>
              {entry.date !== 'version courante' && <span className="chip">{entry.date}</span>}
              {i === 0 && <span className="chip chip-accent">version courante</span>}
              {entry.biggest && (
                <span
                  className="chip chip-accent font-semibold"
                  role="note"
                  aria-label="La plus grosse mise à jour de Chess Studio depuis sa sortie"
                >
                  <Icon name="sparkles" size={13} /> La plus grosse mise à jour depuis la sortie
                </span>
              )}
            </div>
            <ul className="space-y-1.5 text-sm">
              {entry.highlights.map((h) => (
                <li key={h} className="flex gap-2">
                  <span className="mt-0.5 text-[var(--accent)]"><Icon name="check" size={14} /></span>
                  <span>{h}</span>
                </li>
              ))}
            </ul>
          </article>
        ))}
      </section>

      <section className="space-y-4">
        <div>
          <h3 className="section-title">Historique du moteur</h3>
          <p className="mt-1 text-sm text-[var(--text-soft)]">
            Studio Engine suit sa propre numérotation. Chaque entrée correspond à une
            modification réelle de la recherche ou de l’évaluation, pas à un simple habillage.
          </p>
        </div>
        {ENGINE_CHANGELOG.map((entry, i) => (
          <article key={`engine-${entry.version}`} className="card">
            <div className="mb-2 flex flex-wrap items-center gap-2">
              <h3 className="font-mono text-base font-bold">Studio Engine {entry.version}</h3>
              {i === 0 && <span className="chip chip-accent">moteur actuel</span>}
              {entry.date !== 'moteur actuel' && <span className="chip">{entry.date}</span>}
            </div>
            <ul className="space-y-1.5 text-sm">
              {entry.highlights.map((h) => (
                <li key={h} className="flex gap-2">
                  <span className="mt-0.5 text-[var(--accent)]"><Icon name="check" size={14} /></span>
                  <span>{h}</span>
                </li>
              ))}
            </ul>
          </article>
        ))}
      </section>

      <p className="text-xs text-[var(--text-dim)]">
        Les archives complètes (backups versionnés de chaque livraison) sont conservées dans le dossier <code>backups/</code> du dépôt.
      </p>
    </div>
  )
}
