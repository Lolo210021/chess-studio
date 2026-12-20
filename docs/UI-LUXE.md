# Interface « Luxe » — Apple Design System

Luxe est une **couche visuelle globale** qui applique le design system Apple
(noir ↔ gris clair, SF, Apple Blue, surfaces solides) à toute l’application.
Il est indépendant du thème clair/sombre, mais pas de la couleur d’accent :
**Luxe impose Apple Blue**, comme le système Apple n’utilise qu’un seul accent
chromatique.

Choix : **Paramètres → Apparence → Style d’interface → Luxe · Apple**.
Persistance : `settings.uiStyle` (store version 7, migration automatique).

## Référence mesurée sur apple.com

Mesures relevées dans le navigateur sur `https://www.apple.com/` :

- navigation **44 px**, fond `rgba(255,255,255,.8)` + `backdrop-filter: blur(20px)`, liens **12 px** ;
- contenu contraint à **~980–1040 px**, hero centré ;
- titres produit **48–56 px**, poids 600, line-height serré ;
- CTA bleu en **pilule 980 px**, pas de dégradé ;
- tuiles produit pleine largeur sur `#f5f5f7`, **sans ombre** ;
- texte courant 17 px, `letter-spacing` négatif.

Luxe reprend ces mesures : largeur 1040 px, hero centré, navigation en verre clair sur clair, tuiles sans ombre.

## Squircles Apple

Apple n'utilise pas des coins en arc de cercle : les angles sont des
**superellipses** à courbure continue. Luxe applique :

```css
html[data-ui='luxe'] * { corner-shape: superellipse(5); }
```

- cartes : **20 px** ;
- panneaux : **16 px** ;
- champs, boutons secondaires et segments : **12 px** ;
- cadre d'échiquier : **22 px** ;
- pilules (`.chip`, `.side-cta`, `.btn-primary`, `.rounded-full`) :
  `corner-shape: round` pour conserver une capsule propre.

`corner-shape` est natif dans Chromium et Safari récents. Si le navigateur ne
le supporte pas, `border-radius` reste le repli et l'interface demeure
utilisable ; aucun masque SVG ni script n'est nécessaire.

## Ce que change Luxe

| Élément | Classique · Atelier | Luxe · Apple |
|---|---|---|
| Accent | 12 accents, laiton par défaut | **Apple Blue `#0071e3`** (liens sombres `#2997ff`) |
| Fond | ivoire/encre chauds | **`#f5f5f7`** clair / **`#000000`** sombre |
| Cartes | opaques, bordures | **solides, sans bordure ni ombre**, rayon 20 px |
| Navigation | sidebar claire | **verre blanc** `rgba(255,255,255,.8)` en clair, **verre noir** en sombre, blur 20 px |
| Typographie | serif éditorial | **SF Pro / system-ui**, titres 40–56 px, hero centré, tracking négatif |
| Boutons | 10–12 px, laiton | **12 px**, primaire bleu Apple en pilule, secondaire gris |
| Formes | cartes 14 px | **12 px** (champs/boutons), **20 px** (cartes), **22 px** (plateau), pilules 980 px |
| Squircles | — | **`corner-shape: superellipse(5)`** sur cartes, panneaux, champs et boutons ; capsules en `round` |
| Mouvement | fondus | arrivées 300 ms, `:active` immédiat, pas de rebond |

## Règles du template appliquées

- **Un seul accent** : Apple Blue pour les actions ; l’accent utilisateur est
  désactivé dans Luxe (le sélecteur est remplacé par une note explicative).
- **Rythme noir / gris clair** : fond `#f5f5f7` en clair, `#000000` en sombre ;
  les cartes sont blanches (`#ffffff`) ou `#1d1d1f`.
- **Pas de dégradés, textures ni motifs** : le fond est uni.
- **Le verre est réservé à la navigation** : sidebar et header mobile, blanc translucide en clair et noir translucide en sombre. Les cartes ne sont pas translucides.
- **Hero centré** : sur l’accueil, le titre, le texte, les CTA et les statistiques sont centrés, comme les modules produit d’apple.com.
- **Typographie** : SF Pro Display au-dessus de 20 px, SF Pro Text en dessous,
  line-height 1.07–1.14 sur les titres, `letter-spacing` négatif.
- **Boutons** : rayon 12 px pour les boutons secondaires ; pilule 980 px réservée au CTA principal et aux
  liens. `:active` réduit l’échelle immédiatement.
- **Ombres** : aucune ombre sur les cartes Luxe (`box-shadow: none` en clair et en sombre) ; la hiérarchie vient du contraste de surfaces (fond / carte / surface-3).
- **Focus accessible** : anneau Apple Blue de 2 px.
- **Réduction des sensibilités** : `prefers-reduced-motion` supprime les
  arrivées et le scale ; `prefers-reduced-transparency` rend la navigation
  opaque.

## Implémentation

- `src/index.css` — sections « Luxe » puis « Luxe v2 — Apple Design System ».
- `src/App.tsx` — `data-ui="luxe"` sur `<html>` + `applyAppleAccent()`.
- `src/lib/accents.ts` — `applyAppleAccent()` écrit les variables inline pour
  remplacer un accent Classique déjà appliqué.
- `src/pages/Settings.tsx` — sélecteur et note Apple Blue.

## Vérification

- `data-ui="luxe"` + `--accent: #0071e3` en clair, `#2997ff` en sombre.
- Sidebar noire translucide, CTA bleu, cartes blanches, fond `#f5f5f7`.
- Aucun `header` de page ne reçoit le verre : seul `.app-mobile-header` est
  ciblé.
- Testé en 1440×900 et 390×844, clair et sombre, sans débordement.
- `prefers-reduced-transparency` conserve la lisibilité (surfaces opaques).

## Limites

- `backdrop-filter` et `color-mix()` demandent un navigateur récent.
- Sur une machine sans accélération graphique, le flou de la sidebar peut
  coûter quelques images ; c’est la seule grande surface floutée.
- Luxe ne conserve pas l’accent personnalisé : c’est une décision de design
  (template Apple), pas un oubli. Repasser en Classique restaure les 12 accents.
