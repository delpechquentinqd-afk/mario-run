# Mario Run EPS

**Référence officielle sur `main` : V131.61**, commit
`68e5809d7e22249eabe50ceb4691c92c253a9b88` (fusion de la PR n°5).

**Candidate finale : V131.62 RC1 — course aux points**, branche
`feat/course-points-rectangle`. Aucune fusion ni publication GitHub Pages sans
accord explicite. La course aux plots reste inchangée ; la course en huit et la
simplification du bilan sont hors périmètre.

[Préparation RC1](RELEASE_V131.62.md) ·
[Diagnostic, règles, compatibilité et protocole Safari iPad](docs/course-points-rectangle.md) ·
[Historique V131.61 RC1](docs/V13161-RC1.md)

## Construire et vérifier

Application statique sans dépendance d'exécution ou installation npm nécessaire.
Git, son historique local et Node >=20 sont nécessaires :

```sh
npm run build
npm run check
npm test
node scripts/build.cjs --extract
node scripts/bench-v13161.cjs after
```

La reconstruction conserve le socle technique V131.57 et applique les couches
validées successives. Les remplacements sont vérifiés et les sources éditables
sont dans `src/`. Le gzip médian et les médias restent protégés par les tests.
L'extraction écrit les sources lisibles dans `work/` (ignoré par Git).

Le benchmark mesure le CPU Node de fonctions réelles avec certaines dépendances
simulées. Ce n'est pas une mesure de fluidité, de rendu, d'animation ou d'export
PDF dans Safari. Il utilise exclusivement une classe fictive de 35 élèves.

## Données et archives

Schéma de données 4, sauvegardes 2 et clés de stockage conservés. Une mise à jour
ne doit pas supprimer les classes, cycles, résultats ni brouillons. Ne pas suivre
les anciennes procédures d'effacement préparées pour les essais RC2 : les classes
sont maintenant en utilisation et doivent être conservées.

Après un lot stable commité :

```sh
python scripts/archive-project.py V13162-RC1
```

Le ZIP contient sources, ressources, tests, documentation, sources reconstituées,
empreintes et bundle Git autonome. `RESTAURER_SOURCES.txt` explique la reconstruction
sans accès GitHub. Un commit de sauvegarde marqué `[archive]` conserve aussi une
archive téléchargeable dans GitHub Actions pendant 30 jours. Aucun déploiement
GitHub Pages n'est configuré par ces contrôles.

[Historique V131.59](RELEASE_V131.59.md) · [Historique V131.58](RELEASE_V131.58.md)
