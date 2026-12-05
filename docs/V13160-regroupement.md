> **Archive de préparation RC1/RC2.** V131.60 est désormais officielle sur `main` (5 décembre 2026), avec mise à jour Safari et conservation des classes confirmées par l’utilisateur. Pour V131.61, conserver les données existantes ; ne pas appliquer les anciennes procédures d’effacement. Voir [audit actuel](V13161-audit.md).

# V131.60 candidate — regroupement depuis V131.58

Référence publique : `2634687879c758cfb4668728fd8adbbaff7ed343` (V131.58).
Branche unique : `feat/v13160-regroupement`. Aucune fusion ou publication autorisée.

## Analyse des dépendances existantes

- Sauvegardes : codec V2, anciennes enveloppes et schéma de classe 4. La V131.59
  locale existante a été récupérée intégralement, contrôlée et conservée au commit
  `ca544a4` (303 tests). Pas de réécriture du système de restauration.
- Notes : `sessionGradeForPlayer`, `cycleGradeForPlayer`, `classCycleGrade` gèrent
  déjà coefficients, protocoles, absence, inaptitude et pénalités. Ils restent
  inchangés ; les nouvelles vues les appellent directement.
- Pièces : `coinDetails` est un instantané optionnel JSON figé à la validation.
  Les anciens enregistrements et la saisie rapide peuvent ne pas avoir de détail.
  Les réglages actuels ne permettent pas de reconstituer ces montants historiques.
- Progression : graphique individuel de 12 notes et compteurs de relevés déjà
  présents. Le travail étend leur lisibilité et l'accès à l'historique.
- Bilan : notes, conseils et critères existent déjà ; la suite du lot organise
  leur lecture plutôt que de remplacer les calculs.
- Ergonomie : accueil, préparation et séance ont déjà des sections et détails
  repliables V131.57 et un bandeau de minuteur conservé depuis V131.58.

## Lot 1 — sauvegardes V131.59 retrouvées

303 tests réussis après reprise. Copie par défaut, aperçu, confirmations,
écriture atomique et récupération de l'état précédent conservés. Les archives
complètes V131.58 et V131.59 existantes restent inchangées.

## Lot 2 — cartes et progression individuelles

Les cartes nomment la moyenne du cycle, indiquent le nombre de séances notées,
les pénalités de cycle (en points, distinctes des malus en pièces), les pièces
disponibles et les bonus/malus de la dernière séance. Le total net est toujours
celui enregistré, même en cas de différence avec un ancien instantané. Le kart,
les personnages et l'action d'ouverture de la fiche sont conservés.

Les montants des bonus/malus proviennent uniquement des composantes enregistrées,
échauffement compris ; les planchers ne sont pas réappliqués et le net n'est pas
recalculé. Les détails absents, invalides ou rapides sont signalés comme inconnus,
jamais remplacés par zéro. Les détails par course restent consultables avec la
fonction existante. Les instantanés ne sont pas modifiés.

La progression figure tôt dans la fiche élève. Elle conserve le graphique et
ajoute un historique tactile de toutes les séances : note ou statut, coefficient,
objectifs, régularité, marche et pièces. Les 12 dernières séances sont séparées
des antérieures, toutes accessibles. Les numéros viennent de l'ordre des séances,
pas de leur titre. L'écart entre deux notes n'est présenté que pour un même
protocole, type de séance et présence de Grand Prix ; aucun jugement automatique
ne modifie les notes. Les données anciennes en courses et les relevés récents
restent distingués.

Contrôles du lot : 331 tests, dont 28 nouveaux cas ; moteurs de notes, de pièces,
de validation, de restauration, minuteur et export PDF comparés à la référence.
Aucun champ ajouté au format sauvegardé. Le style ajouté est isolé ; les CSS
historiques et les 67 ressources intégrées sont conservés.

Essai Chromium tactile du lot 2 : 35 cartes, orientations 768 × 1024 et
1024 × 768, concordance moyenne/bonus/malus, consultation sans modification
d'état, historique, fermeture/réouverture avec brouillon conservé, relance et
PDF A4 natif hors ligne (866 907 octets). Zéro erreur JavaScript. Safari
physique reste à vérifier.

## Lot 3 — bilan collectif et ergonomie

Les notes proviennent toujours du moteur existant. Une synthèse de classe distingue
moyenne, objectifs réussis, régularité et marche, avec dénominateurs et couverture.
Les résultats sans compteurs détaillés ne sont pas convertis en zéros. Les données
anciennes en courses ne sont pas agrégées avec les relevés récents. Les catégories
rendent visibles les résultats manquants, notes provisoires, exclusions et pénalités.
Le seuil de suivi renforcé est repris de l'accueil existant.

Les 35 bilans élèves se déplient individuellement et conservent leurs détails et
critères éditables. Les listes de noms par critère et l'explication des coefficients
sont repliables. Les conseils textuels sont échappés à l'affichage, sans modification
de leur contenu pédagogique ni du moteur qui les produit.

L'accueil signale le brouillon, la préparation dispose de quatre raccourcis vers
les sections existantes, et la séance montre le nombre de relevés validés pour le
groupe. Les actions de validation, minuteurs et saisies ne sont pas réécrits.

Contrôles finaux : **347 tests**, vérification des artefacts et des espaces Git,
parcours Chromium tactile de 35 élèves dans les deux orientations, sauvegarde et
récupération avec pannes réelles simulées, 20 changements de relevé avec chrono,
persistance après fermeture et deux exports PDF A4 natifs hors ligne. Zéro erreur
JavaScript. Ces résultats ne remplacent pas Safari sur un iPad physique.

La CI de la branche et de la PR exécute les contrôles sans déploiement. Un point de sauvegarde
marqué [archive] génère une archive complète téléchargeable dans GitHub Actions
(30 jours), accessible depuis les contrôles de la PR,
sans Release, sans publication Pages et sans modification de main.

[Compte rendu et validation iPad](../RELEASE_V131.60.md)
