# Assets tiers

## Lucide Icons

- Source : https://github.com/lucide-icons/lucide
- Licence : ISC, avec une section MIT pour certaines icônes dérivées de Feather.
- Texte complet fourni dans `public/icons/lucide/LICENSE.txt`.
- Fichiers utilisés : `sparkles.svg`, `swords.svg`, `trophy.svg`.
- Intégration : cartes du moteur, de l’Arène et du jeu en ligne sur l’accueil.
  Les SVG sont chargés depuis `public/icons/lucide` et colorés avec `currentColor`
  via des masques CSS ; une animation discrète est jouée au survol des cartes.
- Les fichiers sont également ajoutés au shell hors ligne du service worker.

## Tabler Icons

- Source : https://github.com/tabler/tabler-icons
- Licence : MIT, © 2020-2026 Paweł Kuna.
- Texte complet fourni dans `public/icons/tabler/LICENSE`.
- Fichiers utilisés (style `outline`) : `chess-knight.svg`, `chess-queen.svg`,
  `chess-king.svg`, `chess-rook.svg`, `chess-bishop.svg`, dans
  `public/icons/tabler/`.
  Note : Tabler Icons ne publie pas d’icône `chess-pawn` (vérifié dans
  l’arborescence du dépôt). Les 5 pièces Tabler sont intégrées et `chess-pawn.svg`
  est un pion original créé pour Chess Studio dans le même style outline, documenté
  comme tel dans le fichier.
- Intégration :
  - `chess-knight.svg` sert de base à l’icône applicative : ses deux tracés sont
    repris dans le groupe `knight` de `public/chess-studio.svg` (mis à l’échelle
    ×4, colorés avec le dégradé or), en conservant les groupes `defs` et
    `background` d’origine. `scripts/generate-icons.mjs` régénère à partir de ce
    SVG toutes les icônes (PWA, Android, Electron) et les splash screens.
  - Les SVG sont ajoutés au shell hors ligne du service worker.

## Jeux de pièces d’échecs SVG (kmar)

- Source : https://github.com/kmar/chess_svg_piece_sets
- Auteur : Martin Sedlák (kmar), 2026.
- Licence : CC0 / domaine public (« any of these can be freely bundled with any
  programs, including commercial ones » — README du dépôt). Texte de dédicace
  fourni dans `public/pieces/livius/LICENSE` et `public/pieces/meridian/LICENSE` ;
  voir aussi `public/pieces/NOTICE.md`.
- Fichiers utilisés, SVG non modifiés :
  - `public/pieces/livius/` : set **livius** (design original, version corrigée
    de l’ancien set « livius viewer »), 12 SVG `wb, wk, wn, wp, wq, wr, bb, bk,
    bn, bp, bq, br`.
  - `public/pieces/meridian/` : set **meridian_shaded** (design copié d’un
    journal allemand de 1952, dégradés linéaires ombrés), mêmes 12 SVG.
- Les fichiers sont ajoutés au shell hors ligne du service worker.
