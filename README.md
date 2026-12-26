# Menù del giorno · Cosentino il Fornaio

Application (iPhone, Android, ordinateur) pour publier le menu du jour des forni Cosentino :

1. l'**opérateur** compose le menu (pranzo / cena) de son forno — les plats se proposent
   tout seuls depuis l'historique (« lasa… » → *Lasagna alla bolognese*), prix et photo facultatifs ;
2. le **responsable** reçoit une notification, relit, corrige si besoin, **approuve** ou refuse avec un motif ;
3. à l'approbation, l'app dessine la **story Instagram / Facebook** (1080 × 1920, couleurs et
   polices du site officiel) : bouton **Condividi** → Instagram → Story. Étape 2 : publication automatique.

Le site officiel (cosentinoilfornaio.it) reste tel quel : l'app est à part.

Tout est noté dans un **registre des activités** (audit trail) que personne ne peut modifier.
L'**administrateur** gère les comptes (mot de passe provisoire, puis mot de passe personnel
ou empreinte / Face ID) et les **groupes** avec leurs droits.

---

## État de l'installation (26 décembre 2026)

| | |
|---|---|
| App en ligne | **https://cosentinoilfornaio.github.io** (organisation GitHub `cosentinoilfornaio`) |
| Base Supabase | projet `menu-del-giorno` (`zdgtuknvvqeiuqozjsea`, Francfort, plan gratuit), organisation « Cosentino il Fornaio » |
| Fait | base installée, historique Excel importé (193 menus, 955 plats), 3 fonctions déployées, clés des notifications créées, app reliée |
| Administrateur | l'email principal du compte GitHub d'Alex (modifiable : voir §4) |
| **À faire** | étapes 1.4 à 1.7 ci-dessous : créer le compte administrateur et 3 réglages de connexion (5 minutes) |

---

## Sommaire

1. [Ce que contient le dossier](#1-ce-que-contient-le-dossier)
2. [Mise en route](#2-mise-en-route-une-seule-fois-1-heure-environ) — Supabase, fonctions, GitHub Pages, téléphones
3. [Utilisation au quotidien](#3-utilisation-au-quotidien)
4. [Utilisateurs, groupes et droits](#4-utilisateurs-groupes-et-droits)
5. [Registre des activités (audit trail) et sécurité](#5-registre-des-activités-audit-trail-et-sécurité)
6. [Sauvegardes](#6-sauvegardes)
7. [Étape 2 : publication automatique sur Instagram et Facebook](#7-étape-2--publication-automatique-sur-instagram-et-facebook)
8. [Modifier l'app](#8-modifier-lapp)
9. [Limites à connaître](#9-limites-à-connaître)

---

## 1. Ce que contient le dossier

| Fichier / dossier | Rôle |
|---|---|
| `index.html`, `css/`, `js/`, `fonts/`, `img/`, `manifest.webmanifest`, `sw.js` | L'application (publiée par GitHub Pages) |
| `js/config.js` | **Le seul fichier à remplir** : adresse et clé publique (*publishable*) du projet Supabase — déjà fait |
| `js/aide.js` | L'aide en italien : les 16 chapitres de la *Guida all'uso* et l'aide du bouton **?** de chaque écran |
| `supabase/setup.sql` | La base : tables, droits (RLS), workflow des menus, registre, stockage des images |
| `supabase/storico-excel.sql` | L'historique du fichier Excel du cousin : 193 menus, 955 plats (voir plus bas) |
| `supabase/functions/` | 3 fonctions serveur : `gestione-utenti` (comptes), `notifiche` (notifications), `pubblica-storia` (étape 2) |
| `supabase/config.toml` | Réglages des fonctions |
| `.github/workflows/funzioni.yml` | Déploie les fonctions automatiquement depuis GitHub |
| `sauvegarde-privee/` | Sauvegarde automatique, **à mettre dans un autre dépôt, privé** (voir §6) |
| `android/` | Installer l'app sur Android, et fabriquer un fichier APK |
| `outils/importer_excel.py` | Refait `storico-excel.sql` à partir du fichier Excel |
| `outils/liste-cache.py` | Met à jour la liste des fichiers gardés hors ligne (`sw.js`) |

**L'historique Excel** (`Menù_Giornaliero.xlsx`, janvier → août 2024) a été nettoyé à l'import, sans toucher au fichier d'origine :
874 cases recopiées retirées (le même plat répété dans toutes les cases d'une catégorie),
20 saisies en double écartées (on garde la plus complète), espaces en trop retirés, et
**11 menus de Via delle Sirene (pranzo, 19 → 30 août 2024) où « terra » et « mare » étaient inversés**
(les plats de mer dans les colonnes « t ») remis dans le bon sens. Les variantes d'orthographe
(*melenzane* / *melanzane*) ne sont pas fusionnées d'office : l'app les propose
(Ricettario › Possibili doppioni).

---

## 2. Mise en route (une seule fois, 1 heure environ)

Il faut : un compte **Supabase** (gratuit, la base de données) et un compte **GitHub**
(gratuit, l'hébergement de l'app). Créez-les de préférence avec une adresse de l'entreprise.

### Étape 1 — Le projet Supabase

1. [supabase.com](https://supabase.com) → **New project** → nom `menu-del-giorno`, région
   **Central EU (Frankfurt)**, choisissez un mot de passe de base de données (notez-le).
2. **SQL Editor** → *New query* → ouvrez `supabase/setup.sql`, copiez tout, collez.
   ⚠️ Vers la fin du fichier (section « Le premier administrateur »), **remplacez
   `admin@cosentinoilfornaio.it` par votre email**. → **Run**.
3. L'historique : *New query* → collez tout `supabase/storico-excel.sql` → **Run**.
   Ou, plus simple, plus tard dans l'app : *Altro › Impostazioni › Importa lo storico*.
4. **Authentication → Users → Add user → Create new user** : le même email qu'à l'étape 2,
   un mot de passe, cochez *Auto Confirm User*. C'est le compte administrateur.
5. **Authentication → Sign In / Providers** : désactivez **Allow new users to sign up**
   (les comptes sont créés seulement par l'administrateur, depuis l'app).
6. **Authentication → URL Configuration** : *Site URL* = l'adresse de l'app (étape 5,
   ex. `https://cosentinoilfornaio.github.io`), et la même dans *Redirect URLs*.
7. **Authentication → Passkeys** (empreinte / Face ID) : activez, avec
   *Relying Party ID* = `cosentinoilfornaio.github.io` et *Origin* =
   `https://cosentinoilfornaio.github.io` (votre adresse, sans `/` à la fin).
8. **Database → Extensions** : vérifiez que **pg_net** est activée (sert aux notifications).
9. **Authentication → Sign In / Providers → Email** : *Minimum password length* = **12** et
   *Password requirements* = **Lowercase, uppercase letters and digits**. L'app applique la même
   règle et l'explique en italien ; un mot de passe plus ancien qui ne la respecte pas doit être
   changé à la connexion suivante.

### Étape 2 — Les clés dans `js/config.js`

**Project Settings → API Keys** :
- `supabaseUrl` : l'adresse du projet, `https://<ID>.supabase.co` ;
- `supabaseCle` : la clé **publishable** (`sb_publishable_…`).

⚠️ Jamais la clé *secret* (`sb_secret_…`) ni *service_role* dans ce fichier : il est public.
Les fonctions serveur reçoivent leur clé secrète directement de Supabase.

### Étape 3 — Les fonctions serveur

**Déployer les 3 fonctions** — au choix :
- **depuis GitHub (recommandé)** : dans le dépôt (étape 5), *Settings → Secrets and variables →
  Actions* → ajoutez `SUPABASE_ACCESS_TOKEN` (supabase.com → *Account → Access Tokens*) et
  `SUPABASE_PROJECT_REF` (l'`<ID>` du projet). Puis onglet **Actions → Fonctions Supabase →
  Run workflow**. Ensuite, chaque modification de `supabase/functions/` se redéploie seule.
- **depuis un ordinateur** : `npx supabase login` puis
  `npx supabase functions deploy --project-ref <ID>` dans le dossier.

`supabase/config.toml` règle déjà la vérification des jetons : *gestione-utenti* exige la
session de la personne connectée ; *notifiche* et *pubblica-storia* sont appelées par la base
avec un secret (jeton non vérifié par Supabase, secret vérifié par la fonction).
Si vous créez les fonctions à la main dans le tableau de bord, désactivez
*Enforce JWT verification* pour ces deux-là seulement.

### Étape 4 — Les notifications

Rien à recopier : le secret entre la base et les fonctions est tiré au hasard par `setup.sql`,
et les clés des notifications sont fabriquées par la fonction *notifiche* elle-même (la clé
privée ne quitte jamais Supabase). Dans **SQL Editor** :

```sql
-- 1. L'adresse des fonctions (remplacez <ID>)
update public.config_privee set valeur = 'https://<ID>.supabase.co/functions/v1' where cle = 'url_fonctions';

-- 2. Les clés des notifications, créées une fois par la fonction « notifiche »
select net.http_post(
  url     := (select valeur from public.config_privee where cle = 'url_fonctions') || '/notifiche',
  body    := '{"evenement": "initialiser"}'::jsonb,
  headers := jsonb_build_object('Content-Type', 'application/json',
               'x-secret', (select valeur from public.config_privee where cle = 'secret_notifications')));
```

Après quelques secondes, *Altro › Impostazioni* affiche « Notifiche : configurate ».

### Étape 5 — Mettre l'app en ligne (GitHub Pages)

1. GitHub → **+ → New organization** → *Free* → nom **`cosentinoilfornaio`**
   (l'app sera à `https://cosentinoilfornaio.github.io`).
2. Dans l'organisation : **New repository** → nom exact **`cosentinoilfornaio.github.io`** →
   **Public** (obligatoire pour GitHub Pages gratuit) → *Create*.
3. Envoyez tout le dossier (sauf `sauvegarde-privee/`, qui va dans un dépôt privé) :
   *Add file → Upload files*, ou `git push`.
4. **Settings → Pages** : *Source* = *Deploy from a branch*, *Branch* = `main`, dossier `/ (root)` → *Save*.
   Après 1 à 2 minutes, l'app est en ligne.

> Pourquoi une organisation et ce nom de dépôt ? L'app est alors à la **racine** de l'adresse,
> ce qu'exigent l'empreinte / Face ID (passkeys) et l'APK Android. Le nom de l'organisation
> peut être un autre ; adaptez alors les adresses des étapes 1.6 et 1.7.

Le dépôt est public : on y voit le code, jamais les données (elles sont dans Supabase,
protégées par les règles de la base) ni les clés secrètes (elles n'y sont pas).

### Étape 6 — Installer sur les téléphones

**iPhone et iPad** (iOS 16.4 ou plus récent) :
1. Ouvrir l'adresse de l'app dans **Safari**.
2. iOS 26 : **•••** à côté de la barre d'adresse → **Condividi** → **Aggiungi alla schermata Home**,
   laisser **Apri come app web** activé → **Aggiungi**. (iOS plus ancien : bouton **Condividi**,
   le carré avec la flèche, en bas ; en haut à droite sur iPad.)
3. Ouvrir l'app **depuis l'icône** (indispensable pour les notifications), se connecter,
   puis *Profilo* → **Attiva le notifiche** et **Impronta o Face ID**.

**Android** : ouvrir l'adresse dans **Chrome** → menu ⋮ → **Installa e crea scorciatoia** → **Installa**
(sur un Chrome plus ancien : **Installa app** ou **Aggiungi a schermata Home**). C'est tout.
Pour distribuer un fichier **APK** à télécharger : voir `android/LISEZMOI.md` (5 minutes avec PWABuilder).

Pour l'équipe, le même mode d'emploi existe en italien : dans l'app (bouton **?** de l'écran de
connexion, et chapitre *Installare l'app* de la guide) et dans le document Claude
« Installare l'app «Menù del giorno» su telefono e tablet », à imprimer ou envoyer.

### Étape 7 — Premier accès

1. L'administrateur se connecte avec l'email et le mot de passe de l'étape 1.4.
2. *Altro › Gruppi* : vérifier les droits des groupes (voir §4), en créer d'autres si besoin.
3. *Altro › Utenti › Nuovo utente* : nom, email, groupe, forni. L'app affiche un
   **mot de passe provisoire** (ex. `Faro-4821-Grano`) à communiquer à la personne.
4. À sa première connexion, la personne choisit son mot de passe, puis l'app lui propose
   l'empreinte / Face ID et les notifications.
5. *Altro › Impostazioni* : vérifier les forni (adresses affichées sur la story), le compte
   Instagram et la page Facebook (écrits en bas de la story), la phrase finale, et charger le
   **logo** si vous voulez le voir en haut de la story.

---

## 3. Utilisation au quotidien

**Opérateur** — *Oggi* → son forno → *Pranzo* ou *Cena* → **Componi** :
- taper le début d'un plat : les plats déjà servis se proposent (les plus fréquents d'abord) ;
- **Riprendi l'ultimo menù** recopie le dernier menu approuvé de ce forno pour ce service ;
- les boutons « + plat » proposent les plats les plus servis de chaque catégorie ;
- prix et photo facultatifs, note pour le responsable ;
- **Invia al responsabile** : le responsable reçoit une notification.

**Responsable** — l'onglet **Da approvare** affiche le nombre de menus en attente
(aussi sur l'icône de l'app). Il voit la story telle qu'elle sera publiée, puis :
**Approva e crea la storia**, **Correggi** (il modifie lui-même) ou **Rifiuta** avec un motif
(l'opérateur est prévenu et corrige). Il peut aussi composer et approuver directement.

**Partager la story** — sur un menu approuvé : **Condividi su Instagram o Facebook** ouvre le
menu de partage du téléphone → Instagram → *Storia* (ou Facebook → *Storia*). Sur ordinateur :
**Scarica l'immagine**. Chaque partage et téléchargement est noté.

**Storico** — tous les menus (y compris l'historique Excel), recherche par plat, forno,
service, statut ; **export Excel au même format que le fichier d'origine**.
**Ricettario** — les plats : nom, catégorie, prix, photo, fusion des doublons.

**Aide intégrée (en italien)** — sur chaque écran, le bouton **?** en haut à droite explique
ce qu'on peut y faire et renvoie aux bons chapitres. La **Guida all'uso** (*Altro* ou *Profilo*,
adresse `#guida`) compte 16 chapitres avec une recherche : premiers pas, accès, installation,
Oggi, composer, approuver, story, storico, ricettario, notifications, profil, utilisateurs,
groupes, réglages, registre, problèmes fréquents. Chacun ne voit que les chapitres de ses droits
(une opératrice n'a pas « Utenti » ni « Impostazioni »). Avant la connexion, le **?** et le lien
*Prima volta? Come installare l'app* ouvrent l'aide pour accéder et installer l'app.

**L'app est entièrement en italien** (écrans, messages, notifications, story, erreurs de la base
et des fonctions). Seuls ce README, les commentaires du code et la sauvegarde privée sont en français.

---

## 4. Utilisateurs, groupes et droits

Chaque personne a **un compte** (email + mot de passe personnel, et si elle veut
l'empreinte / Face ID sur ses téléphones), **un groupe**, et **des forni** (aucun = tous).

| Droit | Opera­tore | Responsabile | Amministratore |
|---|:-:|:-:|:-:|
| Comporre i menù (`menu.composer`) | ✓ | ✓ | ✓ |
| Condividere le storie (`menu.partager`) | ✓ | ✓ | ✓ |
| Approvare i menù (`menu.approuver`) | | ✓ | ✓ |
| Gestire il ricettario (`plats.gerer`) | | ✓ | ✓ |
| Leggere il registro (`journal.lire`) | | ✓ | ✓ |
| Esportare in Excel (`donnees.exporter`) | | ✓ | ✓ |
| Gestire utenti e gruppi (`utilisateurs.gerer`) | | | ✓ |
| Gestire le impostazioni (`parametres.gerer`) | | | ✓ |

L'administrateur peut modifier ces groupes (sauf retirer à *Amministratore* la gestion des
utilisateurs et des réglages) et en créer d'autres (ex. « Cuochi »). Dans *Utenti*, pour chaque
personne : changer de groupe ou de forni, **Nuova password provvisoria** (mot de passe oublié),
**Togli le impronte** (téléphone perdu), **désactiver** le compte (il ne peut plus entrer ;
son historique reste). Il reste toujours au moins un administrateur actif.

*Password dimenticata?* sur l'écran d'accès envoie un email seulement si un serveur d'emails
est configuré dans Supabase (*Authentication → Emails → SMTP*) : sans lui, Supabase n'envoie
qu'aux membres du projet. Le plus simple : l'administrateur donne un nouveau mot de passe provisoire.

---

## 5. Registre des activités (audit trail) et sécurité

*Altro › Registro delle attività* : **chaque action**, avec qui, quand, le groupe, et
les valeurs **avant → après** champ par champ :
création / modification / suppression des menus, des plats d'un menu (ajoutés / retirés),
du ricettario, des utilisateurs, des groupes, des forni et des réglages ;
envois, approbations, refus, corrections ; connexions et déconnexions (mot de passe ou empreinte) ;
changements de mot de passe, empreintes ajoutées / retirées, comptes créés / bloqués ;
images envoyées, partages et téléchargements de stories ; exports, import Excel, sauvegardes.
Filtres par période, personne, type ; export Excel.

Le registre est écrit **par la base elle-même** (triggers), pas par l'app : impossible de
l'éviter, de le modifier ou de l'effacer, même pour l'administrateur.

Sécurité :
- chaque règle d'accès est vérifiée **par la base** (Row Level Security), pas seulement
  affichée par l'app : un opérateur ne peut lire ni écrire que ce que ses droits permettent,
  dans ses forni ; les menus ne changent d'étape que par les fonctions prévues ;
- les comptes ne peuvent être créés que pour un email inscrit par l'administrateur ;
- la clé secrète Supabase, la clé privée des notifications et (étape 2) le jeton Meta ne
  sont **que** sur le serveur Supabase (table `config_privee`, illisible depuis l'app) ;
- l'app interdit tout script ou style venant d'ailleurs (politique de sécurité du contenu) ;
- mots de passe : au moins 12 caractères avec majuscules, minuscules et chiffres, vérifiés par
  l'app et par Supabase ; un mot de passe d'avant cette règle doit être changé à la connexion ;
  l'empreinte / Face ID (passkeys) évite de taper le mot de passe au quotidien ;
- inscriptions libres fermées dans Supabase : les comptes naissent uniquement depuis l'app ;
- dépôt GitHub : la branche `main` ne peut être ni supprimée ni réécrite de force (règle
  « Protezione main ») ; GitHub Pages impose le HTTPS.

Ce qui reste volontairement ouvert, et pourquoi :
- les images (bucket `immagini`) sont publiques par leur adresse : ce sont des stories faites pour
  Instagram ; les noms de fichiers sont impossibles à deviner et la liste des fichiers est fermée ;
- le conseiller de sécurité de Supabase signale que les fonctions de l'app (`approuver_menu`,
  `enregistrer_menu`…) sont appelables par les comptes connectés : c'est leur rôle, et chacune
  vérifie elle-même les droits de la personne ;
- la protection contre les mots de passe divulgués (HaveIBeenPwned) n'existe que sur le plan
  payant (Pro) de Supabase ; la double authentification des comptes de l'app demanderait un
  développement en plus (l'empreinte / Face ID joue déjà ce rôle au quotidien).

Les comptes qui contrôlent tout sont **votre compte supabase.com** et **votre compte GitHub** :
mot de passe solide et double authentification sur les deux.

---

## 6. Sauvegardes

**Solution retenue : Google Drive.** Un petit script Google (Apps Script), installé dans le
compte Gmail de la boulangerie, dépose chaque nuit dans le Drive une feuille Google Sheets
lisible (un onglet par table) et un fichier de restauration SQL, et garde 30 nuits. Il empêche
aussi la mise en pause du projet gratuit. Installation et restauration :
`sauvegarde-privee/drive/LISEZMOI-drive.md` (le script : `sauvegarde-privee/drive/Codice.gs`,
à ne pas publier dans le dépôt public, même s'il ne contient aucune clé).

Autre possibilité, pour qui préfère GitHub : `sauvegarde-privee/` dans un **dépôt GitHub privé
séparé** (SQL + Excel chaque nuit, voir `sauvegarde-privee/LISEZMOI.md`).

La date du dernier backup s'affiche dans *Altro › Impostazioni*. Supabase garde aussi ses
propres sauvegardes quotidiennes sur le plan payant.

---

## 7. Étape 2 : publication automatique sur Instagram et Facebook

Au lancement, on publie avec **Condividi** (un geste, depuis le téléphone). Quand les comptes
sont prêts, l'approbation peut publier la story toute seule. Il faut :

1. un compte Instagram **professionnel** (*Azienda* / *Creator*) relié à la **Page Facebook** ;
2. une app sur [developers.facebook.com](https://developers.facebook.com) (type *Business*),
   avec les autorisations `instagram_business_basic`, `instagram_business_content_publish`
   (Instagram) et `pages_manage_posts`, `pages_read_engagement` (Facebook), validées par Meta ;
3. un **jeton d'accès de la Page** de longue durée ;
4. dans **SQL Editor** : `update public.config_privee set valeur = '…' where cle = 'meta_jeton';`
   et de même pour `meta_page_id` et `meta_ig_id` (ou, au choix, les secrets `META_JETON`,
   `META_PAGE_ID`, `META_IG_ID` dans Supabase → Edge Functions → Secrets) ;
5. dans l'app : *Altro › Impostazioni* → **Pubblica automaticamente all'approvazione**.

Le résultat de chaque publication (ou l'erreur de Meta) s'affiche sur la fiche du menu et
dans le registre. Le bouton *Condividi* reste disponible. ⚠️ Cette partie n'a pas pu être essayée
avec de vrais comptes Meta : à tester au moment de l'activer. Limites de Meta : pas d'autocollant
(lien, sondage) par l'API, 50 publications par 24 h sur Instagram.

---

## 8. Modifier l'app

- Le code est commenté en français ; chaque écran est un fichier `js/ecran-*.js`,
  les couleurs et polices sont au début de `css/app.css`.
- Les textes de l'app sont en italien, dans les fichiers `js/`. L'aide est dans `js/aide.js` :
  si vous renommez un bouton, mettez aussi à jour le chapitre qui en parle.
- **Après une modification** : augmentez `VERSION` en haut de `sw.js` (sinon les téléphones
  gardent l'ancienne version), et si vous ajoutez/supprimez un fichier, lancez
  `python3 outils/liste-cache.py`.
- Refaire l'historique depuis un fichier Excel mis à jour :
  `python3 outils/importer_excel.py Menù_Giornaliero.xlsx supabase/storico-excel.sql`
  (relancer le script SQL n'ajoute rien qui existe déjà).
- **Police des titres** : le site officiel utilise *Glitten*, gratuite seulement pour un usage
  personnel ; l'app utilise *Gloock* (libre, très proche). Avec une licence Glitten :
  `fonts/LISEZMOI.txt`.

Vérifications faites avant livraison : ~100 tests de sécurité de la base (droits, RLS,
workflow, registre inaltérable) et un parcours complet automatisé sur téléphone simulé
(96 contrôles : aide de chaque écran et guide selon les droits, import de l'historique depuis l'app, création de groupe et de comptes, mot de passe provisoire puis personnel,
composition avec l'historique, notification chiffrée au responsable, refus, correction,
approbation, story, téléchargement, registre, exports, empreintes retirées, compte bloqué,
dernier administrateur protégé), sans erreur.

---

## 9. Limites à connaître

- **iPhone** : notifications seulement si l'app est ajoutée à l'écran d'accueil (iOS 16.4+).
- **Empreinte / Face ID** : fonction *Passkeys* de Supabase, encore en version bêta ; le mot
  de passe reste toujours possible.
- **Partage** : le bouton *Condividi* demande un téléphone (ou un navigateur qui sait partager
  des fichiers) ; ailleurs, *Scarica l'immagine*.
- **Hors ligne** : l'app s'ouvre sans réseau, mais composer et approuver demandent une connexion.
- Plan gratuit Supabase : un projet inactif 7 jours est mis en pause (un usage quotidien suffit
  à l'éviter) ; 1 Go d'images inclus.
