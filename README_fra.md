<!-- =============================================================================
EH3D-STUDIO
Copyright (C) 2026 JuanenRac (Electro Hobby 3D) <electrohobby3d@gmail.com>
GPL-3.0-or-later - see LICENSE
============================================================================= -->

<p align="center">
  <img src="images/EH3D_BANNER.svg" alt="EH3D-STUDIO banner" width="100%">
</p>

# 🧭 EH3D-STUDIO

<p align="center"><a href="README.md">🇺🇸 English</a> | <a href="README_spa.md">🇪🇸 Español</a> | 🇫🇷 <b>Français</b> | <a href="README_ita.md">🇮🇹 Italiano</a> | <a href="README_deu.md">🇩🇪 Deutsch</a> | <a href="README_zho.md">🇨🇳 中文</a> | <a href="README_jpn.md">🇯🇵 日本語</a> | <a href="README_por.md">🇵🇹 Português</a></p>

### Le panneau de configuration du serveur EH3D : les machines et leurs stations, les travaux, les utilisateurs et les jetons des programmes, le tout structuré et dans le style de BUNGARD-GUI, en 8 langues.

<p align="center">
  <img src="https://img.shields.io/badge/License-GPL%203.0--or--later-blue.svg" alt="GPL 3.0 or later">
  <img src="https://img.shields.io/badge/Stack-React%20%2B%20TypeScript-00599C.svg" alt="React and TypeScript">
  <img src="https://img.shields.io/badge/Languages-8-00E5FF.svg" alt="Languages">
  <img src="https://img.shields.io/badge/Version-0.4.0-0f6cbd.svg" alt="Version">
  <img src="https://img.shields.io/badge/Maturity-functional-4CAF50.svg" alt="Maturity">
</p>

---

**Vérification d'honnêteté - ce qui tourne aujourd'hui :** une application web en React et TypeScript qui se connecte à EH3D-SERVER et montre et modifie ce qu'il contient : les machines avec leur station, leur nœud et leurs fichiers de configuration, les travaux, les utilisateurs et les jetons, les événements en direct. Le client de l'API, les règles des formulaires, le menu par rôle et les 8 langues sont couverts par 1195 tests, et les pages ont été vues dans un navigateur contre un serveur local avec des machines simulées. **Elle n'a pas été utilisée avec des machines sur un banc**, et le serveur ne termine pas encore TLS.

---

> **État de sécurité (safety) et de sécurité informatique :** ceci n'est pas un système de sécurité (safety). Studio modifie ce que garde un serveur qui déplace des machines : une adresse ou un jeton de nœud erronés, une mauvaise station ou une machine supprimée peuvent arrêter un atelier ou diriger un travail vers la mauvaise machine, et un jeton créé ici permet à un programme d'envoyer des travaux. Le serveur vérifie le rôle de la personne à chaque requête ; cacher un bouton n'est qu'un confort. Sur un réseau non chiffré le jeton circule en clair (le serveur ne termine pas encore TLS) : utilisez-le sur le réseau de la maison ou par VPN. Le projet est indépendant : il n'est ni fabriqué, ni approuvé, ni soutenu par Bungard Elektronik.

## 📋 En un coup d'œil

| | |
|---|---|
| Version | `0.4.0` |
| Maturité | Fonctionnel |
| Tests | 1195 tests (`npm test`) |
| Pile technique | React 19, TypeScript, Vite |
| Sur du matériel réel | Pas avec des machines sur un banc : vue dans un navigateur contre un serveur local avec des machines simulées |

**Aller à  :** [Présentation](#-présentation) · [Architecture](#-architecture) · [Démarrage rapide](#-démarrage-rapide) · [Tests](#-tests) · [Structure](#-structure-du-dépôt) · [Liés](#-projets-liés)

## 🚦 État du projet

Chaque ligne est une partie de ce dépôt et le feu dit où elle en est aujourd'hui. Elle est écrite d'après ce que le dépôt peut montrer (tests, compilations, exécutions), pas d'après ce qui est prévu.

🟢 Fait et vérifié · 🟡 Fonctionne, avec des limites connues · 🟠 À moitié fait ou pas encore vérifié · 🔴 Pas fait ou ne fonctionne pas

| Domaine | État | Ce que cela veut dire ici |
|---|---|---|
| Logiciel | 🟡 | L'application se construit sans avertissement (types, lint, build) et est servie par le serveur à la racine de son adresse ; elle a tourné dans un navigateur contre un serveur local. |
| Tests | 🟡 | 1195 tests réussissent (`npm test`) : le client de l'API avec ses erreurs, les règles des noms, mots de passe et adresses, le menu par rôle, la flotte par station, les actions d'un travail, les 8 langues et le client face à un serveur simulé qui tombe, refuse, ne dit rien, fait expirer la connexion ou échoue au hasard. |
| Pages | 🟡 | Aperçu, machines par station, travaux, événements en direct, machines, utilisateurs et jetons, serveur, compte, préférences et à propos sont écrits ; travaux et machines se gèrent avec la vraie API du serveur. Aucune page n'a été essayée par quelqu'un d'autre que l'auteur. |
| Services communs | 🟠 | Projets, machines et travaux, sécurité et rapports de conception sont écrits et testés contre un serveur de substitution ; pas contre EH3D-SERVER en marche ni sur le CM5. |
| Langues | 🟡 | 8 langues dans chaque texte, refus du serveur compris ; les textes sont lus par un test, mais seuls l'anglais et quelques phrases des autres ont été lus par une personne. |
| Machines réelles | 🔴 | Rien n'a été fait avec elle sur un banc : aucune machine ajoutée, aucun nœud atteint et aucun travail exécuté par elle sur une vraie machine. |
| Documentation | 🟡 | README en huit langues, les réglages du serveur et comment mettre Studio sur la CM5. |

## 🎯 Présentation

* **Supervision :** l'aperçu (machines libres, en marche et en attente, travaux prêts, actifs, terminés et échoués), les machines sous leurs stations avec la progression de chaque travail, la liste des travaux avec filtres et actions, et les événements en direct du serveur par son websocket.
* **Configuration :** les machines (identifiant, nom, modèle, station, un nœud avec son adresse et son jeton ou le simulateur, le texte des deux fichiers de configuration et le fichier de machine), les utilisateurs avec leur rôle, les jetons des programmes et les réglages du serveur, dessinés à partir de son contrat : chaque réglage et interrupteur, modifié ici quand le serveur permet de le changer en fonctionnement. Un accès qui n'est pas administrateur lit la vue légère, en lecture seule, des valeurs en vigueur (avec ETag) et les voit avec les textes de la copie du contrat propre à Studio ; Studio signale quand le hash du contrat du serveur n'est pas celui de cette copie.
* **Compte :** le mot de passe de la personne, la langue, le thème et la fréquence à laquelle les pages interrogent à nouveau le serveur.
* **Le style de BUNGARD-GUI :** le thème Forge par défaut (noir chaud, ambre, cartes à deux coins coupés, boutons à contour ambre) et trois autres : Papier, Néon et Minuit.
* **Servi par le serveur :** avec `studio_dir` dans `server.cfg` le serveur sert ces pages à la racine de sa propre adresse : rien d'autre à installer et aucun réglage d'origine croisée.
* **Un résumé avant le démarrage d'un travail :** le bouton Démarrer d'un travail ouvre une fenêtre avec ce que fait le travail, sa durée, jusqu'où va chaque axe (l'essai à blanc du plan exact que mesure le serveur) et ce qui semble faux dans le fichier (une unité probablement fausse, un travail plus grand que la table, une échelle différente de 1, un axe qui sortirait de sa course) ; Démarrer dans la fenêtre le lance. Les préférences ont un interrupteur (activé par défaut) ; désactivé, le bouton demande « Sûr ? » comme avant.
* **Nœuds pick-and-place et autorisation d'un travail :** l'onglet Nœuds de la page des travaux liste les nœuds d'alimentateurs et de tête que garde le serveur, avec leur état, s'ils sont prêts et ce qu'ils ont dit en dernier, et se met à jour tout seul quand le serveur signale par son websocket qu'un nœud a changé ; un opérateur peut interroger un nœud tout de suite et un administrateur enregistre, modifie et retire des nœuds (chaque action est demandée deux fois, le jeton n'est jamais affiché). La file montre l'empreinte de chaque travail et qui l'a autorisé ; qui a la portée `jobs:authorize` l'autorise, le démarrage envoie l'empreinte qui a été montrée, et un travail modifié après son autorisation est refusé et montré de nouveau avec sa nouvelle empreinte. Essayé contre un serveur simulé ; jamais avec un vrai alimentateur, une vraie tête ni une vraie machine. Un nœud de tête à moteurs qui indique que ses buses ne sont pas confirmées rangées a le bouton « Buses rangées » : un opérateur regarde la tête, coche qu'il l'a regardée, confirme deux fois et, si la connexion est verrouillée, saisit le mot de passe ; rien n'est jamais envoyé tout seul. Essayé seulement contre un simulateur.
* **Mise à jour du micrologiciel des nœuds de perçage :** avec l'interrupteur `node_update_enabled` du serveur activé (désactivé par défaut), un administrateur connecté inscrit un nœud dans l'onglet Nœuds (sa clé est affichée une fois), choisit l'image signée d'une version, voit de quelle version à quelle version il passerait, confirme et suit le nœud jusqu'à ce qu'il annonce la nouvelle version ; chaque refus du serveur est expliqué dans les 8 langues. Essayé seulement contre une doublure du serveur ; jamais avec un nœud ni une image réels.
* **Imprimantes 3D, en lecture seule :** l'onglet Imprimantes de la page des travaux montre les imprimantes surveillées par le serveur (Bambu Lab en mode LAN, Klipper via Moonraker, ou simulées) : état, températures avec leurs consignes, progression, temps restant, couches, caméra et un cadre d'avertissements, avec une ligne d'actualité quand un nouveau problème survient ou qu'une impression se termine. Aucune commande : rien ne peut être envoyé à une imprimante depuis Studio. Vu uniquement avec un simulateur.
* **Les imprimantes en mots simples et leurs dernières impressions :** sous le tableau des imprimantes, une carte montre ce que dit chaque imprimante en une phrase courte avec son degré d'urgence, chaque alerte expliquée dans la langue de Studio, et comment se sont passées ses dernières impressions (lues sur le serveur, qui ne fait que mettre en mots ce que les imprimantes ont dit). Studio joue la note des alertes une fois pour ce qui est nouveau et propose de lire le texte à voix haute quand le serveur en donne un qui mérite une voix et que le navigateur a une voix. Un serveur qui ne l'a pas encore est signalé par une phrase. Vu uniquement contre un simulateur ; rien n'a tourné avec une vraie imprimante. Quand le serveur indique qu'il a une voix propre (l'interrupteur `voice_engine`, désactivé par défaut), un second bouton joue le son qu'il produit, et une case, décochée à chaque ouverture de la page, le joue seule pour les nouveaux avis urgents ; en cas de refus, on revient à la voix du navigateur.
* **Partage, artefacts, tâches, tranchage et copies sur les imprimantes libres :** une tâche Gerber montre ses couches et les constats de sa vérification (lecture seule, page par page, filtrés par gravité, couche et règle) ; l'onglet Partage liste les projets et les artefacts du serveur et avec qui ils sont partagés (un partage se demande deux fois, et le retirer aussi) et les tâches de calcul, qui ne touchent jamais une machine ; l'onglet des imprimantes tranche un STL ou 3MF en un programme G-code dans les limites d'une imprimante du serveur (il ne fait que le programme) et répartit des copies d'une impression dans les files des imprimantes libres, où une personne lance chacune. Le déplacement manuel d'une machine CNC et le tir d'essai d'un laser redemandent le mot de passe et n'agissent que tant que le bouton est maintenu ; le relâcher, perdre le focus ou quitter la page les arrête. Essayé seulement contre un serveur simulé. Les deux sont désactivés sur le serveur tant qu'un administrateur n'active pas `hand_motion_enabled`, et armer le panneau demande à chaque fois une confirmation.
* **Les machines du serveur, une par une :** une imprimante Bambu Lab est lue à la demande (état, températures, impression, bobines et alertes) et un administrateur peut faire oublier au serveur le certificat retenu ; une imprimante 3D montre ses chauffages et sa couche, accepte une consigne dans sa limite (demandée deux fois) et permet de créer, remplacer ou retirer la clé des programmes Moonraker et OctoPrint ; une machine CNC montre où elle est ; une machine de placement liste ses chargeurs et accepte une recharge. Les réglages du serveur peuvent être recherchés et limités à ceux qui diffèrent de la valeur par défaut. Essayé seulement avec un serveur simulé.
* **Révisions, enregistrements et fichiers d'imprimante :** l'onglet Partage liste les révisions de chaque projet, que son propriétaire ou un administrateur retire et rétablit (aucun fichier n'est supprimé) ; l'onglet Nœuds montre les processus des cartes de placement ; l'onglet Laser garde les résultats des essais de matière ; et pour une imprimante Bambu Lab lue par le réseau, un opérateur liste et télécharge ses fichiers. Il faut un serveur qui les propose ; essayé uniquement contre des doublures.

## 🧩 Rôle dans EH3D

EH3D-STUDIO est à EH3D-SERVER ce qu'ARMOR-STUDIO est au serveur d'ARMOR : l'unique endroit où tout ce que le serveur garde est configuré et suivi, structuré et classé. Les programmes (EH3D-DRILLPRO, EH3D-ROUTEPRO, EH3D-BUNGARD-GUI, l'écran tactile de la machine) utilisent les jetons créés ici et les machines définies ici ; les machines elles-mêmes sont atteintes par leurs nœuds.

## 🏛️ Architecture

<p align="center">
  <img src="images/architecture.svg" alt="Architecture de EH3D-STUDIO : qui l'utilise, ce qu'il contient et de quoi il dépend" width="100%">
</p>

Comment s'assemblent les parties de ce dépôt : qui lui parle, ce qu'il contient et de quoi il dépend. Le dessin est tiré de `docs/architecture.json` et vérifié par rapport au code.

## 🖼️ Captures d'écran

<p align="center">
  <img src="images/screenshots/overview.png" alt="overview" width="100%">
</p>

<p align="center"><em>L'aperçu : machines libres, en marche et en attente, et les travaux par état.</em></p>

<p align="center">
  <img src="images/screenshots/fleet.png" alt="fleet" width="100%">
</p>

<p align="center"><em>Les machines sous leurs stations, avec l'état et la progression de chaque travail.</em></p>

<p align="center">
  <img src="images/screenshots/jobs.png" alt="jobs" width="100%">
</p>

<p align="center"><em>Les travaux avec leurs filtres et les actions que le rôle permet.</em></p>

<p align="center">
  <img src="images/screenshots/prepare.png" alt="prepare" width="100%">
</p>

<p align="center"><em>Préparer un travail : le travail saisi, le plan et le temps calculé par le serveur.</em></p>

<p align="center">
  <img src="images/screenshots/job.png" alt="job" width="100%">
</p>

<p align="center"><em>Un travail : le plan avec les trous déjà percés, son avancement et les boutons de son état.</em></p>

<p align="center">
  <img src="images/screenshots/machine.png" alt="machine" width="100%">
</p>

<p align="center"><em>Une machine : ce qu'elle fait, ce qui l'attend et les derniers travaux terminés.</em></p>

<p align="center">
  <img src="images/screenshots/machines.png" alt="machines" width="100%">
</p>

<p align="center"><em>Les machines du serveur : station, nœud et fichiers de configuration.</em></p>

<p align="center">
  <img src="images/screenshots/access.png" alt="access" width="100%">
</p>

<p align="center"><em>Les utilisateurs avec leur rôle, et les jetons des programmes.</em></p>

<p align="center">
  <img src="images/screenshots/server.png" alt="server" width="100%">
</p>

<p align="center"><em>Les réglages du serveur, tirés de son contrat : un administrateur modifie ceux que le serveur laisse un client modifier.</em></p>

<p align="center">
  <img src="images/screenshots/updates.png" alt="updates" width="100%">
</p>

<p align="center"><em>La page Mises à jour : ce qui est installé, la dernière version sur GitHub et ce qu'a fait l'assistant du serveur.</em></p>

<p align="center">
  <img src="images/screenshots/preferences.png" alt="preferences" width="100%">
</p>

<p align="center"><em>Les préférences : langue, thème et actualisation.</em></p>

## ✨ Fonctionnalités

* **Chaque rôle voit son menu :** un observateur voit les pages de Supervision, la page du Serveur et celles du Compte ; un administrateur voit aussi Machines et Utilisateurs et jetons.
* **Vérifications avant l'envoi :** noms, mots de passe et adresses de nœud sont vérifiés dans le formulaire, et le refus du serveur s'affiche comme une phrase dans la langue de la personne.
* **Jetons montrés une fois :** le jeton d'un programme apparaît à sa création et plus jamais ; le jeton d'un nœud n'est jamais montré après son enregistrement. Un jeton non expiré peut recevoir un nouveau secret après confirmation : l'actuel cesse aussitôt de fonctionner et le nouveau est montré une seule fois.
* **Suit le serveur :** la flotte et les travaux se rafraîchissent d'eux-mêmes (ou seulement sur demande), et la page en direct se reconnecte quand la liaison tombe.
* **Mises à jour :** une page pour l'administrateur compare le serveur et Studio installés aux dernières versions sur GitHub, vérifie sur demande et met à jour ce qui est plus récent, en montrant ce que fait l'assistant du serveur pendant qu'il travaille ; quand le serveur lui-même redémarre, la page revient toute seule. La mise à jour demande `updates_dir` dans `server.cfg` et l'assistant d'EH3D-SERVER installé ; testée avec des doublures de GitHub et de systemd, jamais sur une installation réelle. Un administrateur peut aussi remettre la version laissée par la dernière mise à jour et vider l'historique des mises à jour. Quand la machine a le fichier des signataires autorisés (`/etc/eh3d-update.signers`), l'assistant n'installe qu'une version qui publie à côté de chaque fichier un `.sig` valide ; cette page n'indique pas si une version est signée.
* **État, assistance et sauvegarde chiffrée :** sur la page Serveur, un administrateur voit processeur, mémoire, disque et température de l'ordinateur du serveur avec leurs alertes, télécharge un paquet d'assistance sans noms ni secrets et, si le serveur a `backup_enabled`, fait une sauvegarde de son dossier de données chiffrée par mot de passe ou en restaure une (appliquée au redémarrage du serveur). Le mot de passe n'est conservé nulle part. Essayé seulement contre un double du serveur.
* **Fabrication (code et firmware) :** dans Conception et usine, on modifie ce qu'une usine doit tirer d'un fichier `.eh3d` d'un projet : projets logiciels et leurs sources, puces, images avec SHA-256, étapes de programmation dont les irréversibles sont confirmées par une personne, et l'inventaire des licences avec son avis copyleft. Nécessite `fabrication_enabled` sur le serveur (désactivé par défaut) ; Studio ne compile, ne grave et ne signe rien. Essayé seulement avec des doublures.
* **Fabrication (assemblage, essais et produit) :** la même carte modifie aussi l'assemblage (pièces et étapes avec photos et couples de serrage), le plan d'essai (instruments, limites, critères, montages) et le produit (variantes, étiquettes, emballage, manuels, déclarations, pièces de rechange, assistance). Essayé seulement avec des doublures et un serveur local : aucune usine ni instrument.
* **Paquet pour l'usine et ses résultats :** exporte un paquet signé pour l'un des cinq profils d'usine (les sources seulement si elles sont cochées, mot de passe facultatif par branche), signé hors du navigateur avec `eh3d-project sign-request` ; importe un lot renvoyé uniquement si sa signature est vérifiée et qu'il appartient au même projet, et montre chaque unité avec son numéro de série, l'empreinte programmée, les essais et les non-conformités. Essayé seulement contre des doublures : aucune usine ni signature réelle.
* **Préparer un travail ici :** choisissez la machine et donnez le travail sous forme de fichiers que lisent les programmes (`.NCD` avec son `.DTD`, `.PLT` avec son `.RTD`) ou de trous saisis à la main (outil, x et y, avec l'avance, la vitesse et la course en plus de chaque outil) ; regardez le plan, le temps et le parcours que calcule le serveur, et gardez le travail prêt. Un travail ne démarre jamais seul. Un fichier de perçage qui ne déclare pas l'écriture de ses nombres n'est pas deviné : une liste envoie le format choisi (`drill_format`) et le refus dit dans les huit langues quoi choisir.
* **Une page pour chaque travail :** le plan avec les trous déjà percés remplis et le suivant entouré, où il en est, qui l'a fait et quand, les outils, et les boutons qui conviennent à son état (démarrer, confirmer, arrêter, supprimer). Les travaux qui attendent l'opérateur sont en haut de l'aperçu avec leur bouton Confirmer.
* **Démarrer demande une confirmation de plus :** le bouton Démarrer de la page du travail, de la liste du Moniteur et de la file d'une machine demande un second toucher (le premier change le bouton en « Sûr ? » et le quitter annule), pour qu'un toucher par erreur ne mette pas la machine en marche.
* **Confirmer et Reprendre demandent aussi :** partout où un travail en attente ou suspendu peut repartir, le premier clic change seulement le bouton en « Sûr ? » ; le second envoie l'ordre.
* **Arrêter toutes les machines :** un bouton rouge sur chaque page (deux clics) demande au serveur d'arrêter toutes les machines qu'il pilote et montre comment cela s'est terminé pour chacune. C'est un arrêt logiciel, pas un arrêt d'urgence matériel.
* **Une liste avec laquelle on peut travailler :** recherche par nom, machine, personne ou état, cinq tris, un CSV de ce qui est affiché et un bouton qui retire les travaux terminés ; l'aperçu additionne ce que les machines ont fait (travaux, trous, heures).
* **Alertes :** le titre de l'onglet compte les travaux qui attendent l'opérateur et, si la personne l'active, un son et une notification du navigateur préviennent quand un nouveau se met à attendre.
* **Les machines passent d'un serveur à l'autre :** chaque machine peut être copiée, et les machines d'un serveur peuvent être exportées dans un fichier et importées dans un autre (les jetons d'accès des nœuds ne sont jamais exportés).
* **Le panneau web d'un nœud, à un clic :** la page des machines et le formulaire d'une machine avec un nœud EH3D renvoient au panneau du nœud, où les options d'arrêt (un arrêt vide la FIFO d'émission, état sûr au redémarrage) se changent avec le mot de passe. Studio n'en change aucune et n'envoie jamais ce mot de passe. Non essayé sur une carte.
* **Une page pour chaque machine, des copies et un serveur perdu :** la page d'une machine montre ce qu'elle fait, les travaux qui l'attendent avec leur temps total et les derniers qu'elle a terminés ; un travail peut être gardé prêt en plusieurs copies à la fois (la même carte plusieurs fois) ; le dessin d'un plan s'enregistre en SVG ; et une ligne rouge prévient quand le serveur ne répond plus, jusqu'à ce qu'il réponde de nouveau.
* **Le nœud de la tête de perçage sur la page d'une machine :** quand la configuration de la machine nomme le nœud (`head_address`), la page montre la vitesse de sa broche, sa température avec le verdict du nœud, la sortie de protection et le modèle de caméra, un bouton qui affiche sa caméra (MJPEG) et, pour un opérateur, un bouton qui mesure la table sous la tête ; tout passe par EH3D-SERVER, qui garde le jeton du nœud. Testé avec un substitut, jamais avec un vrai nœud.
* **La broche sur la page d'une machine :** tout le monde lit quelle broche porte la machine (l'originale ou celle avec variateur), ce qui arrive à un travail qui demande plus que ce qu'elle donne, les limites de la broche utilisée et la vitesse maximale à régler dans le nœud de la machine ; un administrateur change la broche et l'interrupteur de sécurité (refuser le travail, par défaut, ou avertir et ramener la vitesse au maximum de la broche). Quand un travail est préparé avec l'interrupteur sur `warn`, le plan liste ce qui dépasse la broche, outil par outil ; avec `reject` le serveur le refuse et Studio dit pourquoi. Non essayé sur une vraie machine.
* **Travaux G-code libres et machines GRBL :** une machine peut être un contrôleur GRBL sur un port série du serveur (port et débit en bauds ; le serveur doit être compilé avec `--features serial`), et un administrateur l'ajoute ou la modifie dans Configuration. Dans Préparer, un programme G-code (collé ou chargé depuis un fichier) est prévisualisé et gardé prêt comme tout travail, avec un interrupteur de sécurité pour remettre le liquide de refroidissement à la reprise, désactivé par défaut. La broche ne dépend pas de cet interrupteur : le serveur démarre celle que le programme avait en marche après la confirmation de la reprise par l'opérateur, et le travail le dit avant ; quand le serveur ne reprend pas de lui-même un travail arrêté, la page du travail en garde la raison. Un travail G-code en cours est mis en pause et repris depuis la liste, depuis sa page et depuis l'aperçu, qui disent la ligne atteinte et ce qu'il attend (une pause, ou l'attente avant le premier mouvement d'un travail qui reprend) ; un travail arrêté propose de reprendre là où il s'est arrêté : le serveur a gardé la demande, il n'est donc pas nécessaire de choisir le fichier à nouveau. Les travaux de perçage et de défonçage acceptent les outils désactivés et les trous ou trajets déjà faits, et la référence des réglages du serveur liste `gcode_finish_wait_s` et `updates_dir`. Essayé sur le simulateur et avec un substitut, jamais avec un vrai contrôleur GRBL. Un administrateur peut autoriser par machine les lignes `$` de GRBL (comme `$H`) avec un interrupteur de sécurité dans Configuration, désactivé par défaut et avec un avertissement.
* **Mettre en pause un perçage ou un défonçage, et le rayon de la fraise :** Mettre en pause arrête aussi un travail de perçage ou de défonçage, qui va au bout de son trou ou de son parcours et attend la tête dégagée ; Reprendre le laisse continuer et, broche arrêtée, il demande deux fois, jamais les deux d'un seul clic. Un travail de défonçage dit quand ses parcours sont décalés du rayon de la fraise, avertit quand ils sont utilisés tels qu'envoyés et est regardé à nouveau quand le serveur signale qu'ils ont changé. Vérifié contre un serveur simulé seulement ; non essayé sur une machine.
* **L'anneau de LED et le dernier contrôle de qualité sur la page d'une machine :** un opérateur allume ou éteint l'anneau et règle son niveau et sa teinte, et chacun lit le verdict du dernier contrôle du travail. Testé avec un substitut, jamais avec un vrai nœud.
* **Une limite de temps pour chaque requête et des jetons que l'on peut auditer :** une requête sans réponse se termine en erreur après 5 à 60 secondes, une page qui redemande attend la dernière requête, la liste des jetons des programmes dit quand chacun a été utilisé pour la dernière fois et quand il expire (et marque ceux inutilisés depuis 90 jours, et permet d'indiquer les jours de validité d'un nouveau jeton), un travail dit qui l'a démarré et qui l'a arrêté, la page Serveur montre les interrupteurs que signale le serveur en marche, et chaque refus du serveur a une phrase dans les 8 langues, vérifiée contre la liste de codes que publie le serveur.
* **Les services communs du serveur (non essayés avec le vrai serveur) :** l'explorateur du stockage de projets (arbre, versions avec SHA-256, envoi, `.eh3dproj`, verrou d'édition, conflits de `If-Match` signalés), les machines et travaux des plugins avec le flux d'événements, les emplacements d'outils du changeur, les sessions et la politique de connexion, et les rapports de conception d'un projet. Chaque rôle ne voit et ne fait que le sien ; le serveur décide au final.
* **Pages des plugins carte, laser et CAD, et pièces jointes d'un fichier `.eh3d` :** *Machines et travaux* a une page pour `pcb`, `laser` et `cad` avec leurs machines, des demandes d'exemple qui remplissent le formulaire de la file (rien n'est envoyé depuis là) et le rapport de chaque travail ; les trois sont des simulateurs du serveur. *Projets* ouvre un fichier `.eh3d` dans le navigateur, liste ses pièces jointes, affiche textes et images et enregistre une copie du reste, en demandant d'abord pour ce qui peut s'exécuter ; le fichier n'est envoyé nulle part.

## 🔒 Sécurité et protection

| Menace | Défense |
|---|---|
| Quelqu'un qui ne s'est pas connecté | chaque page demande une connexion ; le serveur refuse toute requête sans jeton valide (`401`), et cinq mots de passe erronés bloquent le nom un moment |
| Une personne qui fait plus que son rôle ne permet | le menu et les boutons suivent le rôle, et le serveur revérifie le rôle à chaque requête |
| Un jeton lu par quelqu'un d'autre | le jeton d'un programme est montré une fois, celui d'un nœud plus jamais ; le jeton de connexion ne vit que dans le navigateur de la personne (dans `sessionStorage`, donc il disparaît à la fermeture de l'onglet ; dans `localStorage` seulement si la personne coche « Se souvenir de moi » à la connexion) et ne va qu'au serveur dont la page est venue; si le serveur a `auth_remember_cookie` activé, « se souvenir de moi » ne laisse aucun jeton dans la page : il vit dans un cookie HttpOnly qu'aucun script ne peut lire |
| Une clé de poste prise dans un navigateur | la clé du poste (`eh3dst_...`, `eh3d-studio.station-key` dans `localStorage`) reste après la déconnexion : quiconque peut utiliser ce navigateur peut la copier ; on l'oublie dans la carte des postes de la page Sécurité, et un administrateur supprime le poste sur le serveur |
| Une valeur erronée envoyée au serveur | noms, mots de passe et adresses sont vérifiés avant l'envoi, et le serveur les revérifie et refuse une configuration avec une clé inexistante |

**Ce qui n'est pas défendu :** le serveur ne termine pas encore TLS, donc sur un réseau non chiffré le jeton et les mots de passe circulent en clair ; un navigateur que quelqu'un d'autre peut utiliser reste connecté jusqu'à ce que la personne ferme l'onglet (jusqu'à la déconnexion, si « Se souvenir de moi » était coché) ou que la session expire (12 heures par défaut). Studio n'a pas eu de revue indépendante, et les vérifications d'un formulaire sont un confort : seul le serveur est digne de confiance.

## 🔌 Interfaces

| Interface | Ce que c'est | Où |
|---|---|---|
| API REST | tout ce que les pages montrent et modifient passe par `/api/v1/` d'EH3D-SERVER, avec le jeton de connexion comme jeton porteur | `src/api.ts` |
| Websocket | `/api/v1/events?ticket=...` pour la page en direct, avec une reconnexion qui attend plus longtemps à chaque fois | `src/pages/Monitor.tsx` |
| Événements du serveur | `/api/v1/events/stream` avec ticket, `Last-Event-ID` et une reconnexion qui attend plus à chaque fois | `src/services/events.ts` |
| Stockage du navigateur | le jeton de connexion (`sessionStorage`, ou `localStorage` avec « Se souvenir de moi » ; seulement une note, `eh3d-studio.cookie`, quand la connexion est dans un cookie), la langue, le thème, l'actualisation, les alertes, le résumé avant le démarrage (`confirm_start`), le dernier format de perçage (`drillFormat`) et la clé du poste (`station-key`), sous `eh3d-studio.*` ; les 8 derniers programmes G-code sous `eh3d.gcode.*`, effacés à la déconnexion | `src/App.tsx`, `src/tokenstore.ts`, `src/stationkey.ts`, `src/jobtools.ts` |

## ⚙️ Configuration

Studio n'a pas de fichier de réglages propre : les réglages du serveur sont dans son `server.cfg` (la page Serveur les montre et change ceux que le serveur laisse changer en fonctionnement), et ce qu'une personne choisit est gardé dans son navigateur.

| Réglage | Défaut | Plage | Ce que ça fait |
|---|---|---|---|
| `studio_dir` | none | a folder | dans le `server.cfg` du serveur : servir les pages de ce dossier à sa racine |
| `EH3D_SERVER` | `http://127.0.0.1:18200` | a URL | en développement (`run.sh`) : le serveur avec lequel les pages parlent |
| `eh3d-studio.lang` | the browser's | `en es it de fr pt zh ja` | la langue de la page |
| `eh3d-studio.theme` | `forge` | `forge paper neon midnight` | le thème de la page |
| `eh3d-studio.refresh` | 5 | 0, 2, 5, 10, 30 | secondes entre deux lectures du serveur (0 : seulement sur demande) |

## 🚀 Démarrage rapide

Il faut Node 22 ou plus récent. Pour utiliser Studio sur la CM5, construisez les pages et dites au serveur où elles sont.

```bash
build.bat            # install and build the pages into build/web/  -  ./build.sh on Linux
test.bat             # type check, lint and tests
python -I tools/ci_validate.py
```

Copiez `build/web/` sur la CM5 (par exemple dans `/opt/eh3d-studio`), mettez `studio_dir = /opt/eh3d-studio` dans le `server.cfg` du serveur et redémarrez-le : Studio s'ouvre à l'adresse du serveur, par exemple `http://cm5:18200/`. La première fois, la page demande le code d'installation que le serveur affiche sur sa console et crée l'administrateur.

## 🧪 Tests

`npm test` lance 1195 tests et tous réussissent : le client de l'API (le jeton, le corps, la requête, les erreurs, un réseau qui tombe, les chemins avec des noms à échapper), les règles des noms, mots de passe et adresses de nœud, ce qui ne va pas dans une machine, le menu de chaque rôle, les machines groupées par station, les comptes et les actions d'un travail, et les 8 langues (chaque langue a chaque texte, les mêmes marqueurs partout, les deux variantes seulement avec des clés de la source, chinois et japonais dans leur écriture, aucune écrite de droite à gauche). `npm run typecheck` et `npm run lint` réussissent aussi. Il lit aussi les exemples de réponses que produisent les tests du serveur : une réponse qui change sans que Studio suive échoue ici. Il teste aussi la limite de temps de chaque requête (avec une horloge avancée à la main), l'interrogation qui attend la dernière requête, les textes face au catalogue des codes d'erreur du serveur et les règles des jetons des programmes. Il teste aussi la sécurité des machines des plugins : l'insigne d'une machine qui n'a tourné que contre un simulateur, les verrouillages en rouge, l'arrêt d'urgence sans question pour un opérateur et la levée d'un verrouillage réservée à un administrateur (demandée deux fois), l'impression d'une imprimante 3D qu'une personne lance, et les quatre interrupteurs du serveur qui sont éteints, contre le serveur simulé et, à côté du dépôt du serveur, contre son contrat. Elle teste aussi l'écran des réglages du serveur : la copie de son contrat face au fichier du serveur, les groupes, le contrôle de chaque type, le texte dans la langue de la personne, la valeur par défaut que l'on peut rétablir, la plage vérifiée avant l'envoi, le redémarrage nécessaire, le rôle qui peut modifier un réglage, le secret qui n'est jamais affiché, les refus du serveur avec leur texte et une clé que personne n'a décrite. Il vérifie aussi qu'un ordre qui déplace une machine n'est envoyé qu'une fois (un double clic ne répond pas à la question suivante), que le second clic d'un double clic ne confirme pas un démarrage, qu'un ordre sans réponse et un arrêt non arrivé sont annoncés tels quels et que rien ne démarre depuis une page aux données anciennes.

## 🏗️ Compilation et publication

La version vit dans `package.json` et dans `eh3d.project.json`, et chaque version a son entrée dans [CHANGELOG.md](CHANGELOG.md). `build.sh` / `build.bat` installent le nécessaire la première fois et construisent les pages dans `build/web/` ; `test.sh` / `test.bat` lancent la vérification des types, le lint et les tests ; `run.sh` / `run.bat` ouvrent Studio en développement contre un serveur (`run.sh http://cm5:18200`).

## 🩺 Dépannage

| Symptôme | Que faire |
|---|---|
| La page dit que le serveur ne répond pas | Ouvrez `http://ADRESSE/api/v1/health` dans le navigateur : il doit répondre `eh3d-server` et une version. Si le serveur sert Studio, l'adresse de la page est celle du serveur. |
| La page demande un code d'installation | Le serveur n'a pas encore d'utilisateur : le code est sur sa console (sur la CM5 : `journalctl -u eh3d-server`). |
| Une page dont j'ai besoin n'est pas dans le menu | Le menu suit le rôle : machines et utilisateurs et jetons sont réservés aux administrateurs. |
| L'enregistrement d'une machine est refusé avec une erreur de configuration | Le fichier de machine a une clé inexistante ou une valeur hors plage ; le serveur le refuse au lieu de l'ignorer. |

## 📂 Structure du dépôt

<p align="center">
  <img src="images/repository-structure.svg" alt="Structure du dépôt EH3D-STUDIO" width="100%">
</p>

<details>
<summary>Version texte de l'arborescence</summary>

```text
EH3D-STUDIO/
├── src/
│   ├── App.tsx context.tsx                      l'ossature, le menu en quatre groupes, ce que les pages partagent
│   ├── api.ts types.ts                          le client de l'API du serveur
│   ├── services/                                clients, règles et événements des quatre services
│   ├── data/                                    la copie du contrat des réglages du serveur
│   ├── model.ts                                 rôles, règles des formulaires, flotte et travaux
│   ├── jobtools.ts attention.ts                 les outils des travaux : trous, requêtes, plan, recherche, CSV
│   ├── tokenstore.ts                            où le jeton de connexion est gardé : cet onglet, ou le navigateur si mémorisé
│   ├── i18n.ts texts.ts                         les 8 langues
│   ├── pages/                                   Supervision, Services, Configuration, Compte et connexion
│   └── styles.css                               le thème Forge et trois autres
├── tools/
│   ├── demo_seed.mjs shots.mjs                  données de démonstration et les images du README
│   ├── ci_validate.py                           contrôle CI et README
│   └── sync_settings_contract.py                vérifie la copie du contrat des réglages
├── docs/                                        les sources des deux images
├── public/                                      l'icône de la page
├── images/                                      bannière, images et captures
├── .github/                                     workflow CI et modèles
├── index.html                                   la page qui charge l'application
├── package.json                                 le paquet, ses scripts et ses versions
├── vite.config.ts                               réglages de build et de lint
├── eslint.config.js                             réglages de build et de lint
├── tsconfig.json                                réglages de types
├── tsconfig.app.json                            réglages de types
├── build.sh build.bat                           installer et construire les pages
├── run.sh run.bat                               ouvrir Studio en développement
├── eh3d.project.json bump_manifest_version.py   manifeste et utilitaire de version
├── CHANGELOG.md                                 ce qui a changé à chaque version
├── SECURITY.md SUPPORT.md                       vulnérabilités et support
└── CONTRIBUTING.md CODE_OF_CONDUCT.md LICENSE   contribuer et la licence
```

</details>

## 🗺️ Feuille de route et limites connues

**Limites connues aujourd'hui**

* Elle n'a pas été utilisée avec des machines sur un banc : aucune machine d'un atelier n'a été configurée par elle et aucun travail n'a tourné depuis elle sur une vraie machine.
* Le serveur ne termine pas TLS, donc jeton et mots de passe circulent en clair sur un réseau non chiffré.
* Studio modifie les réglages pour lesquels le serveur offre une route : ceux de la page de sécurité et quelques-uns de `server.cfg` qui attendent un redémarrage du serveur ; les autres sont affichés en lecture seule. Sans le contrat du serveur, Studio affiche sa propre copie, en lecture seule. 32 autres limites (tailles, nombres et durées, comme le plus gros corps ou le plus grand nombre de tâches) ne peuvent qu'être abaissées : la page accepte une valeur du minimum de la plage jusqu'à la plus petite de la valeur en vigueur et de celle qui attend, dit que l'augmenter se fait dans `server.cfg` et ne propose pas la valeur par défaut si elle est plus haute ; le refus `setting_not_stricter` (`422`) a sa phrase en huit langues.
* Seul le propriétaire a regardé les pages ; les textes des langues autres que l'anglais n'ont pas été lus par des locuteurs natifs.
* Il n'y a pas encore de page de visualisation d'un travail (le plan des trous).
* Les pages des services communs n'ont tourné que contre un serveur de substitution ; les routes qu'elles utilisent maintenant pour l'exécution de conception, l'audit, les clés, les changements de la politique et le quota sont écrites d'après le contrat d'EH3D-SERVER et n'ont pas été essayées contre un serveur en marche. L'exécution de conception demande que le serveur soit prévu pour cela (sinon il répond 501) et n'a pas été essayée avec le vrai programme de conception.

**La suite**

* L'essayer avec les machines d'un banc : ajouter chaque machine, atteindre son nœud et exécuter un travail depuis la page des travaux.
* Une page pour voir un travail (le plan des trous et où il en est).
* Terminer TLS dans le serveur, ou documenter un proxy inverse, et montrer l'état de la connexion.
* Modifier depuis Studio le reste des réglages de `server.cfg`, quand le serveur offrira une route pour eux.

## 🌍 Langues

Les pages parlent les huit langues officielles de l'écosystème : anglais, espagnol, italien, allemand, français, portugais européen, chinois et japonais. Le README existe dans les mêmes huit.

La langue se choisit dans cet ordre : celle enregistrée dans le navigateur (le sélecteur de la page de connexion et des Préférences, qui montre chaque langue sous son propre nom), la langue du navigateur (toute région donne sa langue principale : le Brésil donne le portugais européen, le Canada le français), puis l'anglais ; une langue qui n'est pas l'une des huit (par exemple enregistrée par une version antérieure) retombe sur la langue du navigateur, anglais ou espagnol compris. Un texte qu'une langue n'a pas est pris de l'anglais, puis de l'espagnol. Aucune des huit ne s'écrit de droite à gauche, donc Studio n'a pas de mise en page de droite à gauche.

| Code | Langue | Code | Langue | Code | Langue |
|---|---|---|---|---|---|
| `en` | English | `es` | Español | `it` | Italiano |
| `de` | Deutsch | `fr` | Français | `pt` | Português (Portugal) |
| `zh` | 中文 | `ja` | 日本語 |  |  |

## 🔗 Projets liés

* [EH3D-SERVER](https://github.com/JuanenRac/EH3D-SERVER): le serveur que ce panneau configure
* [EH3D-DRILLPRO](https://github.com/JuanenRac/EH3D-DRILLPRO): le programme de perçage, client du serveur
* [EH3D-ROUTEPRO](https://github.com/JuanenRac/EH3D-ROUTEPRO): le programme de défonçage, client du serveur
* [EH3D-BUNGARD-GUI](https://github.com/JuanenRac/EH3D-BUNGARD-GUI): l'interface moderne des machines Bungard, avec une fenêtre des machines et stations
* [EH3D-NODE-BUNGARD-HMI](https://github.com/JuanenRac/EH3D-NODE-BUNGARD-HMI): l'écran tactile de la machine, un client de plus du serveur
* [EH3D-BUNGARD-GUI](https://github.com/JuanenRac/EH3D-BUNGARD-GUI): le style que ce panneau suit

## 📚 Documentation

* L'API du serveur avec lequel Studio parle : `docs/API.md` d'EH3D-SERVER.
* Comment mettre le serveur et Studio sur la CM5 : `docs/DEPLOY.md` d'EH3D-SERVER.
* Pages des services communs : [projets](docs/PROJECTS_AND_FILES.md), [machines et travaux](docs/MACHINES_AND_JOBS.md), [sécurité](docs/USERS_AND_SECURITY.md), [conception et fabrication](docs/DESIGN_AND_FACTORY.md) et [ce qu'il faudrait au serveur](docs/DESIGN_FACTORY_CONTRACT_NEEDS.md).
* [Journal des modifications](CHANGELOG.md)

## 🤝 Contribuer et communauté

* Avant une pull request, lancez `npm run typecheck`, `npm run lint`, `npm test` et `npm run build`, et `python -I tools/ci_validate.py` : tout doit passer. Voir [CONTRIBUTING.md](CONTRIBUTING.md) et le [code de conduite](CODE_OF_CONDUCT.md).
* Le README existe en huit langues : une modification du texte se fait dans les huit fichiers, et les deux images sont dessinées depuis `docs/architecture.json` et `docs/structure.json` par `tools/make_architecture.py` et `tools/make_structure.py`.
* Les huit langues sont une ligne de huit par texte dans `src/texts.ts` ; un test lit chaque texte de chaque langue.
* Signalez une vulnérabilité en privé : [SECURITY.md](SECURITY.md). Questions, idées et signalements : electrohobby3d@gmail.com ([SUPPORT.md](SUPPORT.md)).

## 👤 AUTEUR

**JuanenRac (Electro Hobby 3D)** · electrohobby3d@gmail.com

## 📜 LICENCE

Logiciel : GPL-3.0-or-later. Voir [LICENSE](LICENSE). Les conceptions matérielles de la suite utilisent la CERN OHL-S.
