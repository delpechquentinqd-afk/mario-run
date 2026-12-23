# Mario Run EPS — V131.62

Publication officielle autorisée par l'utilisateur : « Fait la publication ».
La PR n°6 regroupe la correction de la course aux points, depuis la V131.61
(`68e5809d7e22249eabe50ceb4691c92c253a9b88`).

## Course aux points

- Largeur en marchant, longueur en courant, diagonale en sprintant. Choix,
  enchaînements et répétitions libres, aucun trajet obligatoire.
- Longueur, largeur, prix des trois trajets et durée réglables ; diagonale calculée.
- Maximum théorique individualisé : temps des trajets à 50/90/120 % de VMA,
  optimisation entière incluant les combinaisons mixtes, sans réduction globale.
  Référence : 12 km/h, 180 s, 40 × 20 m, prix 1/2/4 : 64 points, 16 diagonales,
  178,8854 secondes. Aucun point pour un trajet inachevé.
- Un relevé final, trois compteurs, score automatique ; vide distinct de zéro.
  Saisies invalides signalées, corrections et verrous de validation conservés.
- Aucun bonus/malus pour marche ou régularité entre relevés ; aucun ajustement
  automatique de VMA à partir de ce score. Autres calculs et plafonds conservés.
- Paramètres et VMA figés au départ, compteurs/barème enregistrés et restitués
  dans le détail ; anciennes séances et anciens brouillons non recalculés.
- Fiches A4 d'observation : trois lignes, allures, bâtons, nombres, prix, points,
  total final, durée et terrain. Personnages et noms longs conservés.

La course aux plots, la course en huit, les règles de notation, les médias,
animations, sons et le moteur PDF ne sont pas modifiés. La simplification du
bilan reste hors périmètre. Schéma de données 4, sauvegardes 2 et clés de stockage
inchangés ; protections de restauration V131.59 conservées.

## Validation et conservation

Le retour « Tout est bon tu peux poursuivre » valide l'usage de l'alpha 1 sur iPad.
Ce contrôle physique provient de l'utilisateur ; il n'a pas été observé par Codex.
La RC1 (`e9ec093fb80887a49df1fdbd127c372dcbe73cc3`) puis la version officielle
conservent strictement ce comportement. Seuls les libellés, versions de paquet et
identifiants de cache/gzip changent entre ces étapes. La comparaison intégrale des
documents décompressés et des sources PWA vérifie le gel fonctionnel.

Suite complète : 445 tests, dont 24 dédiés aux points. Reconstruction reproductible,
comparaisons de l'optimiseur, limites de temps, zéros/manquants, corrections,
35 élèves, deux groupes, plusieurs courses, absences, sauvegardes et reprise.
Les résultats de CI sont associés au dernier commit de la PR n°6.

Une archive complète autonome conserve sources, médias, reconstruction, tests,
documentation, application reconstituée et historique Git nécessaire, avec CRC et
empreintes. Les rapports locaux de publication et de gel sont joints à l'archive.

## Mise à jour Safari iPad

Adresse officielle : https://delpechquentinqd-afk.github.io/mario-run/

1. Ouvrir l'application officielle en ligne et revenir à l'accueil, hors séance
   chronométrée. Accepter la mise à jour V131.62 lorsqu'elle est proposée.
2. Après réouverture, retrouver les classes et brouillons existants. Ne pas effacer
   les données, désinstaller la PWA ou réimporter une sauvegarde par-dessus.
3. Après chargement complet, l'application, les sons et les PDF restent disponibles
   hors ligne. Les anciens brouillons aux points gardent leur ancien protocole ;
   les trois compteurs s'appliquent aux nouvelles courses.

Le protocole PWA reste inchangé : actualisation confirmée, aucun rechargement sous
chronomètre actif, conservation des classes et brouillons. L'aperçu privé RC1 reste
indépendant du site officiel :
https://mario-run-points-ipad-test.biggerwave1.chatgpt.site/
