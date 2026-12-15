# Mario Run EPS

**Version officielle stable : V131.60**, publiée sur `main` au commit
`4d6c69bda83a814a03be7cf1a1ee46a554a4c436`. L'utilisateur a confirmé la mise à jour
Safari iPad et la conservation de ses classes.

**Candidate : V131.61 RC1**, branche `feat/v13161-regroupement`, créée depuis
ce dernier état de `main`. Aucun changement direct de main, fusion, Release ou
déploiement GitHub Pages sans accord explicite.

[Référence V131.60](RELEASE_V131.60.md) · [Lot V131.61](RELEASE_V131.61.md) ·
[Audit final RC1](docs/V13161-RC1.md) · [Audit initial](docs/V13161-audit.md) · [Lot alpha 2 et contrôles iPad](docs/V13161-alpha2.md)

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
python scripts/archive-project.py V13161-RC1
```

Le ZIP contient sources, ressources, tests, documentation, sources reconstituées,
empreintes et bundle Git autonome. `RESTAURER_SOURCES.txt` explique la reconstruction
sans accès GitHub. Un commit de sauvegarde marqué `[archive]` conserve aussi une
archive téléchargeable dans GitHub Actions pendant 30 jours. Aucun déploiement
GitHub Pages n'est configuré par ces contrôles.

[Historique V131.59](RELEASE_V131.59.md) · [Historique V131.58](RELEASE_V131.58.md)
