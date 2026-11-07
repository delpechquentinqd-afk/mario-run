# Mario Run EPS — préparation V131.58

La V131.58 part de la V131.57 publiée sur main (`2da654a`). Elle est préparée sur
`feat/v131.58-performance-ipad`, sans fusion ni publication.

## Changements ciblés

- Un seul téléchargement des trois archives à la première installation ; une
  réouverture depuis le cache n’attend plus la recherche réseau du service worker.
- Mise à jour explicitement confirmée après enregistrement, sans activation ou
  rechargement automatique pendant une séance. Les brouillons en pause peuvent
  être conservés lors d’une actualisation depuis l’accueil.
- Cache isolé par chemin, navigation depuis le cache de la version active et
  conservation de l’ancienne installation si le nouveau précache échoue.
- Rejet fiable des erreurs/abandons IndexedDB, sans retarder l’écriture principale.
- Rafraîchissement de la saisie conservant en-tête, navigation et personnages ;
  hauteur d’en-tête suivie par ResizeObserver avec repli compatible.
- Suppression des deux textes parasites `\n`, sans modifier les styles anciens.

Calculs, montants, régularité, bonus/malus, crédits, personnages, cartes, médias,
animations, sons et PDF restent protégés par comparaison au socle. Les clés de
stockage, schéma 4 et enveloppes de sauvegarde 2 restent inchangés.

## Sources et contrôles

`scripts/build.cjs` relit les archives du commit V131.57 fixé ci-dessus. Les
nouvelles fonctions sont maintenues dans `src/boot-loader.js`, `service-worker.js`,
`pwa-updates.js`, `primary-storage-write.js`, `header-layout.js` et
`session-render.js`. Le fragment gzip intermédiaire reste identique ; le premier
intègre uniquement les deux retraits de texte et le traitement d’erreur IndexedDB.
Les autres sources existantes restent couvertes par les tests de conservation.

Avec Node 20 ou supérieur, sans dépendances d’exécution à installer :

```sh
npm run build
npm test
npm run check
node scripts/build.cjs --extract
```

L’extraction écrit la référence V131.57 et le candidat V131.58 dans `work/`, ignoré
par Git. La CI exécute les tests sans déploiement.

[Notes et validation iPad](RELEASE_V131.58.md) · [Mesures avant/après](docs/V131.58-mesures.md)
