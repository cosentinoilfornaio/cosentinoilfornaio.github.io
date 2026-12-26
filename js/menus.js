/* =====================================================================
   MENUS : lecture dans la base et petits morceaux d'affichage (menus.js)
   ===================================================================== */

import { etat, STATUTS, SECTIONS } from "./etat.js";
import { html, toutCharger } from "./outils.js";

const COLONNES_MENU = "id, boutique, jour, service, version, statut, note, motif, photo, story, "
  + "envoye_le, envoye_par, decide_le, decide_par, origine, cree_par, modifie_le";

/** Les menus « vivants » d'un jour (sans les anciennes versions remplacées), avec leurs plats. */
export async function menusDuJour(jour) {
  const { data, error } = await etat.sb.from("menus")
    .select(`${COLONNES_MENU}, lignes_menu(section, position, nom)`)
    .eq("jour", jour).neq("statut", "remplace");
  if (error) throw error;
  return data;
}

/** Un menu complet : plats et partages. */
export async function chargerMenu(id) {
  const { data, error } = await etat.sb.from("menus")
    .select(`${COLONNES_MENU}, lignes_menu(*), publications(*)`)
    .eq("id", id).maybeSingle();
  if (error) throw error;
  if (data) trierLignes(data.lignes_menu);
  return data;
}

/** Les menus à approuver (de mes forni), du plus ancien au plus récent. */
export async function menusEnAttente() {
  const { data, error } = await etat.sb.from("menus")
    .select(`${COLONNES_MENU}, lignes_menu(section, position, nom)`)
    .eq("statut", "en_attente").order("jour").order("envoye_le");
  if (error) throw error;
  return data;
}

/** Le dernier menu approuvé d'un forno pour un service (pour « Riprendi l'ultimo menù »). */
export async function dernierMenuApprouve(boutique, service, avantLe) {
  const { data, error } = await etat.sb.from("menus")
    .select("id, jour, lignes_menu(section, position, nom, prix, photo)")
    .eq("boutique", boutique).eq("service", service).eq("statut", "approuve")
    .lt("jour", avantLe).order("jour", { ascending: false }).limit(1).maybeSingle();
  if (error) throw error;
  if (data) trierLignes(data.lignes_menu);
  return data;
}

/** Le ricettario, chargé une fois puis gardé en mémoire (rechargé après un changement). */
export async function plats({ recharger = false } = {}) {
  if (!etat.plats || recharger) {
    etat.plats = await toutCharger(() => etat.sb.from("plats")
      .select("id, nom, categorie, type, prix, photo, utilisations, dernier_usage, actif")
      .order("utilisations", { ascending: false }).order("nom"));
  }
  return etat.plats;
}

export function trierLignes(lignes) {
  const ordre = Object.fromEntries(SECTIONS.map((s, i) => [s.id, i]));
  lignes.sort((a, b) => ordre[a.section] - ordre[b.section] || a.position - b.position);
  return lignes;
}

/** Où est rangée l'image de la story d'un menu. */
export const cheminStory = (menu) => `stories/${menu.boutique}/${menu.id}.jpg`;

/** La pastille d'étape : « In attesa », « Approvato »… */
export function pastilleStatut(statut) {
  const s = STATUTS[statut] || { libelle: statut, classe: "" };
  return html`<span class="pastille pastille-${s.classe}">${s.libelle}</span>`;
}

/** « Lasagna alla bolognese, Polpo all'insalata e altri 5 » */
export function resumePlats(lignes = []) {
  const noms = trierLignes([...lignes]).map((l) => l.nom);
  if (!noms.length) return "Nessun piatto";
  if (noms.length <= 2) return noms.join(", ");
  return `${noms.slice(0, 2).join(", ")} e altri ${noms.length - 2}`;
}
