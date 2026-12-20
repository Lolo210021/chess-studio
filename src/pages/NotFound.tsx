import { Link } from 'react-router-dom'
import { PageHeader } from '../components/ui/PageHeader'
import { Icon } from '../components/ui/Icon'

/** Route inconnue : rendue dans la coque de l'application (navigation conservée). */
export default function NotFoundPage() {
  return (
    <div className="mx-auto max-w-xl space-y-5">
      <PageHeader
        eyebrow="Erreur 404"
        title="Page introuvable"
        subtitle="Cette adresse n’existe pas dans Chess Studio. Revenez à l’accueil ou lancez une partie."
      />
      <div className="flex flex-wrap gap-2">
        <Link to="/" className="btn-primary px-4 py-2">
          <Icon name="knight" size={14} /> Retour à l’accueil
        </Link>
        <Link to="/jouer" className="btn-secondary px-4 py-2">
          <Icon name="swords" size={14} /> Jouer une partie
        </Link>
      </div>
    </div>
  )
}
