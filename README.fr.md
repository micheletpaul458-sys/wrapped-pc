# Wrapped PC 2026

[English](README.md) · **Français**

Ton année 2026 sur ton ordinateur, racontée en une trentaine de cartes animées. Tout est lu et calculé sur place. Rien n'est envoyé nulle part.

**[Télécharger pour Windows ou Mac](https://github.com/micheletpaul458-sys/wrapped-pc/releases/latest)** · gratuit, sans compte, rien à installer avant

![Nombre de fichiers](assets/screenshots/files-fr.jpg)

## Ce que tu verras

Environ quatre minutes, en quatre chapitres que tu peux passer :

- **Ton rythme** : mois, jour et heure favoris, journée record, plus longue série, plus longue pause, l'année en 365 cases, ta nuit la plus tardive.
- **Tes fichiers** : types, poids total, plus gros fichier, captures d'écran, noms du genre « final v2 (3) », plus vieux fichier encore utilisé, dossier star.
- **Ton web** : sites les plus visités, nombre de sites, site du matin et de la nuit, coup de cœur éphémère.
- **Le final** : duel des semestres, trophées, et ton profil parmi sept animaux.

Trois devinettes sont glissées en route. À la fin, un résumé s'enregistre en image de 1080 × 1920.

| | |
|---|---|
| ![Journée record](assets/screenshots/record-fr.jpg) | ![L'année jour par jour](assets/screenshots/year-fr.jpg) |
| ![Heure favorite](assets/screenshots/hour-fr.jpg) | ![Noms de fichiers](assets/screenshots/names-fr.jpg) |
| ![Trophées](assets/screenshots/trophies-fr.jpg) | ![Profil Hibou](assets/screenshots/profile-fr.jpg) |

<img src="assets/screenshots/export-fr.png" alt="Image résumé exportée" width="270">
<img src="assets/screenshots/card-fr.png" alt="Image d’une seule carte" width="270">

*Ces captures montrent la démo intégrée : les données sont fictives.*

## Confidentialité

- **Tout reste sur ton ordinateur.** Tes données sont traitées localement.
- **Rien n'est envoyé.** Pas de compte, pas de transfert, pas de suivi d'usage.
- **Le code fait foi.** Toute modification contraire à ces règles doit être refusée.

## Installer

Prends le fichier qui correspond à ton ordinateur dans la [dernière version](https://github.com/micheletpaul458-sys/wrapped-pc/releases/latest). Pas besoin d'installer Python ni quoi que ce soit d'autre.

**Windows 10 ou 11** : télécharge `Wrapped-PC-2026-windows.exe` et double-clique dessus. Windows peut afficher un écran bleu « Windows a protégé votre ordinateur », car le programme n'est pas signé avec un certificat payant. Choisis **Informations complémentaires**, puis **Exécuter quand même**.

**Mac** : télécharge la version *apple-silicon* (M1 et suivants) ou *intel*, décompresse-la et double-clique dessus. Au premier lancement, macOS la bloque pour la même raison. Ouvre **Réglages Système → Confidentialité et sécurité** et choisis **Ouvrir quand même**. macOS demande ensuite l'accès à chaque dossier ; si tu en refuses un, il est simplement laissé de côté.

## Utiliser

1. Choisis les dossiers et navigateurs à lire, ou clique sur **Essayer la démo**.
2. Regarde les cartes. Elles défilent toutes seules ; utilise les flèches à l'écran ou du clavier, ou un clic, et la barre d'espace pour la pause.
3. Enregistre le résumé de fin, ou n'importe quelle carte avec **Partager**, en image si tu veux.

Sept langues : français, anglais, espagnol, portugais du Brésil, allemand, italien et néerlandais. Le programme suit la langue de ton système, ou passe en anglais si elle n'est pas dans la liste. Le menu en haut à droite permet d'en changer à tout moment.

La musique et les sons suivent les animations, et le bouton à côté du menu les coupe. Le bouton **Partager** transforme la carte affichée en image verticale (1080 × 1920) à enregistrer ou à copier. Les noms de fichiers, de dossiers et de sites restent cachés, sauf si tu coches la case.

## Ce qui est lu, et ce qui ne l'est pas

| | |
|---|---|
| **Fichiers** | Les noms, les types, les tailles et les dates. Jamais le contenu. Les fichiers cachés, les raccourcis système et les dossiers d'applications sont ignorés. |
| **Historique** | Les sites visités et les dates dans Chrome, Edge et Firefox, lus sur une copie temporaire supprimée aussitôt. |
| **Jamais** | Les mots de passe, les cookies, le contenu des fichiers. Le programme refuse d'ouvrir les fichiers qui les contiennent. |
| **Internet** | Le programme n'établit aucune connexion. Sa fenêtre ne peut parler qu'au programme lui-même, sur ton ordinateur. Les polices sont incluses. |
| **Modifications** | Aucune. Le seul fichier créé est l'image que tu choisis d'enregistrer. |
| **L'image** | Aucun nom de fichier, de dossier ni de site, sauf si tu coches la case à côté de l'image. |

## Bon à savoir

- **L'historique des navigateurs ne couvre pas toute l'année.** Chrome et Edge gardent en général environ 90 jours. Le chapitre web affiche la période réellement disponible pour chaque navigateur.
- **Un fichier compte une seule fois, au jour de sa dernière modification** (ou de sa création, s'il n'a pas été modifié en 2026). Copier, décompresser ou synchroniser beaucoup de fichiers d'un coup peut donc gonfler un mois ou une heure.
- **Une donnée manquante n'est pas inventée.** S'il y a trop peu de données, ou une égalité, la carte n'apparaît pas.
- Si l'historique d'un navigateur est illisible, ferme ce navigateur et recommence.

### Profils

La première règle remplie l'emporte, à partir de 30 fichiers (ou de 30 pages vues si aucun dossier n'a été lu).

| Profil | Règle |
|---|---|
| Hibou | 35 % ou plus de l'activité entre 21 h et 5 h |
| Alouette | 30 % ou plus entre 5 h et 9 h |
| Guépard | 35 % ou plus en un seul mois (fichiers seulement) |
| Chat | 40 % ou plus le samedi et le dimanche |
| Paon | 50 % d'images ou plus (fichiers seulement) |
| Fourmi | 50 % de documents ou plus (fichiers seulement) |
| Caméléon | aucune des règles précédentes |

## Contribuer

Voir [CONTRIBUTING.md](CONTRIBUTING.md) (en anglais). Pour signaler un problème
de sécurité ou de confidentialité, lire d'abord [SECURITY.md](SECURITY.md). Pour
développer, commencer par [docs/DEVELOPMENT.md](docs/DEVELOPMENT.md).

## Licence

[MIT](LICENSE). La police Anybody est sous [licence SIL Open Font](src/wrappedpc/web/fonts/OFL-Anybody.txt).
