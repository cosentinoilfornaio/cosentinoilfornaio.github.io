/* =====================================================================
   MON PROFIL (ecran-profilo.js) — pour tout le monde
   Mot de passe, accès par empreinte / Face ID, notifications sur ce
   téléphone, installation de l'app, déconnexion.
   ===================================================================== */

import { etat, nomGroupe, nomBoutique } from "./etat.js";
import {
  html, dessiner, avviso, signalerErreur, messageErreur, ouvrirFenetre, fermerFenetre, confirmer, journaliser,
  initiales, formaterDate, appInstallee, estIphone, verifierMdp, REGLE_MDP, LONGUEUR_MDP,
} from "./outils.js";
import { icone } from "./icones.js";
import { etatNotifications, activerNotifications, desactiverNotifications, clePubliqueVapid } from "./notifiche.js";

export async function afficher(zone) {
  const moi = etat.moi;
  dessiner(zone, html`
    <div class="titre-ecran">
      <p class="sur-titre">Il mio profilo</p>
      <h1>${moi.nom}</h1>
      <p>${moi.email}</p>
    </div>

    <section class="carte ligne">
      <span class="puce-utente">${initiales(moi.nom)}</span>
      <span class="principal">
        <strong>${nomGroupe(moi.groupe)}</strong><br>
        <span class="tenue petit">${moi.boutiques?.length ? moi.boutiques.map(nomBoutique).join(", ") : "Tutti i forni"}</span>
      </span>
    </section>

    ${appInstallee() ? "" : html`
      <section class="carte">
        <div class="section-titre"><h3>${icone("installa")} Installa l'app</h3></div>
        ${estIphone() ? html`
          <p>Su iPhone e iPad: apri questa pagina con <strong>Safari</strong>, tocca <strong>•••</strong> e poi <strong>Condividi</strong>
            (su iOS meno recenti, direttamente il pulsante <strong>Condividi</strong>), poi <strong>Aggiungi alla schermata Home</strong>
            › <strong>Aggiungi</strong>.</p>
          <p class="aide">Serve anche per ricevere le notifiche.</p>` : html`
          <p>Su Android: apri il menu di <strong>Chrome</strong> (⋮) e tocca <strong>Installa e crea scorciatoia</strong>
            (o «Installa app», «Aggiungi a schermata Home»), poi <strong>Installa</strong>. L'app avrà la sua icona, come le altre.</p>`}
        <p class="sans-marge"><a class="lien-fort" href="#guida/installare">Guida all'installazione, passo per passo</a></p>
      </section>`}

    <section class="carte">
      <div class="section-titre"><h3>${icone("impronta")} Impronta o Face ID</h3></div>
      <p class="tenue">Entra senza password, con l'impronta digitale o il viso, sui telefoni dove l'hai attivato.</p>
      <div id="liste-empreintes"><div class="roue"></div></div>
      <button class="btn btn-contour btn-large mt" type="button" data-action="ajouter-empreinte" ${window.PublicKeyCredential ? "" : "disabled"}>
        ${icone("piu")} Attiva su questo telefono</button>
    </section>

    <section class="carte">
      <div class="section-titre"><h3>${icone("campana")} Notifiche</h3></div>
      <div id="zone-notifications"><div class="roue"></div></div>
    </section>

    <form class="carte formulaire" id="form-mdp-profil" novalidate>
      <h3>${icone("chiave")} Cambia la password</h3>
      <label for="pw-nuova">Nuova password</label>
      <input id="pw-nuova" name="nuova" type="password" minlength="${LONGUEUR_MDP}" autocomplete="new-password" required>
      <p class="aide">${REGLE_MDP[0].toUpperCase() + REGLE_MDP.slice(1)} (es. FornoSirene2026).</p>
      <label for="pw-ripeti">Ripeti la nuova password</label>
      <input id="pw-ripeti" name="ripeti" type="password" minlength="${LONGUEUR_MDP}" autocomplete="new-password" required>
      <p class="erreur" role="alert" hidden></p>
      <div class="actions"><button type="submit" class="btn btn-pieno">Salva la password</button></div>
    </form>

    <a class="tuile" href="#guida">${icone("guida")}
      <span><strong>Guida all'uso</strong><span>Come funziona l'app, capitolo per capitolo</span></span></a>

    <button class="btn btn-danger-contour btn-large mt" type="button" data-action="esci">${icone("esci")} Esci</button>
    <p class="centre tenue petit mt">Menù del giorno · versione ${CONFIG.version}</p>
  `);

  chargerEmpreintes(zone);
  dessinerNotifications(zone);

  zone.onclick = async (evenement) => {
    const bouton = evenement.target.closest("[data-action]");
    if (!bouton) return;
    try {
      const action = bouton.dataset.action;
      if (action === "esci") document.dispatchEvent(new Event("menu:deconnexion"));
      if (action === "ajouter-empreinte") { await ajouterEmpreinte(); await chargerEmpreintes(zone); }
      if (action === "supprimer-empreinte") {
        if (!(await confirmer("Togliere questo accesso con impronta?", { bouton: "Togli", danger: true }))) return;
        const { error } = await etat.sb.auth.passkey.delete({ passkeyId: bouton.dataset.id });
        if (error) throw error;
        await journaliser("empreinte", "Accesso con impronta tolto");
        await chargerEmpreintes(zone);
      }
      if (action === "activer-notifications") {
        await activerNotifications();
        avviso("Notifiche attivate su questo telefono ✓");
        dessinerNotifications(zone);
      }
      if (action === "desactiver-notifications") {
        await desactiverNotifications();
        avviso("Notifiche disattivate.");
        dessinerNotifications(zone);
      }
    } catch (erreur) {
      signalerErreur(erreur);
    }
  };

  zone.querySelector("#form-mdp-profil").onsubmit = async (evenement) => {
    evenement.preventDefault();
    const form = evenement.target;
    const erreur = form.querySelector(".erreur");
    const nouvelle = form.elements.nuova.value;
    erreur.hidden = true;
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
    await journaliser("mot_de_passe", "Password cambiata dal profilo");
    avviso("Password cambiata ✓");
  };
}

async function chargerEmpreintes(zone) {
  const zoneListe = zone.querySelector("#liste-empreintes");
  if (!zoneListe) return;
  const { data, error } = await etat.sb.auth.passkey.list();
  if (error) {
    dessiner(zoneListe, html`<p class="aide">Non disponibile: l'accesso con impronta va attivato nel progetto Supabase (vedi README).</p>`);
    return;
  }
  const liste = Array.isArray(data) ? data : (data?.passkeys || []);
  dessiner(zoneListe, liste.length ? html`
    <div class="pile">${liste.map((p) => html`
      <div class="ligne">
        <span class="principal"><strong>${p.friendly_name || "Telefono"}</strong><br>
          <span class="tenue petit">Aggiunto il ${formaterDate(p.created_at, { heure: false })}${p.last_used_at ? ` · usato il ${formaterDate(p.last_used_at)}` : ""}</span></span>
        <button class="btn-icone" type="button" data-action="supprimer-empreinte" data-id="${p.id}" aria-label="Togli">${icone("cestino")}</button>
      </div>`)}</div>` : html`<p class="aide">Nessun telefono attivato.</p>`);
}

/** Enregistre l'empreinte / Face ID de ce téléphone (clé d'accès WebAuthn de Supabase). */
export async function ajouterEmpreinte() {
  const { error } = await etat.sb.auth.registerPasskey();
  if (error) throw error;
  await journaliser("empreinte", "Accesso con impronta attivato");
  avviso("Impronta attivata: la prossima volta entra con «Accedi con impronta» ✓");
}

async function dessinerNotifications(zone) {
  const conteneur = zone.querySelector("#zone-notifications");
  if (!conteneur) return;
  const etatActuel = await etatNotifications().catch(() => "indisponible");
  const textes = {
    "non-configurees": html`<p class="aide">Le notifiche non sono ancora configurate (chiave VAPID, vedi README).</p>`,
    "installer-dabord": html`<p>Su iPhone le notifiche arrivano solo se l'app è installata: aggiungila alla schermata Home (vedi sopra), poi riapri questo profilo.</p>`,
    indisponible: html`<p class="aide">Questo browser non riceve notifiche. Usa Chrome su Android o l'app installata su iPhone.</p>`,
    refusees: html`<p>Le notifiche sono bloccate: riattivale nelle impostazioni del telefono per questa app.</p>`,
    actives: html`<p>Attive su questo telefono ✓</p><button class="btn btn-contour" type="button" data-action="desactiver-notifications">Disattiva</button>`,
    inactives: html`<p class="tenue">Ricevi un avviso quando un menù è da approvare, approvato o rifiutato.</p>
      <button class="btn btn-pieno btn-large" type="button" data-action="activer-notifications">${icone("campana")} Attiva le notifiche</button>`,
  };
  dessiner(conteneur, textes[etatActuel] || textes.indisponible);
}

/**
 * Après le premier mot de passe : proposer l'empreinte et les notifications,
 * pour que l'app s'ouvre ensuite en un geste.
 */
export function proposerAccesRapide() {
  const fenetre = ouvrirFenetre(html`
    <div class="formulaire">
      <h2>Accesso rapido</h2>
      <p class="tenue">Due cose utili, da fare una volta sola su questo telefono:</p>
      <button class="btn btn-contour btn-large" type="button" data-action="empreinte" ${window.PublicKeyCredential ? "" : "disabled"}>
        ${icone("impronta")} Entra con impronta o Face ID</button>
      <button class="btn btn-contour btn-large" type="button" data-action="notifications" ${clePubliqueVapid() ? "" : "disabled"}>
        ${icone("campana")} Ricevi le notifiche</button>
      ${estIphone() && !appInstallee() ? html`<p class="aide">Su iPhone, per le notifiche installa prima l'app: Condividi › Aggiungi alla schermata Home.</p>` : ""}
      <div class="actions"><button class="btn btn-pieno" type="button" data-fermer>Più tardi</button></div>
    </div>`);
  fenetre.onclick = async (evenement) => {
    const bouton = evenement.target.closest("[data-action]");
    if (!bouton) return;
    try {
      if (bouton.dataset.action === "empreinte") await ajouterEmpreinte();
      if (bouton.dataset.action === "notifications") {
        if (estIphone() && !appInstallee()) throw new Error("Installa prima l'app sulla schermata Home.");
        await activerNotifications();
        avviso("Notifiche attivate ✓");
      }
      bouton.disabled = true;
      bouton.append(" ✓");
      if ([...fenetre.querySelectorAll("[data-action]")].every((b) => b.disabled)) fermerFenetre();
    } catch (erreur) {
      signalerErreur(erreur);
    }
  };
}
