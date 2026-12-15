> **Archive de préparation RC1/RC2.** V131.60 est désormais officielle sur `main` (5 décembre 2026), avec mise à jour Safari et conservation des classes confirmées par l’utilisateur. Pour V131.61, conserver les données existantes ; ne pas appliquer les anciennes procédures d’effacement. Voir [audit actuel](V13161-audit.md).

# V131.60 RC1 — correction des navigations Safari privées

## Diagnostic et limite de preuve

Erreur observée sur l'iPad réel : « Response served by service worker has redirections »
après l'activation volontaire V131.58 → V131.60 de l'aperçu Sites privé.

Le worker RC1 utilisait `cache.addAll(['./','./index.html', ...])`, considérait
`response.ok` comme suffisant et renvoyait directement la réponse index en cache.
Une réponse HTTP suivie par fetch conserve `redirected=true` et sa liste d'URL,
y compris après `clone()` et CacheStorage. Safari/WebKit peut rejeter cette réponse
lorsque la navigation cliente a `redirect=manual`. Un statut 200 ne garantit pas
que le corps soit Mario Run : il peut s'agir d'un écran de connexion.

Le défaut de validation existe dans le code applicatif, indépendamment de Sites.
Les redirections privées ou la normalisation `./`/`index.html` sont des déclencheurs
possibles. L'environnement n'a pas encore permis d'observer les en-têtes HTTP de
la session Safari physique : leur origine exacte n'est donc pas affirmée. Le
nouveau guide affiche les métadonnées des réponses sans afficher de jeton ou de
contenu d'authentification. Aucun contournement de la connexion hébergeur.

## Correction ciblée

- Cache révisé `v131-60-nav2` pour ne pas réutiliser l'ancien index empoisonné.
- Télécharger l'index avec `redirect:'error'`, puis créer l'alias `./` depuis
  ce chargeur contrôlé. Si l'hébergeur normalise les fichiers HTML, essayer
  explicitement les seules variantes locales sans extension ou de répertoire,
  toujours sans suivre de redirection et avec contrôle du même marqueur.
- Contrôler statut 200, absence de redirection, type `basic`/`default`, URL exacte
  lorsqu'elle existe, type MIME et marqueur explicite du chargeur. Vérifier aussi
  les ressources gzip (MIME et signature), PNG (MIME) et manifeste (JSON).
- Contrôler les entrées avant activation et avant de les servir, y compris les
  entrées provenant d'un cache préexistant. Une page de connexion 200 est refusée.
- Servir les navigations par une réponse synthétique construite **après** validation,
  sans historique d'URL, redirection ou en-têtes de transfert réseau périmés.
- Le chargeur refuse également les fragments redirigés, opaques ou de connexion.
- Garder le protocole PREPARE_UPDATE / jeton / confirmation, la sauvegarde préalable,
  la protection du chrono et l'absence de rechargement automatique.
- Conserver les anciens caches même après activation. Aucun accès aux bases IndexedDB
  ni changement de schéma dans le worker. Pas de suppression de données ou de brouillon.
- Si aucun chargeur valide n'est disponible, fournir une page de secours locale
  avec un lien volontaire en ligne. Safari effectue alors la vraie navigation et
  l'authentification hors interception du worker. Aucune page de connexion n'est cachée.

Le compromis temporaire est de conserver davantage d'espace cache : le nettoyage
ne doit pas supprimer le dernier démarrage utilisable pendant cette validation.
La conservation des caches protège l'ancienne version lors d'une installation
refusée ; ce correctif n'ajoute pas de rétrogradation automatique des données.

## Tests

Les tests existants sont conservés et les faux serveurs fournissent désormais des
réponses réalistes (MIME, gzip, manifeste, marqueur). Tests ajoutés : redirections
suivies, URL étrangère ou incorrecte, opaque/opaqueredirect, connexion sans redirection,
refus d'installation, refus d'activation, navigation `redirect=manual`, synthèse
sans liste d'URL, secours en ligne, anciens caches conservés et échec de mise à jour
sans rechargement ni perte du brouillon. La contrainte WebKit est simulée dans Node ;
ce n'est pas une exécution réelle du moteur Safari. Les tests de données, notes,
pièces, cartes, progression, bilan, médias et PDF restent dans la suite complète.

## Reprise de l'aperçu

Le guide racine reste hors des portées applicatives. La réparation de l'ancienne
portée `/migration/` installe le worker corrigé via un nouveau chemin. Elle n'envoie
pas de skipWaiting : fermer les onglets de cet essai permet l'activation naturelle,
puis rouvrir l'ancienne adresse conserve ses clés de stockage. Ne pas effacer
les données Safari ni importer par-dessus les données de cet ancien essai.

Un parcours `/migration-safari/` neuf, avec ses propres clés, permet de rejouer
V131.58 → V131.60 sur une même adresse. L'application V131.58 de référence est
conservée ; uniquement son transport de test et ses noms de stockage sont adaptés
pour ne pas reproduire le défaut du vieux worker. Le guide indique cette adaptation.
La V131.58 publique, main et la PR n°4 non fusionnée restent indépendantes.
