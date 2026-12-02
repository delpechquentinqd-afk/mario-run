# Mario Run EPS — préparation V131.59

Développement local sur `feat/v131.59-backup-safety`, à partir de la V131.58
publiée (`2634687879c758cfb4668728fd8adbbaff7ed343`). Main et GitHub Pages
ne sont pas modifiés. Aucun push ni Pull Request créé.

La V131.59 sécurise les sauvegardes et restaurations : contrôles communs, aperçu
détaillé, copie par défaut en cas de conflit de classe, confirmation explicite des
remplacements et écriture avec conservation durable de l'état précédent. Les
anciens formats et schémas de travail restent compatibles.

Les fonctions sont dans `src/backup-codec.js` et `src/backup-restore.js`. Le moteur
de reconstruction existant conserve son socle technique immuable V131.57 et les
améliorations validées de V131.58 ; les contrôles comparent aussi directement
l'application à la V131.58 publiée. Aucun retour à une ancienne version.

Avec Node >= 20 et l'historique local inclus dans l'archive :

```sh
npm run build
npm run check
npm test
node scripts/build.cjs --extract
```

L'extraction écrit le socle V131.57 et l'application V131.59 dans `work/`.
Les références Git locales sont nécessaires, sans aucun accès GitHub. Voir les
instructions de restauration dans l'archive complète. Calculs, données enregistrées,
PDF, médias, personnages, cartes, sons et fonctionnement hors ligne sont préservés.

[Changements, contrôles et validation iPad V131.59](RELEASE_V131.59.md)

[Version de référence V131.58](RELEASE_V131.58.md) · [Mesures V131.58](docs/V131.58-mesures.md)
