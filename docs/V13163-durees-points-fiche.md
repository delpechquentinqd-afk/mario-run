# V131.63 alpha 2 — Course aux points : durée et fiches

Branche `feat/v13163-durations-fiches`, PR n°7, depuis la V131.62 officielle sur
main (`27fe61c3e03c2d3ea65dd30e3bfb8f77d8e92da3`). Aucun changement de main ou du
site public par ce lot. Les demandes concernent uniquement la course aux points.
Les plots, la course en huit et leurs fiches ne changent pas.

## Durées proposées

Le menu natif propose exactement cinq choix : **1 min 30 s, 3 min, 6 min, 9 min,
12 min**, en affichage Essentiel, Avancé et Expert. Les valeurs sont conservées
en secondes (90, 180, 360, 540, 720) et réutilisent le gestionnaire existant.
Une ancienne durée différente reste affichée comme « Durée enregistrée », sans
être proposée comme nouveau choix et sans aucun arrondi ou remplacement silencieux.

Changer la durée recalcule l'objectif de préparation. Une course déjà commencée
garde sa durée, son barème et sa VMA de départ. Le calcul entier des trajets, les
allures 50/90/120 %, les trois compteurs, les pièces, les notes et les protections
de sauvegarde sont conservés.

## Fiches

La fiche d'objectifs affiche **Objectif (points)** et les valeurs individuelles.
L'annotation « maximum théorique » et le paragraphe explicatif sont retirés de
cette fiche. Le calcul ne change pas ; l'explication du maximum théorique reste
accessible dans l'interface de préparation/saisie.

Le paragraphe technique après Luigi reste retiré de la fiche d'observation.
L'alpha 1 n'ajoutait le Grand Prix qu'après la dernière course : les premières
pages de l'onglet Observation et de l'export A4 n'en contenaient pas. Ce défaut a
été reproduit par trois tests passant par les véritables vues et actions A4.

Désormais, **la première fiche de course** reprend l'encadré Grand Prix existant
avec le texte préparé/personnalisé, le prix des cartes et les bilans. Il est visible
dès la première page, une seule fois par binôme et par séance, y compris avec
plusieurs courses et sur les fiches vierges.
Si la séance est préparée sans Grand Prix, une mention explicite le précise au
lieu d'ajouter un Grand Prix fictif.

Les styles GP compacts restent limités à cette fiche A4. Les zones de bâtons,
totaux et personnages ne sont pas modifiés. Le moteur PDF reste identique.

## Vérifications

La suite comprend 458 tests : 445 tests antérieurs à ce lot et 13 tests ciblés.
Les nouveaux tests couvrent les vrais parcours `VIEWS.fiches` et `A.sheetA4` :
première fiche d'une séance de plusieurs courses, choix d'une préparation sans
brouillon, valeurs d'objectifs sans annotation, paramètres GP et absence de GP.
S'ajoutent les trois modes de préparation, les cinq choix de durée, les anciennes
valeurs, le recalcul, la conservation d'un brouillon commencé et les sauvegardes,
ainsi que 35 élèves et les autres dispositifs.

Le navigateur automatisé local est indisponible dans cet environnement
(`setsockopt: Operation not permitted`). Ces vérifications fonctionnelles des
vues et contenus A4 ne constituent pas une validation physique Safari ni une
mesure de mise en page. Les marges, le texte GP long et la lisibilité A4 restent
à confirmer sur iPad.

## Contrôle court Safari iPad

1. Dans la copie privée, revenir à l'accueil et accepter **V131.63 alpha 2**, sans
   effacer les classes ou réimporter par-dessus des données existantes.
2. Préparer une séance de plusieurs courses aux points avec Grand Prix. Vérifier
   les cinq durées proposées, puis ouvrir Observation : le GP doit figurer dès la
   première fiche, une fois par binôme. Vérifier aussi l'export PDF A4.
3. Ouvrir la fiche d'objectifs : les valeurs restent identiques, le libellé est
   « Objectif (points) », sans l'annotation « maximum théorique ».
4. Préparer une séance sans GP : sa fiche doit l'indiquer explicitement. Contrôler
   ensuite portrait/paysage, noms longs, texte GP personnalisé et export hors ligne.

Ne pas effacer de classes réelles. Ce lot n'autorise aucune publication officielle.
