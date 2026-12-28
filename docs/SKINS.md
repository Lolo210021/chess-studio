# Skins et pièces signatures

Chaque skin est un ensemble cohérent : cases, coordonnées, indicateurs et
**jeu de pièces dédié**. Aucun skin ne change les règles, les coups légaux ou
les données d’une partie.

| Skin | Jeu de pièces | Pièce signature | Ornement |
|---|---|---|---|
| **Classic** | Staunton classique | Dame au joyau | joyau doré sur la couronne, losange au pied |
| **Wood** | Staunton épais, tourné | Nœud de bois | veines de bois et anneau au pied |
| **Minimal** | Trait fin, sans ombre | Anneau de trait | anneau creux au pied, double contour |
| **Luxe** | Néo, dégradé doux | Perle Apple | perle bleue sur les pièces royales, pastille au pied |
| **Midnight** | Silhouette pleine, contour épais | Œil de lune | œil lumineux du cavalier, orbe au pied |
| **Modern** | Géométrique facetté | Roi facetté | triangle au pied, lignes de facettes |
| **Paper** | Staunton au trait irrégulier | Encre et hachures | hachures d’encre, tache au pied |
| **Aurora** | Géométrique cristallin, glow | Cristal arctique | étoile cyan, halo lumineux |
| **Émeraude** | Sculpté, vert profond | Éclat d’émeraude | éclat vert, cases de velours |
| **Palissandre** | Staunton classique, filet rosé | Filet de palissandre | filet rosé, dame nacrée |
| **Givre** | Trait fin, bleu pâle | Flocon de givre | flocon signature, cases glacées |
| **Livius** | Livius SVG open source (CC0) | Cavalier Livius | silhouette du set upstream |
| **Meridian** | Meridian Shaded SVG open source (CC0) | Ombre Meridian | rendu ombré du set upstream |

Treize collections au total (0.8.1 : Émeraude, Palissandre, Givre ; 0.9.3C : Livius et Meridian).

## Ce qui rend une pièce « spéciale »

Chaque skin possède :

1. **une pièce signature** nommée dans l’interface ;
2. un **ornement de couronne** sur la dame et le roi (joyau, perle, étoile,
   croix colorée, hachures) ;
3. un **accent propre à la pièce** : œil du cavalier, bande de tour, pointe de
   fou, collier de pion ;
4. une **marque de fabrique au pied** de chaque pièce (losange, anneau, nœud,
   étoile, tache).

Pour les jeux originaux, ces ornements sont vectoriels et restent lisibles à
petite taille. Les skins **Livius** et **Meridian** utilisent les SVG CC0 du
projet `kmar/chess_svg_piece_sets`, avec leurs propres silhouettes et notices
de licence. Dans tous les cas, on identifie toujours un roi, une dame, une
tour, un fou, un cavalier et un pion.

## Voir les pièces

- **Paramètres → Apparence → Skin d’échiquier** affiche un aperçu 4×4 ;
- sous la grille, la vitrine **« Pièces du skin »** montre les six pièces
  blanches du skin sélectionné avec leurs ornements ;
- l’accueil et la partie utilisent le skin choisi, y compris pour les pièces
  capturées affichées à côté du matériel.

## Choix techniques

- `src/lib/skins.ts` décrit les palettes, le `pieceSet`, la `signature` et la
  couleur `pieceAccent`.
- `src/components/board/pieces.tsx` choisit la famille de silhouettes
  (`SHAPES` classique ou `GEOMETRIC`), le dégradé (`neo`, `aurora`), l’ombre et
  les ornements ; pour `livius` et `meridian`, il charge les SVG de
  `public/pieces/`.
- Tout est SVG, donc net à toutes les tailles ; les licences sont dans
  [`ASSETS.md`](ASSETS.md) et dans `public/pieces/`.
