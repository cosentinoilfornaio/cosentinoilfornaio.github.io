/* =====================================================================
   OUTILS COMMUNS (outils.js)
   ---------------------------------------------------------------------
     1. Fabriquer du HTML sans risque : html`…`
     2. Messages en bas d'écran et erreurs en italien
     3. Fenêtres : formulaire, confirmation, question
     4. Formats : prix, dates, recherche sans accents
     5. Base de données : vérifier, tout charger, registre
     6. Téléchargement et mémoire du navigateur
   ===================================================================== */

import { etat } from "./etat.js";


/* =====================================================================
   1. FABRIQUER DU HTML SANS RISQUE
   html`<p>${nom}</p>` protège chaque valeur insérée : un nom de plat
   contenant « <script> » s'affiche comme du texte, sans s'exécuter.
   ===================================================================== */

export function echapper(texte) {
  return String(texte ?? "").replace(/[&<>"']/g, (c) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
  })[c]);
}

/** Du HTML déjà protégé (produit par html``). */
class HtmlSur {
  constructor(texte) { this.texte = texte; }
  toString() { return this.texte; }
}

export function html(morceaux, ...valeurs) {
  let resultat = morceaux[0];
  valeurs.forEach((valeur, i) => {
    resultat += versHtml(valeur) + morceaux[i + 1];
  });
  return new HtmlSur(resultat);
}

/** Tableaux mis bout à bout ; false, null et undefined n'affichent rien. */
function versHtml(valeur) {
  if (valeur instanceof HtmlSur) return valeur.texte;
  if (Array.isArray(valeur)) return valeur.map(versHtml).join("");
  if (valeur === null || valeur === undefined || valeur === false) return "";
  return echapper(valeur);
}

/** Remplace le contenu d'un élément par un gabarit html``. */
export function dessiner(element, gabarit) {
  element.innerHTML = String(gabarit);
}


/* =====================================================================
   2. MESSAGES ET ERREURS
   ===================================================================== */

let minuterieAvviso = null;

/** Petit message en bas de l'écran, qui disparaît tout seul. */
export function avviso(texte, { erreur = false } = {}) {
  const zone = document.getElementById("avviso");
  zone.textContent = texte;
  zone.classList.toggle("avviso-errore", erreur);
  zone.classList.add("visibile");
  clearTimeout(minuterieAvviso);
  minuterieAvviso = setTimeout(() => zone.classList.remove("visibile"), erreur ? 6000 : 3000);
}

/** Règle des mots de passe : la même que dans Supabase
 *  (Authentication › Sign In / Providers › Email : longueur minimale et caractères exigés). */
export const LONGUEUR_MDP = 12;
export const REGLE_MDP = "almeno 12 caratteri, con maiuscole, minuscole e numeri";

/** "" si le mot de passe respecte la règle, sinon la phrase à afficher. */
export function verifierMdp(mdp) {
  if (mdp.length < LONGUEUR_MDP) return `La password deve avere almeno ${LONGUEUR_MDP} caratteri.`;
  if (!/[a-z]/.test(mdp) || !/[A-Z]/.test(mdp) || !/[0-9]/.test(mdp)) {
    return "La password deve contenere maiuscole, minuscole e numeri.";
  }
  return "";
}

/** Traduit une erreur technique en phrase compréhensible (en italien). */
export function messageErreur(erreur) {
  if (!erreur) return "";
  const message = erreur.message || String(erreur);
  if (/Failed to fetch|NetworkError|Load failed|network/i.test(message)) {
    return "Connessione assente: controlla internet e riprova.";
  }
  if (/Invalid login credentials/i.test(message)) return "Email o password non corretti.";
  if (/banned|user is banned/i.test(message)) return "Questo account è stato disattivato.";
  if (/JWT expired|PGRST301|refresh token/i.test(message)) return "Sessione scaduta: esci e accedi di nuovo.";
  if (erreur.code === "42501" || /row-level security|permission denied/i.test(message)) {
    return /non permessa|fuori dai tuoi forni|non trovato/i.test(message) ? message : "Operazione non permessa per il tuo profilo.";
  }
  if (erreur.code === "23505") return "Questo elemento esiste già.";
  if (/position_max/.test(message)) return "Troppi piatti in questa sezione.";
  if (erreur.code === "23514" || erreur.code === "22P02" || erreur.code === "23502") {
    return "Un valore non è valido: controlla i campi.";
  }
  if (erreur.code === "same_password" || /different from the old/i.test(message)) {
    return "La nuova password deve essere diversa da quella attuale.";
  }
  if (erreur.code === "weak_password" || /Password should|weak_password|easy to guess|pwned/i.test(message)) {
    return (erreur.reasons || []).includes("pwned") || /pwned|easy to guess/i.test(message)
      ? "Questa password è comparsa in fughe di dati su internet: scegline un'altra."
      : `La password deve avere ${REGLE_MDP}.`;
  }
  if (/rate limit/i.test(message)) return "Troppi tentativi: riprova tra qualche minuto.";
  if (/NotAllowedError|ceremony|aborted|cancel/i.test(message)) return "Operazione annullata.";
  if (/WebAuthn|passkey/i.test(message)) {
    return "L'accesso con impronta non è disponibile su questo telefono o non è ancora attivo.";
  }
  return message;   // les messages des règles de la base sont déjà en italien
}

export function signalerErreur(erreur) {
  console.error(erreur);
  avviso(messageErreur(erreur), { erreur: true });
}


/* =====================================================================
   3. FENÊTRES
   « fenetre » : les formulaires (en bas d'écran sur téléphone) ;
   « question » : les confirmations, qui peuvent s'ouvrir par-dessus.
   ===================================================================== */

/** Ouvre la fenêtre des formulaires avec ce contenu ; renvoie l'élément <dialog>. */
export function ouvrirFenetre(gabarit) {
  const fenetre = document.getElementById("fenetre");
  fenetre.innerHTML = String(gabarit);
  fenetre.onclose = null;
  if (!fenetre.open) fenetre.showModal();
  fenetre.querySelector("[autofocus]")?.focus();
  return fenetre;
}

export function fermerFenetre() {
  const fenetre = document.getElementById("fenetre");
  if (fenetre.open) fenetre.close();
}

/** Question oui / non. Renvoie une promesse : true si la personne confirme. */
export function confirmer(question, { detail = "", bouton = "Conferma", danger = false } = {}) {
  return new Promise((resoudre) => {
    const boite = document.getElementById("question");
    boite.innerHTML = String(html`
      <form method="dialog" class="formulaire">
        <h2>${question}</h2>
        ${detail ? html`<p class="tenue">${detail}</p>` : ""}
        <div class="actions">
          <button type="submit" value="non" class="btn btn-contour">Annulla</button>
          <button type="submit" value="oui" class="btn ${danger ? "btn-danger" : "btn-pieno"}">${bouton}</button>
        </div>
      </form>`);
    boite.returnValue = "";
    boite.onclose = () => resoudre(boite.returnValue === "oui");
    boite.showModal();
  });
}

/** Demande un texte (ex. le motif d'un refus). Renvoie le texte, ou null si annulé. */
export function demanderTexte(titre, { etiquette, bouton = "Conferma", detail = "", danger = false } = {}) {
  return new Promise((resoudre) => {
    const boite = document.getElementById("question");
    boite.innerHTML = String(html`
      <form method="dialog" class="formulaire">
        <h2>${titre}</h2>
        ${detail ? html`<p class="tenue">${detail}</p>` : ""}
        <label for="texte-demande">${etiquette}</label>
        <textarea id="texte-demande" rows="3" maxlength="500" required></textarea>
        <div class="actions">
          <button type="button" class="btn btn-contour" data-annuler>Annulla</button>
          <button type="submit" value="oui" class="btn ${danger ? "btn-danger" : "btn-pieno"}">${bouton}</button>
        </div>
      </form>`);
    const zone = boite.querySelector("textarea");
    boite.querySelector("[data-annuler]").onclick = () => boite.close("");
    boite.returnValue = "";
    boite.onclose = () => resoudre(boite.returnValue === "oui" ? zone.value.trim() : null);
    boite.showModal();
    zone.focus();
  });
}


/* =====================================================================
   4. FORMATS
   ===================================================================== */

const FORMAT_PRIX = new Intl.NumberFormat("it-IT", { style: "currency", currency: "EUR" });

/** 7.5 → « 7,50 € » ; vide → "" */
export function formaterPrix(prix) {
  return prix === null || prix === undefined || prix === "" ? "" : FORMAT_PRIX.format(prix);
}

/** « 7,50 » ou « 7.5 € » → 7.5 ; vide → null ; invalide → NaN */
export function lirePrix(texte) {
  const nettoye = String(texte ?? "").replace(/\s|€/g, "").replace(",", ".");
  if (!nettoye) return null;
  if (!/^\d{1,3}(\.\d{1,2})?$/.test(nettoye)) return NaN;
  return Number(nettoye);
}

/** Date et heure à l'heure italienne : « 27/12/2026, 07:42 » */
export function formaterDate(iso, { heure = true } = {}) {
  if (!iso) return "—";
  return new Intl.DateTimeFormat("it-IT", {
    day: "2-digit", month: "2-digit", year: "numeric",
    ...(heure ? { hour: "2-digit", minute: "2-digit" } : {}),
    timeZone: "Europe/Rome",
  }).format(new Date(iso));
}

/** Seulement l'heure : « 07:42 » */
export function formaterHeure(iso) {
  if (!iso) return "";
  return new Intl.DateTimeFormat("it-IT", { hour: "2-digit", minute: "2-digit", timeZone: "Europe/Rome" })
    .format(new Date(iso));
}

/** Pour les noms de fichiers : « 20261227-0742 » */
export function horodatage() {
  const p = Object.fromEntries(new Intl.DateTimeFormat("en-GB", {
    year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit",
    hourCycle: "h23", timeZone: "Europe/Rome",
  }).formatToParts(new Date()).map((x) => [x.type, x.value]));
  return `${p.year}${p.month}${p.day}-${p.hour}${p.minute}`;
}

/** Pour chercher sans se soucier des accents ni des majuscules : « Ciambòtta » → « ciambotta » */
export function sansAccents(texte) {
  return String(texte ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();
}

export const emailValide = (texte) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(texte);

/** Les initiales d'un nom : « Mario Rossi » → « MR » */
export function initiales(nom) {
  return String(nom || "?").split(/\s+/).filter(Boolean).slice(0, 2).map((m) => m[0].toUpperCase()).join("");
}


/* =====================================================================
   5. BASE DE DONNÉES
   ===================================================================== */

/**
 * Une modification qui ne touche aucune ligne a été refusée par les règles
 * de sécurité (Supabase ne renvoie pas d'erreur dans ce cas) : on le signale.
 * À utiliser avec .select() : verifier(await sb.from(…).update(…).eq(…).select("id"))
 */
export function verifier({ data, error }) {
  if (error) throw error;
  if (Array.isArray(data) && data.length === 0) {
    throw new Error("Operazione non permessa per il tuo profilo, o elemento non più esistente.");
  }
  return data;
}

/** Charge toutes les lignes d'une requête, par paquets de 1000 (limite de Supabase). */
export async function toutCharger(fabriquerRequete) {
  const lignes = [];
  for (let debut = 0; ; debut += 1000) {
    const { data, error } = await fabriquerRequete().range(debut, debut + 999);
    if (error) throw error;
    lignes.push(...data);
    if (data.length < 1000) return lignes;
  }
}

/**
 * Note dans le registre un événement qui ne modifie pas de données :
 * connexion, deconnexion, export, mot_de_passe, empreinte, notifications.
 */
export async function journaliser(action, details = null) {
  const { error } = await etat.sb.rpc("journaliser_evenement", { p_action: action, p_details: details });
  if (error) console.warn("Registro attività :", error.message);
}

/** Adresse publique d'une image du stockage (story, photo, logo). */
export function urlImage(chemin, { version = "" } = {}) {
  if (!chemin) return "";
  const url = etat.sb.storage.from(CONFIG.bucket).getPublicUrl(chemin).data.publicUrl;
  return version ? `${url}?v=${encodeURIComponent(version)}` : url;
}

/**
 * Appelle une fonction Supabase (gestione-utenti…). Renvoie la réponse ;
 * en cas d'erreur, lève une erreur avec le message renvoyé par la fonction.
 */
export async function appelerFonction(nom, corps) {
  const { data, error } = await etat.sb.functions.invoke(nom, { body: corps });
  if (error) {
    let message = error.message;
    try {
      const detail = await error.context?.json?.();
      if (detail?.erreur) message = detail.erreur;
    } catch (e) { /* réponse non JSON */ }
    if (/Failed to send|FunctionsFetchError|not found|404/i.test(message)) {
      message = `Il servizio «${nom}» non risponde: verifica che la funzione Supabase sia installata (README).`;
    }
    throw new Error(message);
  }
  return data;
}


/* =====================================================================
   6. TÉLÉCHARGEMENT ET MÉMOIRE DU NAVIGATEUR
   ===================================================================== */

export function telecharger(nomFichier, blob) {
  const url = URL.createObjectURL(blob);
  const lien = Object.assign(document.createElement("a"), { href: url, download: nomFichier });
  document.body.append(lien);
  lien.click();
  lien.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
}

/** Mémoire du navigateur (peut être désactivée : on ne compte jamais dessus). */
export function lireMemoire(cle) {
  try { return localStorage.getItem(cle); } catch (e) { return null; }
}

export function ecrireMemoire(cle, valeur) {
  try { localStorage.setItem(cle, valeur); } catch (e) { /* pas grave */ }
}

/** L'app est-elle installée sur l'écran d'accueil ? */
export const appInstallee = () =>
  window.matchMedia("(display-mode: standalone)").matches || window.navigator.standalone === true;

export const estIphone = () => /iPhone|iPad|iPod/i.test(navigator.userAgent)
  || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
