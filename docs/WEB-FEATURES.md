# Veille fonctionnelle — échecs en ligne

Recherche effectuée sur les fonctionnalités des principales applications
d’échecs (Lichess, Chess.com) avant d’ajouter des fonctions à Chess Studio.
Les pages publiques de ces sites sont protégées par Cloudflare ; les
constats ci-dessous viennent des résultats de recherche et des documentations
publiques, pas d’un scraping complet.

## Ce qui revient le plus souvent

| Fonction | Où elle est utile | Décision Chess Studio |
|---|---|---|
| **Mode zen** — masque navigation, noms, chat, ne garde que plateau + horloges | parties longues, concentration | **ajouté** (bouton œil/écran + Options) |
| **Mode aveugle** — masque les pièces | entraînement à la vision, accessibilité | **ajouté** |
| **Matériel capturé + avantage** | lecture immédiate de la partie | **ajouté** dans les barres de joueurs |
| **Copier FEN / PGN** | partage, analyse, débogage | **ajouté** dans Options |
| **Coups légaux affichés** | apprentissage, éviter les coups illégaux | déjà présent |
| **Coordonnées** | repérage | déjà présent |
| **Animation des coups activable/désactivable** | confort, accessibilité | animations présentes ; réduction via `prefers-reduced-motion` |
| **Puzzle Storm / Rush** — puzzles chronométrés, enchaînement | entraînement intensif | **ajouté** : Puzzle Sprint 3 min, score et auto-next |
| **Opening explorer** — coups théoriques depuis la position | étude d’ouverture | **ajouté** : suggestions de livre cliquables en partie |
| **Vitesse d’animation** — slow/medium/fast/off | confort, accessibilité | **ajouté** dans Paramètres |
| **Auto-flip** — retourner le plateau en deux joueurs | jeu local | **ajouté** dans Paramètres |
| **Skins de plateau** | personnalisation | **ajouté** : Paper et Aurora (8 collections) |
| **Premoves** | blitz, enchaîner malgré le tour adverse | **non ajouté** : demande une file d’attente et une validation de légalité après le coup adverse ; risque de régression élevé |
| **Thèmes de plateau et jeux de pièces** | personnalisation | déjà présent (6 jeux, 12 accents) |

## Sources consultées

- Lichess — fonctionnalités : <https://lichess.org/features>
- Lichess — mode zen : <https://lichess.org/page/zen>
- Chess.com — réglages des parties : <https://www.chess.com/help/how-do-i-manage-my-live-chess-settings>
- Chess.com — premoves : <https://www.chess.com/help/what-are-pre-moves-and-how-do-they-work>
- Chess.com — affichage des coups légaux : <https://www.chess.com/help/how-do-i-turn-onoff-the-legal-moves-dots-on-the-board>
- Lichess — Puzzle Storm : <https://lichess.org/storm>
- Chess.com — animations et vitesse des pièces : <https://www.chess.com/help/how-do-i-change-piece-animations>
- Chess.com — Opening Explorer : <https://www.chess.com/analysis/explorer>

## Fonctions ajoutées dans cette passe

1. **Matériel capturé et avantage** dans les deux barres de joueurs, calculé
   depuis l’historique réel de chess.js (`materialBalance`).
2. **Mode zen** : masque sidebar, header, footer, panneau latéral et carte du
   coach, centre le plateau. Échap/le bouton restaure l’interface ; le mode
   quitte proprement au démontage de la page.
3. **Mode aveugle** : masque les glyphes de pièces sans modifier la position,
   les coups légaux ni l’historique.
4. **Copier FEN / PGN** avec presse-papiers moderne et repli `textarea`.
5. **Interface Luxe** : design system Apple, voir `docs/UI-LUXE.md`.
6. **Puzzle Sprint** : trois minutes, chrono réel, score, enchaînement
   automatique ; le reste de la page Puzzles reste inchangé hors sprint.
7. **Explorateur d’ouverture local** : `bookAt(fen)` alimente des puces de
   coups théoriques cliquables dans le panneau Coups. Aucune base distante.
8. **Vitesse d’animation** : douce, normale, rapide, aucune — appliquée aux
   glissements et transitions de pièces via `data-anim`.
9. **Auto-flip Duo** : retourne le plateau pour le joueur suivant, désactivé
   par défaut.
10. **Skins Paper et Aurora** : deux nouvelles collections de plateau/pièces.

## Ce qui n’a pas été fait, et pourquoi

- **Premoves** : un premove n’est pas un coup légal au moment où il est saisi.
  Il faut le mémoriser, attendre le coup adverse, puis le rejouer et
  l’annuler proprement s’il est illégal. Cela touche le cœur du tour de jeu et
  mérite des tests dédiés ; l’ajouter à la hâte aurait pu casser les parties.
- **Opening explorer de parties** : l’explorateur local propose les coups du
  livre, pas les statistiques de millions de parties (pas de base distante).

## Vérification

- Les fonctions ajoutées ont été exercées dans le navigateur (matériel,
  zen, aveugle, copie FEN) et la suite de tests est passée.
- Voir le rapport final de la session pour les chiffres exacts.
