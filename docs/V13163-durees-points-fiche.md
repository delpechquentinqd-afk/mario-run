# V131.63 — Course aux points : durée et fiches

Branche `feat/v13163-durations-fiches`, PR n°7, depuis la V131.62 officielle sur
main (`27fe61c3e03c2d3ea65dd30e3bfb8f77d8e92da3`). Le lot a été validé par
l’utilisateur (« C’est bon »), puis sa publication autorisée (« Fais le »).
Les demandes concernent uniquement la course aux points.
Les plots, la course en huit et leurs fiches ne changent pas.

## Durées et objectifs

Le menu natif propose exactement cinq choix : **1 min 30 s, 3 min, 6 min, 9 min,
12 min**, en affichage Essentiel, Avancé et Expert. Les valeurs sont conservées
en secondes (90, 180, 360, 540, 720) et réutilisent le gestionnaire existant.
Une ancienne durée différente reste affichée comme « Durée enregistrée », sans
être proposée comme nouveau choix et sans aucun arrondi ou remplacement silencieux.

Changer la durée recalcule l'objectif de préparation. Une course déjà commencée
garde sa durée, son barème et sa VMA de départ. Le calcul entier des trajets, les
allures 50/90/120 %, les trois compteurs, les pièces, les notes et les protections
de sauvegarde sont conservés.

La fiche d'objectifs affiche **Objectif (points)** et les valeurs individuelles.
L'annotation « maximum théorique » et le paragraphe explicatif sont retirés de
cette fiche. Le calcul ne change pas ; l'explication reste accessible dans
l'interface de préparation/saisie.

## Observation : un recto ou un recto verso maximum par binôme

L'ancien générateur produisait une page A4 par course : le Grand Prix de fin de
séance arrivait donc en page 3 à 5 pour une séance de 3 à 5 courses.

Les courses sont maintenant regroupées par binôme :

- 1 ou 2 courses : une page A4.
- 3 à 5 courses : deux pages A4 maximum, prévues pour un recto verso.
- Le Grand Prix apparaît **une seule fois, uniquement après la dernière course**,
  dans la dernière page du binôme. Il ne crée jamais de page supplémentaire.

Chaque course utilise un tableau commun : trois lignes de trajets/allures et
barème partagé, puis des colonnes indépendantes Mario et Luigi pour les bâtons,
nombres et points. Les deux totaux finaux restent distincts. Aucune course, zone
de bâtons ou valeur d'objectif n'est supprimée pour réduire le nombre de pages.
Les personnages et les noms sont conservés en tête de chaque côté de la fiche.
Le paragraphe technique après Luigi reste retiré.

L'encadré Grand Prix réutilise le générateur existant avec le texte préparé ou
personnalisé, le prix des cartes et les bilans. Si la séance est préparée sans
Grand Prix, une mention explicite le précise sur la dernière page.

La fiche vierge suit le même gabarit d'une ou deux pages. Un export nominatif de
classe contient une fiche par binôme : avec 35 élèves, jusqu'à 18 rectos versos.
Le moteur PDF et les médias restent inchangés ; seuls le gabarit et les styles de
la fiche aux points évoluent.

## Vérifications

La suite comprend 459 tests : 445 tests antérieurs à ce lot et 14 tests ciblés.
Les parcours réels `VIEWS.fiches` et `A.sheetA4` sont couverts : préparation sans
brouillon, conservation de toutes les courses en recto verso, position finale et
unique du GP, objectifs sans annotation. Des tests parcourent 1 à 5 courses, avec
et sans GP, fiches vierges et 35 élèves ; ils vérifient le plafond de deux pages
par binôme et les six zones de bâtons par course (trois pour chaque coureur).
S'ajoutent les trois modes de préparation, les cinq choix de durée, les anciennes
valeurs, le recalcul, la conservation d'un brouillon commencé et les sauvegardes.

Le navigateur automatisé local est indisponible dans cet environnement
(`setsockopt: Operation not permitted`). Ces vérifications fonctionnelles des
vues et contenus A4 ne constituent pas une validation physique Safari ni une
mesure de mise en page. La validation physique de l’alpha 3 est rapportée par l’utilisateur (« C’est bon »).
Elle n’a pas été observée directement par Codex. La promotion stable ne change
aucun gabarit ni calcul ; la comparaison intégrale des documents décompressés
vérifie ce gel fonctionnel.

## Contrôle court Safari iPad

1. Sur le site officiel, revenir à l'accueil et accepter **V131.63**, sans
   effacer les classes ou réimporter par-dessus des données existantes.
2. Préparer 3 à 5 courses aux points avec Grand Prix. Ouvrir Observation : la fiche
   vierge doit comporter deux pages maximum, avec le GP uniquement à la fin du verso,
   après la dernière course. Vérifier également l'export PDF A4.
3. Vérifier les cinq durées proposées et la fiche d'objectifs : les valeurs restent
   identiques, le libellé est « Objectif (points) », sans « maximum théorique ».
4. Tester une ou deux courses (un recto), puis une séance sans GP. Contrôler les noms
   longs, les zones d'écriture, le texte GP personnalisé et l'export hors ligne.

Ne pas effacer de classes réelles. La publication officielle a été explicitement autorisée par l’utilisateur.
