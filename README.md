# Mario Run EPS

**Version officielle : V131.62 — course aux points**, publiée depuis `main`
après validation utilisateur et fusion de la PR n°6. La V131.61 reste conservée
dans l'historique Git.

**En développement : V131.63 alpha 1**, branche `feat/v13163-durations-fiches` :
menu de durée en minutes et fiche d'observation avec Grand Prix pour la course
aux points. La version officielle reste inchangée tant que cette proposition
n'est pas validée puis explicitement autorisée à la publication.
[Compte rendu et protocole de test](docs/V13163-durees-points-fiche.md).

La course aux plots reste inchangée ; la course en huit et la simplification du
bilan sont réservées à une prochaine étape. Les données existantes sont conservées.

[Version V131.62](RELEASE_V131.62.md) ·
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
python scripts/archive-project.py V13163-alpha1
```

Le ZIP contient sources, ressources, tests, documentation, sources reconstituées,
empreintes et bundle Git autonome. `RESTAURER_SOURCES.txt` explique la reconstruction
sans accès GitHub. Un commit de sauvegarde marqué `[archive]` conserve aussi une
archive téléchargeable dans GitHub Actions pendant 30 jours. Aucun déploiement
GitHub Pages n'est configuré par ces contrôles.

[Historique V131.59](RELEASE_V131.59.md) · [Historique V131.58](RELEASE_V131.58.md)
