> **Archive de préparation RC1/RC2.** V131.60 est désormais officielle sur `main` (5 décembre 2026), avec mise à jour Safari et conservation des classes confirmées par l’utilisateur. Pour V131.61, conserver les données existantes ; ne pas appliquer les anciennes procédures d’effacement. Voir [audit actuel](V13161-audit.md).

# V131.60 RC2 — installation propre et validation finale

## Décision de publication

Aucune classe en cours n'est à migrer. La migration V131.58 → V131.60 n'est plus
un critère de publication. Les cinq axes de RC1 et les protections V131.59 restent
présents. Aucune fusion ou publication Pages n'est autorisée à ce stade.

## Ancienne installation

Ne pas ajouter d'effacement automatique des données ni de protocole de migration.
Le worker et le chargeur RC2 utilisent un cache `v131-60-rc2` et des URL gzip
`?v=13160rc2`, distincts de V131.58 et RC1. Un cache précédent, même contenant un
index redirigé, ne peut fournir les ressources de RC2. Les données existantes ne
sont pas supprimées par ce correctif ; les imports restent vérifiés et confirmés.

Lors de la future publication, commencer en ligne dans Safari normal, tous les
anciens onglets et l'ancienne PWA fermés. Si V131.58 est encore affichée, revenir
à Mes classes et accepter la mise à jour disponible (aucun chrono actif).
Une ancienne application contrôlée par son worker hors ligne ne peut recevoir
un nouveau code tant que Safari ne reprend pas le réseau : aucun code RC2 ne
peut agir avant d'avoir été téléchargé.

Si une ancienne installation est bloquée, le moyen simple d'obtenir une installation
propre est de supprimer l'ancien raccourci PWA puis, dans Réglages → Safari
(ou Apps → Safari) → Avancé → Données de sites, retirer les données du domaine
GitHub Pages concerné, et rouvrir l'adresse officielle en ligne. Cette action est
faite volontairement sur l'iPad, jamais automatiquement par Mario Run. Safari
regroupe les données par domaine : vérifier auparavant qu'aucune autre application
à conserver n'utilise le même domaine. Cette procédure ne doit être appliquée à
l'adresse officielle qu'après publication explicitement autorisée.

La validation actuelle utilise un nouveau chemin privé `/app-rc2/` et de nouvelles
clés de test ; aucune suppression n'est nécessaire sur le site officiel.

## Anomalie du dernier relevé

Les « 17 manquants » étaient le nombre de cases vides du groupe Luigi (35 élèves
répartis en 18 Mario et 17 Luigi). Le code n'imposait pas de blocage strict : il
ouvrait une confirmation modale permettant de laisser ces valeurs vides.

Défauts confirmés dans le code : plusieurs gardes de validation retournaient sans
message ; la dernière validation pouvait lancer la confirmation d'enregistrement
sans avoir d'abord affiché un état de fin récupérable ; annuler ou refuser cet
enregistrement pouvait laisser un écran ancien sans accès clair à la suite.
Le compteur d'élèves utilisé pour autoriser l'enregistrement était aussi lié aux
gains non nuls : des résultats effectivement saisis à zéro pouvaient être refusés.

La vidéo mentionnée n'était pas disponible comme fichier exploitable dans cet
espace. Le geste Safari exact n'est donc pas attribué avec certitude à un seul
chemin interne ; les chemins défaillants ci-dessus sont reproduits par les tests.

Corrections :
- Confirmation des manquants directement dans la saisie, avec élèves, groupe et
  numéro de relevé : Compléter ou Valider en laissant les cases vides.
- Aucun zéro ni aucune marche ajouté ; les valeurs null restent null.
- Verrous liés à l'identité, ticket unique, protection contre doubles appuis et
  anciennes confirmations conservés. Un changement de relevé libère le prompt périmé.
- Retours d'état explicites pour actions périmées, attente ou relevé déjà validé.
- Écran Courses terminées rendu et sauvegardé avant la confirmation existante.
  Annuler conserve un bouton de poursuite ; Revoir les relevés permet Corriger.
- Aucun résultat saisi : message durable et retour possible à la saisie.
- Le nombre de participants enregistrables correspond désormais aux mêmes
  conditions que les deltas enregistrés, y compris un zéro réellement saisi.
  Les fonctions de notes, montants de pièces et critères restent inchangés.
- GP activé : confirmation puis Grand Prix. Sans GP : confirmation puis bilan.
- Les commandes de saisie et de confirmation restent silencieuses. Les signaux
  de course et de rotation gardent leurs déclenchements existants.

Les champs d'interface des confirmations restent hors des classes et sauvegardes.
Les résultats déjà enregistrés ne sont ni recalculés ni réécrits.

## Protocole iPad avant autorisation

1. Ouvrir le guide privé actualisé, puis V131.60 RC2 en installation neuve.
2. Importer uniquement la classe fictive de 35 élèves, ou créer une classe fictive.
3. Vérifier portrait/paysage, saisie avec détails de pièces ouverts et minuteur visible.
4. Utiliser le scénario fictif Dernier relevé incomplet : groupe Luigi, relevé 3,
   17 manquants. Vérifier les deux choix, l'absence de zéro ajouté et le passage
   à la confirmation d'enregistrement, puis au bilan. Annuler une fois cette
   confirmation pour vérifier que la suite reste accessible.
5. Vérifier absences, inaptitudes, plusieurs courses et Grand Prix activé/désactivé.
6. Démarrer une vraie course et attendre un relevé, une fin de course et une rotation.
   Vérifier les sons correspondants et le silence pendant la saisie.
7. Créer une nouvelle classe fictive, modifier un relevé puis fermer et rouvrir Safari.
8. Exporter une sauvegarde dans Fichiers ; tester aperçu, annulation, copie par défaut,
   refus du fichier altéré et récupération de l'état précédent.
9. Laisser terminer l'installation en ligne, puis mode avion et Wi-Fi coupé.
   Rouvrir l'application, contrôler les données et produire un vrai PDF A4
   depuis Bilan → Notes, l'enregistrer dans Fichiers et relire toutes les pages.
10. Vérifier séparément l'ajout à l'écran d'accueil et la reprise hors ligne de la PWA.

Les tests Node simulent CacheStorage, IndexedDB et les restrictions de réponse WebKit.
Ils ne remplacent pas une nouvelle exécution réelle sur Safari/iPadOS. Les volumes,
permissions, verrouillages d'écran et sons audibles doivent être contrôlés sur l'iPad.
