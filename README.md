# EPS Autrement

Donner une vraie place à l'élève dispensé de pratique.

**La règle pour accepter une mission : si cet élève n'était pas là, il manquerait quelque chose à la séance.**

| | Aider la séance | Créer pour la classe | Raconter |
|---|---|---|---|
| Le professeur | passe une commande en 10 secondes, puis répond | choisit une création utile au cycle | donne son feu vert |
| L'élève | observe, décide, propose | crée, fait essayer, améliore | enquête, écrit, fait relire |
| La classe | reçoit de l'aide ou une réponse | essaie et réutilise | se reconnaît dans le récit |

27 missions : 3 défis, 6 d'aide, 15 de création (3 par sport) et 3 de jeune reporter. Sports : escalade, acrosport, badminton, pickleball, ultimate.

**L'apprentissage d'abord :** chaque mission affiche ce que l'élève apprend (`APPRENDS` dans `missions.js`). Il ne peut pas terminer sans écrire ce qu'il a appris, et cela rejoint sa fiche dans le carnet.

**Le ton :** un enjeu réel et un résultat visible, sans mise en scène. Les défis se terminent par une question posée à la classe, puis la réponse. Un défi en plus est proposé, jamais imposé.

Chaque travail reçoit une **réponse du professeur** : appliqué, prévu, gardé ou refusé avec une explication. Ce qui concerne des groupes ou des élèves en difficulté reste sur l'écran du professeur et n'apparaît pas dans la version montrée à la classe.

## Pendant la séance

1. Faire l'appel dans Mon Carnet EPS, puis ouvrir EPS Autrement : les dispensés du jour sont déjà là.
2. Choisir une mission et la donner à l'élève par QR code, sur un autre iPad.
3. Revenir au carnet et lancer l'application de la classe (ClimbTrack, par exemple).
4. À la fin, rouvrir EPS Autrement et scanner le QR code « Rendre au professeur ». Un fichier par AirDrop fonctionne aussi, et garde la photo.
5. Montrer la fiche en grand et choisir les points forts de l'élève.

L'application marche aussi seule, sans le carnet, et hors ligne après une première ouverture.

## Mise en ligne

GitHub → Settings → Pages → Deploy from a branch → `main`, dossier `/ (root)`. Adresse : https://eps-barletta.github.io/EPS-Autrement/

## Relier au carnet

Dans le carnet : Applications → Connecter une application, coller l'adresse, autoriser les prénoms et la caméra.

## Écrire ses missions dans l'application

Accueil → Mes missions. Elles sont enregistrées dans l'iPad et avec chaque classe ouverte dans le carnet. « Partager mes missions » crée un fichier à ouvrir sur un autre iPad avec « Recevoir un fichier ».

## Modifier les missions d'origine

Tout est dans `missions.js`, y compris les commandes proposées par sport (`COMMANDES`). Copier un bloc et lui donner un nouvel `id`. Ne pas réutiliser un ancien `id` : des travaux enregistrés s'en servent. Après une modification, augmenter le numéro de `CACHE` dans `sw.js`.

## Jeune reporter

Les repères viennent du guide « Devenir reporter » (UNSS, partenaire MAIF) et de la fiche « Jeune reporter » du dossier Jeunes officiels de l'UNSS. La rubrique ne délivre aucune certification UNSS. Chaque personne citée donne son accord et relit ses paroles. Aucune photo d'élève n'est demandée. Hors de la classe, demander les autorisations habituelles avant de publier.

## Données

- Prénoms et travaux restent dans l'iPad ou dans le carnet. Rien n'est envoyé à un serveur.
- Aucun motif médical ne doit être saisi. Les photos montrent le mur vide, sans élève.
- Un QR code de mission contient le prénom et la classe : ne pas le publier.

Bibliothèques : jsQR (Apache 2.0), générateur de QR codes (MIT et Apache 2.0, voir l'en-tête du fichier), police Barlow (OFL).
