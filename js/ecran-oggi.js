/* =====================================================================
   ÉCRAN « OGGI » (ecran-oggi.js)
   Pour chaque forno de la personne : le menu du pranzo et de la cena du
   jour choisi, son étape, et ce qu'on peut faire (Componi, Rivedi…).
   ===================================================================== */

import { etat, peut, mesBoutiques, SERVIZI, jourIso, ajouterJours, jourLisible, jourRelatif, nomPersonne } from "./etat.js";
import { html, dessiner, formaterHeure } from "./outils.js";
import { icone } from "./icones.js";
import { menusDuJour, pastilleStatut, resumePlats } from "./menus.js";

export const tables = ["menus"];
const capitaliser = (t) => t.charAt(0).toUpperCase() + t.slice(1);

export async function afficher(zone, [jourDemande]) {
  const jour = /^\d{4}-\d{2}-\d{2}$/.test(jourDemande || "") ? jourDemande : jourIso();
  const forni = mesBoutiques();
  const menus = await menusDuJour(jour);

  dessiner(zone, html`
    <div class="titre-ecran">
      <p class="sur-titre">Ciao ${etat.moi.nom.split(" ")[0]}</p>
      <h1>Il menù del giorno</h1>
    </div>

    <div class="choix-jour">
      <button class="btn-icone" type="button" data-jour="${ajouterJours(jour, -1)}" aria-label="Giorno precedente">${icone("indietro")}</button>
      <label class="jour-centre sans-marge" for="champ-jour">
        <strong>${jourRelatif(jour)}</strong>
        <span>${capitaliser(jourLisible(jour))}</span>
        <input id="champ-jour" type="date" value="${jour}">
      </label>
      <button class="btn-icone" type="button" data-jour="${ajouterJours(jour, 1)}" aria-label="Giorno seguente">${icone("avanti")}</button>
    </div>
    ${jour !== jourIso() ? html`<p class="centre"><button class="btn-lien" type="button" data-jour="${jourIso()}">Torna a oggi</button></p>` : ""}

    ${forni.length ? forni.map((b) => carteForno(b, jour, menus)) : html`
      <div class="vide"><h3>Nessun forno</h3><p>Il tuo account non è collegato a nessun forno attivo.</p></div>`}
  `);

  zone.onclick = (evenement) => {
    const bouton = evenement.target.closest("[data-jour]");
    if (bouton) location.hash = `oggi/${bouton.dataset.jour}`;
  };
  zone.onchange = (evenement) => {
    if (evenement.target.id === "champ-jour" && evenement.target.value) location.hash = `oggi/${evenement.target.value}`;
  };
  // Toucher la date ouvre le calendrier du téléphone
  zone.querySelector(".jour-centre").onclick = () => zone.querySelector("#champ-jour").showPicker?.();
}

function carteForno(boutique, jour, menus) {
  return html`
    <section class="carte forno">
      <div class="forno-titre">
        <h2>${boutique.nom}</h2>
        <span>${boutique.adresse.split(",")[0]}</span>
      </div>
      ${Object.keys(SERVIZI).map((service) => ligneService(boutique, jour, service,
        menus.find((m) => m.boutique === boutique.id && m.service === service)))}
    </section>`;
}

function ligneService(boutique, jour, service, menu) {
  const peutComposer = peut("menu.composer");
  // Bozza ou rifiutato : on ouvre directement le compositeur (il rappelle le motif du refus)
  const lien = !menu ? `#componi/nuovo/${boutique.id}/${jour}/${service}`
    : peutComposer && ["brouillon", "refuse"].includes(menu.statut) ? `#componi/${menu.id}` : `#menu/${menu.id}`;
  if (!menu && !peutComposer) {
    return html`<div class="servizio"><div class="servizio-info"><strong>${SERVIZI[service]}</strong>
      <span class="tenue">Nessun menù</span></div></div>`;
  }
  let detail = "Ancora nessun menù";
  let action = "Componi";
  if (menu) {
    detail = resumePlats(menu.lignes_menu);
    action = {
      brouillon: "Continua",
      en_attente: peut("menu.approuver") ? "Rivedi" : "Apri",
      refuse: "Correggi",
      approuve: "Storia",
    }[menu.statut] || "Apri";
  }
  return html`
    <a class="servizio" href="${lien}">
      <div class="servizio-info">
        <strong>${SERVIZI[service]}</strong>
        <span class="tenue">${detail}</span>
        ${menu?.statut === "en_attente" ? html`<span class="tenue">Inviato da ${nomPersonne(menu.envoye_par)} alle ${formaterHeure(menu.envoye_le)}</span>` : ""}
        ${menu?.statut === "refuse" ? html`<span class="motivo">Motivo: ${menu.motif}</span>` : ""}
      </div>
      ${menu ? pastilleStatut(menu.statut) : ""}
      <span class="btn btn-petit ${menu ? "btn-doux" : "btn-pieno"}">${menu ? "" : icone("piu")}${action}</span>
    </a>`;
}
