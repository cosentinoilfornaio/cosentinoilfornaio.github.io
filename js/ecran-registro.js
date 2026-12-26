/* =====================================================================
   REGISTRO (ecran-registro.js) — droit « journal.lire »
   ---------------------------------------------------------------------
   Le registre des activités (audit trail) : chaque création, modification
   et suppression, chaque connexion, export, partage… avec qui, quand,
   et les valeurs avant / après. Rempli par la base, jamais modifiable.
   ===================================================================== */

import { etat, peut, nomPersonne, nomGroupe, nomBoutique, SERVIZI, SECTIONS, DROITS } from "./etat.js";
import { html, dessiner, signalerErreur, formaterDate, toutCharger, telecharger, horodatage, journaliser, avviso } from "./outils.js";
import { icone } from "./icones.js";
import { creerXlsx } from "./excel.js";

const PAGE = 50;
const filtres = { du: "", au: "", qui: "", type: "" };
let lignes = [];

const TYPES = {
  menu: { titre: "Menù", tables: ["menus", "lignes_menu"] },
  publication: { titre: "Condivisioni", tables: ["publications"] },
  ricettario: { titre: "Ricettario", tables: ["plats"] },
  utenti: { titre: "Utenti e gruppi", tables: ["utilisateurs", "groupes"] },
  impostazioni: { titre: "Forni e impostazioni", tables: ["boutiques", "parametres", "objects"] },
  accessi: { titre: "Accessi", actions: ["connexion", "deconnexion", "mot_de_passe", "empreinte", "notifications", "compte_cree", "mot_de_passe_reinitialise", "compte_desactive", "compte_reactive", "empreintes_supprimees"] },
  export: { titre: "Export, import e backup", actions: ["export", "import", "sauvegarde"] },
};

const NOMS_TABLES = {
  menus: "menù", lignes_menu: "piatti del menù", plats: "piatto", utilisateurs: "utente", groupes: "gruppo",
  boutiques: "forno", parametres: "impostazione", publications: "condivisione", objects: "immagine",
};
const ACTIONS = {
  creation: "Creazione", modification: "Modifica", suppression: "Eliminazione", connexion: "Accesso",
  deconnexion: "Uscita", export: "Export", import: "Import", mot_de_passe: "Password", empreinte: "Impronta / Face ID",
  notifications: "Notifiche", compte_cree: "Account creato", mot_de_passe_reinitialise: "Password provvisoria",
  compte_desactive: "Account disattivato", compte_reactive: "Account riattivato", empreintes_supprimees: "Impronte tolte",
  sauvegarde: "Backup automatico",
};

export async function afficher(zone) {
  lignes = [];
  dessiner(zone, html`
    <div class="titre-ecran">
      <p class="sur-titre"><a href="#altro">Altro</a> · Audit trail</p>
      <h1>Registro delle attività</h1>
      <p>Chi ha fatto cosa e quando. Nessuno può modificarlo né cancellarlo.</p>
    </div>
    <div class="filtres">
      <div class="grille-2">
        <label class="sans-marge">Dal <input id="f-du" type="date" value="${filtres.du}"></label>
        <label class="sans-marge">Al <input id="f-au" type="date" value="${filtres.au}"></label>
      </div>
      <select id="f-qui" aria-label="Persona">
        <option value="">Tutte le persone</option>
        ${[...etat.equipe].sort((a, b) => a.nom.localeCompare(b.nom)).map((u) => html`<option value="${u.email}" ${filtres.qui === u.email ? "selected" : ""}>${u.nom}</option>`)}
        <option value="sistema" ${filtres.qui === "sistema" ? "selected" : ""}>Sistema</option>
      </select>
      <select id="f-type" aria-label="Tipo">
        <option value="">Tutte le attività</option>
        ${Object.entries(TYPES).map(([id, t]) => html`<option value="${id}" ${filtres.type === id ? "selected" : ""}>${t.titre}</option>`)}
      </select>
    </div>
    ${peut("donnees.exporter") ? html`<p><button class="btn btn-doux btn-petit" type="button" data-action="export">${icone("esporta")} Esporta in Excel</button></p>` : ""}
    <div id="liste-registre"><div class="roue"></div></div>
  `);
  zone.onchange = (evenement) => {
    const cle = { "f-du": "du", "f-au": "au", "f-qui": "qui", "f-type": "type" }[evenement.target.id];
    if (cle) { filtres[cle] = evenement.target.value; lignes = []; charger(zone); }
  };
  zone.onclick = (evenement) => {
    const action = evenement.target.closest("[data-action]")?.dataset.action;
    if (action === "plus") charger(zone);
    if (action === "export") exporter(evenement.target.closest("button"));
  };
  await charger(zone);
}

function requete() {
  let q = etat.sb.from("journal").select("*");
  // Les jours choisis, à l'heure du téléphone (l'équipe est en Italie)
  if (filtres.du) q = q.gte("quand", new Date(`${filtres.du}T00:00:00`).toISOString());
  if (filtres.au) q = q.lte("quand", new Date(`${filtres.au}T23:59:59.999`).toISOString());
  if (filtres.qui) q = q.eq("utilisateur", filtres.qui);
  const type = TYPES[filtres.type];
  if (type?.tables) q = q.in("table_cible", type.tables);
  if (type?.actions) q = q.in("action", type.actions);
  return q.order("id", { ascending: false });
}

async function charger(zone) {
  const liste = zone.querySelector("#liste-registre");
  try {
    const { data, error } = await requete().range(lignes.length, lignes.length + PAGE - 1);
    if (error) throw error;
    lignes.push(...data);
    dessiner(liste, lignes.length ? html`
      <section class="carte carte-liste">${lignes.map(ligneJournal)}</section>
      ${data.length === PAGE ? html`<p class="centre"><button class="btn btn-contour" type="button" data-action="plus">Carica altri</button></p>` : ""}
    ` : html`<div class="vide"><h3>Nessuna attività</h3><p>Nessuna riga corrisponde ai filtri.</p></div>`);
  } catch (erreur) {
    signalerErreur(erreur);
  }
}

/** La phrase lisible d'une ligne du registre. */
export function description(j) {
  const action = ACTIONS[j.action] || j.action;
  if (!j.table_cible || (!j.avant && !j.apres)) return `${action}${j.details ? ` · ${j.details}` : ""}`;
  const ligne = j.apres || j.avant || {};
  let objet = "";
  if (j.table_cible === "menus") objet = `${nomBoutique(ligne.boutique)} · ${ligne.jour?.split("-").reverse().join("/")} · ${SERVIZI[ligne.service] || ""}`;
  else if (j.table_cible === "lignes_menu") objet = j.details || "";
  else if (j.table_cible === "plats") objet = ligne.nom;
  else if (j.table_cible === "utilisateurs") objet = `${ligne.nom || ""} (${j.id_ligne})`;
  else if (j.table_cible === "groupes") objet = ligne.nom;
  else if (j.table_cible === "boutiques") objet = ligne.nom;
  else if (j.table_cible === "parametres") objet = j.id_ligne;
  else if (j.table_cible === "objects") objet = j.id_ligne;
  else if (j.table_cible === "publications") objet = { partage: "storia condivisa", telechargement: "storia scaricata" }[ligne.reseau] || ligne.reseau;
  if (j.table_cible === "menus" && j.champs?.includes("statut")) {
    const etape = { en_attente: "inviato", approuve: "approvato", refuse: "rifiutato", remplace: "sostituito", brouillon: "riportato in bozza" }[j.apres?.statut];
    return `Menù ${etape} · ${objet}`;
  }
  return `${action} ${NOMS_TABLES[j.table_cible] || j.table_cible}${objet ? ` · ${objet}` : ""}`;
}

function ligneJournal(j) {
  return html`
    <div class="journal-ligne">
      <time datetime="${j.quand}">${formaterDate(j.quand)}</time>
      <details>
        <summary><strong>${description(j)}</strong><br>
          <span class="tenue petit">${nomPersonne(j.utilisateur)}${j.groupe ? ` · ${nomGroupe(j.groupe)}` : ""}</span></summary>
        ${changements(j)}
      </details>
    </div>`;
}

/** Les valeurs avant → après, champ par champ. */
function changements(j) {
  if (j.table_cible === "lignes_menu") {
    const avant = (j.avant?.piatti || []).map(lignePlat);
    const apres = (j.apres?.piatti || []).map(lignePlat);
    return html`<div class="changements">
      ${avant.filter((x) => !apres.includes(x)).map((x) => html`<div><del>− ${x}</del></div>`)}
      ${apres.filter((x) => !avant.includes(x)).map((x) => html`<div><ins>+ ${x}</ins></div>`)}
    </div>`;
  }
  if (j.action === "modification" && j.champs?.length) {
    return html`<div class="changements">${j.champs.map((c) => html`
      <div><strong>${c}</strong>: <del>${valeur(j.avant?.[c])}</del> → <ins>${valeur(j.apres?.[c])}</ins></div>`)}</div>`;
  }
  if (j.details) return html`<div class="changements"><div>${j.details}</div></div>`;
  const ligne = j.apres || j.avant;
  if (!ligne) return "";
  const cachees = ["cree_le", "cree_par", "modifie_le", "modifie_par", "id"];
  return html`<div class="changements">${Object.entries(ligne).filter(([k, v]) => !cachees.includes(k) && v !== null && v !== "").map(([k, v]) => html`
    <div><strong>${k}</strong>: ${valeur(v)}</div>`)}</div>`;
}

function lignePlat(p) {
  const section = SECTIONS.find((s) => s.id === p.section)?.court || p.section;
  return `${section}: ${p.nom}${p.prix !== null && p.prix !== undefined ? ` (${String(p.prix).replace(".", ",")} €)` : ""}`;
}

function valeur(v) {
  if (v === null || v === undefined || v === "") return "—";
  if (Array.isArray(v)) return v.map((x) => DROITS.find((d) => d.id === x)?.titre || x).join(", ") || "—";
  if (typeof v === "boolean") return v ? "sì" : "no";
  if (typeof v === "object") return JSON.stringify(v);
  return String(v);
}

async function exporter(bouton) {
  bouton.disabled = true;
  try {
    const toutes = await toutCharger(requete);
    const colonnes = [
      { titre: "Quando", cle: "quand", type: "date" },
      { titre: "Chi", valeur: (j) => nomPersonne(j.utilisateur) },
      { titre: "Email", cle: "utilisateur" },
      { titre: "Gruppo", valeur: (j) => (j.groupe ? nomGroupe(j.groupe) : "") },
      { titre: "Attività", valeur: description },
      { titre: "Azione", cle: "action" },
      { titre: "Tabella", cle: "table_cible" },
      { titre: "Elemento", cle: "id_ligne" },
      { titre: "Campi", valeur: (j) => (j.champs || []).join(", ") },
      { titre: "Prima", valeur: (j) => (j.avant ? JSON.stringify(j.avant) : "") },
      { titre: "Dopo", valeur: (j) => (j.apres ? JSON.stringify(j.apres) : "") },
      { titre: "Dettagli", cle: "details" },
    ];
    telecharger(`registro-${horodatage()}.xlsx`, creerXlsx([{ nom: "Registro", colonnes, lignes: toutes }]));
    await journaliser("export", `Registro delle attività in Excel (${toutes.length} righe)`);
    avviso(`${toutes.length} righe esportate ✓`);
  } catch (erreur) {
    signalerErreur(erreur);
  } finally {
    bouton.disabled = false;
  }
}
