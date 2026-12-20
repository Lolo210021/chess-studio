import { APP_CODENAME, APP_VERSION, CHANGELOG, MAESTRO_VERSION } from '../lib/version'
import { STUDIO_ENGINE_VERSION } from '../engine/studio/types'
import { KNOWN_ENGINES } from '../engine/externalEngines'

const updated = '18 novembre 2026'

export default function LegalPage() {
  return (
    <div className="mx-auto max-w-3xl space-y-5 pb-10">
      <header>
        <h2 className="page-title">Mentions légales</h2>
        <p className="page-subtitle">Chess Studio v{APP_VERSION} « {APP_CODENAME} » — dernière mise à jour : {updated}.</p>
      </header>

      <section className="card space-y-2">
        <h3 className="text-lg font-semibold">1. Éditeur et objet</h3>
        <p className="text-[13px] leading-relaxed text-[var(--text-soft)]">
          Chess Studio est un logiciel d’échecs développé comme projet open-source par son auteur
          (« l’Éditeur »). L’application permet de jouer contre des bots, de résoudre des problèmes,
          d’analyser des parties et d’organiser des duels entre moteurs, en local dans votre navigateur.
        </p>
      </section>

      <section className="card space-y-2">
        <h3 className="text-lg font-semibold">2. Conditions générales d’utilisation</h3>
        <ul className="list-disc space-y-1 pl-5 text-[13px] leading-relaxed text-[var(--text-soft)]">
          <li>Chess Studio est fourni « en l’état », sans garantie de disponibilité, de continuité ou d’exactitude des évaluations de moteurs.</li>
          <li>L’application est destinée à un usage personnel et licite. Toute utilisation pour tricher dans des compétitions officielles est interdite et contraire à l’esprit du projet.</li>
          <li>Les parties, puzzles et analyses sont sauvegardés dans votre navigateur : vous restez responsable de vos données locales ; la réinitialisation efface ces données de façon irréversible.</li>
          <li>Le jeu en ligne pair-à-pair est un échange direct entre deux navigateurs : Chess Studio ne modère pas, n’enregistre pas et n’intermédie pas ces parties.</li>
          <li>L’Éditeur peut faire évoluer les fonctionnalités (versions décrites dans la section 7) sans préavis.</li>
        </ul>
      </section>

      <section className="card space-y-2">
        <h3 className="text-lg font-semibold">3. Confidentialité — ce qui est stocké, ce qui ne l’est pas</h3>
        <ul className="list-disc space-y-1 pl-5 text-[13px] leading-relaxed text-[var(--text-soft)]">
          <li><strong>Aucune donnée n’est envoyée à un serveur de jeu</strong> : Chess Studio fonctionne sans backend.</li>
          <li>Stockage local (localStorage) : réglages, parties, puzzles, statistiques, Elo, profil de compte, identifiant du thème/skin. Ces données restent sur votre appareil.</li>
          <li>Jeu en ligne : la connexion est directe (WebRTC). Le seul échange externe est la découverte d’adresse réseau via un serveur STUN public (stun.l.google.com:19302) ; aucune donnée de partie ne transite par un serveur Chess Studio (il n’en existe pas).</li>
          <li>Connexion Google (optionnelle) : si vous configurez un Client ID OAuth et vous connectez, Google Identity Services transmet un jeton utilisé uniquement pour lire nom, e-mail et avatar, conservés dans votre navigateur. Consultez aussi la politique de confidentialité de Google.</li>
          <li>Vous pouvez tout effacer à tout moment : Paramètres → réinitialiser, ou en vidant les données du site dans votre navigateur.</li>
        </ul>
      </section>

      <section className="card space-y-2">
        <h3 className="text-lg font-semibold">4. Comptes</h3>
        <p className="text-[13px] leading-relaxed text-[var(--text-soft)]">
          Le compte local est stocké dans votre navigateur et ne quitte jamais votre appareil. La connexion Google est
          optionnelle et nécessite la configuration par l’exploitant du site d’un Client ID OAuth dédié au domaine publié.
          Chess Studio ne partage aucune donnée de compte avec des tiers en dehors de Google Identity Services dans ce cas.
        </p>
      </section>

      <section className="card space-y-2">
        <h3 className="text-lg font-semibold">5. Propriété intellectuelle et licences</h3>
        <ul className="list-disc space-y-1 pl-5 text-[13px] leading-relaxed text-[var(--text-soft)]">
          <li>Code de Chess Studio : voir la licence du dépôt du projet.</li>
          <li><strong>chess.js</strong> — bibliothèque de règles, licence BSD-2-Clause.</li>
          <li><strong>React / Vite / Tailwind CSS</strong> — licences MIT.</li>
          <li><strong>Stockfish</strong> — GPL-3.0 (builds WASM 10 « rapide » et 19 de référence). Ils sont chargés comme binaires autonomes et ne sont pas fusionnés dans Studio Engine ; toute redistribution modifiée de Stockfish doit respecter la GPL-3.0.</li>
          <li>Moteurs externes open-source chargés tels quels, chacun sous sa licence :</li>
        </ul>
        <ul className="ml-5 list-disc space-y-0.5 pl-4 text-[12px] text-[var(--text-dim)]">
          {KNOWN_ENGINES.map((e) => <li key={e.id}>{e.name} — {e.license}</li>)}
        </ul>
        <p className="text-[13px] leading-relaxed text-[var(--text-soft)]">
          Les parties célèbres citées (Morphy, Réti…) sont du domaine public. Les marques citées appartiennent à leurs propriétaires respectifs.
        </p>
      </section>

      <section className="card space-y-2">
        <h3 className="text-lg font-semibold">6. Limitation de responsabilité</h3>
        <p className="text-[13px] leading-relaxed text-[var(--text-soft)]">
          Dans la mesure permise par la loi applicable, l’Éditeur n’est pas responsable des dommages indirects, de la
          perte de données locales, ni de l’usage fait des analyses ou du jeu en ligne. Les estimations de force des bots
          et d’Elo sont indicatives.
        </p>
      </section>

      <section className="card space-y-2">
        <h3 className="text-lg font-semibold">7. Versions</h3>
        <div className="space-y-3">
          {CHANGELOG.map((v) => (
            <div key={v.version} className="border-l-2 border-[var(--border)] pl-4">
              <p className="text-sm font-semibold">Chess Studio v{v.version} <span className="font-normal text-[var(--text-dim)]">· {v.date}</span></p>
              <ul className="mt-1 list-disc space-y-0.5 pl-5 text-[13px] text-[var(--text-soft)]">
                {v.highlights.map((h) => <li key={h}>{h}</li>)}
              </ul>
            </div>
          ))}
          <p className="text-[13px] text-[var(--text-soft)]">
            Composants : Studio Engine v{STUDIO_ENGINE_VERSION} (moteur maison) · Maestro v{MAESTRO_VERSION} (salon d’analyse).
          </p>
        </div>
      </section>

      <section className="card space-y-2">
        <h3 className="text-lg font-semibold">8. Contact</h3>
        <p className="text-[13px] leading-relaxed text-[var(--text-soft)]">
          Questions, signalements de bug ou demandes relatives aux données : contactez l’exploitant du site (coordonnées
          à renseigner lors de la mise en ligne).
        </p>
      </section>
    </div>
  )
}
