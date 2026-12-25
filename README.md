# EPS Autrement

Des missions pour les élèves dispensés de pratique. L'élève **crée** quelque chose d'utile, la classe l'**essaie**, il l'**améliore**, puis il le **présente**.

18 missions : escalade, acrosport, badminton, pickleball, ultimate, et une rubrique **Jeune reporter** valable pour tous les sports (article, interview, flash info).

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

## Ajouter ou modifier une mission

Tout est dans `missions.js`. Copier un bloc et lui donner un nouvel `id`. Ne pas réutiliser un ancien `id` : des travaux enregistrés s'en servent. Après une modification, augmenter le numéro de `CACHE` dans `sw.js`.

## Jeune reporter

Les repères viennent du guide « Devenir reporter » (UNSS, partenaire MAIF) et de la fiche « Jeune reporter » du dossier Jeunes officiels de l'UNSS. La rubrique ne délivre aucune certification UNSS. Chaque personne citée donne son accord et relit ses paroles. Aucune photo d'élève n'est demandée. Hors de la classe, demander les autorisations habituelles avant de publier.

## Données

- Prénoms et travaux restent dans l'iPad ou dans le carnet. Rien n'est envoyé à un serveur.
- Aucun motif médical ne doit être saisi. Les photos montrent le mur vide, sans élève.
- Un QR code de mission contient le prénom et la classe : ne pas le publier.

Bibliothèques : jsQR (Apache 2.0), générateur de QR codes (MIT et Apache 2.0, voir l'en-tête du fichier), police Barlow (OFL).
