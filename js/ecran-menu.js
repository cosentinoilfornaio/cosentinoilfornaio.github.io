/* =====================================================================
   FICHE D'UN MENU (ecran-menu.js) — #menu/<id>
   ---------------------------------------------------------------------
   L'aperçu de la story, les plats, qui a fait quoi, et les actions
   possibles selon l'étape du menu et les droits de la personne :
     en attente → Approva / Correggi / Rifiuta
     approuvé   → Condividi (Instagram, Facebook…) / Scarica / Correggi
     brouillon, refusé → Modifica / Invia / Elimina
   ===================================================================== */

import { etat, peut, nomBoutique, nomPersonne, SECTIONS, SERVIZI, STATUTS, jourLisible } from "./etat.js";
import {
  html, dessiner, avviso, signalerErreur, confirmer, demanderTexte, formaterPrix, formaterDate, urlImage,
} from "./outils.js";
import { icone } from "./icones.js";
import { chargerMenu, pastilleStatut } from "./menus.js";
import { creerStory } from "./storia.js";
import {
  envoyer, approuver, refuser, recreerStory, partager, partagePossible, telechargerStory, nomFichierStory,
} from "./actions-menu.js";

export const tables = ["menus"];

let fichierStory = null;   // l'image prête à partager (le partage doit partir directement du clic)
let urlApercu = null;

export async function afficher(zone, [id]) {
  const menu = await chargerMenu(id);
  if (!menu) {
    dessiner(zone, html`<div class="vide"><h3>Menù non trovato</h3><p>Forse è stato eliminato, o non è di un tuo forno.</p>
      <a class="btn btn-contour" href="#oggi">Torna a oggi</a></div>`);
    return;
  }
  fichierStory = null;
  if (urlApercu) URL.revokeObjectURL(urlApercu);
  urlApercu = null;

  dessiner(zone, gabarit(menu));
  brancher(zone, menu);
  preparerApercu(zone, menu);
}

function gabarit(menu) {
  const etapes = {
    brouillon: "Bozza · non ancora inviata",
    en_attente: "In attesa di approvazione",
    approuve: "Approvato",
    refuse: "Rifiutato",
    remplace: "Versione sostituita",
  };
  return html`
    <div class="titre-ecran">
      <p class="sur-titre">${etapes[menu.statut]}${menu.version > 1 ? ` · versione ${menu.version}` : ""}</p>
      <h1>${nomBoutique(menu.boutique)}</h1>
      <p>${capitaliser(jourLisible(menu.jour))} · ${SERVIZI[menu.service]}</p>
    </div>

    <div class="fiche-menu">
      ${menu.statut === "refuse" ? html`<p class="motif-refus sans-marge">Rifiutato da ${nomPersonne(menu.decide_par)}: «${menu.motif}»</p>` : ""}
      ${menu.statut === "remplace" ? html`<div class="bandeau">${icone("storico")}<p>Questo menù è stato corretto: esiste una versione più recente approvata.</p></div>` : ""}
      ${menu.note ? html`<p class="note-operateur sans-marge"><strong>Nota:</strong> ${menu.note}</p>` : ""}

      <figure class="sans-marge">
        <div class="apercu-story" id="apercu"><div class="roue"></div></div>
        <figcaption class="centre tenue petit mt" id="legende-apercu">
          ${menu.statut === "approuve" ? "La storia del giorno" : "Anteprima della storia"}
        </figcaption>
      </figure>

      <div id="zone-actions">${actions(menu)}</div>

      <section class="carte plats-menu">
        ${SECTIONS.map((s) => {
          const lignes = menu.lignes_menu.filter((l) => l.section === s.id);
          return lignes.length ? html`
            <h3>${s.titre}</h3>
            <ul class="liste-simple">${lignes.map((l) => html`
              <li><span>${l.nom}</span>${l.prix !== null ? html`<span class="prix">${formaterPrix(l.prix)}</span>` : ""}</li>`)}
            </ul>` : "";
        })}
        ${menu.lignes_menu.length ? "" : html`<p class="tenue sans-marge">Nessun piatto.</p>`}
      </section>

      <section class="carte meta-menu">
        ${menu.origine === "excel" ? html`<span>Importato dal file Excel</span>` : html`
          <span>Composto da <strong>${nomPersonne(menu.cree_par)}</strong></span>`}
        ${menu.envoye_le && menu.origine !== "excel" ? html`<span>Inviato da <strong>${nomPersonne(menu.envoye_par)}</strong> il ${formaterDate(menu.envoye_le)}</span>` : ""}
        ${menu.decide_le && menu.origine !== "excel" ? html`<span>${menu.statut === "refuse" ? "Rifiutato" : "Approvato"} da <strong>${nomPersonne(menu.decide_par)}</strong> il ${formaterDate(menu.decide_le)}</span>` : ""}
        ${(menu.publications || []).length ? html`
          <span class="mt"><strong>Condivisioni</strong></span>
          ${menu.publications.sort((a, b) => a.cree_le.localeCompare(b.cree_le)).map((p) => html`
            <span>${{ partage: "Condivisa", telechargement: "Scaricata", instagram: "Pubblicata su Instagram", facebook: "Pubblicata su Facebook" }[p.reseau]}
              da ${nomPersonne(p.cree_par)} il ${formaterDate(p.cree_le)}${p.resultat === "erreur" ? " · errore" : ""}</span>`)}` : ""}
      </section>
    </div>`;
}

function actions(menu) {
  const composer = peut("menu.composer");
  const approuveur = peut("menu.approuver");
  const partageur = peut("menu.partager");
  const boutons = [];

  if (menu.statut === "en_attente") {
    if (approuveur) {
      boutons.push(html`<button class="btn btn-pieno btn-large" type="button" data-action="approva">${icone("approva")} Approva e crea la storia</button>`);
      boutons.push(html`<div class="grille-2">
        <a class="btn btn-contour" href="#componi/${menu.id}">${icone("modifica")} Correggi</a>
        <button class="btn btn-danger-contour" type="button" data-action="rifiuta">Rifiuta</button></div>`);
    } else if (composer) {
      boutons.push(html`<a class="btn btn-contour btn-large" href="#componi/${menu.id}">${icone("modifica")} Modifica (in attesa)</a>`);
    }
  }
  if (menu.statut === "brouillon" || menu.statut === "refuse") {
    if (approuveur) boutons.push(html`<button class="btn btn-pieno btn-large" type="button" data-action="approva">${icone("approva")} Approva e crea la storia</button>`);
    else if (composer) boutons.push(html`<button class="btn btn-pieno btn-large" type="button" data-action="invia">Invia al responsabile</button>`);
    if (composer) {
      boutons.push(html`<div class="grille-2">
        <a class="btn btn-contour" href="#componi/${menu.id}">${icone("modifica")} Modifica</a>
        <button class="btn btn-danger-contour" type="button" data-action="elimina">${icone("cestino")} Elimina</button></div>`);
    }
  }
  if (menu.statut === "approuve") {
    if (partageur) {
      boutons.push(html`<button class="btn btn-pieno btn-large" type="button" data-action="condividi" disabled>${icone("partage")} Condividi su Instagram o Facebook</button>`);
      boutons.push(html`<button class="btn btn-contour btn-large" type="button" data-action="scarica" disabled>${icone("scarica")} Scarica l'immagine</button>`);
    }
    const ligne = [];
    if (composer) ligne.push(html`<button class="btn btn-doux btn-petit" type="button" data-action="correggi">${icone("modifica")} Correggi il menù</button>`);
    if (approuveur || partageur) ligne.push(html`<button class="btn btn-doux btn-petit" type="button" data-action="ricrea">Ricrea la storia</button>`);
    if (ligne.length) boutons.push(html`<div class="ligne">${ligne}</div>`);
  }
  return html`<div class="pile">${boutons}</div>`;
}

/* ---------------------------------------------------------------------
   L'aperçu : l'image enregistrée (menu approuvé) ou dessinée à l'instant
   --------------------------------------------------------------------- */

async function preparerApercu(zone, menu) {
  const cadre = zone.querySelector("#apercu");
  try {
    let blob = null;
    if (menu.statut === "approuve" && menu.story) {
      const reponse = await fetch(urlImage(menu.story, { version: menu.modifie_le }), { cache: "no-cache" });
      if (reponse.ok) blob = await reponse.blob();
    }
    if (!blob && menu.lignes_menu.length) blob = await creerStory(menu);
    if (!blob || !cadre.isConnected) return;
    urlApercu = URL.createObjectURL(blob);
    dessiner(cadre, html`<img src="${urlApercu}" alt="Storia del menù di ${nomBoutique(menu.boutique)}">`);
    fichierStory = new File([blob], nomFichierStory(menu), { type: "image/jpeg" });

    const boutonPartage = zone.querySelector('[data-action="condividi"]');
    const boutonScarica = zone.querySelector('[data-action="scarica"]');
    if (boutonScarica) boutonScarica.disabled = false;
    if (boutonPartage) {
      if (partagePossible(fichierStory)) boutonPartage.disabled = false;
      else boutonPartage.remove();       // ordinateur : seulement « Scarica »
    }
  } catch (erreur) {
    console.warn(erreur);
    dessiner(cadre, html`<p class="tenue petit centre">Anteprima non disponibile.</p>`);
  }
}

/* ---------------------------------------------------------------------
   Les boutons
   --------------------------------------------------------------------- */

function brancher(zone, menu) {
  zone.onclick = async (evenement) => {
    const bouton = evenement.target.closest("button[data-action]");
    if (!bouton) return;
    const action = bouton.dataset.action;
    try {
      // Le partage d'abord, sans rien attendre avant (sinon le téléphone le refuse)
      if (action === "condividi") {
        if (fichierStory && await partager(menu, fichierStory)) avviso("Storia condivisa ✓");
        return;
      }
      if (action === "scarica") {
        if (fichierStory) await telechargerStory(menu, fichierStory);
        return;
      }
      bouton.disabled = true;
      if (action === "approva") {
        bouton.textContent = "Creo la storia…";
        const { story } = await approuver(menu.id);
        avviso(story ? "Menù approvato: la storia è pronta ✓" : "Menù approvato. Ricrea la storia per condividerla.");
      }
      if (action === "rifiuta") {
        const motif = await demanderTexte("Rifiutare il menù?", {
          etiquette: "Motivo (lo vedrà chi ha composto il menù)", bouton: "Rifiuta", danger: true,
        });
        if (!motif) { bouton.disabled = false; return; }
        await refuser(menu.id, motif);
        avviso("Menù rifiutato: l'operatore è stato avvisato.");
      }
      if (action === "invia") {
        await envoyer(menu.id);
        avviso("Menù inviato al responsabile ✓");
      }
      if (action === "elimina") {
        if (!(await confirmer("Eliminare questo menù?", { detail: "Resterà traccia nel registro.", bouton: "Elimina", danger: true }))) {
          bouton.disabled = false;
          return;
        }
        const { error } = await etat.sb.rpc("supprimer_menu", { p_id: menu.id });
        if (error) throw error;
        avviso("Menù eliminato.");
        location.hash = "oggi";
        return;
      }
      if (action === "correggi") {
        const { data, error } = await etat.sb.rpc("corriger_menu", { p_id: menu.id });
        if (error) throw error;
        location.hash = `componi/${data}`;
        return;
      }
      if (action === "ricrea") {
        await recreerStory(menu);
        avviso("Storia ricreata ✓");
      }
      document.dispatchEvent(new Event("menu:rafraichir-compteur"));
      await afficher(zone, [menu.id]);
    } catch (erreur) {
      signalerErreur(erreur);
      bouton.disabled = false;
    }
  };
}

const capitaliser = (t) => t.charAt(0).toUpperCase() + t.slice(1);
export const libelleStatut = (s) => STATUTS[s]?.libelle || s;
export { pastilleStatut };
