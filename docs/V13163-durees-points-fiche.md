# V131.63 alpha 1 — Course aux points : durée et fiche d'observation

Branche `feat/v13163-durations-fiches`, depuis la V131.62 officielle sur main
(`27fe61c3e03c2d3ea65dd30e3bfb8f77d8e92da3`). Aucun changement de main ou du site
public par ce lot. Les deux demandes concernent la course aux points ; la course
aux plots, la course en huit et leurs fiches ne changent pas.

## Modifications

La durée se choisit avec un menu natif en minutes, en affichage Essentiel, Avancé
et Expert. Les minutes entières de 1 à 60 et les durées courtes existantes sont
proposées. Une ancienne durée particulière reste sélectionnable exactement
(exemple : 73 secondes est affiché « 1 min 13 s »), sans arrondi ni réécriture.
Les valeurs restent stockées en secondes et réutilisent le gestionnaire existant.

Changer la durée recalcule le maximum théorique de préparation. Une course déjà
commencée garde sa durée, son barème et sa VMA de départ. Le calcul entier des
trajets, les allures 50/90/120 %, les trois compteurs, les pièces, les notes et les
protections de sauvegarde sont conservés.

Sur la fiche d'observation aux points, le paragraphe sous Luigi est retiré. La
partie Grand Prix réutilise le générateur existant : texte préparé/personnalisé,
prix des cartes et bilan des deux coureurs. Elle figure après Luigi sur la dernière
course, une seule fois par binôme. Une séance préparée sans Grand Prix n'ajoute
aucun encadré. La fiche vierge suit les mêmes paramètres.

Le logo et l'encadré Grand Prix ont des styles compacts, limités à cette fiche A4.
Les zones de bâtons, les totaux et les personnages ne sont pas modifiés. Le moteur
PDF reste identique. L'explication du maximum théorique reste disponible dans
l'application malgré le retrait du paragraphe sur papier.

## Vérifications

Dix tests supplémentaires vérifient les trois niveaux de préparation, les valeurs
en minutes et leurs secondes exactes, le recalcul des objectifs, la conservation
d'un brouillon commencé et des sauvegardes, les autres dispositifs, le texte/prix
Grand Prix, l'absence de GP et les séances de plusieurs courses avec 35 élèves.
La suite complète est réussie : **455 tests** (445 existants + 10 nouveaux),
ainsi que le contrôle de reconstruction. Un contrôle de portée confirme que les
calculs, la validation, les générateurs historiques plots/GP et les clés de
stockage sont inchangés par rapport à la V131.62 officielle.

Le navigateur automatisé local ne peut pas démarrer dans cet environnement
(`setsockopt: Operation not permitted`). Les tests de structure et de calcul ne
constituent pas une validation physique Safari ou une mesure du rendu PDF.

## Vérification courte Safari iPad

1. Sur la copie privée uniquement, choisir « Course aux points ». Dans chacun des
   affichages Essentiel/Avancé/Expert, choisir par exemple 3 puis 5 minutes : le
   maximum théorique de préparation doit changer. Les courses déjà commencées
   doivent garder leur durée initiale.
2. Préparer un Grand Prix et son texte, puis ouvrir la fiche d'observation : le
   paragraphe après Luigi a disparu et l'encadré GP reprend la préparation. Avec
   plusieurs courses, il apparaît une fois par binôme, après la dernière course.
3. Régler la séance sans Grand Prix : aucun encadré GP ne doit être imprimé.
4. Exporter le PDF A4 en portrait/paysage puis hors ligne. Contrôler particulièrement
   la lisibilité de l'encadré GP, les marges, les noms longs et les zones de bâtons.
5. Fermer/réouvrir et tester une sauvegarde/restauration avec des données fictives.

Ne pas effacer de classes réelles. Ce lot n'autorise aucune publication officielle.
