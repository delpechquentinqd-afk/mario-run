# Mario Run EPS — V131.63

Version stable issue de la PR n°7, branche `feat/v13163-durations-fiches`, depuis
la V131.62 officielle (`27fe61c3e03c2d3ea65dd30e3bfb8f77d8e92da3`).
L’utilisateur a validé l’alpha 3 (« C’est bon »), puis autorisé la finalisation
et la publication (« Fais le »).

## Changements

- Course aux points uniquement : menu de durée natif proposant 1 min 30 s, 3, 6,
  9 et 12 min dans les trois modes de préparation. Une ancienne durée différente
  reste conservée et affichée, sans remplacement silencieux.
- Fiche d’objectifs : « Objectif (points) », sans l’annotation « maximum théorique ».
  Les valeurs et leur calcul restent identiques.
- Observation : un recto pour 1–2 courses, deux côtés A4 maximum pour 3–5 courses
  par binôme. Chaque course conserve ses trois trajets, les zones de bâtons, les
  compteurs et les points distincts Mario/Luigi.
- Grand Prix une seule fois après la dernière course, sur le dernier côté, avec
  les paramètres et le texte de la préparation ; aucune page supplémentaire.

Les plots, la course en huit, les règles pédagogiques, les notes, les pièces,
les médias et le moteur PDF ne changent pas. Les paramètres des courses déjà
commencées restent figés. Clés de stockage, schéma de données 4, sauvegardes 2 et
protections de restauration sont conservés. Aucun effacement de données requis.

## Validation

459 tests automatisés, dont 14 ciblés sur les durées et les fiches : modes de
préparation, valeurs historiques, recalcul et gel des courses, 1–5 courses, avec
et sans Grand Prix, fiches vierges et 35 élèves, sauvegardes et vues réelles A4.
La construction doit être reproductible et la CI du commit final verte avant
fusion. La comparaison intégrale avec l’alpha 3 valide le gel fonctionnel ;
seuls les libellés de version et identifiants de cache/gzip changent.

La validation physique de l’alpha 3 est celle rapportée par l’utilisateur. Codex
n’a pas effectué de test physique Safari iPad ; le navigateur local automatisé
est bloqué par l’environnement. Aucun changement de mise en page pour la promotion.

Une archive ZIP autonome conserve tous les fichiers suivis, ressources, tests,
documentation, sources reconstituées et historique Git nécessaire. Le script
contrôle le CRC du ZIP et les empreintes de chaque fichier. Une copie est
téléchargeable depuis le workflow de validation GitHub Actions pendant 30 jours.

## Mise à jour Safari iPad

Adresse officielle : https://delpechquentinqd-afk.github.io/mario-run/

1. Revenir à l’accueil en ligne, hors chronomètre actif, et accepter V131.63
   lorsqu’elle est proposée.
2. Après réouverture, retrouver les classes et brouillons. Ne pas effacer les
   données ni réimporter une sauvegarde par-dessus les classes existantes.
3. Vérifier les cinq durées, l’objectif sans annotation et le Grand Prix après la
   dernière course sur une fiche limitée à un recto verso. Après chargement
   complet, les sons et les exports PDF restent disponibles hors ligne.

Le protocole PWA de confirmation explicite, le blocage du rechargement sous
chronomètre actif et la conservation des données restent inchangés.
