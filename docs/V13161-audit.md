# V131.61 — audit technique, premier lot

**Alpha 1 validée physiquement par l’utilisateur sur Safari iPad le 6 décembre 2026** :
35 élèves, relevés/corrections/rotations, pause GP, sauvegardes, sons et PDF hors ligne,
pastilles portrait/paysage. Les limites ci-dessous décrivent les mesures de l’agent.
[Suite : alpha 2](V13161-alpha2.md).

## Référence et architecture

Partir de la V131.60 officielle `4d6c69bda83a814a03be7cf1a1ee46a554a4c436`, et non
de l'ancienne branche de développement. 393 tests de référence réussis avant
modification ; 404 tests réussis après le lot (11 régressions supplémentaires). Application statique, sans dépendance d'exécution npm. Trois gzip
reconstituent le document et ses médias ; le worker et le chargeur sont séparés.
La construction garde le socle Git V131.57 et des remplacements contrôlés.
Les fonctions de pause et d'annulation modifiées sont maintenant dans des fichiers
src dédiés, sans refonte des vues ou du moteur pédagogique.

## Fiabilité des séances

**Défaut confirmé : annulation périmée.** Le callback utilisait `cls().draft=null`
au moment de la confirmation. Si la classe ou le brouillon avait changé, le mauvais
brouillon pouvait être supprimé. La correction capture les références d'origine,
les contrôle avant suppression et conserve une annulation normale à usage unique.

**Défaut confirmé : profils GP encore actifs.** Les fonctions de fermeture,
reprise et copie de sauvegarde pausaient `c.gp`, le brouillon et l'échauffement,
mais pas tous les objets `c.gpProfiles`. Des profils conservaient leur timestamp
dans une sauvegarde et après normalisation. La correction pause aussi ces quatre
profils, sans toucher aux résultats. Les alias ne doublent pas le temps ; la limite
de reprise de 30 minutes reste celle de V131.60. Le mécanisme transactionnel de
restauration V131.59 est inchangé.

Les suites couvrent aussi relevés incomplets, 17 manquants sur 35 élèves, Mario/Luigi,
rotations, plusieurs courses, absences/inaptitudes, dernier relevé, annulation et
reprise de l'enregistrement, crédits uniques et conservation des instantanés.
Les confirmations d'interface ne sont pas ajoutées aux sauvegardes.

## Pastilles, ressources et PDF

26 tuiles de personnages PNG de 512 × 512 pixels : les sources ne sont pas des
miniatures basse définition. Les zooms historiques agrandissent un portrait dans
une tuile avec décor circulaire. Le dépassement alpha du décor n'est pas une preuve
que le personnage est coupé. Aucun redimensionnement ou recadrage arbitraire ajouté.
Pastilles rondes, dessins, CSS, cartes et moteur PDF conservés, avec comparaisons de
sources et d'empreintes. Le contrôle visuel Safari Mac/iPad et A4 reste nécessaire.

61 ressources matricielles uniques représentent 22 925 859 octets compressés dans
leurs formats d'image. Une conversion théorique de toutes en RGBA représente
120 197 364 octets, environ 114,6 Mio, hors surcoûts du navigateur/GPU. C'est une
estimation intrinsèque, pas une mesure de mémoire Safari ; un navigateur peut
partager une image répétée. Les 67 médias intégrés et le gzip médian sont préservés.

## Mesures reproductibles

Node 24.22.1, Linux, classe fictive de 35 élèves, 12 séances. 40 répétitions après
5 échauffements (10 pour gzip, 8 pour compilation). `scripts/bench-v13161.cjs`.
Les vues et PNG sont réels ; notes, cibles et kart ont des dépendances simulées.
Aucun DOM, rendu, toucher, GPU ou PDF n'est chronométré. Ces valeurs ne sont pas
le temps de lancement ni la fluidité de Safari.

| Opération CPU | Médiane avant (ms) | Médiane après (ms) | P95 avant / après (ms) |
| --- | ---: | ---: | ---: |
| Vue de relevé (18 élèves du groupe) | 2.436 | 2.187 | 4.095 / 3.591 |
| 35 cartes, 12 séances | 3.247 | 2.729 | 6.05 / 4.696 |
| Synthèse de classe (35 élèves) | 0.15 | 0.133 | 0.307 / 0.198 |
| Enveloppe de sauvegarde JSON | 10.224 | 9.669 | 12.568 / 9.852 |
| Normalisation de restauration | 0.739 | 0.598 | 1.24 / 0.688 |
| Lecture des gzip, décompression et UTF-8 | 131.931 | 124.099 | 141.676 / 185.242 |
| Même pipeline, puis compilation JS | 134.864 | 118.955 | 151.996 / 141.18 |

La compilation indiquée inclut le même pipeline de lecture/décompression : ne pas
additionner ces deux lignes. La vue de relevé de ce scénario produit environ
2,25 Mo de HTML, et les cartes environ 4,26 Mo, avec le kart simulé. Le parsing
réel de ces images dans le DOM reste une piste à profiler dans Safari. Les écarts
avant/après sont compatibles avec la variabilité de la machine ; aucun gain
n'est attribué aux corrections de fiabilité. Aucune optimisation graphique,
animation supprimée, réduction des médias ou cache de notes ajouté.

Rapports détaillés conservés dans l'archive du lot : tests de référence, mesures
avant/après et ressources graphiques. Les suites automatisées ne valent pas une
validation physique Safari.

## Conservation des données

Schéma 4, sauvegardes 2 et noms de bases/clés conservés. Cache de ressources propre
à V131.61 ; activation volontaire après sauvegarde, sans rechargement sous chrono.
Tests supplémentaires avec l'encodeur V131.60 officiel, sauvegardes complètes et
par classe contenant 35 élèves, cycle, résultats, brouillon, valeurs null et zéro.
Aucun effacement ni recalcul rétroactif. Les contrôles d'intégrité et de récupération
V131.59 sont réexécutés.

## Vérification Safari restante

Utiliser uniquement les fichiers fictifs sur l'aperçu indépendant :

1. Ouvrir puis créer/importer la classe de 35 élèves, portrait et paysage.
2. Saisir, valider, corriger, interrompre et reprendre une course avec les détails
   de pièces ouverts ; garder le minuteur accessible et la saisie silencieuse.
3. Vérifier rotations, sons de phase et fin de la dernière course, avec et sans GP.
4. Annuler une saisie puis contrôler que les autres classes/brouillons restent intacts.
5. Lancer un chrono GP, fermer Safari, rouvrir : chrono en pause et durée conservée.
6. Exporter une sauvegarde puis restaurer une copie : profils GP en pause, classes,
   historique et brouillons conservés ; vérifier annulation, intégrité et récupération.
7. Mode avion après installation : relancer l'application, contrôler les données,
   produire et relire le PDF A4. Vérifier aussi la PWA de l'écran d'accueil.
8. Safari Mac et iPad : personnages disponibles entiers et centrés dans les pastilles,
   dimensions rondes et cohérentes, aucun décalage sur les fiches A4.

La V131.60 officielle ne doit pas servir de terrain d'essai. Ne pas supprimer ses
données Safari : les anciennes instructions d'installation propre RC2 sont historiques.
