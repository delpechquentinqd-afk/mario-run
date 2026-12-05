# Mario Run EPS V131.61 alpha 1 — premier lot d'audit

Base officielle : V131.60, commit `4d6c69bda83a814a03be7cf1a1ee46a554a4c436`.
Branche nouvelle `feat/v13161-regroupement`. Ne pas fusionner ni publier sans accord.

## Défauts corrigés

- Une confirmation d'annulation reste liée à la classe et au brouillon d'origine.
  Une confirmation devenue ancienne ne peut supprimer un autre brouillon.
- Fermeture, reprise et sauvegarde mettent aussi en pause tous les profils de
  chronomètre Grand Prix. Une référence partagée ne compte pas le temps deux fois.
  La règle existante de reprise après une longue interruption reste inchangée.
- La documentation présente V131.60 comme référence officielle. Les anciennes
  instructions de remise à zéro RC2 sont clairement marquées historiques.

Schéma 4, sauvegardes 2, clés IndexedDB/localStorage, barèmes, historique, médias,
PDF, personnages et cartes conservés. Les tests comparent les sauvegardes produites
par le code officiel V131.60 aux données reprises dans ce lot.

## Audit et limites

Les mesures CPU avant/après utilisent 35 élèves fictifs et 12 séances. Aucun gain
Safari n'est revendiqué et aucune optimisation de rendu n'est appliquée sans mesure
d'un ralentissement réel. Les animations, le rendu des pastilles sous Safari Mac,
la pagination A4 et les performances de l'export PDF restent à vérifier physiquement.

[Audit détaillé, mesures et protocole](docs/V13161-audit.md).

## Vérifications du lot

**404 tests réussis** (393 de référence et 11 nouveaux), vérification des artefacts
et des espaces Git. Les nouvelles régressions couvrent annulation périmée, reprise
des profils GP, références partagées et sauvegardes complètes/par classe réellement
encodées par V131.60. Le ZIP stable du lot conserve les rapports de tests et de
mesures, les sources et l'historique Git nécessaire à la reconstruction.
