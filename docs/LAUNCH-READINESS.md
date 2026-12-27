# Préparation du lancement — Chess Studio

État établi le 5 décembre 2026 à partir des fichiers visibles du projet. Ce document est un état de préparation, pas une approbation de mise en production. Aucun dépôt n'a été créé, aucun commit poussé et aucun déploiement effectué.

## État technique observé

- `package.json` : application privée `chess-studio` en React 18, TypeScript et Vite 5. Les scripts déclarés sont `build` (`tsc -b && vite build`), `test` (Vitest) et `typecheck`.
- `README.md` décrit une application web statique, utilisable localement, et des données conservées dans le `localStorage`. Il décrit les moteurs d'échecs et la PWA.
- `DEPLOYMENT.md` confirme un build statique dans `dist/`, un routage `HashRouter` et propose plusieurs hébergeurs. Le fichier décrit aussi une connexion Google OAuth facultative et des moteurs externes.
- `vite.config.ts` configure une base relative `./`, cohérente avec une publication sous-chemin, et les tests en jsdom.
- La racine contient `README.md`, `DEPLOYMENT.md`, `INSTALLER-SUR-IPHONE.md`, `docs/engine-design.md`, `public/robots.txt` et `public/manifest.webmanifest`.

## Hébergement recommandé

**Recommandation provisoire : Cloudflare Pages en hébergement statique gratuit**, après validation de ses conditions et limites au moment du lancement. Le produit décrit ne montre pas de serveur requis : commande de build `npm run build`, répertoire de sortie `dist`. Garder l'app sans backend réduit l'exposition des données, mais signifie aussi que les parties et préférences locales ne suivent pas l'utilisateur entre appareils.

Avant de choisir définitivement, vérifier si les fonctions de parties en ligne/WebRTC, l'authentification Google et les moteurs externes nécessitent une configuration de domaine, des règles CSP ou des ressources distantes. Le déploiement par dépôt Git implique d'abord un dépôt privé ou public choisi par le propriétaire ; aucun dépôt n'a été créé.

## Documentation GitHub à ajouter avant ouverture du dépôt

- `CONTRIBUTING.md` : installation reproductible, conventions, tests et procédure de contribution.
- `SECURITY.md` : canal de signalement privé des vulnérabilités et délais de réponse réalistes.
- Modèle d'issue de bug et de demande de fonctionnalité, ainsi qu'un modèle de pull request.
- Workflow GitHub Actions minimal pour `npm ci`, tests, vérification de types et build sur pull request.
- Clarifier dans `README.md` l'état alpha/bêta, les plateformes testées, l'installation, la confidentialité et les limites de synchronisation.
- Vérifier et documenter les licences des dépendances, des moteurs et des assets redistribués avant publication. `DEPLOYMENT.md` affirme que Stockfish 19 est présent sous GPL-3.0 ; vérifier le fichier réellement distribué, sa version et les obligations associées.

## Revue sécurité défensive et priorités

1. **Avant tout dépôt public :** vérifier localement `git status` et l'historique pour ne pas publier de travail non voulu, secrets, fichiers `.env`, certificats, données utilisateur ou fichiers générés. L'état Git et les fichiers cachés n'ont pas pu être contrôlés ici.
2. **OAuth :** examiner le flux réel avant mise en ligne. Un Client ID OAuth Web n'est pas un secret, mais les origines autorisées et URI de retour doivent être limitées au domaine attendu. Ne jamais intégrer de secret client ou jeton durable dans le bundle navigateur.
3. **Données locales :** signaler clairement que `localStorage` n'est pas chiffré et peut être effacé par le navigateur. Ne pas y stocker identifiants, jetons ou données sensibles.
4. **Dépendances :** lancer `npm audit` ou un outil équivalent, examiner les vulnérabilités et mettre à jour avec tests. La revue initiale n'en avait pas exécuté ; l'audit ultérieur et les migrations majeures restent documentés dans [`SECURITY.md`](SECURITY.md).
5. **En-têtes et contenu :** configurer HTTPS, CSP et en-têtes de sécurité chez l'hébergeur, après inventaire des workers, moteurs et appels externes. Éviter une CSP permissive par défaut et tester l'app après activation.
6. **Chaîne de publication :** verrouiller les dépendances avec `npm ci`, demander des permissions minimales au workflow CI et protéger la branche principale avant toute publication.
7. **Vérifications produit :** exécuter `npm test`, `npm run typecheck`, `npm run build`, puis tester le build servi en HTTPS sur mobile et ordinateur. Ces commandes n'ont pas été lancées dans cette revue.

## Limites et décisions restantes

La lecture directe de l'état Git, des fichiers cachés, du code complet des flux OAuth/WebRTC et des paramètres de compte d'hébergement n'est pas couverte. Il faut donc traiter la recommandation comme conditionnelle. Aucun test de build, de sécurité ou de déploiement n'a été exécuté. Le choix définitif de fournisseur, l'ouverture éventuelle du dépôt et toute publication restent à décider par le propriétaire.
