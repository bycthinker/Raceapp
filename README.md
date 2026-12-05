# Raceapp · Course sur Quadrillage

Jeu de course sur quadrillage pour 2 à 4 joueurs. Le menu Raceapp propose la course en direct, le solo et une course contre une IA locale sur le circuit choisi. En direct, créez ou rejoignez une salle. Le bouton « Sur le même écran » lance une partie locale.

## Versions

La première version publique de test est **0.1**. Chaque livraison de nouveautés fait avancer le numéro (0.2, 0.3…). La version 1.0 correspondra au lancement avec le mode différé.

Le numéro de référence se trouve dans `package.json`. Pour préparer la prochaine version de test, exécuter `npm --no-git-tag-version version minor` depuis le dossier du jeu. La commande met aussi à jour le numéro affiché sur le menu. Exécuter ensuite `npm run archive` pour créer automatiquement le ZIP correspondant, par exemple `Raceapp-0.2.zip`.

## Mettre les fichiers sur GitHub depuis Windows

1. Extraire le ZIP dans un dossier.
2. Ouvrir le dépôt Raceapp sur github.com. Dans l’onglet Code, choisir Add file → Upload files (ou uploading an existing file dans un dépôt vide).
3. Glisser ensemble tous les fichiers extraits directement à la racine du dépôt. Vérifier que package.json et server.mjs apparaissent à la racine du dépôt.
4. Inclure les feuilles de style, mainland.svg et les dossiers scripts et circuits. Cliquer sur Commit changes sur la branche principale.

## Héberger le jeu sur Render

1. Ouvrir https://dashboard.render.com et choisir New → Web Service.
2. Connecter GitHub et autoriser Render à lire Raceapp. Sélectionner ce dépôt et la branche contenant les fichiers.
3. Choisir Node, laisser Root Directory vide, saisir npm install comme Build Command et npm start comme Start Command. Utiliser une seule instance. Le projet demande Node 24 et ne dépend d’aucun paquet externe.
4. Pour un premier essai, choisir l’instance Free et cliquer sur Deploy Web Service. Une fois le statut Live affiché, ouvrir le lien HTTPS du service.
5. Créer un compte pilote ou se connecter, puis choisir un ou deux tours. Créer une salle et copier son lien. Chaque invité ouvre ce lien, saisit son pseudo et clique sur Rejoindre la salle. L’hôte lance la course dès que le groupe est prêt.

GitHub Pages peut héberger la démo locale. Pour les courses à distance, ouvrir l’adresse du service Node sur Render. Le serveur vérifie les coups et gère le temps de 15 secondes. Le navigateur récupère régulièrement les coups adverses. Utiliser le même navigateur pour reprendre sa place après un rechargement.

## Stockage

Les comptes, les sessions, les historiques, le catalogue officiel et les salles sont stockés dans la même base SQLite créée au lancement. Le disque de l’offre gratuite de Render est éphémère. Une mise en veille, un redémarrage ou un déploiement peut effacer les parties. Pour conserver les comptes et les courses au fil des déploiements, utiliser un disque persistant. Sur une instance Render compatible, monter un disque persistant sur /var/data et régler RACE_DATABASE sur /var/data/race.sqlite. Cette version propose les parties en direct. Le mode différé avec notifications push reste à développer.

## Test sur PC

Avec Node.js 24, ouvrir un terminal dans le dossier qui contient package.json et exécuter npm start. Accéder à http://localhost:3000. Une fenêtre normale et une fenêtre privée permettent de tester deux pilotes distincts.

## Fichiers
- server.mjs sert le site et enregistre les salles dans SQLite.
- api.mjs contrôle les invitations, les tours et les déplacements.
- game.mjs est le moteur partagé par le serveur et le navigateur.
- index.html affiche le menu. online.html et app.mjs affichent la course en ligne.
- local.html contient le jeu autonome sur un seul écran.


Le tutoriel en cinq étapes débouche sur un tour du petit ovale. En mode invité, les statistiques restent dans le navigateur. Un pilote connecté retrouve son historique par date, mode, circuit et résultat sur les appareils où il se connecte. Forfait retire la voiture des collisions et passe la main aux pilotes encore engagés.

Mainland est le circuit de base. Les circuits importés dans le catalogue s’ajoutent au menu de course. Le petit ovale est accessible depuis le tutoriel.

## Atelier de circuits

Depuis le menu, ouvrir **Créer un circuit** et dessiner une boucle. En mode **Retoucher**, sélectionner un point pour ajuster son arrondi, ou cliquer entre deux points pour régler la largeur de ce segment entre 3 et 6 carreaux. Cliquer sur **Placer l’arrivée**, puis sur la piste. **Inverser le sens** retourne la flèche. Les créations enregistrées figurent sous **Mes circuits** dans le navigateur. En ligne, la salle reçoit une copie du tracé de l’hôte.


## Nouveautés de la 0.2

Depuis le menu, **Invité · Se connecter** donne accès à l’inscription par pseudo et mot de passe. Une invitation fonctionne aussi en mode invité. Seul un pilote connecté peut créer un salon. Le mode invité donne accès au solo, à l’IA et aux parties sur le même écran.

Les courses en direct sont inscrites dans l’historique par le serveur dès le départ. En solo, contre l’IA et sur le même écran, la place du joueur 1 appartient au compte connecté au départ. Les résultats locaux sont synchronisés avec ce compte. En cas de coupure, rouvrir le jeu sur le même appareil avec ce compte permet de terminer un envoi en attente. Les statistiques invitées et celles de la 0.1 restent locales.

Les circuits personnels expirent sept jours après leur dernière sauvegarde sur l’appareil. Un circuit de la 0.1 reçoit sept jours au premier chargement dans la 0.2. Ouvrir un tracé ou l’utiliser en course ne renouvelle pas sa durée. **Exporter en JSON** produit une copie sans expiration.

## Alimenter le catalogue officiel

1. Ouvrir le fichier autonome `Raceapp-Createur-de-circuits.html`, également téléchargeable depuis la colonne latérale de l’atelier. Dessiner la boucle, régler ses virages et sa ligne de départ.
2. Cliquer sur **Exporter en JSON**. Le fichier contient le tracé, son identité, les largeurs par segment, les arrondis, le sens et l’arrivée. **Ouvrir un circuit JSON** permet de le retoucher.
3. Déposer le JSON dans le dossier `circuits/` du projet, à côté de son fichier README. Envoyer ce fichier sur GitHub avec le jeu puis redéployer. Au démarrage, le serveur importe les tracés nouveaux ou modifiés dans SQLite. Pour réviser un tracé, remplacer son JSON en conservant son identifiant.
4. Rouvrir le choix du circuit en solo, contre l’IA, sur le même écran ou dans un nouveau salon. Le tracé figure sous **Circuits officiels** et reste disponible sans expiration. Une course déjà lancée garde sa version du tracé.

Pour ajouter un tracé immédiatement sur le serveur en fonctionnement, exécuter `npm run circuit:import -- "Mon circuit.json"` sur la machine qui héberge le jeu. La commande doit utiliser le même chemin `RACE_DATABASE` que le serveur.


## Commandes à la manette en 0.3

Ouvrir l’adresse HTTPS habituelle du jeu. L’option **Commandes à la manette** est activée par défaut dans le menu et le formulaire de préparation. Le choix est mémorisé sur l’appareil. Appuyer sur un bouton et le relâcher pour que le navigateur détecte la manette. Sur Xbox dans Microsoft Edge, sélectionner **Utiliser les commandes de jeu** si le stick déplace encore le curseur du navigateur.

| Situation | Commandes Xbox |
| --- | --- |
| Menus | Croix ou stick gauche pour déplacer la surbrillance, A pour activer, B pour revenir. LB/RB parcourent aussi les boutons dans l’ordre. |
| Réglages de course | Gauche/droite sur une liste pour changer la valeur. A sur un champ de texte ouvre le clavier de Raceapp. |
| À ton tour | Croix ou stick gauche pour choisir une case autorisée. Le premier appui part de la position prévue par l’élan. LB/RB permettent de parcourir toutes les possibilités, diagonales comprises. |
| Validation | Appuyer sur **A** pour jouer la case en surbrillance. Relâcher avant la validation suivante. **B** efface le choix. Si toutes les destinations sont bloquées, **A** passe le tour. |
| Boutons pendant la course | **X** permet de rejoindre les boutons de zoom, de retour ou de forfait. B ou X ramène à la grille. |

En local à plusieurs, passer la manette au pilote suivant après chaque coup. Les règles, le délai du jeu en direct et les données de la version 0.2 sont conservés. Le dessin libre dans l’atelier se fait au tactile, à la souris ou au stylet.

## Musique et relais (0.5)
Le jingle est une séquence de notes originale synthétisée par Web Audio dans `music.js`, sans échantillon ni enregistrement tiers. Le volume et l’activation sont conservés sur l’appareil. Les navigateurs peuvent exiger une première interaction avant de jouer le son.
Le mode Relais local oppose deux équipes de deux pilotes. Une voiture par équipe, deux tours, le second pilote reprend la position et la vitesse au premier passage de la ligne. Les statistiques distinguent le mode Relais. Le championnat et le relais en ligne ne sont pas encore implémentés.

## Stockage PostgreSQL (0.9.1)
Sur Render, définir DATABASE_URL avec la chaîne Neon dans Environment, jamais dans Git. Build Command : npm install. Start Command : npm start. Le serveur crée automatiquement les tables accounts, sessions, history, rooms, circuits et bundled_circuits. En production, une absence de DATABASE_URL arrête le démarrage plutôt que de perdre des données en utilisant un fichier éphémère. En développement local sans DATABASE_URL, SQLite reste disponible. Les anciennes données SQLite ne sont pas importées automatiquement. Les invités restent locaux; utiliser le même compte et la même URL sur tous les appareils.

## Progression (0.9.2)
Les XP sont enregistrés dans xp_events, une récompense par compte et course. Le niveau et le titre sont calculés côté serveur. Les pilotes secondaires s’identifient sans modifier le cookie principal; leur jeton limité aux résultats locaux reste en mémoire et expire après 12 heures. Les résultats secondaires en attente sont retentés tant que la page reste ouverte. Les résultats locaux sont déclaratifs et ne doivent pas servir à un futur classement compétitif vérifié. Les anciennes courses ne sont pas créditées rétroactivement. Tutoriel, records et goodies seront ajoutés séparément.

## Application à coque persistante (0.9.4)
Le serveur sert shell.html pour les routes de l'application. router.js gère les changements d'écran, et les vues historiques sont isolées dans un iframe même origine sous /_view/. La coque conserve le moteur Web Audio; les commandes de chaque écran et les sons de résultat utilisent ce moteur partagé. Cette approche transitoire préserve les scripts et CSS historiques; ce n'est pas encore une réécriture React ni une SPA entièrement sans documents de vue. Les URLs publiques et les invitations restent routables; le créateur autonome reste téléchargeable séparément. Neon, les API et les règles restent inchangés. Tester navigation, retour navigateur, manette, audio mobile et multijoueur avant migration des vues vers des composants natifs.

## SPA native (0.9.6)
La coque ne contient plus d’iframe. Le routeur charge les templates HTML et monte des modules d’écran isolés lexicalement dans un document unique. Les minuteries, animations et événements globaux des écrans sont nettoyés à la sortie. Le moteur audio, les services de compte et de statistiques restent actifs. JavaScript natif, sans React/Vite; moteur de course et Neon inchangés. Les anciens HTML restent des templates et peuvent servir de référence. Tester toutes les routes, les retours navigateur, le tactile, la manette et la synchronisation en conditions réelles.

## Courses en différé (0.9.7)
Compte requis, 2–4 pilotes, délai par coup de 1/12/24/48/72 heures, 24 h par défaut. Les salons publics différés restent visibles hors connexion de l’hôte. Mes courses est indexé dans async_members et accessible sur tous les appareils. Maximum 10 parties actives par compte. Quitter l’écran ne déclare pas forfait; le bouton Forfait le fait. Les échéances sont traitées à la prochaine consultation de la partie ou de la liste, même après mise en veille de Render; trois tours consécutifs manqués entraînent le forfait. Les notifications push ne sont pas incluses. XP et historique du différé sont attribués côté serveur. Les règles de course et le replay sont partagés avec le direct.

## 0.9.8 — notifications et sécurité
Render Environment : VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY, VAPID_SUBJECT (mailto:contact), RESEND_API_KEY, MAIL_FROM (domaine vérifié), APP_ORIGIN (URL HTTPS publique), PRIVACY_CONTROLLER, PRIVACY_CONTACT. Générer les clés localement avec npx web-push generate-vapid-keys; ne jamais publier les secrets. Sans configuration les services restent désactivés et les anciens comptes restent utilisables. Les comptes existants ajoutent leur e-mail avec leur mot de passe actuel. Après vérification, connexion par e-mail, même pour les sièges locaux. Les notifications sont facultatives par appareil; l’outbox est traitée uniquement quand Render fonctionne. Rappels d’échéance non inclus. Politique de confidentialité provisoire à compléter avant ouverture publique (responsable, droits, conservation effective, sous-traitants, transferts, mineurs). Vérifier sur appareils réels.

## 0.9.9 — règles de course
Direct : 25 s par coup. Deux sorties tolérées; à partir de la troisième, déclassement, possibilité de continuer, aucun XP. Classement des déclassés par nombre de sorties puis progression. Les forfaits donnent 0 XP au déclarant; si la course se termine par forfait, le pilote restant reçoit le XP de base à partir de 50 % de progression estimée sur les secteurs du circuit (pondérés par leur longueur), sinon 0. Les courses qui continuent après un forfait gardent le barème normal. Les anciennes courses en cours ne disposent pas du compteur historique détaillé. Les murs et la validation anti-raccourci seront traités séparément. Les résultats locaux restent déclaratifs.

## 0.9.10 — sécurité des circuits
Dégagement automatique de 2 cases (distance euclidienne au bord de piste), contrôle du segment entier et arrêt à la dernière intersection accessible en cas de mur. Barrières manuelles dans l’atelier par deux points, conservées dans le JSON. Checkpoints orientés répartis sur la longueur du tracé pour Hightland et circuits créés, obligatoires dans l’ordre en plus du contrôle de boucle. Les circuits déjà exportés restent lisibles. Vérifier les trajectoires réelles, les passages étroits et les checkpoints avant compétition officielle.

## 0.9.10.1 — barrières de départ/arrivée
Sur les circuits construits dans l’atelier (dont Hightland), deux prolongements de la ligne de départ/arrivée sont générés hors chaussée jusqu’à la limite du dégagement, par défaut. Option dans l’atelier et export JSON, barrières manuelles indépendantes. Les checkpoints étroits des circuits fermés restent des repères de progression, mais ne sont plus obligatoires pour valider un tour; la validation d’enroulement du tracé reste active. Les circuits point-à-point conservent leurs passages obligatoires. Les passages rapprochés peuvent nécessiter des barrières manuelles supplémentaires.

## 0.9.11 — amis et Speedy
Barrières rouge/blanc (collision inchangée), Speedy importé au démarrage depuis circuits/Speedy.json avec son identifiant et ses barrières. Demandes d’amitié par pseudo exact depuis Mon compte ou le récapitulatif d’une course en ligne; accepter, refuser, annuler, retirer. Relations persistantes dans Neon/SQLite, aucun e-mail ou identifiant interne exposé. Après refus, nouvelle demande bloquée pendant 24 h. Invitations push, présence et revanche consensuelle prévues séparément.

## 0.9.11.1 — invitations et revanches
Inviter un ami depuis un salon ouvert en direct ou différé, ou préparer un salon depuis Mes amis. Invitations persistantes consultables dans le compte, durée 30 min en direct / 24 h en différé, 20 nouvelles invitations par heure. Rejoindre conserve la confirmation habituelle du salon. Revanche sur le même circuit après accord de tous les pilotes non forfaits; refus annule la proposition, nouvelle salle nécessaire. Les invitations et propositions de revanche utilisent le push existant si VAPID est configuré. Pas de présence en temps réel ni de réservation de place.

## 0.9.12 — Garage V1
Garage accessible depuis le menu et le compte. 6 véhicules, 8 emblèmes, 4 traces, dont néon animé (respect de prefers-reduced-motion). Équipement persistant par compte, vérification du niveau via le registre XP côté serveur; invités peuvent consulter le catalogue. Le joueur connecté récupère l'équipement avant une course locale, les comptes secondaires lors de leur connexion, et les salons en ligne lors de la création/entrée. Les silhouettes équipées remplacent le marqueur géométrique et sont utilisées dans le replay; le point central reste visible. Le relais utilise l'équipement du premier pilote de chaque équipe. Aucun paiement, aucun verrou de circuit. Les assets provisoires sont centralisés dans garage-assets.js; remplacer les silhouettes et emblèmes sans changer leurs identifiants. Pas de modification des règles ou vitesses.

## 0.9.12.1 — salons, préférences et meilleur des 3
Écran multijoueur séparé en Créer, Salons et Mes parties. Préférences repliables; couleur favorite persistante par compte; véhicules disponibles selon niveau, sélection ponctuelle au salon ou sauvegarde dans le garage. Le serveur valide les véhicules. Meilleur des 3 en duel direct: 2 victoires ou meilleur score après 3 courses; égalités sans point, série nulle possible, forfait ou abandon de série attribue la série à l'autre pilote. Les pilotes confirment entre les courses, premier départ alterné. XP par course, aucun bonus de série. Mes parties directes: dernière salle de cet appareil, différé: liste existante. Pas de nouveau paiement.

## 0.9.12.2 — sélecteur unifié
Les quatre marqueurs classiques (boule, croix, carré, triangle) sont gratuits dès le niveau 1 et font partie de la collection des véhicules. Un seul choix, réparti en deux groupes Formes classiques / Voitures du garage, en ligne et en local. Équipables et persistants dans le garage, indépendants de la couleur, de l’emblème et de la trace. Les invités gardent les quatre formes. Les marqueurs classiques conservent le replay Formule historique. Les voitures précédemment équipées restent sélectionnées. Aucun changement de règles.

## 0.9.13 — succès et présence
32 succès, quatre raretés, progression, trois favoris et trois cosmétiques exclusifs : GT Champion (Domination), Halo précision (Pilote exemplaire), Étoile Légende (100 victoires). Les courses en ligne sont validées par le serveur; les succès locaux sont déclaratifs. L'historique ancien compte pour les volumes de courses, mais pas pour les exploits détaillés dont les données sont absentes. Les nouveaux événements détaillés et les déblocages sont persistants. Présence des amis uniquement, actualisée toutes les 20–30 s, hors ligne après 90 s sans activité; l’état en course en ligne est confirmé par le serveur. Pas de statut de disponibilité garanti ni de notifications de présence. Aucun paiement.

## 0.9.14 — lancement simplifié
Solo/IA/direct/différé: résumé visuel du véhicule, préférences du compte uniquement via garage, choix initial de couleur enregistré avant la première course (invité: appareil). Invités sur même écran conservent leurs réglages locaux repliés et comptes secondaires leurs équipements. IA Rookie/Amateur/Pro/Expert, couleur automatique distincte, algorithmes inchangés. Aperçu du circuit visible à la création, masqué dans les listes de salons. Liens vers même écran supprimés du direct. Longueur des voitures ~0,9–0,96 case et kart ~0,8 case, sans effet sur la logique. Aucun verrou payant actif pendant la bêta; Elo reporté à la prochaine version.

## 0.9.14.1 — équilibrage IA
Inversion des modes de calcul Normal et Difficile, sans changer les intitulés, les XP, Facile ou Expert.

## 0.9.15 — Elo
Classement commun direct/différé, 1 000 Elo initial, K=32, duel classé public avec comptes et circuit officiel uniquement, trois matchs maximum par paire sur 24 h (réservation à la création effective du match). Classement et historique persistants, écritures transactionnelles et idempotentes, seul le serveur enregistre les résultats. Un BO3 vaut un seul match classé, pas un Elo par manche. Les forfaits et abandons de série sont pris en compte; trois tours manqués consécutifs entraînent un forfait dans un duel classé direct. Les XP sont inchangés. Les parties amicales et anciennes parties ne modifient pas l'Elo. Invitations d'amis réservées aux amicales. Le filtre des salons et le classement sont accessibles depuis le menu. Pas de matchmaking automatique, pas de classement par équipe. Les échéances sont traitées lors des requêtes, et les attentes entre manches nécessitent un accord ou un abandon explicite.

## 0.9.15.1 — Elo multijoueur et séries
Courses classées à 2, 3 ou 4 pilotes, nombre fixé au salon, départ à effectif complet. Calcul Elo pair-à-pair normalisé par le nombre d'adversaires, K=32, arrondi à somme nulle. Classement de fin de course, égalités, forfaits et déclassements. Un fautif ne peut pas gagner d'Elo. BO3 en duel uniquement, K=48 pour 2-0 ou abandon/forfait, K=40 pour les autres séries, un seul calcul à la fin. La limite de trois matchs par paire sur 24 heures s'applique à toutes les paires, y compris les groupes. Migration des anciens duels sans recalcul des scores. XP inchangés.

## 0.9.15.2 — catalogue officiel et rotation
Sept circuits : Hightland, Speedy, Hopital, Elipse, Daytona, Island, South East. Une seule catégorie de course, deux circuits disponibles, un renouvellement tous les 3 jours (72 h), ancrage 1 décembre 2026 00:00 heure belge. Même rotation pour toutes les créations de partie, validation serveur pour les nouveaux salons et nouvelles revanches; les parties et séries déjà commencées sont préservées. Les créations personnelles précédentes sont retirées des sélecteurs et du rayon de l'atelier par changement de namespace de stockage, sans effacement irréversible; les nouveaux dessins peuvent être testés directement depuis l'atelier, mais ne sont pas ajoutés au catalogue public. Aucune suppression de comptes, statistiques, Elo, parties ou fichiers officiels. Accès administrateur et retours utilisateurs prévus séparément; pas de privilège client ni paiement ajouté.

## 0.9.15.3 — récupération des trophées
Détail ouvrable, récupération individuelle ou groupée persistante, distinction entre collection et trois favoris du profil, feedback sur chaque carte. Les récompenses cosmétiques précédemment débloquées restent utilisables au garage sans attendre une récupération. Aucun XP, succès ou équipement supprimé. Les trophées sans objet associé restent des trophées de collection.

## 0.9.15.4 — commandes clavier
Flèches ou positions physiques ZQSD/WASD : choix spatial; Page Up/Down : parcourir les destinations légales; Entrée/Espace : confirmer; Échap : annuler; +/− : zoom, 0 : vue entière, R : recentrer. En course locale, IA, relais, direct et différé. Tab et Entrée natifs dans les menus. Saisie et dialogues protégés, confirmations répétées ignorées, pas de coup hors de son tour. Fonctionne indépendamment de la manette et du réglage double pression.

## 0.9.16 — Écuries et courses en équipe
Quatre factions gratuites Apex Racing, Inferno Motorsport, Vortex Racing, Phantom Racing. Adhésion persistante, changement après 7 jours, recherche de partenaires par activité récente et proximité Elo. Invitations des membres de la faction ou pilotes en recherche; pas d'appariement automatique. Course 2v2 à quatre voitures (4/3/2/1, places ex æquo moyennées, forfaits et déclassements zéro point) et relais à deux voitures sur deux tours, quatre comptes, transmission de la vitesse et de l'état de la voiture, direct et différé. Équipes attribuées au salon selon les places et affinités de faction. Modes amicaux uniquement, Elo individuel préservé. GT Écurie et Formule Relais débloqués après 10 courses 2v2 ou 5 relais en ligne valides respectivement. Elo équipe et championnat d'écuries non intégrés à cette version.

## 0.9.17 — Early Access et cinéma
Déployer sur Render, puis ouvrir /master.html connecté au compte propriétaire. Copier l'identifiant de compte affiché dans RACEAPP_MASTER_ACCOUNT_ID (variable d'environnement Render), redéployer. L'accès Master est contrôlé à chaque appel côté serveur. Aucun accès privilégié via pseudo, URL ou stockage navigateur. Tableau de bord : résultats pilotes (pas nombre de courses uniques), activité UTC depuis la mise à jour, taux de retour J+1 partiel, feedback et réponses, annonces, aperçu des comptes et import officiel. Les droits d'accès sont configurés côté serveur; bannissement, suppression/export automatisés et gestion premium non implémentés. Le formulaire de feedback authentifié accepte cinq demandes par heure; demandes RGPD manuelles. Vérifier les coordonnées de confidentialité et la livraison e-mail réelle avant ouverture publique. Mode cinéma local réservé à Master, tous les circuits officiels, 2–4 IA, déplacements légaux, caméra, vitesse, véhicules, traces néon, replay, plein écran et interface masquable. SVG adaptable à 4K; aucune garantie 60 FPS et aucun export vidéo intégré. Enregistrer avec OBS. Les simulations cinéma ne touchent ni XP, ni Elo, ni historiques. Tests de parties réelles et traduction anglaise encore à faire.

## 0.9.17.1 — partager et installer
Accueil public : partage natif si disponible, repli WhatsApp/e-mail/copier le lien, URL racine uniquement sans code de salon ni identifiant. Installation PWA : écoute globale de beforeinstallprompt et appinstalled, enregistrement du service worker indépendant des notifications, manifeste avec icônes PNG 192/512 et Apple 180, aide iOS/Android/PC/Mac. Détection du mode autonome, pas de fausse confirmation d'installation persistante. L'installation ne fournit pas de mode hors ligne. Aperçu Open Graph configuré pour le domaine Render actuel (à modifier si domaine personnalisé). Tester les prompts et l'installation sur vrais appareils.

## 0.9.17.2 — accueil plus compact
Le bouton d’installation disparaît en mode autonome ou après détection d’installation dans la session. Le partage natif ne déplie plus le panneau, même en cas d’annulation. Le repli compact WhatsApp/e-mail/copier reste disponible si le partage natif n’est pas utilisable. Le lien brut apparaît uniquement si la copie automatique échoue.

## 0.9.17.3 — départs équitables et classement mobile
Le premier pilote est tiré au sort à chaque nouvelle course hors série, y compris les revanches, les modes locaux et les relais (équipe de départ). En meilleur des trois, le premier départ est tiré au sort puis alterné. Le compteur de manches suit le premier pilote réel. Le tutoriel conserve son ordre. L’affichage mobile réserve la place du rang et privilégie le pseudo sans suffixe de faction pendant la course.

## 0.9.17.4 — Tutoriel interactif
Sept étapes, chacune explication puis exercice avec réussite obligatoire : départ 3 coups à vitesse 1, accélération jusqu'à 6 et maintien, freinage à 1, virage progressif, piste droite, sortie volontaire et récupération, tour complet du petit ovale. Zone libre ou bande droite à limites horizontales glissantes, caméra centrée, mêmes options et mise à jour des mouvements que le moteur réel. Aucun XP, Elo ni historique. Les exercices peuvent être rejoués, et après réussite souris/tactile permettent de pratiquer davantage avant de continuer. Clavier et manette pour sélection/validation. Le tour final utilise les repères de l'ancien ovale. Les courses normales et leur rotation sont inchangées.

## 0.9.17.5 — Commandes tactiles du mode cinéma

Après avoir masqué les commandes, toucher le circuit les réaffiche pendant la course ou le replay. Sur ordinateur, la touche H reste disponible.

## 0.9.17.6 — Virage guidé du tutoriel

Le quatrième exercice montre la case à viser pour chaque déplacement en première. Une tentative dans une autre direction permet de réessayer depuis la même position.

## 0.9.17.7 — Trajectoires des IA en mode cinéma

Les pilotes du cinéma utilisent la difficulté Amateur (Normal) du mode contre l’IA. Ils tiennent compte des quatre derniers déplacements de chaque adversaire. Après avoir suivi une trace, le pilote privilégie une autre trajectoire praticable, même plus lente. Un passage imposé reste possible.

## 0.9.17.8 — Dépassements

Une voiture peut passer par une case occupée. Seule sa case d’arrivée doit être libre. Tous les modes utilisent cette règle. L’ancienne variante reste disponible dans le moteur via `room.carBlocking = 'segment'`.
