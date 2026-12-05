# Mario Run EPS V131.60 — référence officielle stable

Publication confirmée le 5 décembre 2026 sur `main`, commit
`4d6c69bda83a814a03be7cf1a1ee46a554a4c436` (fusion de la PR n°4).
L'utilisateur confirme que la mise à jour sur Safari iPad a réussi avec conservation
des classes. Cette confirmation utilisateur ne constitue pas un test physique
supplémentaire effectué par l'agent.

## Fonctionnalités publiées

- Sécurités V131.59 : intégrité/compatibilité, aperçu, copie par défaut,
  confirmations, écritures atomiques et récupération de l'état précédent.
- Cartes élèves : moyenne du cycle et montants enregistrés, sans nouveau barème.
- Progression individuelle chronologique et comparaisons à protocoles compatibles.
- Bilan de classe pondéré, couverture des résultats et détails repliables.
- Ergonomie tactile Accueil/Préparation/Séance, dernier relevé explicite et fin
  des courses récupérable après annulation de l'enregistrement.

Les règles de notes, VMA, régularité automatique, pièces, bonus/malus, médias,
cartes, sons et PDF sont conservées. Données de schéma 4 et sauvegardes 2.
Le lot publié avait 393 tests automatisés réussis et une CI verte.

## Développement suivant

V131.61 part de cette référence dans `feat/v13161-regroupement`. Elle doit conserver
les classes, cycles, résultats et brouillons. Aucune réinstallation destructive
ni remise à zéro n'est prévue pour la mise à jour.

Les documents `docs/V13160-regroupement.md`, `docs/V13160-safari-navigation.md` et
`docs/V13160-installation-propre.md` sont des **archives de préparation RC1/RC2**.
Leurs hypothèses de classes inexistantes et d'installation propre ne sont plus
les instructions applicables aux enseignants utilisant la version officielle.

[Audit V131.61](docs/V13161-audit.md) · [Compte rendu V131.61](RELEASE_V131.61.md)
