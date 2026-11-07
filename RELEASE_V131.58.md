# Mario Run EPS — V131.58 candidate

Cette version optimise le chargement et la stabilité à partir de la V131.57
publiée. Elle attend la validation du propriétaire avant fusion/publication.

## Préservation des données et fonctions

Aucune migration : schéma des classes 4, sauvegardes 2, mêmes clés localStorage
et bases IndexedDB. Les écritures principales restent immédiates et les
sauvegardes restent compatibles. Aucun recalcul de séance historique.
Les règles et montants, les médias, les cartes, les pastilles, les animations,
les signaux de course et le générateur PDF sont conservés.

Les traitements lourds d’annulation et de sauvegarde des très gros historiques
ne sont pas réécrits : leur optimisation demande un lot distinct pour préserver
la résistance à la mise en veille. Les médias ne sont ni réduits ni réencodés.

## Comportement de mise à jour

Une nouvelle version se prépare en cache sans interrompre la séance. La notice
est en flux, sans recouvrir les commandes, et reste masquée pendant la saisie ou
un chrono actif. À l’accueil/bilan, l’enseignant confirme l’enregistrement et
l’actualisation. Un brouillon en pause est enregistré et conservé. Une erreur
d’écriture ou un autre onglet Mario Run ouvert empêche l’activation et permet
une nouvelle tentative. La navigation utilise le chargeur de la version active
jusqu’à cette activation explicite.

Pour la première transition depuis V131.57 : recharger manuellement une fois
avec connexion pour obtenir le nouveau chargeur et la nouvelle interface de mise
à jour. L’ancien bouton V131.57 ne dispose pas du protocole d’enregistrement
confirmé et n’active pas aveuglément le nouveau worker. Fermer les autres onglets
Mario Run si demandé, sans effacer les données Safari ni annuler les brouillons.

## Vérifications

- 264 tests automatiques réussis, reconstruction et comparaison des éléments
  protégés : calculs, sauvegardes, CSS, minuteur, audio, médias et PDF.
- Navigateur tactile Chromium : cache initial avec trois téléchargements gzip au
  lieu de six ; aucune actualisation pendant un chrono ; activation confirmée
  unique ; brouillon conservé ; migration depuis V131.57 et rechargement hors ligne.
- Export natif d’un PDF A4 hors ligne avec serveur local arrêté : une page valide.
- Séance de 30/35 élèves, validation/correction, détails, mode terrain et deux
  orientations contrôlés. Les mesures sont locales et ne remplacent pas Safari.

## Validation nécessaire sur iPad

Sur une copie isolée, à autoriser avant une mise en ligne de prévisualisation :

1. Charger entièrement avec connexion, puis recharger hors ligne ; contrôler la
   présence des classes fictives, des relevés et d’un PDF A4.
2. Tester cible, +/−, marche, validation et Corriger avec une classe de 35 élèves,
   détails ouverts/repliés, en portrait et paysage, avec minuteur actif.
3. Vérifier le maintien des commandes et la netteté des personnages, puis les
   signaux de course et l’absence de son de saisie.
4. Proposer une mise à jour pendant la séance : aucun rechargement ; revenir à
   l’accueil avec un brouillon en pause, confirmer et retrouver les données.
5. Avant une publication officielle autorisée, conserver une sauvegarde complète
   externe depuis l’application principale. Garder la même adresse de production.

La V131.57 sur main et son site publié restent inchangés durant cette préparation.
