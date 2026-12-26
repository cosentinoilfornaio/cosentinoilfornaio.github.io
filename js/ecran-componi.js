/* =====================================================================
   COMPOSER UN MENU (ecran-componi.js)
   ---------------------------------------------------------------------
   #componi/<id>                              reprendre un menu
   #componi/nuovo/SIRENE/2026-12-27/pranzo    nouveau menu
   L'opérateur choisit les plats dans le ricettario en tapant quelques
   lettres (ou en touchant les plats les plus fréquents), ajoute un prix
   s'il veut, une photo s'il veut, puis envoie au responsable.
   ===================================================================== */

import { etat, peut, mesBoutiques, nomBoutique, nomPersonne, SECTIONS, SERVIZI, jourLisible } from "./etat.js";
import {
  html, dessiner, avviso, signalerErreur, confirmer, lirePrix, formaterPrix, sansAccents, echapper, urlImage,
} from "./outils.js";
import { icone } from "./icones.js";
import { chargerMenu, dernierMenuApprouve, plats, trierLignes } from "./menus.js";
import { envoyer, approuver } from "./actions-menu.js";
import { preparerPhoto, envoyerImage } from "./photos.js";

let compo = null;          // le menu en cours : { id, boutique, jour, service, statut, note, photo, lignes }
let instantane = "";       // le menu tel qu'enregistré (pour savoir s'il a changé)
let normalises = new Map(); // nom du plat → nom sans accents (recherche rapide)

/** Le menu a-t-il des changements non enregistrés ? (app.js le demande avant de quitter) */
export const modifie = () => Boolean(compo) && contenu() !== instantane;
export const oublier = () => { compo = null; };

export async function afficher(zone, params) {
  compo = null;
  const menu = await chargerOuCreer(params);
  if (!menu) return;
  compo = menu;
  instantane = contenu();
  const catalogue = await plats();
  normalises = new Map(catalogue.map((p) => [p.id, sansAccents(p.nom)]));
  dessinerTout(zone);
  ajusterTout(zone);
  brancher(zone);
}

/* ---------------------------------------------------------------------
   Chargement : menu existant, ou nouveau (en reprenant le menu ouvert
   de ce forno / jour / service s'il existe déjà)
   --------------------------------------------------------------------- */

async function chargerOuCreer([premier, boutique, jour, service]) {
  if (premier && premier !== "nuovo") {
    const menu = await chargerMenu(premier);
    if (!menu) {
      avviso("Menù non trovato.", { erreur: true });
      location.hash = "oggi";
      return null;
    }
    if (!["brouillon", "en_attente", "refuse"].includes(menu.statut)) {
      location.hash = `menu/${menu.id}`;        // approuvé : on le montre (bouton « Correggi »)
      return null;
    }
    return versCompo(menu);
  }

  if (!mesBoutiques().some((b) => b.id === boutique) || !/^\d{4}-\d{2}-\d{2}$/.test(jour || "") || !SERVIZI[service]) {
    avviso("Forno, giorno o servizio non validi.", { erreur: true });
    location.hash = "oggi";
    return null;
  }
  const { data, error } = await etat.sb.from("menus").select("id, statut")
    .eq("boutique", boutique).eq("jour", jour).eq("service", service).neq("statut", "remplace");
  if (error) throw error;
  const ouvert = data.find((m) => ["brouillon", "en_attente", "refuse"].includes(m.statut));
  const approuve = data.find((m) => m.statut === "approuve");
  if (ouvert || approuve) {
    location.replace(`#${ouvert ? "componi" : "menu"}/${(ouvert || approuve).id}`);
    return null;
  }
  return { id: null, boutique, jour, service, statut: null, note: "", photo: null, motif: null, decide_par: null,
           lignes: Object.fromEntries(SECTIONS.map((s) => [s.id, []])) };
}

function versCompo(menu) {
  const lignes = Object.fromEntries(SECTIONS.map((s) => [s.id, []]));
  for (const l of trierLignes(menu.lignes_menu)) {
    lignes[l.section]?.push({ nom: l.nom, prix: l.prix === null ? "" : String(l.prix).replace(".", ",") });
  }
  return { ...menu, note: menu.note || "", lignes };
}

/** Le contenu comparable du menu (pour savoir s'il a changé). */
function contenu() {
  if (!compo) return "";
  return JSON.stringify({
    note: compo.note.trim(), photo: compo.photo,
    lignes: SECTIONS.map((s) => compo.lignes[s.id].filter((l) => l.nom.trim()).map((l) => [l.nom.trim(), l.prix.trim()])),
  });
}

/* ---------------------------------------------------------------------
   Affichage
   --------------------------------------------------------------------- */

function dessinerTout(zone) {
  const etape = {
    null: "Nuovo menù",
    brouillon: "Bozza · non ancora inviata",
    en_attente: "In attesa · puoi ancora correggerlo",
    refuse: "Rifiutato · correggi e rinvia",
  }[compo.statut];
  const approbateur = peut("menu.approuver");

  dessiner(zone, html`
    <div class="titre-ecran">
      <p class="sur-titre">${etape}</p>
      <h1>${nomBoutique(compo.boutique)}</h1>
      <p>${capitaliser(jourLisible(compo.jour))} · ${SERVIZI[compo.service]}</p>
    </div>

    ${compo.statut === "refuse" ? html`
      <p class="motif-refus">Rifiutato da ${nomPersonne(compo.decide_par)}: «${compo.motif}»</p>` : ""}

    <div class="ligne">
      <button class="btn btn-doux btn-petit" type="button" data-action="riprendi">${icone("storico")} Riprendi l'ultimo menù</button>
    </div>

    <div class="mt">${SECTIONS.map((s) => html`<div data-zone-section="${s.id}">${carteSection(s)}</div>`)}</div>

    <section class="carte">
      <div class="section-titre"><h3>Foto del giorno</h3><span class="tenue">facoltativa</span></div>
      <div class="photo-jour" id="zone-photo">${blocPhoto()}</div>
    </section>

    <section class="carte">
      <label class="sans-marge" for="note-menu">Nota per il responsabile <span class="tenue">(facoltativa)</span></label>
      <textarea id="note-menu" maxlength="300" placeholder="Es.: la lasagna finisce verso le 13">${compo.note}</textarea>
    </section>

    <div class="barre-actions">
      <button class="btn btn-contour" type="button" data-action="salva">Salva</button>
      ${approbateur
        ? html`<button class="btn btn-pieno" type="button" data-action="approva">${icone("approva")} Approva</button>`
        : html`<button class="btn btn-pieno" type="button" data-action="invia">Invia al responsabile</button>`}
    </div>
  `);
}

function carteSection(section) {
  const lignes = compo.lignes[section.id];
  const plein = lignes.length >= section.max;
  return html`
    <section class="carte section-menu">
      <div class="section-titre">
        <h3>${section.titre}</h3>
        <span class="tenue">${lignes.filter((l) => l.nom.trim()).length} / ${section.max}</span>
      </div>
      ${lignes.map((ligne, i) => html`
        <div class="case-plat" data-section="${section.id}" data-index="${i}">
          <textarea class="nom" rows="1" placeholder="Nome del piatto" autocomplete="off" maxlength="120" enterkeyhint="next"
                 aria-label="${section.titre}, piatto ${i + 1}" role="combobox" aria-autocomplete="list" aria-expanded="false">${ligne.nom}</textarea>
          <input class="prix" type="text" value="${ligne.prix}" placeholder="€" inputmode="decimal" maxlength="7"
                 aria-label="Prezzo (facoltativo)">
          <button class="btn-icone" type="button" data-action="togliere" aria-label="Togli il piatto">${icone("chiudi")}</button>
          <ul class="suggestions" role="listbox" hidden></ul>
        </div>`)}
      ${plein ? "" : html`
        <div class="ligne">${frequents(section).map((p) => html`
          <button class="btn btn-doux btn-petit" type="button" data-action="ajouter-plat" data-plat="${p.id}">${icone("piu")}${p.nom}</button>`)}
        </div>
        <button class="ajouter-plat mt" type="button" data-action="ajouter" data-section="${section.id}">${icone("piu")} Aggiungi</button>`}
    </section>`;
}

/** Les plats les plus souvent servis dans cette section, pas encore choisis. */
function frequents(section, nombre = 4) {
  const [categorie, type = null] = section.id.split("_");
  const pris = nomsChoisis();
  return (etat.plats || []).filter((p) => p.actif && p.categorie === categorie && (p.type || null) === type
    && !pris.has(p.nom.toLowerCase())).slice(0, nombre);
}

function nomsChoisis() {
  return new Set(SECTIONS.flatMap((s) => compo.lignes[s.id].map((l) => l.nom.trim().toLowerCase())).filter(Boolean));
}

function blocPhoto() {
  return html`
    ${compo.photo ? html`<img src="${urlImage(compo.photo)}" alt="Foto del giorno">` : ""}
    <div class="pile">
      <label class="btn btn-doux btn-petit sans-marge" for="champ-photo">${icone("foto")} ${compo.photo ? "Cambia foto" : "Scatta o scegli una foto"}</label>
      <input id="champ-photo" type="file" accept="image/*">
      ${compo.photo ? html`<button class="btn-lien petit" type="button" data-action="togli-foto">Togli la foto</button>` : ""}
    </div>`;
}

/** Le nom du plat s'affiche en entier : la case grandit avec le texte. */
function ajusterHauteur(champ) {
  champ.style.height = "auto";
  champ.style.height = `${champ.scrollHeight + 2}px`;
}

function ajusterTout(conteneur) {
  for (const champ of conteneur.querySelectorAll("textarea.nom")) ajusterHauteur(champ);
}

function redessinerSection(zone, idSection, focusIndex = null) {
  const conteneur = zone.querySelector(`[data-zone-section="${idSection}"]`);
  dessiner(conteneur, carteSection(SECTIONS.find((s) => s.id === idSection)));
  ajusterTout(conteneur);
  if (focusIndex !== null) conteneur.querySelectorAll(".case-plat .nom")[focusIndex]?.focus();
}

const capitaliser = (t) => t.charAt(0).toUpperCase() + t.slice(1);

/* ---------------------------------------------------------------------
   Saisie : noms, prix, suggestions du ricettario
   --------------------------------------------------------------------- */

function brancher(zone) {
  zone.oninput = (evenement) => {
    const champ = evenement.target;
    if (champ.id === "note-menu") compo.note = champ.value;
    const casePlat = champ.closest(".case-plat");
    if (!casePlat) return;
    const ligne = compo.lignes[casePlat.dataset.section][Number(casePlat.dataset.index)];
    if (champ.classList.contains("nom")) {
      if (/[\r\n]/.test(champ.value)) champ.value = champ.value.replace(/\s*[\r\n]+\s*/g, " ");
      ajusterHauteur(champ);
      ligne.nom = champ.value;
      montrerSuggestions(casePlat, champ.value);
    } else if (champ.classList.contains("prix")) {
      ligne.prix = champ.value;
    }
  };

  zone.onkeydown = (evenement) => {
    const casePlat = evenement.target.closest(".case-plat");
    if (!casePlat || !evenement.target.classList.contains("nom")) return;
    const liste = casePlat.querySelector(".suggestions");
    const elements = [...liste.querySelectorAll("li")];
    const actuel = elements.findIndex((li) => li.getAttribute("aria-selected") === "true");
    if (evenement.key === "Enter" && (liste.hidden || !elements.length)) {
      evenement.preventDefault();
      casePlat.querySelector(".prix").focus();
      return;
    }
    if (liste.hidden || !elements.length) return;
    if (evenement.key === "ArrowDown" || evenement.key === "ArrowUp") {
      evenement.preventDefault();
      const suivant = (actuel + (evenement.key === "ArrowDown" ? 1 : -1) + elements.length) % elements.length;
      elements.forEach((li, i) => li.setAttribute("aria-selected", String(i === suivant)));
    } else if (evenement.key === "Enter" && actuel >= 0) {
      evenement.preventDefault();
      choisirSuggestion(casePlat, elements[actuel].dataset.plat);
    } else if (evenement.key === "Escape") {
      cacherSuggestions(casePlat);
    }
  };

  // Les suggestions se ferment quand on quitte le champ (après un éventuel clic dedans)
  zone.addEventListener("focusout", (evenement) => {
    const casePlat = evenement.target.closest?.(".case-plat");
    if (casePlat) setTimeout(() => { if (!casePlat.contains(document.activeElement)) cacherSuggestions(casePlat); }, 150);
  });

  zone.onchange = async (evenement) => {
    if (evenement.target.id === "champ-photo" && evenement.target.files[0]) {
      await changerPhoto(zone, evenement.target.files[0]);
    }
  };

  zone.onclick = async (evenement) => {
    const suggestion = evenement.target.closest(".suggestions li");
    if (suggestion) return choisirSuggestion(suggestion.closest(".case-plat"), suggestion.dataset.plat);
    const bouton = evenement.target.closest("[data-action]");
    if (!bouton) return;
    const action = bouton.dataset.action;
    try {
      if (action === "ajouter") ajouter(zone, bouton.dataset.section);
      if (action === "ajouter-plat") ajouterPlat(zone, bouton.dataset.plat, bouton.closest("[data-zone-section]").dataset.zoneSection);
      if (action === "togliere") togliere(zone, bouton.closest(".case-plat"));
      if (action === "riprendi") await riprendi(zone);
      if (action === "togli-foto") { compo.photo = null; dessiner(zone.querySelector("#zone-photo"), blocPhoto()); }
      if (action === "salva") await enregistrer(bouton, "salva");
      if (action === "invia") await enregistrer(bouton, "invia");
      if (action === "approva") await enregistrer(bouton, "approva");
    } catch (erreur) {
      signalerErreur(erreur);
    }
  };
}

function montrerSuggestions(casePlat, texte) {
  const liste = casePlat.querySelector(".suggestions");
  const q = sansAccents(texte);
  if (q.length < 2) return cacherSuggestions(casePlat);
  const [categorie, type = null] = casePlat.dataset.section.split("_");
  const pris = nomsChoisis();
  const trouves = (etat.plats || [])
    .filter((p) => p.actif && normalises.get(p.id)?.includes(q) && !(pris.has(p.nom.toLowerCase()) && p.nom.toLowerCase() !== texte.trim().toLowerCase()))
    .map((p) => ({ p, score: (p.categorie === categorie ? 4 : 0) + ((p.type || null) === type ? 2 : 0) + (normalises.get(p.id).startsWith(q) ? 1 : 0) }))
    .sort((a, b) => b.score - a.score || b.p.utilisations - a.p.utilisations)
    .slice(0, 8)
    .map((x) => x.p);
  if (!trouves.length) return cacherSuggestions(casePlat);
  dessiner(liste, html`${trouves.map((p, i) => html`
    <li role="option" data-plat="${p.id}" aria-selected="${String(i === 0)}">
      <span>${surligner(p.nom, texte)}</span>
      <small>${[p.prix ? formaterPrix(p.prix) : "", p.utilisations ? `${p.utilisations}×` : ""].filter(Boolean).join(" · ")}</small>
    </li>`)}`);
  liste.hidden = false;
  casePlat.querySelector(".nom").setAttribute("aria-expanded", "true");
}

/** Met en gras la partie tapée (quand elle apparaît telle quelle dans le nom). */
function surligner(nom, texte) {
  const i = nom.toLowerCase().indexOf(texte.trim().toLowerCase());
  if (i < 0 || !texte.trim()) return nom;
  const fin = i + texte.trim().length;
  return html([`${echapper(nom.slice(0, i))}<mark>${echapper(nom.slice(i, fin))}</mark>${echapper(nom.slice(fin))}`]);
}

function cacherSuggestions(casePlat) {
  const liste = casePlat.querySelector(".suggestions");
  liste.hidden = true;
  liste.replaceChildren();
  casePlat.querySelector(".nom")?.setAttribute("aria-expanded", "false");
}

function choisirSuggestion(casePlat, idPlat) {
  const plat = etat.plats.find((p) => p.id === idPlat);
  if (!plat) return;
  const ligne = compo.lignes[casePlat.dataset.section][Number(casePlat.dataset.index)];
  ligne.nom = plat.nom;
  if (!ligne.prix.trim() && plat.prix !== null) ligne.prix = String(plat.prix).replace(".", ",");
  casePlat.querySelector(".nom").value = ligne.nom;
  ajusterHauteur(casePlat.querySelector(".nom"));
  casePlat.querySelector(".prix").value = ligne.prix;
  cacherSuggestions(casePlat);
  casePlat.querySelector(".prix").focus();
}

/* ---------------------------------------------------------------------
   Ajouter, retirer, reprendre le dernier menu, photo
   --------------------------------------------------------------------- */

function ajouter(zone, idSection) {
  const section = SECTIONS.find((s) => s.id === idSection);
  const lignes = compo.lignes[idSection];
  const vide = lignes.findIndex((l) => !l.nom.trim());
  if (vide >= 0) return zone.querySelector(`[data-section="${idSection}"][data-index="${vide}"] .nom`)?.focus();
  if (lignes.length >= section.max) return;
  lignes.push({ nom: "", prix: "" });
  redessinerSection(zone, idSection, lignes.length - 1);
}

function ajouterPlat(zone, idPlat, idSection) {
  const plat = etat.plats.find((p) => p.id === idPlat);
  const lignes = compo.lignes[idSection];
  const nouvelle = { nom: plat.nom, prix: plat.prix === null ? "" : String(plat.prix).replace(".", ",") };
  const vide = lignes.findIndex((l) => !l.nom.trim());
  if (vide >= 0) lignes[vide] = nouvelle;
  else if (lignes.length < SECTIONS.find((s) => s.id === idSection).max) lignes.push(nouvelle);
  redessinerSection(zone, idSection);
}

function togliere(zone, casePlat) {
  const idSection = casePlat.dataset.section;
  compo.lignes[idSection].splice(Number(casePlat.dataset.index), 1);
  redessinerSection(zone, idSection);
}

async function riprendi(zone) {
  const precedent = await dernierMenuApprouve(compo.boutique, compo.service, compo.jour);
  if (!precedent) return avviso(`Nessun menù approvato prima di questo giorno per ${SERVIZI[compo.service].toLowerCase()}.`);
  const dejaRempli = SECTIONS.some((s) => compo.lignes[s.id].some((l) => l.nom.trim()));
  if (dejaRempli && !(await confirmer("Sostituire i piatti scritti?", {
    detail: `I piatti del ${jourLisible(precedent.jour)} sostituiranno quelli già scritti.`, bouton: "Sostituisci",
  }))) return;
  compo.lignes = Object.fromEntries(SECTIONS.map((s) => [s.id, []]));
  for (const l of precedent.lignes_menu) {
    compo.lignes[l.section]?.push({ nom: l.nom, prix: l.prix === null ? "" : String(l.prix).replace(".", ",") });
  }
  for (const s of SECTIONS) redessinerSection(zone, s.id);
  avviso(`Ripreso il menù del ${jourLisible(precedent.jour)}: controlla e modifica.`);
}

async function changerPhoto(zone, fichier) {
  const bloc = zone.querySelector("#zone-photo");
  dessiner(bloc, html`<div class="roue"></div><p class="tenue petit">Invio della foto…</p>`);
  try {
    const blob = await preparerPhoto(fichier);
    compo.photo = await envoyerImage(blob, `foto/${compo.boutique}`);
  } catch (erreur) {
    signalerErreur(erreur);
  }
  dessiner(bloc, blocPhoto());
}

/* ---------------------------------------------------------------------
   Enregistrer, envoyer, approuver
   --------------------------------------------------------------------- */

async function enregistrer(bouton, suite) {
  const lignes = [];
  for (const section of SECTIONS) {
    let position = 0;
    for (const l of compo.lignes[section.id]) {
      if (!l.nom.trim()) continue;
      const prix = lirePrix(l.prix);
      if (Number.isNaN(prix)) throw new Error(`Prezzo non valido per «${l.nom.trim()}» (es.: 7,50).`);
      position += 1;
      lignes.push({ section: section.id, position, nom: l.nom.trim(), prix: prix === null ? "" : String(prix) });
    }
  }
  if (suite !== "salva" && !lignes.length) throw new Error("Il menù è vuoto: aggiungi almeno un piatto.");

  const boutons = [...document.querySelectorAll(".barre-actions .btn")];
  boutons.forEach((b) => { b.disabled = true; });
  const texte = bouton.innerHTML;
  bouton.textContent = suite === "approva" ? "Creo la storia…" : "Salvataggio…";
  try {
    const { data: id, error } = await etat.sb.rpc("enregistrer_menu", {
      p_menu: { id: compo.id, boutique: compo.boutique, jour: compo.jour, service: compo.service,
                note: compo.note, photo: compo.photo, lignes },
    });
    if (error) throw error;
    compo.id = id;
    instantane = contenu();
    history.replaceState(null, "", `#componi/${id}`);
    plats({ recharger: true }).catch(() => {});      // les plats nouveaux entrent dans le ricettario

    if (suite === "salva") {
      avviso("Bozza salvata ✓");
      return;
    }
    if (suite === "invia") {
      await envoyer(id);
      avviso("Menù inviato al responsabile ✓");
    } else {
      const { story } = await approuver(id);
      avviso(story ? "Menù approvato: la storia è pronta ✓" : "Menù approvato. La storia si può ricreare dalla scheda.");
    }
    oublier();
    location.hash = `menu/${id}`;
  } finally {
    boutons.forEach((b) => { b.disabled = false; });
    if (bouton.isConnected) bouton.innerHTML = texte;
  }
}
