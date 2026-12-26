/* =====================================================================
   STORICO (ecran-storico.js) : tous les menus passés, avec filtres,
   recherche d'un plat et export Excel (même colonnes que le fichier
   « Menù_Giornaliero.xlsx »).
   ===================================================================== */

import { etat, peut, mesBoutiques, nomBoutique, nomPersonne, SECTIONS, SERVIZI, jourLisible } from "./etat.js";
import { html, dessiner, signalerErreur, toutCharger, telecharger, horodatage, journaliser, formaterHeure, avviso } from "./outils.js";
import { icone } from "./icones.js";
import { pastilleStatut, resumePlats, trierLignes } from "./menus.js";
import { creerXlsx } from "./excel.js";

export const tables = ["menus"];

const PAGE = 40;
const filtres = { boutique: "", service: "", statut: "", plat: "" };
let charges = [];

export async function afficher(zone) {
  charges = [];
  dessiner(zone, html`
    <div class="titre-ecran">
      <p class="sur-titre">Archivio</p>
      <h1>Storico dei menù</h1>
    </div>
    <div class="recherche mt">${icone("cerca")}
      <input id="filtre-plat" type="search" placeholder="Cerca un piatto (es. lasagna)" value="${filtres.plat}" aria-label="Cerca un piatto">
    </div>
    <div class="filtres mt">
      <select id="filtre-boutique" aria-label="Forno">
        <option value="">Tutti i forni</option>
        ${mesBoutiques({ actives: false }).map((b) => html`<option value="${b.id}" ${filtres.boutique === b.id ? "selected" : ""}>${b.nom}</option>`)}
      </select>
      <select id="filtre-service" aria-label="Servizio">
        <option value="">Pranzo e cena</option>
        ${Object.entries(SERVIZI).map(([id, nom]) => html`<option value="${id}" ${filtres.service === id ? "selected" : ""}>${nom}</option>`)}
      </select>
      <select id="filtre-statut" aria-label="Stato">
        <option value="">Tutti gli stati</option>
        ${[["approuve", "Approvati"], ["en_attente", "In attesa"], ["refuse", "Rifiutati"], ["brouillon", "Bozze"]].map(([id, nom]) =>
          html`<option value="${id}" ${filtres.statut === id ? "selected" : ""}>${nom}</option>`)}
      </select>
    </div>
    ${peut("donnees.exporter") ? html`<p><button class="btn btn-doux btn-petit" type="button" data-action="export">${icone("esporta")} Esporta in Excel</button></p>` : ""}
    <div id="liste-storico"><div class="roue"></div></div>
  `);

  let minuterie = null;
  zone.oninput = (evenement) => {
    if (evenement.target.id !== "filtre-plat") return;
    clearTimeout(minuterie);
    minuterie = setTimeout(() => { filtres.plat = evenement.target.value.trim(); recharger(zone); }, 350);
  };
  zone.onchange = (evenement) => {
    const cle = { "filtre-boutique": "boutique", "filtre-service": "service", "filtre-statut": "statut" }[evenement.target.id];
    if (cle) { filtres[cle] = evenement.target.value; recharger(zone); }
  };
  zone.onclick = (evenement) => {
    const action = evenement.target.closest("[data-action]")?.dataset.action;
    if (action === "plus") chargerPage(zone);
    if (action === "export") exporter(evenement.target.closest("button"));
  };
  await chargerPage(zone);
}

function requete(colonnes) {
  const plat = filtres.plat.replace(/[%,()]/g, " ").trim();
  let q = etat.sb.from("menus")
    .select(`${colonnes}, lignes_menu${plat ? "!inner" : ""}(section, position, nom, prix)`)
    .neq("statut", "remplace");
  if (filtres.boutique) q = q.eq("boutique", filtres.boutique);
  if (filtres.service) q = q.eq("service", filtres.service);
  if (filtres.statut) q = q.eq("statut", filtres.statut);
  if (plat) q = q.ilike("lignes_menu.nom", `%${plat}%`);
  return q.order("jour", { ascending: false }).order("boutique").order("service", { ascending: false });
}

async function recharger(zone) {
  charges = [];
  await chargerPage(zone);
}

async function chargerPage(zone) {
  const liste = zone.querySelector("#liste-storico");
  try {
    const { data, error } = await requete("id, boutique, jour, service, statut, version, origine")
      .range(charges.length, charges.length + PAGE - 1);
    if (error) throw error;
    charges.push(...data);
    dessinerListe(liste, data.length === PAGE);
  } catch (erreur) {
    signalerErreur(erreur);
    dessiner(liste, "");
  }
}

function dessinerListe(liste, encore) {
  if (!charges.length) {
    dessiner(liste, html`<div class="vide"><h3>Nessun menù</h3><p>Nessun menù corrisponde ai filtri scelti.</p></div>`);
    return;
  }
  // Regroupés par mois
  const mois = new Map();
  for (const m of charges) {
    const cle = m.jour.slice(0, 7);
    if (!mois.has(cle)) mois.set(cle, []);
    mois.get(cle).push(m);
  }
  dessiner(liste, html`
    ${[...mois].map(([cle, menus]) => html`
      <section class="carte carte-liste">
        <h3>${new Intl.DateTimeFormat("it-IT", { month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(`${cle}-15T12:00:00Z`))}</h3>
        ${menus.map((m) => html`
          <a class="ligne-liste" href="#menu/${m.id}">
            <span class="principal">
              <strong>${capitaliser(jourLisible(m.jour, { court: true }))} · ${nomBoutique(m.boutique)} · ${SERVIZI[m.service]}</strong>
              <span>${filtres.plat ? "Contiene: " : ""}${resumePlats(m.lignes_menu)}</span>
            </span>
            ${m.statut !== "approuve" ? pastilleStatut(m.statut) : ""}
          </a>`)}
      </section>`)}
    ${encore ? html`<p class="centre"><button class="btn btn-contour" type="button" data-action="plus">Mostra altri</button></p>` : ""}
  `);
}

const capitaliser = (t) => t.charAt(0).toUpperCase() + t.slice(1);

/* ---------------------------------------------------------------------
   Export Excel : une ligne par menu, les plats dans les colonnes du
   fichier d'origine (PRIMO 1t … CONTORNO 6), plus les prix et l'auteur.
   --------------------------------------------------------------------- */

const COLONNES_FICHIER = [
  ["primo_terra", "PRIMO", "t", 3], ["primo_mare", "PRIMO", "m", 3],
  ["secondo_terra", "SECONDO", "t", 4], ["secondo_mare", "SECONDO", "m", 4],
  ["contorno", "CONTORNO", "", 6],
];

async function exporter(bouton) {
  bouton.disabled = true;
  try {
    const menus = await toutCharger(() => requete("id, boutique, jour, service, statut, version, decide_le, decide_par, envoye_par"));
    const colonnes = [
      { titre: "ID", valeur: (m) => m.id.slice(0, 8) },
      { titre: "DATA", valeur: (m) => m.jour.split("-").reverse().join("/") },
      { titre: "ORA", valeur: (m) => formaterHeure(m.decide_le) },
      { titre: "LUOGO", cle: "boutique" },
      { titre: "TURNO", valeur: (m) => m.service.toUpperCase() },
    ];
    for (const [section, nom, suffixe, max] of COLONNES_FICHIER) {
      for (let i = 1; i <= max; i++) {
        colonnes.push({
          titre: `${nom} ${i}${suffixe}`,
          valeur: (m) => {
            const l = m.lignes_menu.filter((x) => x.section === section).sort((a, b) => a.position - b.position)[i - 1];
            return l ? l.nom + (l.prix !== null ? ` (${String(l.prix).replace(".", ",")} €)` : "") : "";
          },
        });
      }
    }
    colonnes.push(
      { titre: "STATO", valeur: (m) => ({ approuve: "approvato", en_attente: "in attesa", refuse: "rifiutato", brouillon: "bozza" }[m.statut]) },
      { titre: "INVIATO DA", valeur: (m) => nomPersonne(m.envoye_par) },
      { titre: "APPROVATO DA", valeur: (m) => (m.statut === "approuve" ? nomPersonne(m.decide_par) : "") },
    );
    menus.forEach((m) => trierLignes(m.lignes_menu));
    telecharger(`menu-${horodatage()}.xlsx`, creerXlsx([{ nom: "Menù", colonnes, lignes: menus }]));
    await journaliser("export", `Storico dei menù in Excel (${menus.length} menù)`);
    avviso(`${menus.length} menù esportati ✓`);
  } catch (erreur) {
    signalerErreur(erreur);
  } finally {
    bouton.disabled = false;
  }
}

export { SECTIONS };
