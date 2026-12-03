# Mario Run EPS — V131.60 candidate de regroupement

Branche unique `feat/v13160-regroupement`, issue de la V131.58 publique
(`2634687879c758cfb4668728fd8adbbaff7ed343`). Aucune fusion ou publication automatique.

La V131.59 existante est intégrée : sauvegardes et restaurations sécurisées,
formats anciens compatibles et état précédent récupérable. Les cartes et le suivi
individuel affichent les moyennes et montants enregistrés sans changer les barèmes.
Le bilan collectif, les détails repliables et les repères tactiles complètent ce
regroupement, sur cette même branche.

[Fonctionnalités et validation Safari iPad](RELEASE_V131.60.md) · [Analyse et lots](docs/V13160-regroupement.md)

Avec Node >=20 et l'historique Git local :

```sh
npm run build
npm run check
npm test
node scripts/build.cjs --extract
```

La reconstruction existante conserve le socle technique V131.57 et la couche
V131.58 validée. Les tests comparent aussi directement les blocs protégés à la
V131.58 publiée et à la V131.59 retrouvée. Aucun retour à une ancienne application.
L'extraction écrit le socle et l'application candidate lisible dans `work/`.

Après chaque lot commité, `python scripts/archive-project.py LIBELLE` crée une
archive ZIP autonome avec sources, ressources, tests, documentation et bundle Git
local. Voir RESTAURER_SOURCES.txt dans l'archive pour une reconstruction sans GitHub.
Les médias intégrés sont présents dans les trois gzip et la source lisible.

[Notes V131.59](RELEASE_V131.59.md) · [Référence V131.58](RELEASE_V131.58.md)

Un commit de sauvegarde marqué [archive] génère une archive complète dans GitHub
Actions, accessible depuis les contrôles de la PR et conservée
30 jours et téléchargeable après connexion GitHub. Aucun déploiement Pages ou
Release n’est effectué.
