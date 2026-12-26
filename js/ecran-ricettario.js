/* =====================================================================
   RICETTARIO (ecran-ricettario.js) : tous les plats déjà proposés.
   Tout le monde le consulte ; avec le droit « plats.gerer » on renomme,
   on règle prix, catégorie et photo, et on fusionne les doublons
   (« melenzane » / « melanzane »).
   ===================================================================== */

import { etat, peut } from "./etat.js";
import {
  html, dessiner, avviso, signalerErreur, ouvrirFenetre, fermerFenetre, confirmer, sansAccents, lirePrix,
  formaterPrix, formaterDate, verifier, urlImage, telecharger, horodatage, journaliser,
} from "./outils.js";
import { icone } from "./icones.js";
import { plats } from "./menus.js";
import { preparerPhoto, envoyerImage } from "./photos.js";
import { creerXlsx } from "./excel.js";

const CATEGORIES = [
  ["primo_terra", "Primo · terra"], ["primo_mare", "Primo · mare"],
  ["secondo_terra", "Secondo · terra"], ["secondo_mare", "Secondo · mare"], ["contorno", "Contorno"],
];
const etiquetteCategorie = (p) =>
  CATEGORIES.find(([id]) => id === (p.categorie === "contorno" ? "contorno" : `${p.categorie}_${p.type}`))?.[1]
  || p.categorie;

const filtres = { texte: "", categorie: "", inactifs: false };
let limite = 80;

export async function afficher(zone) {
  limite = 80;
  await plats({ recharger: true });
  const gestion = peut("plats.gerer");

  dessiner(zone, html`
    <div class="titre-ecran">
      <p class="sur-titre">${etat.plats.length} piatti</p>
      <h1>Ricettario</h1>
      <p>Tutti i piatti già proposti: si scelgono qui quando si compone il menù.</p>
    </div>
    <div class="recherche">${icone("cerca")}
      <input id="filtre-texte" type="search" placeholder="Cerca un piatto" value="${filtres.texte}" aria-label="Cerca un piatto">
    </div>
    <div class="filtres mt">
      <select id="filtre-categorie" aria-label="Categoria">
        <option value="">Tutte le categorie</option>
        ${CATEGORIES.map(([id, nom]) => html`<option value="${id}" ${filtres.categorie === id ? "selected" : ""}>${nom}</option>`)}
      </select>
      ${gestion ? html`<button class="btn btn-pieno btn-petit" type="button" data-action="nouveau">${icone("piu")} Nuovo piatto</button>` : ""}
      ${peut("donnees.exporter") ? html`<button class="btn btn-doux btn-petit" type="button" data-action="export">${icone("esporta")} Excel</button>` : ""}
    </div>
    ${gestion ? html`<div id="zone-doublons"></div>` : ""}
    <div id="liste-plats"></div>
  `);

  dessinerListe(zone);
  if (gestion) dessinerDoublons(zone);

  let minuterie = null;
  zone.oninput = (evenement) => {
    if (evenement.target.id !== "filtre-texte") return;
    clearTimeout(minuterie);
    minuterie = setTimeout(() => { filtres.texte = evenement.target.value; limite = 80; dessinerListe(zone); }, 200);
  };
  zone.onchange = (evenement) => {
    if (evenement.target.id === "filtre-categorie") { filtres.categorie = evenement.target.value; limite = 80; dessinerListe(zone); }
  };
  zone.onclick = async (evenement) => {
    const cible = evenement.target.closest("[data-action], [data-plat]");
    if (!cible) return;
    try {
      if (cible.dataset.action === "plus") { limite += 120; dessinerListe(zone); }
      else if (cible.dataset.action === "nouveau") editer(zone, null);
      else if (cible.dataset.action === "export") await exporter();
      else if (cible.dataset.action === "unir") unir(zone, cible.dataset.groupe.split(","));
      else if (cible.dataset.plat && gestion) editer(zone, etat.plats.find((p) => p.id === cible.dataset.plat));
    } catch (erreur) {
      signalerErreur(erreur);
    }
  };
}

function filtrer() {
  const q = sansAccents(filtres.texte);
  return etat.plats.filter((p) => (!q || sansAccents(p.nom).includes(q))
    && (!filtres.categorie || filtres.categorie === (p.categorie === "contorno" ? "contorno" : `${p.categorie}_${p.type}`)));
}

function dessinerListe(zone) {
  const trouves = filtrer();
  const gestion = peut("plats.gerer");
  dessiner(zone.querySelector("#liste-plats"), trouves.length ? html`
    <section class="carte carte-liste">
      ${trouves.slice(0, limite).map((p) => html`
        <${gestion ? "button" : "div"} class="ligne-liste" ${gestion ? html`type="button" data-plat="${p.id}"` : ""}>
          <span class="principal">
            <strong>${p.nom}${p.actif ? "" : " (non proposto)"}</strong>
            <span>${etiquetteCategorie(p)}${p.utilisations ? ` · servito ${p.utilisations} ${p.utilisations === 1 ? "volta" : "volte"}` : ""}${p.dernier_usage ? ` · ultimo ${formaterDate(p.dernier_usage, { heure: false })}` : ""}</span>
          </span>
          <span class="droite">${p.prix !== null ? formaterPrix(p.prix) : ""}</span>
        </${gestion ? "button" : "div"}>`)}
    </section>
    ${trouves.length > limite ? html`<p class="centre"><button class="btn btn-contour" type="button" data-action="plus">Mostra altri (${trouves.length - limite})</button></p>` : ""}
  ` : html`<div class="vide"><h3>Nessun piatto trovato</h3></div>`);
}

/* ---------------------------------------------------------------------
   Doublons probables : même nom à une lettre près, accents, majuscules,
   lettres doublées, « melenzane » écrit pour « melanzane »…
   --------------------------------------------------------------------- */

function cle(nom) {
  return sansAccents(nom).replace(/melenzan/g, "melanzan").replace(/[^a-z0-9]+/g, " ").replace(/(.)\1+/g, "$1").trim();
}

function distanceUn(a, b) {
  if (Math.abs(a.length - b.length) > 1) return false;
  let i = 0;
  while (i < a.length && a[i] === b[i]) i++;
  return a.slice(i + 1) === b.slice(i + 1) || a.slice(i + 1) === b.slice(i) || a.slice(i) === b.slice(i + 1);
}

export function doublonsProbables(liste) {
  const parCle = new Map();
  for (const p of liste) {
    const k = cle(p.nom);
    if (!parCle.has(k)) parCle.set(k, []);
    parCle.get(k).push(p);
  }
  const groupes = [...parCle.values()].filter((g) => g.length > 1);
  // Une lettre de différence (« Patate Cips » / « Patate chips »), noms assez longs
  const seuls = [...parCle.entries()].filter(([, g]) => g.length === 1).map(([k, g]) => [k, g[0]]);
  const parDebut = new Map();
  for (const [k, p] of seuls) {
    if (k.length < 10) continue;
    const d = k.slice(0, 4);
    if (!parDebut.has(d)) parDebut.set(d, []);
    parDebut.get(d).push([k, p]);
  }
  for (const paquet of parDebut.values()) {
    for (let i = 0; i < paquet.length; i++) {
      for (let j = i + 1; j < paquet.length; j++) {
        if (distanceUn(paquet[i][0], paquet[j][0])) groupes.push([paquet[i][1], paquet[j][1]]);
      }
    }
  }
  return groupes;
}

function dessinerDoublons(zone) {
  const groupes = doublonsProbables(etat.plats);
  const zoneDoublons = zone.querySelector("#zone-doublons");
  if (!groupes.length) return dessiner(zoneDoublons, "");
  dessiner(zoneDoublons, html`
    <details class="carte carte-liste">
      <summary class="ligne-liste"><span class="principal"><strong>Possibili doppioni (${groupes.length})</strong>
        <span>Stesso piatto scritto in modi diversi: uniscili per avere statistiche corrette.</span></span>${icone("unisci")}</summary>
      ${groupes.slice(0, 60).map((g) => html`
        <div class="doublon">
          <div class="noms">${g.map((p) => html`<span>${p.nom} <small class="tenue">(${p.utilisations}×)</small></span>`)}</div>
          <button class="btn btn-doux btn-petit" type="button" data-action="unir" data-groupe="${g.map((p) => p.id).join(",")}">${icone("unisci")} Unisci</button>
        </div>`)}
    </details>`);
}

function unir(zone, ids) {
  const groupe = ids.map((id) => etat.plats.find((p) => p.id === id)).filter(Boolean)
    .sort((a, b) => b.utilisations - a.utilisations);
  const fenetre = ouvrirFenetre(html`
    <form class="formulaire">
      <h2>Unire i doppioni</h2>
      <p class="tenue">Scegli il nome da tenere. I menù passati restano come sono stati scritti.</p>
      <div class="cases">${groupe.map((p, i) => html`
        <label class="case"><input type="radio" name="garder" value="${p.id}" ${i === 0 ? "checked" : ""}>
          <span><strong>${p.nom}</strong><small>${etiquetteCategorie(p)} · ${p.utilisations}×</small></span></label>`)}
      </div>
      <div class="actions">
        <button type="button" class="btn btn-contour" data-fermer>Annulla</button>
        <button type="submit" class="btn btn-pieno">Unisci</button>
      </div>
    </form>`);
  fenetre.querySelector("form").onsubmit = async (evenement) => {
    evenement.preventDefault();
    const garder = evenement.target.elements.garder.value;
    const { error } = await etat.sb.rpc("fusionner_plats", { p_garder: garder, p_doublons: ids.filter((id) => id !== garder) });
    if (error) return signalerErreur(error);
    fermerFenetre();
    avviso("Piatti uniti ✓");
    await afficher(zone);
  };
}

/* ---------------------------------------------------------------------
   Modifier un plat
   --------------------------------------------------------------------- */

function editer(zone, plat) {
  const categorieActuelle = plat ? (plat.categorie === "contorno" ? "contorno" : `${plat.categorie}_${plat.type || "terra"}`) : "primo_terra";
  let photo = plat?.photo || null;
  const fenetre = ouvrirFenetre(html`
    <form class="formulaire" novalidate>
      <h2>${plat ? "Modifica il piatto" : "Nuovo piatto"}</h2>
      <label for="plat-nom">Nome</label>
      <input id="plat-nom" name="nom" value="${plat?.nom || ""}" maxlength="120" required autofocus>
      <div class="ligne-champs">
        <div class="pile"><label for="plat-categorie">Categoria</label>
          <select id="plat-categorie" name="categorie">${CATEGORIES.map(([id, nom]) => html`<option value="${id}" ${id === categorieActuelle ? "selected" : ""}>${nom}</option>`)}</select></div>
        <div class="pile"><label for="plat-prix">Prezzo abituale</label>
          <input id="plat-prix" name="prix" inputmode="decimal" placeholder="es. 7,50" value="${plat?.prix !== null && plat?.prix !== undefined ? String(plat.prix).replace(".", ",") : ""}"></div>
      </div>
      <label>Foto</label>
      <div class="photo-jour" id="photo-plat">${blocPhoto(photo)}</div>
      ${plat ? html`<label class="case interrupteur"><span><strong>Proposto quando si compone</strong>
        <small>Spento: il piatto resta nello storico ma non viene suggerito.</small></span>
        <input type="checkbox" name="actif" ${plat.actif ? "checked" : ""}></label>` : ""}
      <p class="erreur" role="alert" hidden></p>
      <div class="actions">
        ${plat && !plat.utilisations ? html`<button type="button" class="btn btn-danger-contour" data-action="supprimer">Elimina</button>` : ""}
        <button type="button" class="btn btn-contour" data-fermer>Annulla</button>
        <button type="submit" class="btn btn-pieno">Salva</button>
      </div>
    </form>`);
  const form = fenetre.querySelector("form");
  const erreur = form.querySelector(".erreur");

  form.onchange = async (evenement) => {
    if (evenement.target.id !== "fichier-plat" || !evenement.target.files[0]) return;
    try {
      photo = await envoyerImage(await preparerPhoto(evenement.target.files[0]), "foto/ricettario");
      dessiner(form.querySelector("#photo-plat"), blocPhoto(photo));
    } catch (e) { signalerErreur(e); }
  };
  form.onclick = async (evenement) => {
    const action = evenement.target.closest("[data-action]")?.dataset.action;
    if (action === "togli-foto") { photo = null; dessiner(form.querySelector("#photo-plat"), blocPhoto(photo)); }
    if (action === "supprimer" && await confirmer(`Eliminare «${plat.nom}»?`, { bouton: "Elimina", danger: true })) {
      try {
        verifier(await etat.sb.from("plats").delete().eq("id", plat.id).select("id"));
        fermerFenetre();
        avviso("Piatto eliminato.");
        await afficher(zone);
      } catch (e) { signalerErreur(e); }
    }
  };
  form.onsubmit = async (evenement) => {
    evenement.preventDefault();
    const nom = form.elements.nom.value.trim();
    const prix = lirePrix(form.elements.prix.value);
    const [categorie, type = null] = form.elements.categorie.value.split("_");
    erreur.hidden = true;
    if (!nom || Number.isNaN(prix)) {
      erreur.textContent = !nom ? "Scrivi il nome del piatto." : "Prezzo non valido (es.: 7,50).";
      erreur.hidden = false;
      return;
    }
    const valeurs = { nom, categorie, type, prix, photo, ...(plat ? { actif: form.elements.actif.checked } : {}) };
    try {
      if (plat) verifier(await etat.sb.from("plats").update(valeurs).eq("id", plat.id).select("id"));
      else verifier(await etat.sb.from("plats").insert(valeurs).select("id"));
      fermerFenetre();
      avviso("Piatto salvato ✓");
      await afficher(zone);
    } catch (e) {
      erreur.textContent = e.code === "23505" ? "Esiste già un piatto con questo nome." : e.message;
      erreur.hidden = false;
    }
  };
}

function blocPhoto(photo) {
  return html`
    ${photo ? html`<img src="${urlImage(photo)}" alt="">` : ""}
    <div class="pile">
      <label class="btn btn-doux btn-petit sans-marge" for="fichier-plat">${icone("foto")} ${photo ? "Cambia foto" : "Aggiungi foto"}</label>
      <input id="fichier-plat" type="file" accept="image/*" hidden>
      ${photo ? html`<button class="btn-lien petit" type="button" data-action="togli-foto">Togli</button>` : ""}
    </div>`;
}

async function exporter() {
  const colonnes = [
    { titre: "Piatto", cle: "nom" },
    { titre: "Categoria", valeur: etiquetteCategorie },
    { titre: "Prezzo abituale", cle: "prix", type: "euro" },
    { titre: "Volte servito", cle: "utilisations", type: "nombre" },
    { titre: "Ultima volta", valeur: (p) => p.dernier_usage ? p.dernier_usage.split("-").reverse().join("/") : "" },
    { titre: "Proposto", valeur: (p) => (p.actif ? "sì" : "no") },
  ];
  telecharger(`ricettario-${horodatage()}.xlsx`, creerXlsx([{ nom: "Ricettario", colonnes, lignes: etat.plats }]));
  await journaliser("export", `Ricettario in Excel (${etat.plats.length} piatti)`);
}
