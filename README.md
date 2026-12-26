# EPS Autrement

Des tâches à appliquer pour l'élève dispensé de pratique : il continue d'apprendre l'activité, et son travail sert à la séance.

Chaque tâche a un **apprentissage**, une **application avec la classe** et des **critères de réussite**. L'élève se vérifie, écrit ce qu'il a appris, puis le professeur valide.

| Catégorie | Exemples |
|---|---|
| Observer et analyser | repérer les besoins des groupes, plan de match, vérifier des hypothèses |
| Aider à progresser | point d'aide, expliquer une règle, guider par le geste |
| Concevoir | construire un exercice, composer un enchaînement, faire évoluer une situation |
| Organiser et transmettre | préparer un atelier, construire un échauffement, résumé pour les absents |

23 tâches, plus 3 tâches facultatives de jeune reporter. Étapes : préparer, appliquer, ajuster (ou faire le point avec le professeur), rendre compte.

## Page de l'élève et rôles

- `eleve.html` : page réservée à l'élève. Il scanne le QR code montré par le professeur, fait sa tâche et la rend. Rien du professeur n'y est affiché. Les travaux terminés s'effacent de cet iPad le lendemain.
- « Tenir un rôle » : arbitre (score, règles), table et tournoi (temps, rotations, scores, classement), juge (escalade, acrosport), coach, observateur-conseiller (comptage avant et après un conseil). Contenus dans `missions.js`, calcul des poules dans `tournoi.js`.

## Autonomie et contrôle

Par défaut, l'élève travaille seul du début à la fin : consignes, critères, aide « Je suis bloqué », vérification de sa sécurité. Dès le départ, il sait que son travail est relevé. À la fin, le professeur voit l'essentiel (trace du travail, ce que l'élève a appris, sa question) et choisit « Valider » ou « À compléter ». La validation avant application est possible au choix, et obligatoire pour les tâches de conception qui nécessitent un contrôle de sécurité. Le professeur vérifie la préparation puis communique le code propre à la mission depuis « Code professeur ». Le code n’est pas contenu dans le QR d’attribution : l’élève le saisit sur son appareil. Aucun serveur n’est nécessaire. Ce dispositif facilite le contrôle pédagogique, ce n’est pas une authentification forte.

Une mission exige ses réponses essentielles et un ajustement expliqué. Si l’essai ne peut pas avoir lieu, l’élève indique pourquoi et prépare ce qu’il vérifiera plus tard. Un tournoi interrompu affiche le nombre de matchs enregistrés et un classement provisoire.

« À compléter » permet de préciser le retour et d’afficher un QR de correction. L’élève le scanne sur l’iPad qui contient son travail original, avant l’effacement automatique des travaux terminés le lendemain. Il retrouve ses réponses et la demande du professeur.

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

Accueil → Mes tâches. Elles sont enregistrées dans l'iPad et avec chaque classe ouverte dans le carnet. « Partager mes tâches » crée un fichier à ouvrir sur un autre iPad avec « Recevoir un fichier ».

## Modifier les missions d'origine

Tout est dans `missions.js`, y compris les commandes proposées par sport (`COMMANDES`). Copier un bloc et lui donner un nouvel `id`. Ne pas réutiliser un ancien `id` : des travaux enregistrés s'en servent. Après une modification, augmenter le numéro de `CACHE` dans `sw.js`.

## Jeune reporter

Les repères viennent du guide « Devenir reporter » (UNSS, partenaire MAIF) et de la fiche « Jeune reporter » du dossier Jeunes officiels de l'UNSS. La rubrique ne délivre aucune certification UNSS. Chaque personne citée donne son accord et relit ses paroles. Aucune photo d'élève n'est demandée. Hors de la classe, demander les autorisations habituelles avant de publier.

## Données

- Prénoms et travaux restent dans l'iPad ou dans le carnet. Rien n'est envoyé à un serveur.
- Aucun motif médical ne doit être saisi. Les photos montrent le mur vide, sans élève.
- Un QR code de mission contient le prénom et la classe : ne pas le publier.

Bibliothèques : jsQR (Apache 2.0), générateur de QR codes (MIT et Apache 2.0, voir l'en-tête du fichier), police Barlow (OFL).
