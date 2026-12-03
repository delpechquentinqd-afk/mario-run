# Mario Run EPS V131.59 — sauvegardes et restaurations

Version de développement locale sur `feat/v131.59-backup-safety`, issue exactement
de la V131.58 publiée (`2634687879c758cfb4668728fd8adbbaff7ed343`). Aucun commit,
push, PR, fusion ou déploiement n'a été effectué pour cette préparation.

## Diagnostic préalable

La V131.58 disposait déjà d'enveloppes V2 avec checksum FNV-1a, d'une validation
structurelle, de confirmations, d'un avertissement de date et de copies locales
rotatives. Ces protections sont conservées et réutilisées.

Trois défauts ont été corrigés :

- Le JSON ancien pouvait être restauré sans confirmation lorsque l'iPad était vide,
  et certains parcours anciens ou locaux évitaient la validation détaillée.
- Une classe de même identifiant était remplacée par défaut. L'aperçu d'une
  sauvegarde complète ne listait pas les classes touchées.
- L'état en mémoire était remplacé et le succès annoncé avant la fin de
  l'écriture IndexedDB. Un échec pouvait donc laisser une restauration incomplète.

## Comportement proposé

Tout fichier, code, copie locale ou miroir de secours passe par la validation
commune et un aperçu : source, date, intégrité disponible, noms des classes,
nombres d'élèves, séances et Grand Prix, présence d'un brouillon. Les noms et
sources sont échappés avant affichage. L'avertissement de sauvegarde plus ancienne
reste présent. Le format ancien est clairement annoncé sans empreinte d'origine.

Pour une classe en conflit, **Ajouter comme copie** est sélectionné par défaut.
La copie reçoit un identifiant et un nom distincts. Le remplacement volontaire
exige un second écran de confirmation. La restauration complète exige aussi cette
seconde confirmation, qui liste les classes actuellement ouvertes et touchées.
Fermer ou annuler l'une des confirmations ne change aucune donnée.

Les données sont préparées dans un objet séparé. Une transaction IndexedDB unique
écrit le nouvel état et une copie exacte de l'état précédent. Cette copie utilise
la nouvelle clé `before-restore` du magasin existant, sans migration de base. Elle
reste indépendante des trois copies tournantes et de leur remplacement périodique.
En mode localStorage seul, une copie dédiée est obligatoirement écrite avant le
remplacement atomique de la clé de travail. Si l'une des écritures nécessaires
échoue, l'état de travail précédent reste inchangé. Un quota localStorage n'empêche
pas une restauration dont la transaction principale IndexedDB a été confirmée.

Le bouton **Retrouver l'état avant la dernière restauration**, dans Sauvegardes,
permet de consulter et restaurer cette copie, y compris après réouverture. Son
checksum est vérifié à la lecture. Restaurer cette copie conserve à son tour
l'état qu'elle remplace : la protection reste applicable.

Les doubles appuis sont bloqués pendant la transaction. Les écritures ordinaires
ne peuvent pas réécrire l'ancien état pendant cette attente. Un aperçu obsolète,
une écriture plus récente venant d'une autre fenêtre, un chrono actif ou un
stockage encore en cours d'ouverture empêchent la restauration.

## Compatibilité et limites

Schéma des classes **4**, sauvegardes **2**, clés de travail, versions IndexedDB et
formats MR2G/MR2J inchangés. Les anciens JSON, MCJ1, MCG1 et codes base64 restent
lisibles après validation. Le PIN de l'iPad est conservé. Les schémas futurs,
identifiants de classe dupliqués, clés de prototype et données invalides sont
refusés avant confirmation. La décompression gzip est plafonnée à 80 Mio pour
éviter une expansion incontrôlée. Le repli FileReader préserve les anciens Safari.

Le checksum existant détecte les corruptions accidentelles ; ce n'est pas une
signature prouvant l'origine du fichier. Les limites structurelles préexistantes
restent en place. Aucun recalcul des séances validées, changement pédagogique,
modification de médias, sons, personnages, cartes ou PDF.

## Vérifications

303 tests unitaires/de conservation réussis, dont 38 tests nouveaux de sécurité
des sauvegardes. Les tests antérieurs de conservation sont adaptés seulement pour
autoriser les modifications d'import et le verrou temporaire d'écriture. Les
comparaisons à la V131.58 publiée portent sur les calculs, résultats, formats,
médias intégrés, Grand Prix, minuteurs et générateur PDF.

Parcours Chromium tactile aux dimensions iPad 768 × 1024 et 1024 × 768, données
uniquement fictives (35 élèves) : aperçu, annulation, ajout par copie, remplacement
explicite, vraie annulation de transaction IndexedDB, quota localStorage,
fermeture/réouverture, récupération de l'état précédent et relance hors ligne.
L'export PDF A4 natif est aussi vérifié hors ligne après restauration.

Le simulateur Chromium ne remplace pas Safari sur un iPad physique. À contrôler
sur une copie isolée : import depuis Fichiers, toucher des choix et confirmations,
réouverture, restauration de l'état précédent puis export PDF en mode avion.
Ne pas utiliser l'application officielle pour ces essais.

## Reproduire sans GitHub

L'archive complète contient les sources, gzip, ressources, scripts, tests,
documentation et un bundle Git local contenant les références nécessaires aux
comparaisons et à la reconstruction. Voir `RESTAURER_SOURCES.txt` dans l'archive.
Avec Node 20 ou supérieur : `npm run build`, `npm run check`, `npm test`.
Dans l'environnement Node 24 utilisé ici, les 303 assertions ont aussi été
exécutées directement, fichier par fichier, pour obtenir leur décompte détaillé :

```sh
for test_file in tests/*.test.cjs; do node "$test_file" || exit 1; done
```

L'essai navigateur optionnel utilise Playwright et Chromium préinstallés, un
serveur **local** sur 127.0.0.1:8765, puis `node scripts/check-backups-browser.cjs`.
Il produit le compte rendu JSON, deux captures et un PDF dans `output/`.
Aucune dépendance réseau n'est nécessaire à l'exécution de l'application installée.
