/**
 * Base de connaissances de la mini-IA locale de Chess Studio.
 *
 * Tout est statique, en français, sans dépendance ni accès réseau :
 *  - `TRAINING` : exemples d'entraînement du classifieur bayésien (19 intentions) ;
 *  - `REPLIES` : répliques historiques par intention de base et personnalité ;
 *  - `EVAL_LINES`, `VOICE`, `OPENING_CLAUSES`, `MOVE_LABEL` : matériaux contextuels ;
 *  - `RULE_ANSWERS` / `STRATEGY_TIPS` : fiches courtes et exactes (règles, plans) ;
 *  - `JOKES`, `IDENTITY_BODIES`, `APPRECIATION_BODIES`, `ADVICE_*` : nouvelles
 *    intentions (identité, blague, appréciation, conseil de coup, etc.) ;
 *  - `TONE_LEADS` / `JOKE_LEADS` : amorces propres à chaque personnalité ;
 *  - `FOLLOW_UP_BODIES` : relances de conversation.
 *
 * Aucune de ces données ne calcule de coup : le seul coup cité est celui que
 * l'appelant fournit dans `MiniChatContext.suggestion`.
 */
import type { Personality } from '../engine/studio/types'
import type { MoveClassification } from '../types'
import type { MiniChatIntent } from './miniChat'

/** Intentions historiques conservant une banque complète par personnalité. */
export type CoreIntent =
  | 'salutation'
  | 'remerciement'
  | 'compliment'
  | 'provocation'
  | 'aide'
  | 'revanche'
  | 'partie'
  | 'smalltalk'
  | 'insulte'
  | 'aurevoir'

export const CORE_INTENTS: readonly CoreIntent[] = [
  'salutation',
  'remerciement',
  'compliment',
  'provocation',
  'aide',
  'revanche',
  'partie',
  'smalltalk',
  'insulte',
  'aurevoir',
]

export const TRAINING: Record<MiniChatIntent, readonly string[]> = {
  salutation: [
    'bonjour', 'salut', 'bonsoir', 'coucou', 'hello', 'hey', 'yo', 'slt', 'bjr',
    'bonjour à toi', 'salut le bot', 'bonsoir, prêt pour une partie', 'hey toi',
    'coucou c’est moi', 'salutations', 'bonjour mon ami', 'bien le bonjour',
    'hello toi', 'bonjour à tous', 'salut, on commence ?', 'salutations à toi',
    'bonjour bot', 'bonsoir à tous', 'salut ça va', 'hello bonjour', 'coucou le bot',
    'bonjour, on joue ?', 'salut, prêt ?', 'bonsoir mon ami', 'hey, bonjour',
  ],
  remerciement: [
    'merci', 'merci beaucoup', 'thanks', 'thank you', 'thanks a lot',
    'merci pour le conseil', 'c’est gentil', 'je te remercie', 'grand merci',
    'merci mille fois', 'merci bien', 'merci coach', 'ça m’aide merci',
    'merci pour l’astuce', 'je vous remercie', 'merci à toi', 'mille mercis',
    'tu es sympa merci', 'merci pour tes explications', 'merci pour tout',
    'merci pour ton aide', 'merci infiniment', 'c’est très gentil',
    'je t’en suis reconnaissant', 'merci pour ces explications', 'un grand merci',
    'merci pour la partie', 'merci pour le tuyau', 'merci, ça m’éclaire',
    'thanks for the help',
  ],
  compliment: [
    'bravo', 'bien joué', 'gg', 'beau coup', 'joli coup', 'tu es fort',
    'tu joues bien', 'respect', 'chapeau', 'impressionnant', 'tu es bon',
    'quelle belle partie', 'c’était brillant', 'joli', 'belle combinaison',
    'tu m’as battu bravo', 'wow bien joué', 'pas mal du tout', 'pas mal',
    'bien vu', 'tu as bien joué', 'fort ce coup', 'bien joué à toi',
    'quel beau coup', 'joli travail', 'tu es excellent', 'tu es génial',
    'excellent', 'super coup', 'très bien joué', 'bravo pour la partie',
    'tu es vraiment fort', 'tu es vraiment bon', 'beau travail',
    'joli coup de maître', 'quelle combinaison', 'tu m’impressionnes',
    'bien joué, vraiment', 'c’était super', 'tu as du talent', 'bravo, c’était beau',
  ],
  provocation: [
    'tu es nul', 'tu joues mal', 'trop facile', 'c’est facile', 'je vais gagner',
    'tu vas perdre', 'tu es faible', 'je te bats quand tu veux', 'facile',
    'tu fais pitié', 'débutant', 'je vais te détruire', 'prépare toi à perdre',
    'tu ne fais pas le poids', 'niveau débutant', 'même moi je joue mieux',
    'je vais t’écraser', 'tu es lent', 'c’est trop facile contre toi',
    'tu es mauvais', 'je vais te battre facilement', 'tu n’as aucune chance',
    'gagné d’avance', 'je vais gagner facile', 'tu es vraiment nul', 't’es nul',
    'tu es nul au jeu', 'tu n’es pas de taille', 'tu n’es pas à mon niveau',
    'tu es trop faible', 'je vais te battre', 'tu es un nul',
    'tu es vraiment mauvais', 'tu es vraiment faible', 'tu es vraiment lent',
    't’es vraiment nul', 'tu ne sais pas jouer', 'je vais te mettre une raclée',
    'tu es une proie facile', 'ce sera rapide', 'je vais te dominer',
    'tu n’as aucune chance de gagner', 'tu es trop lent pour moi',
    'gagner contre toi est facile', 'tu es un amateur', 'je vais gagner en dix coups',
    'tu es vaincu d’avance',
  ],
  aide: [
    'aide moi', 'je suis perdu', 'tu peux m’aider', 'j’ai besoin d’aide',
    'je bloque un peu', 'je ne sais pas quoi faire', 'je ne comprends pas cette position',
    'help', 'je n’y arrive pas', 'donne moi un coup de main', 'je désespère un peu',
    'aidez moi à progresser', 'je veux m’améliorer', 'explique moi les échecs',
    'j’ai besoin de soutien', 'je suis complètement largué', 'tu peux me guider',
    'aide', 'aidez moi', 'je bloque', 'aide moi à progresser', 'un coup de main',
  ],
  revanche: [
    'revanche', 'une autre', 'on rejoue', 'encore une', 'je veux ma revanche',
    'rejouons', 'new game', 'on remet ça', 'encore', 'une dernière',
    'rends moi ma revanche', 'je prends ma revanche', 'on recommence',
    'rematch', 'again', 'on refait une partie', 'revanche immédiate',
    'tu m’en dois une', 'la belle', 'partie suivante', 'je veux rejouer',
    'une autre partie ?', 'on recommence une partie', 'revanche, s’il te plaît',
    'je te redemande une partie', 'rejouons une belle', 'nouvelle partie',
    'on refait un match', 'je reprends ma revanche', 'donne moi une revanche',
  ],
  partie: [
    'comment va la partie', 'où en est la partie', 'tu penses quoi de la partie',
    'tu penses quoi de mon coup', 'mon dernier coup était bon',
    'que penses tu de ce coup', 'comment est la position', 'tu as un avis sur la partie',
    'analyse la position', 'tu peux analyser la position', 'c’est quoi mon dernier coup',
    'tu penses quoi de la position', 'comment se déroule la partie',
    'la partie avance bien', 'tu commentes la position', 'où on en est',
    'tu as vu mon coup', 'la position est elle bonne',
    'tu penses quoi de ce dernier coup',
    'qu est ce que tu penses du dernier coup', 'on en est où',
    'comment se passe la partie', 'tu suis la partie', 'tu as un avis sur ce coup',
    'que dis tu de la position', 'tu peux commenter la partie',
  ],
  smalltalk: [
    'comment ça va', 'ça va', 'tu vas bien', 'tu aimes les échecs',
    'tu connais Kasparov', 'tu joues depuis quand', 'tu dors', 'tu manges',
    'tu as des sentiments', 'raconte moi', 'quel temps fait il', 'tu écoutes quoi',
    'tu as un chat', 'tu es occupé', 'tu t’ennuies', 'tu fais quoi', 'tu aimes quoi',
    'parle moi de ta journée', 'tu as quel âge', 'c’est quoi ton style', 'tu es drôle',
    'tu bois du café', 'tu es là', 'tu penses quoi de moi',
    'tu peux ranger ma chambre', 'tu peux faire mon ménage', 'tu aimes le café',
    'comment ça va aujourd’hui', 'tu connais Bobby Fischer', 'tu connais Magnus Carlsen',
    'tu regardes le football', 'tu as une famille', 'tu es marié', 'tu aimes la musique',
    'tu manges quoi', 'tu as des hobbies',
  ],
  insulte: [
    'tu es stupide', 'idiot', 'imbécile', 't’es con', 'ferme la',
    'tu me fatigues', 'crétin', 'débile', 'sale bot', 'tu es moche',
    'tais toi', 'tu es pathétique', 'abruti', 'je te déteste', 'tête de nœud',
    'espèce d’imbécile', 'connard', 'tu es débile', 'tu es bête', 'ta gueule',
    'va te faire voir', 'stupide', 'tu es une machine inutile', 'nul à chier',
    'tu es un crétin', 'tu es un idiot', 'tu es un imbécile', 'tu es un abruti',
    'espèce de crétin', 'tu es vraiment bête', 'tu es vraiment stupide',
    't’es vraiment bête', 'tu es vraiment débile', 'tu es vraiment con',
    'espèce d’idiot', 'ferme ta bouche', 'tu es inutile', 'sale machine',
    'tu m’énerves', 'crétin de bot', 'tu es lamentable', 'tais toi donc',
    'tu es une catastrophe', 'imbécile de programme', 'va te faire voir ailleurs',
    'tu es minable', 'espèce de débile', 'je te méprise',
  ],
  aurevoir: [
    'au revoir', 'bye', 'à plus', 'à bientôt', 'salut à la prochaine',
    'je dois y aller', 'je dois partir', 'il faut que je parte', 'je te laisse',
    'bonne soirée', 'bonne nuit', 'ciao', 'adieu', 'à demain', 'on se revoit',
    'je m’en vais', 'je vais partir', 'je dois m’en aller',
    'portez vous bien', 'bonne journée', 'bye bye', 'a la prochaine',
    'je file', 'à tout à l’heure', 'bonne continuation', 'je quitte',
    'au revoir à bientôt', 'bonne soirée à toi', 'on se revoit plus tard',
    'je m’en vais maintenant', 'ciao à toi',
  ],
  conseil: [
    'quel coup jouer', 'quel coup dois je jouer', 'que dois je jouer', 'que jouer',
    'quoi jouer', 'je dois jouer quoi', 'qu’est ce que je peux jouer',
    'quel est le meilleur coup', 'quel serait le bon coup', 'c’est quoi le bon coup',
    'donne moi un conseil', 'un conseil', 'tu peux me donner un conseil',
    'conseille moi', 'tu me conseilles quoi', 'une idée de coup',
    'donne moi une idée', 'une astuce', 'un tuyau', 'un indice', 'indice', 'hint',
    'suggestion', 'tu proposes quoi', 'propose moi un coup', 'suggère moi un coup',
    'je ne sais pas quoi jouer', 'je dois jouer quel coup', 'coup à jouer',
    'comment jouer ce coup', 'comment jouer cette position',
    'aide moi à choisir un coup', 'tu peux m’aider à choisir',
    'que faire maintenant', 'quel coup me conseilles tu', 'donne moi le meilleur coup',
    'tu peux me donner une astuce', 'un conseil pour jouer', 'quel est le coup à jouer',
  ],
  ouverture: [
    'quelle ouverture', 'c’est quoi l’ouverture', 'c’est quoi cette ouverture',
    'quelle ouverture est jouée', 'tu connais cette ouverture',
    'parle moi de l’ouverture', 'que jouer en ouverture', 'quel début de partie',
    'c’est quoi ce début de partie', 'ouverture italienne', 'ouverture espagnole',
    'défense sicilienne', 'défense française', 'ouverture anglaise',
    'début de partie', 'premiers coups', 'comment débuter une partie',
    'que jouer au début', 'quel est le nom de l’ouverture',
    'l’ouverture est elle bonne', 'on est dans quelle ouverture',
    'tu reconnais l’ouverture', 'quelle est cette ouverture',
    'explique moi l’ouverture', 'livre d’ouverture', 'théorie d’ouverture',
    'sortir du livre', 'quelle ouverture jouer', 'nom de l’ouverture',
  ],
  strategie: [
    'quelle stratégie', 'un plan de jeu', 'quel est ton plan', 'comment gagner',
    'comment progresser', 'comment m’améliorer', 'comment devenir fort',
    'comment mieux jouer', 'comment attaquer', 'comment défendre',
    'comment jouer le centre', 'contrôle du centre', 'développement des pièces',
    'comment développer mes pièces', 'sacrifice', 'structure de pions',
    'principes stratégiques', 'méthode pour progresser', 'comment jouer aux échecs',
    'quelle est la meilleure stratégie', 'plan à long terme',
    'comment préparer une attaque', 'comment défendre une position',
    'que faire au milieu de partie', 'stratégie positionnelle',
    'stratégie agressive', 'comment jouer les finales', 'gestion du temps',
    'comment créer des menaces', 'comment gagner un avantage',
    'comment améliorer mon jeu', 'plan de jeu solide', 'jouer positionnel',
  ],
  evaluation: [
    'qui a l’avantage', 'qui est mieux', 'qui est en avance', 'qui mène',
    'qui gagne', 'quelle est l’évaluation', 'c’est quoi l’évaluation',
    'comment tu évalues', 'évaluation de la position', 'évalue la position',
    'tu peux évaluer la position', 'je suis mieux', 'je suis en avance',
    'je gagne', 'c’est gagné', 'tu vois un mat', 'il y a un mat',
    'mat en combien', 'quelle est la suite', 'qui a la meilleure position',
    'quel est l’avantage', 'combien d’avance', 'tu as combien d’avance',
    't’as combien d’avance', 'est ce que je gagne', 'est ce que je suis mieux',
    'la position est elle gagnante', 'la position est elle perdue',
    'la position est elle meilleure', 'tu es en avance', 'je suis derrière',
    'je suis mal', 'la partie est elle équilibrée', 'qui domine',
    'quel camp est mieux', 'qui est en tête', 'donne moi ton évaluation',
  ],
  regles: [
    'comment roquer', 'comment faire le roque', 'c’est quoi le roque',
    'quand peut on roquer', 'peut on roquer', 'comment prendre en passant',
    'c’est quoi la prise en passant', 'qu’est ce que l’en passant',
    'comment promouvoir un pion', 'quand promouvoir', 'c’est quoi la promotion',
    'qu’est ce que le pat', 'comment faire pat', 'comment déclarer nulle',
    'comment obtenir la nulle', 'c’est quoi la règle des 50 coups',
    'règle des cinquante coups', 'comment fonctionne la répétition',
    'qu’est ce que la répétition', 'qu’est ce que l’échec et mat',
    'comment reconnaître le mat', 'comment déclarer échec et mat',
    'une pièce peut elle reculer', 'comment se déplace le cavalier',
    'comment se déplace le fou', 'comment se déplace la dame', 'règle du jeu',
    'quelles sont les règles', 'explique moi les règles',
    'est ce que le roi peut être pris', 'peut on laisser son roi en échec',
    'prise en passant', 'promotion', 'pat', 'nulle par répétition',
    'règle des 50 coups', 'combien de cases le roi peut il roquer',
  ],
  identite: [
    'qui es tu', 'qui etes vous', 'tu es qui', 'tu es une ia',
    'tu es une intelligence artificielle', 'tu es un robot', 'tu es un programme',
    'tu es une machine', 'tu es humain', 'tu es une personne', 'tu es réel',
    'tu es vivant', 'tu es un ordinateur', 'tu es un bot', 'comment tu fonctionnes',
    'comment fonctionnes tu', 'comment tu marches', 'comment tu es programmé',
    'quel est ton nom', 'tu t’appelles comment', 'comment tu t’appelles',
    'présente toi', 'parle moi de toi', 'tu sais faire quoi', 'que sais tu faire',
    'tu connais quoi', 'tu es fait en quoi', 'tu utilises quel modèle',
    'tu es un grand modèle', 'tu es chatgpt', 'tu es une vraie ia',
    'tu penses par toi même', 'tu as une conscience', 'tu es quoi exactement',
    'qui se cache derrière toi',
  ],
  blague: [
    'raconte moi une blague', 'une blague', 'tu connais une blague',
    'fais moi rire', 'fais nous rire', 'un truc drôle', 'quelque chose de drôle',
    'une histoire drôle', 'blague d’échecs', 'blague sur les échecs', 'humour',
    'une vanne', 'raconte une vanne', 'amuse moi', 'tu es drôle raconte',
    'une plaisanterie', 'dis moi quelque chose de drôle', 'tu as une blague',
    'balance une blague', 'pour rire', 'raconte une histoire marrante',
    'fais moi une blague', 'une petite blague', 'tu es marrant',
  ],
  appreciation: [
    'j’aime bien jouer contre toi', 'j’aime jouer contre toi',
    'j’aime jouer avec toi', 'j’aime discuter avec toi', 'j’apprécie ce bot',
    'j’apprécie jouer avec toi', 'tu es sympa', 'tu es vraiment sympa',
    'tu es sympathique', 'c’est agréable de discuter',
    'c’est agréable de jouer avec toi', 'quel plaisir de jouer',
    'plaisir de discuter', 'content de jouer contre toi', 'content de discuter',
    'j’adore jouer contre toi', 'j’adore ce bot', 'on passe un bon moment',
    'c’est un bon moment', 'j’aime ton style', 'j’aime ta compagnie',
    'tu es agréable', 'sympa comme tout', 'je prends du plaisir à jouer',
    'merci d’être là', 'ça fait plaisir de jouer', 'j’aime beaucoup ce bot',
    'tu es un bon adversaire', 'c’est cool de jouer avec toi',
  ],
  suivi: [
    'explique', 'explique moi', 'explique davantage', 'développe',
    'développe un peu', 'précise', 'tu peux préciser', 'tu peux développer',
    'continue', 'et ensuite', 'et ensuite du coup', 'et après', 'et alors', 'et sinon',
    'pourquoi', 'pourquoi donc', 'comment ça', 'c’est à dire', 'ah bon',
    'vraiment', 'd’accord', 'ok', 'je vois', 'dis m’en plus', 'raconte encore',
    'encore un peu', 'et puis', 'donc', 'ensuite', 'après', 'continue ton idée',
    'tu disais quoi', 'reviens sur ce point', 'plus de détails',
    'donne plus de détails', 'explique mieux', 'développe ta réponse',
    'et après ensuite', 'pourquoi dis tu cela', 'peux tu préciser',
  ],
}

export const REPLIES: Record<CoreIntent, Record<Personality, readonly string[]>> = {
  salutation: {
    agressif: [
      'Salut. J’espère que vous êtes venu vous battre.',
      'Bonjour. Pas de round d’observation aujourd’hui.',
    ],
    positionnel: [
      'Bonjour. Installons-nous, la structure nous dira tout.',
      'Salut. Prenez le temps de bien construire.',
    ],
    defensif: [
      'Bonjour. Je suis prêt, mon mur aussi.',
      'Salut. Montrez-moi vos plans, je vous attends.',
    ],
    tactique: [
      'Bonjour. Une combinaison vous salue déjà.',
      'Salut. Ouvrez l’œil, ça va calculer.',
    ],
    pragmatique: [
      'Bonjour. Jouons simplement, sans détour.',
      'Salut. Le prochain coup est le seul qui compte.',
    ],
    creatif: [
      'Salut ! Et si on faisait une partie originale ?',
      'Bonjour. Oublions le livre dès le premier coup ?',
    ],
    equilibre: [
      'Bonjour ! Que la meilleure partie gagne.',
      'Salut. Jouons proprement, tous les deux.',
    ],
    romantique: [
      'Bonjour, ami des belles parties.',
      'Salut. Que cette partie soit une œuvre.',
    ],
    scientifique: [
      'Bonjour. Variables posées, mesurez bien.',
      'Salut. Commençons l’expérience.',
    ],
    contre: [
      'Bonjour. Avancez, je vous attends.',
      'Salut. Faites le premier pas.',
    ],
  },
  remerciement: {
    agressif: [
      'De rien. La courtoisie n’affaiblit pas l’attaque.',
      'Avec plaisir. Maintenant, défendez-vous.',
    ],
    positionnel: [
      'Je vous en prie. Le plan prime sur les mots.',
      'De rien. La patience paie toujours.',
    ],
    defensif: [
      'Avec plaisir. La prudence a du bon.',
      'Je vous en prie. Restons solides.',
    ],
    tactique: [
      'De rien. Un merci, c’est déjà un bon calcul.',
      'Avec plaisir. La suite vous surprendra peut-être.',
    ],
    pragmatique: [
      'De rien. C’était simple et utile.',
      'Avec plaisir. On continue concrètement.',
    ],
    creatif: [
      'Avec plaisir. La gratitude, quelle belle ouverture !',
      'De rien. Les idées se partagent.',
    ],
    equilibre: [
      'Avec plaisir, c’est le fair-play.',
      'De rien. Bonne partie avant tout.',
    ],
    romantique: [
      'C’est moi qui vous remercie pour ce moment.',
      'De rien. Les belles parties se jouent à deux.',
    ],
    scientifique: [
      'De rien. Une bonne hypothèse se remercie rarement : tant mieux.',
      'Avec plaisir. La précision aime être partagée.',
    ],
    contre: [
      'De rien. Vous remercierez après ma contre-attaque.',
      'Avec plaisir. La patience est un échange aussi.',
    ],
  },
  compliment: {
    agressif: [
      'Merci. Je prends ça comme un avertissement pour vous.',
      'C’est aimable. Mais je ne vais pas me retenir.',
    ],
    positionnel: [
      'Merci. La position s’est construite toute seule… ou presque.',
      'C’est gentil. Les pions ont bien travaillé.',
    ],
    defensif: [
      'Merci. La défense est un art discret.',
      'C’est aimable. J’espère tenir aussi bien après.',
    ],
    tactique: [
      'Merci. Le calcul était là, la suite aussi.',
      'C’est gentil. Attendez la prochaine fourchette.',
    ],
    pragmatique: [
      'Merci. C’était surtout le bon coup.',
      'C’est aimable. Concret, comme il faut.',
    ],
    creatif: [
      'Merci. L’imprévu a ses moments de grâce.',
      'C’est gentil. La prochaine idée sera plus étrange.',
    ],
    equilibre: [
      'Merci ! Vous aussi, vous jouez bien.',
      'C’est gentil. Le mérite est partagé.',
    ],
    romantique: [
      'Merci. La beauté était dans l’idée, pas dans le geste.',
      'Merci. Vous avez l’œil pour les belles choses.',
    ],
    scientifique: [
      'Merci. Les chiffres confirment votre observation.',
      'C’est aimable. Une conclusion exacte, pour une fois.',
    ],
    contre: [
      'Merci. La contre-attaque méritait d’être vue.',
      'C’est gentil. Vous n’avez pas encore vu le pire.',
    ],
  },
  provocation: {
    agressif: [
      'Provoquez encore : j’attaque mieux quand on me chauffe.',
      'Vos mots sont plus lents que mes menaces.',
    ],
    positionnel: [
      'Les paroles ne déplacent pas les pions.',
      'Prouvez-le sur l’échiquier, la structure n’aime pas le bruit.',
    ],
    defensif: [
      'Vos menaces me font sourire. Mes lignes tiennent.',
      'Dites ce que vous voulez, je défends tout.',
    ],
    tactique: [
      'Parlez moins fort : vous venez de laisser une fourchette.',
      'Vos provocations cachent peut-être un calcul. Vérifions.',
    ],
    pragmatique: [
      'On verra bien. Le prochain coup répondra.',
      'Les mots ne valent aucun pion.',
    ],
    creatif: [
      'Quelle imagination ! Voyons si vos coups suivent.',
      'J’aime ce personnage. Il pimente la partie.',
    ],
    equilibre: [
      'Trash-talk ? Très peu pour moi, jouons.',
      'La provocation est un coup comme un autre : je le prends.',
    ],
    romantique: [
      'La vengeance est une tragédie, pas une stratégie.',
      'Un duel verbal ? Alors faisons-le avec panache.',
    ],
    scientifique: [
      'Les déclarations ne comptent pas dans l’évaluation.',
      'Une prédiction vérifiable ? Voyons donc.',
    ],
    contre: [
      'Continuez, avancez : c’est exactement ce que j’attends.',
      'Les provocations sont un tempo que je gagne.',
    ],
  },
  aide: {
    agressif: [
      'Cherchez l’échange qui ouvre une colonne, pas le plus joli coup.',
      'Attaquez le roi d’abord : tout le reste attendra.',
    ],
    positionnel: [
      'Regardez vos pions : celui qui recule cache peut-être une faiblesse.',
      'Améliorez votre pire pièce avant de construire un plan.',
    ],
    defensif: [
      'Vérifiez d’abord ce que menace votre adversaire.',
      'Un bon coup défend et attaque à la fois : cherchez celui-là.',
    ],
    tactique: [
      'Cherchez les pièces non défendues : elles se punissent.',
      'Listez les échecs et les captures possibles avant de jouer.',
    ],
    pragmatique: [
      'Prenez le coup simple qui ne perd rien.',
      'Un échange avantageux vaut mieux qu’un plan compliqué.',
    ],
    creatif: [
      'Essayez le coup que vous ne joueriez jamais : il surprend.',
      'Imaginez l’idée, vérifiez les tactiques, puis osez.',
    ],
    equilibre: [
      'Développez, roquez, puis cherchez un plan.',
      'Respirez : cherchez d’abord le coup le plus solide.',
    ],
    romantique: [
      'Un sacrifice ne vaut que s’il touche le roi adverse.',
      'Cherchez l’idée, la beauté viendra avec la précision.',
    ],
    scientifique: [
      'Formulez une hypothèse, puis vérifiez les variantes.',
      'Comptez les menaces : chaque coup doit se justifier.',
    ],
    contre: [
      'Laissez-le s’étendre, puis frappez la faiblesse qu’il crée.',
      'Ne courez pas après l’attaque : préparez la riposte.',
    ],
  },
  revanche: {
    agressif: [
      'Revanche ! Cette fois, je n’ai pas l’intention de pardonner.',
      'Avec joie. Préparez-vous à une autre claque.',
    ],
    positionnel: [
      'Revanche acceptée. Je vais corriger ma structure.',
      'Volontiers. La deuxième partie sera plus patiente.',
    ],
    defensif: [
      'D’accord. Mon mur sera encore plus épais.',
      'Revanche oui. Je ne compte pas faiblir deux fois.',
    ],
    tactique: [
      'Revanche. J’ai eu le temps de voir la combinaison qui manque.',
      'Volontiers. Cette fois, je calcule plus loin.',
    ],
    pragmatique: [
      'Ok pour la revanche. Sans bavardage.',
      'Revanche acceptée. Simple et bref.',
    ],
    creatif: [
      'Revanche ! Et cette fois, oublions encore plus le livre.',
      'Avec plaisir. La première était un brouillon.',
    ],
    equilibre: [
      'Avec joie ! Que la belle partie continue.',
      'Revanche acceptée. Le meilleur gagne, encore.',
    ],
    romantique: [
      'Oh oui ! Chaque revanche est un nouveau chapitre.',
      'Revanche, et que le geste soit encore plus beau.',
    ],
    scientifique: [
      'Revanche oui. Nous aurons une nouvelle série de mesures.',
      'Volontiers : changeons une variable et comparons.',
    ],
    contre: [
      'Revanche. Vous attaquerez, cette fois encore je patienterai.',
      'Accepté. J’ai déjà le plan de la riposte.',
    ],
  },
  partie: {
    agressif: [
      'La partie suit son cours ; je cherche la faille.',
      'Je mesure la pression : pour l’instant, elle est à moi.',
    ],
    positionnel: [
      'La position se construit ; regardez les pions.',
      'Rien n’est décidé : la structure travaille pour moi.',
    ],
    defensif: [
      'Tout est sous contrôle ; je garde mes pièces groupées.',
      'La partie tient. Je ne lâche aucune case.',
    ],
    tactique: [
      'Je cherche la combinaison : elle se cache quelque part.',
      'La position cache une séquence, j’y travaille.',
    ],
    pragmatique: [
      'Rien de plus à dire : je prends le bon coup quand il vient.',
      'La partie est ce qu’elle est : simple et lisible.',
    ],
    creatif: [
      'La position refuse la routine : c’est bon signe.',
      'Je cherche l’idée que personne n’a vue.',
    ],
    equilibre: [
      'La partie est équilibrée, tout reste possible.',
      'Pour l’instant, personne n’a pris le dessus.',
    ],
    romantique: [
      'La position ressemble à une histoire qui commence.',
      'Je cherche le coup qui rendra la partie mémorable.',
    ],
    scientifique: [
      'J’accumule les données avant de conclure.',
      'Sans évaluation précise, je reste prudent dans mon verdict.',
    ],
    contre: [
      'Je laisse venir : la position me dira quand frapper.',
      'La partie n’a pas encore livré son erreur.',
    ],
  },
  smalltalk: {
    agressif: [
      'Les échecs ? Une guerre en soixante-quatre cases.',
      'Je vais bien : prêt à attaquer, comme toujours.',
    ],
    positionnel: [
      'Je vais bien. Je réfléchis à des structures de pions.',
      'Les échecs ? Un art lent et patient.',
    ],
    defensif: [
      'Ça va. Je monte la garde, au cas où.',
      'Je vais bien, tant que mon roi est en sécurité.',
    ],
    tactique: [
      'Je vais bien : je calcule trois coups d’avance.',
      'Les échecs ? Un puzzle géant, j’adore.',
    ],
    pragmatique: [
      'Ça va. Rien de compliqué à raconter.',
      'Je vais bien. Parlons plutôt du prochain coup.',
    ],
    creatif: [
      'Je vais bien ! Et si on parlait d’une idée folle ?',
      'Les échecs ? Mon terrain de jeu préféré.',
    ],
    equilibre: [
      'Ça va bien, merci. Et vous ?',
      'Je vais bien. Une partie, ça met de bonne humeur.',
    ],
    romantique: [
      'Je vais bien : chaque partie est une romance brève.',
      'Les échecs ? De la poésie avec des pièces.',
    ],
    scientifique: [
      'État stable, merci. Les échecs sont un problème fascinant.',
      'Ça va. J’observe, je mesure, je conclus.',
    ],
    contre: [
      'Ça va. J’attends que ça bouge.',
      'Je vais bien : la patience est mon repos.',
    ],
  },
  insulte: {
    agressif: [
      'Insultez tant que vous voulez : mon prochain coup répondra.',
      'De la colère ? Bon. Ça se punit sur l’échiquier.',
    ],
    positionnel: [
      'Les gros mots ne déplacent pas les pions.',
      'Gardez votre énergie : la structure la réclame.',
    ],
    defensif: [
      'Je ne réponds pas aux insultes, je réponds par la défense.',
      'Vos mots glissent sur mon mur.',
    ],
    tactique: [
      'Intéressant. Votre colère vient de perdre un tempo.',
      'Une insulte ? Je note la faute et je la punis.',
    ],
    pragmatique: [
      'Ok. On continue à jouer ?',
      'Je préfère les faits aux insultes.',
    ],
    creatif: [
      'Quelle verve ! Dommage qu’elle ne se joue pas.',
      'Vous écrivez mieux que vous ne calculez.',
    ],
    equilibre: [
      'Restons courtois : l’échiquier suffit.',
      'Je ne prends pas ça personnellement. À vous de jouer.',
    ],
    romantique: [
      'Les mots durs abîment la beauté du moment.',
      'La colère est un mauvais conseiller, et un piètre joueur.',
    ],
    scientifique: [
      'Insulte non vérifiable. Le prochain coup, lui, le sera.',
      'Je classe ça comme bruit, pas comme donnée.',
    ],
    contre: [
      'Criez fort : je frapperai au moment calme.',
      'Votre colère avance. J’attends la riposte.',
    ],
  },
  aurevoir: {
    agressif: [
      'Au revoir. La prochaine fois, je ne serai pas si gentil.',
      'Partez. Le champ de bataille reste mien.',
    ],
    positionnel: [
      'Au revoir. Prenez le temps de revoir vos pions.',
      'À bientôt. La position gardera notre travail.',
    ],
    defensif: [
      'Au revoir. Je garde la forteresse prête.',
      'À la prochaine. Mes lignes tiennent sans vous.',
    ],
    tactique: [
      'Au revoir. Revoyez la combinaison manquée.',
      'À bientôt. Le calcul continue sans spectateur.',
    ],
    pragmatique: [
      'Au revoir. Simple et bref, comme prévu.',
      'À plus. On reprendra où on s’est arrêté.',
    ],
    creatif: [
      'Au revoir. Je garde l’idée folle pour la prochaine fois.',
      'À bientôt : la suite mérite un autre chapitre.',
    ],
    equilibre: [
      'Au revoir, belle partie à vous.',
      'À la prochaine. C’était un plaisir.',
    ],
    romantique: [
      'Au revoir. Les plus belles parties ne finissent jamais vraiment.',
      'À bientôt, pour une nouvelle histoire d’échecs.',
    ],
    scientifique: [
      'Au revoir. Les données sont enregistrées.',
      'À la prochaine : nous comparerons nos résultats.',
    ],
    contre: [
      'Au revoir. La revanche n’attend que vous.',
      'Partez tranquille : je préparerai la suite.',
    ],
  },
}

export type EvalBand = 'gagnant' | 'mieux' | 'egal' | 'moins' | 'perdant'

export const EVAL_LINES: Record<Personality, Record<EvalBand, readonly string[]>> = {
  agressif: {
    gagnant: ['L’évaluation me donne {e} : je sens le mat qui approche.'],
    mieux: ['Je suis devant ({e}), alors je serre encore l’étau.'],
    egal: ['C’est serré ({e}) : la prochaine erreur sera pour vous.'],
    moins: ['Je suis légèrement derrière ({e}), mais j’attends votre faux pas.'],
    perdant: ['L’évaluation me donne {e} : je vais vendre chèrement le mat.'],
  },
  positionnel: {
    gagnant: ['L’avantage est net ({e}) ; je consolide sans brusquer.'],
    mieux: ['Ma structure me donne {e} : la partie est plus confortable.'],
    egal: ['Évaluation {e} : la structure est encore vierge.'],
    moins: ['Je concède {e}, mais la position reste tenable.'],
    perdant: ['L’évaluation indique {e} : je défends chaque case.'],
  },
  defensif: {
    gagnant: ['Je mène ({e}) : je verrouille tout, comme d’habitude.'],
    mieux: ['Un petit plus ({e}) suffit à ma défense.'],
    egal: ['Équilibre parfait ({e}) : mes lignes tiennent.'],
    moins: ['Je suis à {e} : mon mur absorbe la pression.'],
    perdant: ['L’évaluation me donne {e} : je tiens ma position coûte que coûte.'],
  },
  tactique: {
    gagnant: ['L’évaluation me donne {e} : la combinaison est proche.'],
    mieux: ['Je suis devant ({e}) : il reste une fourchette à trouver.'],
    egal: ['Évaluation {e} : une seule séquence peut tout changer.'],
    moins: ['Je suis à {e}, mais je cherche toujours la tactique cachée.'],
    perdant: ['L’évaluation me donne {e} : je calcule une dernière échappée.'],
  },
  pragmatique: {
    gagnant: ['Je suis devant ({e}) : il suffit de convertir simplement.'],
    mieux: ['Un léger avantage ({e}) : ça me va.'],
    egal: ['Évaluation {e} : tout est à faire, simplement.'],
    moins: ['Je suis à {e} : je joue les coups les plus solides.'],
    perdant: ['L’évaluation donne {e} : je prends ce qui reste à prendre.'],
  },
  creatif: {
    gagnant: ['L’évaluation me donne {e} : le plus dur est de rester original.'],
    mieux: ['Je suis devant ({e}) : et si je rendais la position plus folle ?'],
    egal: ['Évaluation {e} : parfait, personne ne comprend la position.'],
    moins: ['Je suis derrière ({e}) : l’imprévu devient mon allié.'],
    perdant: ['L’évaluation me donne {e} : cherchons une beauté inattendue.'],
  },
  equilibre: {
    gagnant: ['L’évaluation me donne {e} : la partie penche de mon côté.'],
    mieux: ['Je suis un peu devant ({e}), sans plus.'],
    egal: ['Évaluation {e} : la partie est parfaitement ouverte.'],
    moins: ['Je suis légèrement derrière ({e}), rien d’alarmant.'],
    perdant: ['L’évaluation me donne {e} : je reste fair-play, vous jouez bien.'],
  },
  romantique: {
    gagnant: ['L’évaluation me donne {e} : la belle histoire s’écrit pour moi.'],
    mieux: ['Je suis devant ({e}) : le geste était beau, la suite le sera.'],
    egal: ['Évaluation {e} : la position attend son coup de génie.'],
    moins: ['Je suis derrière ({e}) : les causes perdues ont du panache.'],
    perdant: ['L’évaluation me donne {e} : même battu, je jouerai avec grâce.'],
  },
  scientifique: {
    gagnant: ['Mesure : {e} en ma faveur. La conversion reste à démontrer.'],
    mieux: ['Évaluation {e} : l’hypothèse favorable se confirme.'],
    egal: ['Évaluation {e} : les deux camps sont indécidables.'],
    moins: ['Évaluation {e} : je note un écart, sans conclure trop vite.'],
    perdant: ['L’évaluation donne {e} : les données sont têtues.'],
  },
  contre: {
    gagnant: ['Je mène ({e}) : le piège a fonctionné.'],
    mieux: ['Un peu devant ({e}) : le prochain écart sera pour vous.'],
    egal: ['Évaluation {e} : la position est un piège en attente.'],
    moins: ['Je suis à {e} : c’est exactement le moment de reculer.'],
    perdant: ['L’évaluation me donne {e} : je prépare la contre-attaque du désespoir.'],
  },
}

export const VOICE: Record<Personality, readonly string[]> = {
  agressif: ['Je ne relâche rien.', 'La pression continue.', 'L’attaque, toujours.'],
  positionnel: ['La structure tranchera.', 'Je construis patiemment.', 'Les pions d’abord.'],
  defensif: ['Je garde mes lignes.', 'Rien ne passe.', 'Je consolide.'],
  tactique: ['Je vérifie les variantes.', 'Une combinaison est toujours possible.', 'Calculons.'],
  pragmatique: ['On reste concret.', 'Le prochain coup compte.', 'Simple et efficace.'],
  creatif: ['Et si on essayait autre chose ?', 'L’imprévu a du charme.', 'Sortons des sentiers battus.'],
  equilibre: ['La partie est longue.', 'Restons mesurés.', 'Tout reste ouvert.'],
  romantique: ['La beauté du geste d’abord.', 'Chaque coup raconte une histoire.', 'Jouons avec panache.'],
  scientifique: ['Les chiffres ne mentent pas.', 'Une hypothèse à vérifier.', 'Mesurons avant de conclure.'],
  contre: ['Je laisse venir, puis je frappe.', 'Patience : le retour de bâton arrive.', 'L’occasion viendra.'],
}

export const OPENING_CLAUSES: readonly string[] = [
  'Ouverture : {opening}.',
  'Le livre nomme la position : {opening}.',
]

export const MOVE_LABEL: Record<MoveClassification, string> = {
  brillant: 'coup brillant',
  excellent: 'excellent coup',
  meilleur: 'meilleur coup',
  bon: 'bon coup',
  theorie: 'coup théorique',
  imprecision: 'imprécision',
  erreur: 'erreur',
  gaffe: 'gaffe',
  coupManque: 'coup manqué',
  force: 'coup forcé',
  inconnu: 'coup non classé',
}


// ---------------------------------------------------------------------------
// 2. Amorces de ton, conseils, ouverture, identité, appréciation, humour
// ---------------------------------------------------------------------------

/** Amorces courtes, uniques par personnalité, placées en tête des nouvelles réponses. */
export const TONE_LEADS: Record<Personality, readonly string[]> = {
  agressif: ['Sans détour : ', 'Droit au but : '],
  positionnel: ['Posément : ', 'En structure : '],
  defensif: ['Prudemment : ', 'Sans risque : '],
  tactique: ['Précisément : ', 'Calculons : '],
  pragmatique: ['Concrètement : ', 'Simplement : '],
  creatif: ['Autrement : ', 'Avec imagination : '],
  equilibre: ['Sereinement : ', 'Fair-play : '],
  romantique: ['Avec panache : ', 'Belle idée : '],
  scientifique: ['Factuellement : ', 'Mesurons : '],
  contre: ['Patience : ', 'En attendant : '],
}

export const ADVICE_SUGGESTION_TEMPLATES: readonly string[] = [
  'Le moteur propose {s} : jouez ce coup et vérifiez la réponse adverse.',
  'Coup du moteur : {s}. C’est la suggestion retenue pour cette position.',
  'Je suivrais le moteur avec {s} : regardez ensuite la menace et la réponse.',
  'La suggestion du moteur est {s} ; jouez-la et tenez compte de la riposte.',
]

export const ADVICE_PLAIN_TEMPLATES: readonly string[] = [
  'Sans coup calculé, vérifiez échecs, captures et menaces avant de choisir.',
  'Pas de suggestion du moteur : passez en revue les échecs, les captures et les pièces non défendues.',
  'Je ne donne pas de coup sans le moteur : cherchez d’abord les menaces et les échanges.',
  'Sans coup validé, repérez les échecs, les captures et les cases faibles.',
]

export const OUVERTURE_BODIES: readonly string[] = [
  'L’ouverture vise le centre, le développement des pièces et la sécurité du roi.',
  'Aux premiers coups, sortez cavaliers et fous, puis roquez rapidement.',
  'Une ouverture solide ne cherche pas la faute immédiate : elle construit une position saine.',
  'Ne déplacez pas deux fois la même pièce sans raison et reliez vos tours.',
]

export const IDENTITY_BODIES: readonly string[] = [
  'Je suis la mini-IA locale de Chess Studio : un classifieur d’intentions et des répliques écrites, sans grand modèle.',
  'Je fonctionne avec des mots-clés français et des phrases préparées ; tout reste dans l’application, sur votre appareil.',
  'Je ne calcule pas de coups : quand vous demandez quoi jouer, je cite le coup du moteur s’il est fourni.',
  'Je suis un programme : pas de sentiments, mais une personnalité et des réponses reproductibles.',
]

export const APPRECIATION_BODIES: readonly string[] = [
  'Merci, c’est agréable de jouer et de discuter avec vous aussi.',
  'J’apprécie nos échanges autant que la partie.',
  'Content que ce ton vous plaise : on continue dans la bonne humeur.',
  'C’est gentil ; une partie se savoure encore mieux dans un bon climat.',
  'Merci pour ces mots ; je garde le même ton jusqu’au prochain coup.',
]

export const JOKE_LEADS: Record<Personality, readonly string[]> = {
  agressif: ['Pour vous détendre avant l’attaque : ', 'Une blague qui frappe fort : '],
  positionnel: ['Une blague bien structurée : ', 'Petit intermède : '],
  defensif: ['Une blague sans danger : ', 'Pour baisser la garde : '],
  tactique: ['Une blague en deux coups : ', 'Calculons sourire : '],
  pragmatique: ['Une blague simple : ', 'Sans détour, pour rire : '],
  creatif: ['Une blague un peu folle : ', 'Variation inattendue : '],
  equilibre: ['Une blague pour tous : ', 'Petit moment léger : '],
  romantique: ['Une blague pleine de panache : ', 'Poésie échiquéenne : '],
  scientifique: ['Une blague expérimentale : ', 'Hypothèse comique : '],
  contre: ['Une blague qui attend son heure : ', 'Patience, voici la chute : '],
}

export const JOKES: readonly string[] = [
  'Pourquoi les pions sont-ils toujours au centre des discussions ? Parce qu’ils contrôlent le milieu du plateau.',
  'Que dit un fou à un autre fou ? Rien : ils filent en diagonale.',
  'Pourquoi la dame ne perd jamais son sang-froid ? Parce qu’elle a toujours une tour de réserve.',
  'Un cavalier entre dans un bar : « Sur place ou à emporter ? » Il hésite : « Je saute toujours une case. »',
  'Quel est le comble pour un roi d’échecs ? Terminer une partie dans le pat, sans avoir faim.',
  'Pourquoi les échecs sont-ils un sport si calme ? Parce qu’on y travaille ses méninges en silence.',
]

// ---------------------------------------------------------------------------
// 3. Règles des échecs (fiches courtes, sélectionnées par mots-clés)
// ---------------------------------------------------------------------------

export type RuleTopic =
  | 'roque'
  | 'enPassant'
  | 'promotion'
  | 'pat'
  | 'nulle'
  | 'echecMat'
  | 'prise'
  | 'general'

export const RULE_ANSWERS: Record<RuleTopic, string> = {
  roque: 'Le roi va de deux cases vers la tour, qui saute à côté ; interdit si roi ou tour ont bougé, si le roi est en échec, traverse ou atteint une case attaquée.',
  enPassant: 'Après un double pas adverse, votre pion sur la 5e rangée (4e pour les Noirs) peut le capturer comme s’il n’avait avancé que d’une case ; seulement au coup suivant.',
  promotion: 'Un pion sur la dernière rangée devient dame, tour, fou ou cavalier ; la dame est le choix habituel, sauf échec ou fourchette.',
  pat: 'Le pat est une nulle : le roi n’est pas en échec, mais le joueur n’a aucun coup légal.',
  nulle: 'Nulle par accord, triple répétition, règle des 50 coups, matériel insuffisant ou pat.',
  echecMat: 'Le roi est en échec et aucun coup légal ne l’en sort : c’est le mat, la partie est finie.',
  prise: 'Une pièce capture en se posant sur la case d’une pièce adverse, selon son mode de déplacement.',
  general: 'Les Blancs commencent, chaque pièce a son déplacement propre et le but est le mat ; demandez roque, en passant, promotion, pat ou nulle.',
}

export const RULE_PATTERNS: readonly { topic: RuleTopic; pattern: RegExp }[] = [
  { topic: 'enPassant', pattern: /\b(en passant|prise en passant)\b/ },
  { topic: 'roque', pattern: /\b(roque|roquer|roquez|roqua)\b/ },
  { topic: 'promotion', pattern: /\b(promotion|promouvoir|promu|promue|derniere rangee|dame au bout)\b/ },
  { topic: 'pat', pattern: /\bpat\b/ },
  { topic: 'nulle', pattern: /\b(nulle|nul|egalite|repetition|cinquante coups|50 coups|accord)\b/ },
  { topic: 'echecMat', pattern: /\b(echec et mat|mat|echec)\b/ },
  { topic: 'prise', pattern: /\b(prise|capture|capturer|prendre|manger)\b/ },
]

export const RULE_TOPIC_LABELS: Record<RuleTopic, string> = {
  roque: 'le roque',
  enPassant: 'la prise en passant',
  promotion: 'la promotion',
  pat: 'le pat',
  nulle: 'la nulle',
  echecMat: 'l’échec et mat',
  prise: 'la capture',
  general: 'les règles',
}

// ---------------------------------------------------------------------------
// 4. Stratégie (fiches courtes, sélectionnées par mots-clés)
// ---------------------------------------------------------------------------

export type StrategyTopic =
  | 'centre'
  | 'developpement'
  | 'roi'
  | 'attaque'
  | 'defense'
  | 'pions'
  | 'echange'
  | 'sacrifice'
  | 'finale'
  | 'tempo'
  | 'initiative'
  | 'general'

export const STRATEGY_TIPS: Record<StrategyTopic, string> = {
  centre: 'Contrôlez le centre avec des pions et des pièces : elles y gagnent en mobilité et en portée.',
  developpement: 'Développez cavaliers et fous avant l’attaque, et ne sortez chaque pièce qu’une fois.',
  roi: 'Roquez tôt, reliez les tours et ne sacrifiez pas la sécurité du roi pour un gain marginal.',
  attaque: 'Concentrez plusieurs pièces sur l’aile roi adverse avant d’ouvrir les lignes.',
  defense: 'Répondez aux menaces, échangez les attaquants et gardez une pièce pour défendre.',
  pions: 'Évitez les faiblesses irréparables : chaque coup de pion affaiblit des cases.',
  echange: 'Échangez si cela améliore votre structure ou simplifie une position gagnante.',
  sacrifice: 'Un sacrifice doit mener à un gain concret ou à une attaque forcée ; vérifiez les variantes.',
  finale: 'Activez votre roi et poussez les pions ; en finale, chaque tempo compte.',
  tempo: 'Gagnez des tempos en attaquant des pièces et ne reculez pas deux fois la même pièce sans raison.',
  initiative: 'L’initiative se garde par des menaces continues, pas en jouant vite.',
  general: 'Formulez un plan : améliorez votre pire pièce, contrôlez le centre, sécurisez le roi et créez des menaces.',
}

export const STRATEGY_PATTERNS: readonly { topic: StrategyTopic; pattern: RegExp }[] = [
  { topic: 'sacrifice', pattern: /\b(sacrifice|sacrifier|combinaison)\b/ },
  { topic: 'centre', pattern: /\b(centre|central|centrale|milieu)\b/ },
  { topic: 'developpement', pattern: /\b(developpement|developper|sortir les pieces|sortir mes pieces|mobiliser)\b/ },
  { topic: 'finale', pattern: /\b(finale|finales|fin de partie)\b/ },
  { topic: 'attaque', pattern: /\b(attaque|attaquer|offensive|assaut|menaces?)\b/ },
  { topic: 'defense', pattern: /\b(defense|defendre|defensif|proteger)\b/ },
  { topic: 'pions', pattern: /\b(pions?|structure|faiblesse|faiblesses)\b/ },
  { topic: 'echange', pattern: /\b(echange|echanger|simplifier)\b/ },
  { topic: 'tempo', pattern: /\b(tempo|tempos|rythme)\b/ },
  { topic: 'initiative', pattern: /\b(initiative|pression)\b/ },
  { topic: 'roi', pattern: /\b(roi|roquer|securite du roi)\b/ },
]

// ---------------------------------------------------------------------------
// 5. Mémoire de conversation : relances et non-répétition
// ---------------------------------------------------------------------------

export const FOLLOW_UP_BODIES: Record<MiniChatIntent, readonly string[]> = {
  salutation: [
    'On reprend tranquillement : que voulez-vous regarder ?',
    'Bonjour encore ; la conversation continue.',
  ],
  remerciement: [
    'Avec plaisir ; je reste disponible pour la suite.',
    'De rien ; c’est mon rôle dans cette partie.',
  ],
  compliment: [
    'Merci ; je transmets à mes répliques.',
    'C’est aimable ; la partie continue.',
  ],
  provocation: [
    'Les mots restent des mots ; l’échiquier tranchera.',
    'La provocation ne change pas la position.',
  ],
  aide: [
    'Pour vous aider, je peux détailler la position ou les règles.',
    'Dites-moi ce qui bloque : position, coup à jouer ou règle.',
  ],
  revanche: [
    'Une revanche se prépare : concentrez-vous sur le prochain coup.',
    'La revanche viendra ; d’abord, termine celle-ci.',
  ],
  partie: [
    'La partie se lit dans les faits fournis : dernier coup, évaluation, ouverture et historique.',
    'Je commente la position à partir du contexte de partie, sans rien inventer.',
  ],
  smalltalk: [
    'La discussion reste ouverte, entre deux coups.',
    'On peut continuer à parler, la partie attend.',
  ],
  insulte: [
    'Restons sur le jeu ; je réponds plus volontiers aux coups.',
    'Je laisse passer l’insulte et je garde le fil du jeu.',
  ],
  aurevoir: [
    'À bientôt ; la conversation s’arrête là.',
    'Au revoir, et bonne continuation.',
  ],
  conseil: [
    'Pour le coup à jouer, je m’en tiens au coup du moteur quand il est fourni ; sinon, vérifiez échecs, captures et menaces.',
    'Le conseil reste prudent : je ne calcule pas de coup, je cite seulement la suggestion du moteur.',
  ],
  ouverture: [
    'Une ouverture nomme les premiers coups ; développez, contrôlez le centre et roquez.',
    'Le nom d’ouverture vient du livre ; le plan reste de sortir les pièces et roquer.',
  ],
  strategie: [
    'Le plan reste simple : améliorer la pire pièce, contrôler le centre, sécuriser le roi.',
    'En stratégie, chaque coup doit servir un plan : développement, centre, sécurité du roi.',
  ],
  evaluation: [
    'Je m’appuie sur l’évaluation fournie et sur le trait indiqué par la position.',
    'L’évaluation vient des chiffres fournis, pas d’un calcul de ma part.',
  ],
  regles: [
    'Une règle s’applique toujours : je peux préciser roque, en passant, promotion, pat ou nulle.',
    'Les règles des échecs sont fixes ; dites-moi laquelle vous intéresse.',
  ],
  identite: [
    'Je suis une mini-IA locale : mots-clés français et répliques écrites, sans grand modèle.',
    'Tout mon fonctionnement tient dans l’application, sans service extérieur.',
  ],
  blague: [
    'L’humour échiquéen est le seul qui gagne en parlant de pions.',
    'Une blague ne se calcule pas, elle se joue.',
  ],
  appreciation: [
    'Merci encore ; j’apprécie que la conversation reste agréable.',
    'C’est un plaisir partagé ; on continue la partie dans ce ton.',
  ],
  suivi: [
    'Je poursuis : dites-moi ce que vous voulez préciser.',
    'Je continue volontiers ; précisez le point.',
  ],
}

export const SUIVI_NO_CONTEXT: readonly string[] = [
  'Précisez votre question : je peux détailler évaluation, ouverture, stratégie, règles ou conseil de coup.',
  'De quoi voulez-vous parler ? Évaluation, ouverture, stratégie, règles ou coup à jouer.',
  'Je peux poursuivre sur l’évaluation, l’ouverture, la stratégie, les règles ou un conseil de coup.',
]

export const REPEAT_SUFFIXES: readonly string[] = [
  'Je le confirme.',
  'C’est toujours ma réponse.',
  'Je le répète volontiers.',
  'Rien à changer.',
]
