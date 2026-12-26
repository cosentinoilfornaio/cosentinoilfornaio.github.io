/* =====================================================================
   MENÙ DEL GIORNO — démarrage, connexion et navigation (app.js)
   ---------------------------------------------------------------------
   Sommaire
     1. Les écrans et le droit qu'il faut pour les voir
     2. Démarrage : Supabase, session déjà ouverte ?
     3. Connexion : mot de passe, empreinte / Face ID, mot de passe oublié
     4. Ouverture de session : compte, droits, forni, équipe
     5. Premier accès : mot de passe personnel, puis accès rapide
     6. Onglets et navigation (#oggi, #approva, #menu/…)
     7. Temps réel et compteur des menus à approuver
     8. Déconnexion
   Chaque écran est un module js/ecran-*.js qui exporte afficher(zone, paramètres).
   ===================================================================== */

import { etat, peut, aAltro, nomGroupe } from "./etat.js";
import {
  html, dessiner, avviso, messageErreur, signalerErreur, journaliser, initiales,
  fermerFenetre, confirmer, appInstallee, verifierMdp, REGLE_MDP,
} from "./outils.js";
import { icone } from "./icones.js";
import { proposerAccesRapide } from "./ecran-profilo.js";
import { ouvrirAide, ouvrirAideAccesso } from "./aide.js";
import * as ecranOggi from "./ecran-oggi.js";
import * as ecranApprova from "./ecran-approva.js";
import * as ecranStorico from "./ecran-storico.js";
import * as ecranRicettario from "./ecran-ricettario.js";
import * as ecranAltro from "./ecran-altro.js";
import * as ecranMenu from "./ecran-menu.js";
import * as ecranComponi from "./ecran-componi.js";
import * as ecranUtenti from "./ecran-utenti.js";
import * as ecranGruppi from "./ecran-gruppi.js";
import * as ecranImpostazioni from "./ecran-impostazioni.js";
import * as ecranRegistro from "./ecran-registro.js";
import * as ecranProfilo from "./ecran-profilo.js";
import * as ecranGuida from "./ecran-guida.js";


/* =====================================================================
   1. LES ÉCRANS
   onglet : apparaît dans la barre du bas ; droit : null = tout le monde
   ===================================================================== */

const ECRANS = [
  { id: "oggi",         titre: "Oggi",        icone: "oggi",       onglet: true,  droit: null,                 module: ecranOggi },
  { id: "approva",      titre: "Da approvare", icone: "approva",   onglet: true,  droit: "menu.approuver",     module: ecranApprova },
  { id: "storico",      titre: "Storico",     icone: "storico",    onglet: true,  droit: null,                 module: ecranStorico },
  { id: "ricettario",   titre: "Ricettario",  icone: "ricettario", onglet: true,  droit: null,                 module: ecranRicettario },
  { id: "altro",        titre: "Altro",       icone: "altro",      onglet: true,  droit: "altro",              module: ecranAltro },
  { id: "profilo",      titre: "Profilo",     icone: "utente",     onglet: "sans-altro", droit: null,          module: ecranProfilo },
  { id: "menu",         titre: "Menù",        droit: null,                 module: ecranMenu },
  { id: "componi",      titre: "Componi",     droit: "menu.composer",      module: ecranComponi },
  { id: "utenti",       titre: "Utenti",      droit: "utilisateurs.gerer", module: ecranUtenti },
  { id: "gruppi",       titre: "Gruppi",      droit: "utilisateurs.gerer", module: ecranGruppi },
  { id: "impostazioni", titre: "Impostazioni", droit: "parametres.gerer",  module: ecranImpostazioni },
  { id: "registro",     titre: "Registro",    droit: "journal.lire",       module: ecranRegistro },
  { id: "guida",        titre: "Guida all'uso", droit: null,              module: ecranGuida },
];

/** Écrans rangés sous l'onglet « Altro » (l'onglet reste allumé). */
const SOUS_ALTRO = ["utenti", "gruppi", "impostazioni", "registro"];

function ecranPermis(ecran) {
  if (ecran.droit === "altro") return aAltro();
  return !ecran.droit || peut(ecran.droit);
}

const $ = (id) => document.getElementById(id);
let minuterieTempsReel = null;   // section 7 : un écran à redessiner après un changement
let ecranVisible = "ecran-chargement";   // connexion, mot de passe, message ou app (déclaré avant demarrer())


/* =====================================================================
   2. DÉMARRAGE
   ===================================================================== */

demarrer();

async function demarrer() {
  brancherBoutons();
  if ("serviceWorker" in navigator) {
    navigator.serviceWorker.register("sw.js").catch(() => {});
    // Nouvelle version de l'app installée : on recharge une fois (sauf menu en cours d'écriture)
    const dejaControlee = Boolean(navigator.serviceWorker.controller);
    navigator.serviceWorker.addEventListener("controllerchange", () => {
      if (dejaControlee && !etat.ecran?.module.modifie?.()) location.reload();
    });
    // Une notification touchée : le service worker demande d'ouvrir ce menu
    navigator.serviceWorker.addEventListener("message", (evenement) => {
      if (evenement.data?.type === "naviguer" && etat.moi) location.hash = evenement.data.hash;
    });
  }

  if (!window.CONFIG?.supabasePret || !window.supabase) {
    return montrerMessage("Configurazione mancante",
      "Inserire l'indirizzo e la chiave del progetto Supabase nel file js/config.js (vedi README).");
  }

  etat.sb = window.supabase.createClient(CONFIG.supabaseUrl, CONFIG.supabaseCle, {
    auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, storageKey: "menu-del-giorno" },
  });

  // (pas d'appel à la base directement dans ce rappel : recommandation de Supabase)
  etat.sb.auth.onAuthStateChange((evenement) => {
    if (evenement === "PASSWORD_RECOVERY") setTimeout(() => montrerChoixMdp({ recuperation: true }), 0);
    if (evenement === "SIGNED_OUT" && etat.moi) setTimeout(() => location.replace(location.pathname), 0);
  });

  const { data } = await etat.sb.auth.getSession();
  if (data.session && !location.hash.includes("type=recovery")) return ouvrirSession(data.session.user.email);
  if (!data.session) montrerAccueil();
}

function brancherBoutons() {
  $("form-accesso").addEventListener("submit", seConnecter);
  $("bouton-impronta").addEventListener("click", seConnecterAvecEmpreinte);
  $("mdp-oublie").addEventListener("click", motDePasseOublie);
  $("form-mdp").addEventListener("submit", enregistrerMdp);
  $("message-sortir").addEventListener("click", seDeconnecter);
  $("bouton-profil").addEventListener("click", () => { location.hash = "profilo"; });
  // Aide : le « ? » de l'en-tête (écran affiché) ; avant la connexion, accéder et installer
  $("bouton-aiuto").addEventListener("click", () => ouvrirAide(etat.ecran?.id, etat.ecran?.titre));
  $("aiuto-accesso").addEventListener("click", () => {
    const ouvert = { "ecran-mdp": "accesso", "ecran-message": "problemi" }[ecranVisible] || "accesso";
    ouvrirAideAccesso(ouvert);
  });
  $("aiuto-prima-volta").addEventListener("click", () => ouvrirAideAccesso("installare"));
  window.addEventListener("hashchange", () => etat.moi && naviguer());
  document.addEventListener("menu:deconnexion", seDeconnecter);
  document.addEventListener("menu:rafraichir-compteur", compterAApprouver);

  // Boutons « Annulla / Chiudi » des fenêtres
  $("fenetre").addEventListener("click", (evenement) => {
    if (evenement.target.closest("[data-fermer]")) fermerFenetre();
  });

  // Prévenir avant de quitter la page avec un menu non enregistré
  window.addEventListener("beforeunload", (evenement) => {
    if (etat.ecran?.module.modifie?.()) evenement.preventDefault();
  });
}

/** Affiche un seul des écrans principaux (connexion, mot de passe, message, app). */
function montrerEcran(id) {
  ecranVisible = id;
  for (const section of document.querySelectorAll(".principale > section")) section.hidden = section.id !== id;
  const dansApp = id === "ecran";
  $("entete").hidden = !dansApp;
  $("onglets").hidden = !dansApp;
  $("aiuto-accesso").hidden = !["ecran-accesso", "ecran-mdp", "ecran-message"].includes(id);
}

function montrerMessage(titre, texte, { boutonSortir = false } = {}) {
  $("message-titre").textContent = titre;
  $("message-texte").textContent = texte;
  $("message-sortir").hidden = !boutonSortir;
  montrerEcran("ecran-message");
}

function montrerAccueil() {
  const empreintePossible = Boolean(window.PublicKeyCredential);
  $("bouton-impronta").hidden = !empreintePossible;
  $("separateur-impronta").hidden = !empreintePossible;
  dessiner($("bouton-impronta"), html`${icone("impronta")} Accedi con impronta o Face ID`);
  montrerEcran("ecran-accesso");
}


/* =====================================================================
   3. CONNEXION
   ===================================================================== */

async function seConnecter(evenement) {
  evenement.preventDefault();
  const form = evenement.target;
  const email = form.elements.email.value.trim().toLowerCase();
  const password = form.elements.password.value;
  if (!email || !password) return erreurAccesso("Inserisci email e password.");

  $("bouton-accedi").disabled = true;
  const { data, error } = await etat.sb.auth.signInWithPassword({ email, password });
  $("bouton-accedi").disabled = false;
  if (error) return erreurAccesso(messageErreur(error));
  form.reset();
  // Un mot de passe d'avant les règles actuelles : on en fait choisir un nouveau tout de suite
  etat.mdpFaible = Boolean(verifierMdp(password) || data.weakPassword);
  if (await ouvrirSession(data.user.email)) journaliser("connexion", "Password");
}

async function seConnecterAvecEmpreinte() {
  $("erreur-accesso").hidden = true;
  etat.mdpFaible = false;
  const { data, error } = await etat.sb.auth.signInWithPasskey();
  if (error) {
    return erreurAccesso(/not allowed|cancel|abort/i.test(error.message)
      ? "Accesso annullato."
      : "Accesso con impronta non riuscito: entra con la password, poi attiva l'impronta dal tuo profilo.");
  }
  const email = data?.user?.email || data?.session?.user?.email;
  if (email && await ouvrirSession(email)) journaliser("connexion", "Impronta / Face ID");
}

function erreurAccesso(texte) {
  $("erreur-accesso").textContent = texte;
  $("erreur-accesso").hidden = false;
}

async function motDePasseOublie() {
  const email = $("email").value.trim().toLowerCase();
  if (!email) return erreurAccesso("Scrivi prima la tua email, poi premi «Password dimenticata?».");
  const { error } = await etat.sb.auth.resetPasswordForEmail(email, {
    redirectTo: location.origin + location.pathname,
  });
  if (error) return erreurAccesso(messageErreur(error));
  $("erreur-accesso").hidden = true;
  avviso("Se l'email è registrata riceverai un link. Puoi anche chiedere una nuova password all'amministratore.");
}


/* =====================================================================
   4. OUVERTURE DE SESSION
   Le compte doit avoir une fiche ACTIVE dans « utilisateurs » : sinon la
   base ne donne de toute façon accès à rien (règles RLS).
   ===================================================================== */

async function ouvrirSession(email) {
  montrerEcran("ecran-chargement");
  const sb = etat.sb;
  const [moi, droits, boutiques, groupes, equipe, parametres] = await Promise.all([
    sb.from("utilisateurs").select("*").eq("email", email.toLowerCase()).maybeSingle(),
    sb.rpc("mes_droits"),
    sb.from("boutiques").select("*").order("ordre"),
    sb.from("groupes").select("*").order("nom"),
    sb.from("utilisateurs").select("email, nom, groupe, boutiques, actif"),
    sb.from("parametres").select("cle, valeur"),
  ]);
  const erreur = moi.error || droits.error || boutiques.error;
  if (erreur) {
    montrerMessage("Connessione non riuscita", messageErreur(erreur), { boutonSortir: true });
    return false;
  }
  if (!moi.data || !moi.data.actif) {
    montrerMessage("Account non attivo",
      `L'account ${email} non è autorizzato o è stato disattivato. Chiedi all'amministratore.`, { boutonSortir: true });
    return false;
  }

  etat.moi = moi.data;
  etat.droits = droits.data || [];
  etat.boutiques = boutiques.data || [];
  etat.groupes = groupes.data || [];
  etat.equipe = equipe.data || [];
  etat.parametres = Object.fromEntries((parametres.data || []).map((p) => [p.cle, p.valeur]));

  $("bouton-profil").textContent = initiales(etat.moi.nom);
  $("bouton-profil").title = `${etat.moi.nom} · ${nomGroupe(etat.moi.groupe)}`;

  if (etat.moi.doit_changer_mdp || etat.mdpFaible) {
    montrerChoixMdp({ faible: !etat.moi.doit_changer_mdp });
    return true;
  }
  await entrerDansApp();
  return true;
}

async function entrerDansApp() {
  construireOnglets();
  ecouterLesChangements();
  compterAApprouver();
  await naviguer();
}


/* =====================================================================
   5. PREMIER ACCÈS : CHOISIR SON MOT DE PASSE
   L'administrateur a donné un mot de passe provisoire ; la personne en
   choisit un à elle, puis on lui propose l'empreinte et les notifications.
   ===================================================================== */

function montrerChoixMdp({ recuperation = false, faible = false } = {}) {
  $("texte-mdp").textContent = recuperation
    ? "Scegli una nuova password per il tuo account."
    : faible
      ? `Ciao ${etat.moi?.nom || ""}! La tua password non rispetta più le regole di sicurezza: scegline una nuova (${REGLE_MDP}).`
      : `Ciao ${etat.moi?.nom || ""}! Scegli la tua password personale: sostituisce quella provvisoria.`;
  $("erreur-mdp").hidden = true;
  montrerEcran("ecran-mdp");
  $("mdp-nuovo").focus();
}

async function enregistrerMdp(evenement) {
  evenement.preventDefault();
  const form = evenement.target;
  const nouvelle = form.elements.nuova.value;
  const erreur = $("erreur-mdp");
  let message = "";
  message = verifierMdp(nouvelle);
  if (!message && nouvelle !== form.elements.ripeti.value) message = "Le due password non sono uguali.";
  if (!message) {
    const { error } = await etat.sb.auth.updateUser({ password: nouvelle });
    message = error ? messageErreur(error) : "";
  }
  if (message) {
    erreur.textContent = message;
    erreur.hidden = false;
    return;
  }
  form.reset();
  history.replaceState(null, "", location.pathname);

  if (!etat.moi) {                       // arrivée par le lien « mot de passe oublié »
    const { data } = await etat.sb.auth.getUser();
    await ouvrirSession(data.user.email);
    await journaliser("mot_de_passe", "Nuova password dal link ricevuto per email");
    return;
  }
  const { error } = await etat.sb.rpc("mot_de_passe_change");
  if (error) return signalerErreur(error);
  etat.moi.doit_changer_mdp = false;
  etat.mdpFaible = false;
  avviso("Password salvata ✓");
  await entrerDansApp();
  proposerAccesRapide();
}


/* =====================================================================
   6. ONGLETS ET NAVIGATION
   L'adresse après # dit quel écran afficher : #oggi, #menu/<id>,
   #componi/<id>, #componi/nuovo/SIRENE/2026-12-27/pranzo…
   ===================================================================== */

function ongletsVisibles() {
  return ECRANS.filter((e) => ecranPermis(e) && (e.onglet === true || (e.onglet === "sans-altro" && !aAltro())));
}

function construireOnglets() {
  dessiner($("onglets"), html`${ongletsVisibles().map((e) => html`
    <a class="onglet" href="#${e.id}" data-ecran="${e.id}">
      ${icone(e.icone)}<span>${e.titre}</span>
      ${e.id === "approva" ? html`<span class="compteur" hidden></span>` : ""}
    </a>`)}`);
}

let hashPrecedent = "";

async function naviguer() {
  const [id, ...parametres] = location.hash.slice(1).split("/").map(decodeURIComponent);
  const ecran = ECRANS.find((e) => e.id === id && ecranPermis(e)) || ECRANS[0];

  // Un menu en cours de composition non enregistré ?
  if (etat.ecran?.module.modifie?.() && location.hash !== hashPrecedent) {
    const sortir = await confirmer("Uscire senza salvare?", {
      detail: "Le modifiche al menù non salvate andranno perse.", bouton: "Esci senza salvare", danger: true,
    });
    if (!sortir) {
      history.replaceState(null, "", hashPrecedent || "#oggi");
      return;
    }
    etat.ecran.module.oublier?.();
  }
  hashPrecedent = location.hash;
  clearTimeout(minuterieTempsReel);          // le nouvel écran charge de toute façon des données fraîches
  etat.ecran = ecran;
  etat.parametresEcran = parametres;

  document.title = `${ecran.titre} · Menù del giorno`;
  let ongletActif = ecran.onglet ? ecran.id : (SOUS_ALTRO.includes(ecran.id) ? "altro" : null);
  if (ecran.id === "guida") ongletActif = aAltro() ? "altro" : "profilo";   // la guide est rangée là
  for (const lien of document.querySelectorAll("#onglets a")) {
    if (lien.dataset.ecran === ongletActif) lien.setAttribute("aria-current", "page");
    else lien.removeAttribute("aria-current");
  }

  montrerEcran("ecran");
  window.scrollTo(0, 0);
  await dessinerEcran({ nouvelleZone: true });
}

/**
 * Chaque écran se dessine dans sa propre zone : si l'on change d'écran avant
 * la fin du chargement, l'ancien se dessine dans une zone déjà retirée de la
 * page, sans effacer le nouveau.
 */
async function dessinerEcran({ nouvelleZone = false } = {}) {
  const conteneur = $("ecran");
  let zone = conteneur.firstElementChild;
  if (nouvelleZone || !zone) {
    zone = document.createElement("div");
    zone.className = "zone-ecran";
    conteneur.replaceChildren(zone);
  }
  try {
    await etat.ecran.module.afficher(zone, etat.parametresEcran || []);
  } catch (erreur) {
    if (zone.isConnected) signalerErreur(erreur);
  }
}


/* =====================================================================
   7. TEMPS RÉEL
   Un opérateur envoie un menu → le compteur du responsable augmente
   aussitôt ; l'écran ouvert se met à jour tout seul.
   ===================================================================== */

function ecouterLesChangements() {
  etat.sb.channel("menu-del-giorno")
    .on("postgres_changes", { event: "*", schema: "public", table: "menus" }, () => {
      compterAApprouver();
      // Changements rapprochés regroupés ; on vérifie au moment de redessiner
      // (la personne a pu changer d'écran ou commencer à écrire entre-temps)
      clearTimeout(minuterieTempsReel);
      minuterieTempsReel = setTimeout(() => {
        if (etat.ecran?.module.tables?.includes("menus") && !etat.ecran.module.modifie?.()) dessinerEcran();
      }, 700);
    })
    .subscribe();
}

/** Le nombre de menus en attente (que je peux approuver) : onglet et icône de l'app. */
async function compterAApprouver() {
  if (!peut("menu.approuver")) return;
  const { count, error } = await etat.sb.from("menus")
    .select("id", { count: "exact", head: true }).eq("statut", "en_attente");
  if (error) return;
  const badge = document.querySelector('#onglets [data-ecran="approva"] .compteur');
  if (badge) {
    badge.textContent = count;
    badge.hidden = !count;
  }
  if ("setAppBadge" in navigator && appInstallee()) {
    (count ? navigator.setAppBadge(count) : navigator.clearAppBadge()).catch(() => {});
  }
}


/* =====================================================================
   8. DÉCONNEXION
   ===================================================================== */

async function seDeconnecter() {
  if (etat.moi) await journaliser("deconnexion");
  await etat.sb?.auth.signOut();
  location.replace(location.pathname);   // repart de zéro, sans rien garder en mémoire
}

