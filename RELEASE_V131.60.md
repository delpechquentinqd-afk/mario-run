# Mario Run EPS V131.60 RC2 — candidate de publication

Cette candidate regroupe les sécurités V131.59 existantes, les cartes élèves,
le suivi individuel, le bilan de classe et des ajustements tactiles. La version
publique de référence reste V131.58 (`2634687879c758cfb4668728fd8adbbaff7ed343`).
Branche unique : `feat/v13160-regroupement`. Publication et fusion soumises à
l'accord explicite du propriétaire.

## Comportements nouveaux

- **Sauvegardes** : la V131.59 retrouvée est intégrée, sans refaire ses fonctions.
  Contrôle d'intégrité/compatibilité, aperçu, copie par défaut en cas de conflit,
  confirmations, écriture atomique et récupération de l'état précédent sont conservés.
- **Cartes élèves** : moyenne pondérée clairement nommée, nombre de séances notées,
  pénalité éventuelle de cycle en points, pièces disponibles et bonus/malus de la
  dernière séance en pièces. Les détails absents sont signalés ; ils ne valent pas zéro.
- **Progression** : graphique existant conservé, historique de toutes les séances
  avec note/statut, coefficient, objectifs, régularité, marche et pièces. L'écart
  entre notes est présenté seulement à protocole, type de séance et présence de GP
  identiques. La progression figure avant les outils d'ajustement du profil.
- **Classe** : synthèse pondérée par les relevés enregistrés, couverture des données,
  catégories de suivi, notes en attente, résultats manquants et statuts particuliers.
  Les critères existants restent présents ; leurs listes de noms se déplient.
  Chaque bilan élève est repliable, avec un accès à sa progression. Les critères
  manuels, conseils et détails par course restent accessibles.
- **Accueil** : une classe avec brouillon affiche Séance à reprendre.
- **Préparation** : quatre raccourcis ouvrent les sections existantes et défilent
  vers leur en-tête. Les paramètres et le bouton de validation sont conservés.
- **Séance** : nombre de relevés validés pour le groupe courant, sans ajout de
  fenêtre ni déplacement du minuteur. Les commandes et corrections restent celles
  de la version stable. Le texte des conseils dans le bilan est échappé comme les
  autres noms pour afficher correctement les caractères saisis dans un prénom.

## Préservation

Le moteur de notes, les coefficients, protocoles, pénalités, critères pédagogiques,
calcul des pièces, plafonds/planchers et régularité automatique sont inchangés.
La régularité reste automatique : au moins 2 relevés attendus, 80 % identiques,
course complète et aucune marche. Aucun crédit ni recalcul historique n'est ajouté.

Les montants des bonus/malus sont additionnés à partir des composantes figées,
échauffement compris, avant les planchers. Le net crédité reste la référence.
Une saisie rapide ou un détail absent/invalide ne permet pas de reconstruire les
composantes. Les anciennes unités en courses ne sont pas mélangées aux relevés.
Le repère À accompagner reprend le seuil déjà présent : moyenne inférieure à
10/20 après au moins deux séances notées ; il ne modifie aucune note.

Schéma de classe 4, sauvegardes 2 et bases de travail identiques. Les nouveaux
modèles sont des projections en mémoire, non ajoutées aux données des classes.
Personnages, pastilles, karts, cartes Grand Prix, animations, sons et fiches A4
sont conservés. Les 67 médias intégrés et les CSS historiques sont contrôlés par
comparaison. Le fragment gzip intermédiaire reste identique.

## Vérifications réalisées

- `npm run check`, `npm test` et `git diff --check` réussis.
- **347 tests** exécutés aussi fichier par fichier, zéro échec : 303 tests de la
  V131.59 retrouvée, 28 de suivi individuel, 13 de bilan et 3 d'ergonomie.
- Chromium tactile : classe fictive de 35 élèves, portrait 768 × 1024 et paysage
  1024 × 768, 35 cartes, cohérence des moyennes et montants, détails inconnus,
  historique, synthèse et 35 bilans repliables, raccourcis et brouillon.
- 20 changements de relevé sous chrono actif : en-tête conservé par identité DOM,
  minuteur actif, saisie silencieuse avec détail ouvert. Groupes de 18 et 17 selon
  la répartition existante ; aucune modification des règles de regroupement.
- Fermeture/réouverture : classe, relevés et brouillon conservés. Rechargement hors
  connexion et PDF A4 natif valides (866 907 octets pour la fiche du jeu de suivi).
- Parcours de sauvegarde intégrés : import et double confirmation, refus d'altération,
  copie, remplacement explicite, annulation de vraie transaction IndexedDB, quota
  localStorage, récupération après réouverture et PDF hors ligne (543 979 octets).
- Aucune erreur JavaScript dans ces parcours. Toutes les données d'essai sont fictives.

Les mesures de navigation éventuelles sont celles d'un ordinateur Chromium,
non une mesure de performance ou une validation de Safari iPad.

## Validation Safari iPad restante

Sur une prévisualisation isolée, avec des données fictives : vérifier le toucher
et le clavier Safari, la lisibilité portrait/paysage, les détails et listes longues,
les raccourcis, la validation/correction de relevés avec chrono actif, les rotations
et leurs sons, puis la fermeture/réouverture. Importer/exporter depuis Fichiers,
vérifier la récupération de l'état précédent et l'export PDF en mode avion.
Vérifier également la mise à jour explicitement confirmée depuis la V131.58, avec
conservation des classes et sans rechargement sous chrono. Aucune de ces opérations
ne doit être menée sur les données réelles tant que la candidate n'est pas validée.

## Archives et conservation

Les archives complètes V131.58 et V131.59 sont conservées. Chaque grand lot validé
possède une archive autonome générée par `scripts/archive-project.py`, avec code,
ressources, reconstruction, tests, documentation, sources lisibles et bundle Git.
Les empreintes SHA-256 et la relecture ZIP sont vérifiées.

Un point de sauvegarde explicite de la branche (commit marqué [archive]) déclenche
une archive complète dans GitHub Actions, accessible depuis les contrôles de la PR,
téléchargeable après connexion à GitHub, conservée 30 jours. Ce mécanisme de
conservation n'est ni une publication GitHub Pages ni une Release. Conserver une
copie du ZIP téléchargé pour un archivage durable ; la branche et ses commits
restent la sauvegarde Git du travail.

## Correctif Safari nav2 — reprise de validation

L'erreur « Response served by service worker has redirections » est reproduite
avec le worker RC1 et une réponse suivie. Le worker corrigé utilise un index
canonique marqué, refuse les réponses de connexion/redirigées et fournit une
réponse de navigation sans historique d'URL. Activation volontaire, sauvegarde
préalable et protection des séances restent en place. Les anciens caches sont
conservés, aucune base IndexedDB n'est migrée ou supprimée.

**370 tests réussis** (347 existants + 23 nouveaux), reconstruction et contrôle des
artefacts. Les restrictions WebKit sont simulées, la reprise sur Safari physique
reste à confirmer. Voir [diagnostic et procédure](docs/V13160-safari-navigation.md).
Le guide privé prévoit une réparation sans effacement de l'ancien essai et un
nouveau parcours isolé à la même adresse pour V131.58 puis V131.60. Les cinq axes
d'amélioration de RC1, les médias, calculs, sauvegardes et PDF sont préservés.

## RC2 — installation propre et dernier relevé

La migration V131.58 n'est plus une condition de publication. Nouveau cache et
fragments versionnés RC2, sans effacement automatique des classes. Confirmation
des cases vides dans la saisie, explications explicites, étape de fin récupérable
et enregistrement des zéros réellement saisis, sans changer les règles de calcul.

Le protocole prioritaire devient le lancement direct, la persistance, les
sauvegardes, le PDF A4 hors ligne, le chrono, les rotations et leurs sons sur
l'iPad physique. Voir [installation propre et diagnostic](docs/V13160-installation-propre.md).
Les validations antérieures RC1 ci-dessus restent des éléments historiques.

Validation RC2 : **393 tests réussis**, dont 22 cas spécifiques du dernier relevé
et un contrôle supplémentaire du lancement neuf face aux caches V131.58/RC1.
Les suites antérieures et les protections de restauration restent conservées.
Les sons audibles, le toucher Safari et la nouvelle sortie PDF A4 en mode avion
restent à confirmer sur l'iPad avant l'autorisation de publication.
