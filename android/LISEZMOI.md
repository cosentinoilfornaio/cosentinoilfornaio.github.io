# Android : installer l'app

## 1. Le plus simple : depuis Chrome (recommandé)

1. Sur le téléphone, ouvrir **Chrome** à l'adresse de l'app
   (ex. `https://cosentinoilfornaio.github.io`).
2. Menu ⋮ → **Installa app** (ou « Aggiungi a schermata Home »).
3. L'app a son icône, s'ouvre en plein écran et reçoit les notifications.
   Chrome crée une vraie application Android (WebAPK) : pas de fichier à télécharger,
   et elle se met à jour toute seule.

## 2. Un fichier APK à télécharger (facultatif)

Pour distribuer un fichier `.apk` (par ex. depuis la page GitHub du projet) :

1. Mettre d'abord l'app en ligne (README, étape « GitHub Pages »).
2. Aller sur **https://www.pwabuilder.com**, coller l'adresse de l'app → *Start*.
3. *Package for stores* → **Android** → *Generate package* (garder « Signing key : New »).
4. Télécharger le .zip. Il contient :
   - le fichier **.apk** à installer sur les téléphones ;
   - le fichier **.aab** (seulement pour le Google Play Store, facultatif) ;
   - **assetlinks.json** ;
   - la **clé de signature** (`signing.keystore` + `signing-key-info.txt`) :
     à garder précieusement et en privé (jamais sur GitHub) — elle sert pour
     chaque mise à jour de l'APK.
5. Copier `assetlinks.json` dans le dépôt GitHub sous `.well-known/assetlinks.json`
   (exemple : `android/assetlinks.exemple.json`). Sans lui, l'APK fonctionne mais
   affiche la barre d'adresse en haut.
6. Publier l'APK : sur GitHub, *Releases* → *Draft a new release* → glisser
   le fichier .apk → *Publish*. Le lien de téléchargement se partage à l'équipe.
7. Sur le téléphone : ouvrir le lien, télécharger, autoriser « installer des
   applications inconnues » pour Chrome quand Android le demande.

L'APK affiche la même app que le site : chaque mise à jour du code sur GitHub
arrive aussi dans l'APK, sans le refaire.
