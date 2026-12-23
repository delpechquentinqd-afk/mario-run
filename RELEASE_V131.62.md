# Mario Run EPS — V131.62 RC1

Candidate finale de la correction de la course aux points, sur
`feat/course-points-rectangle`, dans la PR n°6 existante. Référence officielle
inchangée : V131.61, `main` au commit
`68e5809d7e22249eabe50ceb4691c92c253a9b88`.

## Validation et gel

L'utilisateur a répondu « Tout est bon tu peux poursuivre » après l'essai de
V131.62 alpha 1. Ce retour valide l'usage de la course aux points. Les contrôles
sur iPad sont rapportés par l'utilisateur ; Codex ne les a pas observés directement.

RC1 conserve strictement le comportement de l'alpha 1 (`b54559d5e9f41d00099e2c1408336b8e8f3a3d88`).
Seuls les libellés de version, la version du paquet et les identifiants de cache /
URL des gzip évoluent. Aucun ajout fonctionnel ni changement de règle n'est inclus.
Une comparaison du document décompressé et des sources du chargeur, du worker et
des mises à jour vérifie cette égalité, après normalisation des seuls identifiants.

Le calcul des plots et la course en huit restent inchangés. La simplification du
bilan reste hors périmètre. Personnages, images, sons, animations et moteur PDF
conservés. Les compteurs, instantanés de terrain/barème/VMA et anciennes données
restent sur leurs schémas et clés existants. Aucun effacement de données demandé.

## Vérifications avant conservation

- Suite complète : 445 tests (421 existants et 24 dédiés aux points).
- Reconstruction reproductible et artefacts à jour.
- Conservation exacte du document validé, hormis les libellés.
- Protocole PWA inchangé : actualisation confirmée, pas de rechargement sous
  chronomètre actif, conservation des classes et brouillons.
- Archive autonome : sources, médias, reconstruction, tests, documentation,
  document complet reconstitué et historique Git nécessaire, avec CRC et empreintes.

Les rapports d'exécution et de comparaison sont joints à l'archive locale.
Le résultat de CI est à consulter sur la PR n°6 pour le commit RC1.

## Aperçu et contrôle court

L'adresse privée reste :
https://mario-run-points-ipad-test.biggerwave1.chatgpt.site/

Stockage local, IndexedDB et cache propres à cette copie, conservés entre alpha 1
et RC1. L'actualisation ne réimporte pas et ne réinitialise pas la classe fictive.
Le téléchargement fictif est une option pour une nouvelle installation.

1. Depuis l'accueil de la copie de test, accepter volontairement RC1 lorsqu'elle
   est proposée. Ne pas actualiser au milieu d'une course chronométrée.
2. Vérifier le libellé RC1 et retrouver la classe, le brouillon et les compteurs
   fictifs déjà saisis. Ne pas effacer de stockage ni réimporter par-dessus ceux-ci.
3. Après chargement en ligne, réouvrir l'application en mode avion et retrouver
   les mêmes données. Le protocole complet reste dans
   [le diagnostic de la course aux points](docs/course-points-rectangle.md).

L'accès navigateur Cloud a été bloqué par l'environnement lors de l'alpha 1.
Aucun contrôle visuel Safari supplémentaire n'est revendiqué pour RC1.

## Publication ultérieure

La PR n°6 n'est ni fusionnée ni publiée sur GitHub Pages par cette préparation.
Un accord explicite de l'utilisateur sera nécessaire pour ces deux opérations.
La version publique V131.61 et les données réelles ne sont pas modifiées.
