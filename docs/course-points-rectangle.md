# Course aux points — V131.62 alpha 1

## Référence et périmètre

Branche `feat/course-points-rectangle`, créée depuis le dernier `main` constaté :
`68e5809d7e22249eabe50ceb4691c92c253a9b88` (fusion V131.61).
Les PR précédentes sont fusionnées : aucune n'est réutilisée. Cette version est
une proposition d'essai, sans fusion ni publication GitHub Pages.

L'ancien objectif transformait une distance globale en points avec le meilleur
rapport points/mètre, sans comparer les temps propres aux trois allures.
Les fiches utilisaient en outre le protocole ancien de relevés successifs.

Les trois nouveaux modules `points-course.js`, `points-ui.js` et
`points-integration.js` adaptent uniquement les nouvelles courses aux points.
Les moteurs existants de pièces, sauvegardes, validation et PDF sont réutilisés.
Le calcul de la course aux plots et celui de la course en huit restent inchangés.
Aucune simplification du bilan n'est incluse.

## Règles appliquées

- Largeur marchée à 50 % de VMA ; longueur courue à 90 % ; diagonale sprintée à
  120 % pour le calcul théorique. Diagonale = hypoténuse du rectangle.
- Temps d'un trajet = distance / vitesse. Optimisation entière de la somme des
  points sous la durée disponible, avec comparaison des combinaisons mixtes.
  Aucun trajet imposé, aucune alternance imposée, aucune intensité moyenne ni
  réduction à 80/90 %. Un trajet inachevé ne rapporte aucun point.
- Référence : 12 km/h, 180 s, 40 × 20 m, prix 1/2/4 : **64 points**, soit
  **16 diagonales en 178,8854 s**. L'interface explique l'absence de temps de
  virage/relance et le caractère non garanti de cette performance.
- Dimensions de 1 à 500 m, prix de 0 à 100 points, au dixième près. Durée entière
  de 1 à 3 600 secondes, réglable séparément pour chaque course.
- Un relevé final par course, composé de trois compteurs entiers. Une case vide
  reste inconnue ; un zéro doit être saisi explicitement. Le total final n'est
  connu qu'après saisie des trois valeurs. Un compteur invalide est signalé et
  bloque la validation tant qu'il n'est pas corrigé.
- Les bonus absence de marche/régularité et les malus marche/irrégularité sont
  inactifs pour ce protocole. Les crédits et plafonds existants liés aux objectifs,
  à leurs dépassements et à l'échauffement sont conservés. Les coefficients de
  notation existants ne sont pas redéfinis. Un score aux points ne déclenche aucun
  ajustement automatique de VMA.

L'optimiseur utilise les prix en dixièmes entiers. Pour éviter une énumération
inutilement volumineuse, il borne les deux trajets de moindre rendement par la
substitution de lots de même valeur par le trajet de meilleur rendement, puis
remplit le temps restant avec celui-ci. Cette borne conserve au moins un optimum ;
les combinaisons mixtes sont explicitement explorées. Un cache borné inclut VMA,
durée, dimensions et les trois prix. Les arrondis affichés ne pilotent pas le calcul.

## Conservation des données

Le protocole est identifié par `pointsVersion: 1`, exclusivement sur les nouvelles
préparations/courses. Un ancien brouillon n'est pas converti : un message explique
que son protocole reste conservé. Aucun résultat historique n'est recalculé.

Au démarrage, chaque course conserve ses dimensions et prix dans `pointsSpec` et
le brouillon conserve les VMA de départ. La saisie stocke `pointsCounts` ; le slot
historique `cp` reste nul jusqu'à ce que le score soit complet. La sauvegarde des
séances conserve aussi les compteurs partiels sans les transformer en zéro ni leur
attribuer une note automatique.

Le détail enregistré dans `coinDetails` contient les trois compteurs, le barème,
la durée, la VMA et le maximum théorique de cette course. Le bilan lit ce détail
figé, sans appliquer la préparation actuelle. Les fiches d'une course commencée
utilisent le même instantané. Schéma de données 4, sauvegardes 2, clés IndexedDB
et localStorage officiels : inchangés. Les protections V131.59 sont conservées.

## Fiches et ergonomie

Les fiches d'observation A4 proposent trois lignes par élève : trajet, allure,
zone pour les bâtons, nombre, points par trajet, points obtenus ; puis le total.
Durée, terrain et barème sont imprimés. Une page regroupe un binôme observateur/
coureur pour une course. Les maximums individuels restent disponibles dans les
fiches d'objectifs paginées, avec les noms longs échappés et les personnages existants.
Les contrôles de saisie font au moins 48 px de hauteur. Le minuteur n'est pas déplacé.
Aucun média, personnage ou moteur de PDF n'est remplacé.

## Vérifications et limites

Référence avant modification : **421 tests réussis**. Suite finale : **445 tests**,
dont 24 dédiés au nouveau protocole (rapport dans l'archive). Les vérifications
couvrent notamment 270 comparaisons exhaustives de l'optimiseur, les limites de
temps, les barèmes nuls, les valeurs manquantes, les changements de préparation,
les verrous/corrections, les entrées retardées, les classes de 35 élèves, les deux
groupes, plusieurs courses, les absences, les sauvegardes complète/classe et la reprise.
Les tests historiques contrôlent aussi les médias, calculs, Grand Prix, sécurité
restauration et cycle PWA/cache hors ligne. Reconstruction et syntaxe sont vérifiées.

Mesures CPU Node sur 35 élèves : maxima usuels à froid **1,64 ms**, avec cache
**0,13 ms** ; cas extrême de dimensions/prix/durée autorisés **42,32 ms** à froid.
Génération HTML de 35 lignes avec détails : **106,76 ms**, 184 019 octets lors de
la mesure initiale. Ces valeurs ne mesurent ni la mise en page ni la fluidité Safari.

Le serveur d'aperçu géré échoue avec `listen EPERM 127.0.0.1:4173` ; cette limite
n'a pas été contournée. Les structures et contenus des fiches sont testés, mais
l'export PDF final, les débordements, la netteté, le clavier tactile, les deux
orientations et le démarrage hors ligne doivent encore être vérifiés physiquement
sur Safari iPad. Aucune validation physique n'est annoncée.

## Protocole Safari iPad (données fictives)

1. Ouvrir la page d'essai privée en étant connecté au compte ChatGPT propriétaire.
   Télécharger « Classe fictive de 35 élèves », puis ouvrir l'application `/app/`.
   Importer ce fichier depuis les sauvegardes ; reprendre la séance fictive.
2. Pour l'élève à VMA 12 km/h, vérifier le maximum 64 points avec les réglages
   180 s, 40 × 20 m, prix 1/2/4. Saisir 0 largeur, 0 longueur, 16 diagonales : 64.
   Effacer une case : saisie incomplète. Remettre explicitement 0 : score connu.
3. Valider puis corriger le relevé ; essayer un compteur invalide. Vérifier les
   deux groupes et une deuxième course. Ouvrir le détail des pièces : aucun bonus
   ni malus marche/régularité. Le score ne doit pas augmenter la VMA.
4. Modifier ensuite terrain/barème/durée en préparation : les futurs objectifs
   changent, la course déjà commencée et ses fiches gardent leurs paramètres.
5. En portrait puis paysage, vérifier les trois champs, le clavier, les noms
   longs, les personnages et le minuteur. Exporter les fiches d'observation et
   d'objectifs A4 : trois lignes, bâtons, bons prix, total, marges et pagination.
6. Exporter une sauvegarde, fermer/réouvrir Safari et contrôler les compteurs et
   le brouillon. Restaurer la sauvegarde dans la copie de test et contrôler les
   paramètres figés, les vrais zéros et les cases vides.
7. Après chargement complet en ligne, activer le mode avion, réouvrir `/app/`,
   reprendre la séance et exporter un PDF. Vérifier le minuteur, les rotations
   et leurs sons ; la saisie doit rester silencieuse. Terminer une séance et
   retrouver le détail enregistré. Tester aussi brièvement une course aux plots.

Ne pas effacer de classes réelles pour ce test. L'aperçu dispose d'une origine,
de clés locales et de caches distincts. Aucune donnée fictive n'est injectée dans
l'application officielle.

Aperçu privé déployé : https://mario-run-points-ipad-test.biggerwave1.chatgpt.site/
(application dans `/app/`). Accès limité au propriétaire du compte ChatGPT.
Déploiement confirmé par Sites, mais ouverture depuis le navigateur Cloud refusée
par `ERR_TUNNEL_CONNECTION_FAILED`. Le téléchargement de la classe fictive est
sur la page d'accueil de l'aperçu. Ce site ne remplace ni GitHub Pages ni l'ancienne
adresse d'essai V131.61.

Reproduire la copie isolée :

```sh
node scripts/prepare-points-preview.cjs /chemin/absolu/vers/un/dossier/de/test
```

Le dossier produit contient une page d'accueil, la sauvegarde fictive et `app/`.
Un hébergement HTTPS statique doit servir les `.gz` comme `application/gzip` sans
les décompresser en transit. La connexion privée doit être effectuée normalement ;
le Service Worker refuse les pages d'authentification et les réponses redirigées.

## Suite après validation utilisateur

L'utilisateur a confirmé « Tout est bon tu peux poursuivre » après l'essai privé.
La course aux points est donc retenue pour la candidate finale V131.62 RC1,
sans nouvelle modification de son comportement. Le retour iPad est celui de
l'utilisateur ; les limites du navigateur Cloud ci-dessus restent celles de
l'environnement Codex. Voir [la préparation RC1](../RELEASE_V131.62.md) pour le gel
fonctionnel, l'archive et le contrôle court de mise à jour.

## Publication autorisée

L'utilisateur a ensuite demandé explicitement « Fait la publication ».
La version officielle V131.62 reprend le comportement validé, sans nouvelle
fonctionnalité. La préparation, les contrôles et les modalités de mise à jour
sont décrits dans [la note de version](../RELEASE_V131.62.md).
