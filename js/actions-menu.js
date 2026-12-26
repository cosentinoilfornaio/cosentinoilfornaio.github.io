/* =====================================================================
   ACTIONS SUR UN MENU (actions-menu.js)
   Envoyer, approuver (avec création de la story), refuser, partager.
   Toutes passent par les fonctions de la base (section 5 de setup.sql),
   qui vérifient les droits : l'application ne fait que les appeler.
   ===================================================================== */

import { etat, nomBoutique, SERVIZI, jourLisible } from "./etat.js";
import { chargerMenu, cheminStory } from "./menus.js";
import { creerStory } from "./storia.js";
import { telecharger } from "./outils.js";

export async function envoyer(id) {
  const { error } = await etat.sb.rpc("envoyer_menu", { p_id: id });
  if (error) throw error;
}

/**
 * Approuve un menu : la story est dessinée et envoyée dans le stockage,
 * puis la base approuve le menu avec le chemin de sa story.
 * Si la story ne peut pas être envoyée, le menu est approuvé quand même
 * (on pourra la recréer depuis la fiche du menu).
 */
export async function approuver(id) {
  const menu = await chargerMenu(id);
  let chemin = null;
  try {
    chemin = await envoyerStory(menu);
  } catch (erreur) {
    console.warn("Storia non inviata:", erreur);
  }
  const { error } = await etat.sb.rpc("approuver_menu", { p_id: id, p_story: chemin });
  if (error) throw error;
  return { story: Boolean(chemin) };
}

export async function refuser(id, motif) {
  const { error } = await etat.sb.rpc("refuser_menu", { p_id: id, p_motif: motif });
  if (error) throw error;
}

/** Dessine la story du menu et l'envoie (remplace l'ancienne). Renvoie son chemin. */
export async function envoyerStory(menu) {
  const blob = await creerStory(menu);
  const chemin = cheminStory(menu);
  const { error } = await etat.sb.storage.from(CONFIG.bucket).upload(chemin, blob, {
    contentType: "image/jpeg", cacheControl: "60", upsert: true,
  });
  if (error) throw error;
  return chemin;
}

/** Recrée la story d'un menu déjà approuvé (après un changement de logo, par exemple). */
export async function recreerStory(menu) {
  const chemin = await envoyerStory(menu);
  const { error } = await etat.sb.rpc("definir_story", { p_id: menu.id, p_story: chemin });
  if (error) throw error;
  return chemin;
}

/** Nom de fichier lisible : « menu-via-delle-sirene-2026-12-27-pranzo.jpg » */
export function nomFichierStory(menu) {
  const forno = nomBoutique(menu.boutique).toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  return `menu-${forno}-${menu.jour}-${menu.service}.jpg`;
}

/** Le partage du téléphone est-il possible avec un fichier image ? */
export function partagePossible(fichier) {
  return Boolean(navigator.canShare && navigator.share && navigator.canShare({ files: [fichier] }));
}

/**
 * Ouvre le menu de partage du téléphone (Instagram, Facebook, WhatsApp…).
 * ⚠️ Doit être appelé directement dans le clic : le fichier doit être prêt avant.
 * Renvoie true si la personne a partagé, false si elle a annulé.
 */
export async function partager(menu, fichier) {
  const titre = `${nomBoutique(menu.boutique)} · ${SERVIZI[menu.service]} di ${jourLisible(menu.jour, { annee: false })}`;
  try {
    await navigator.share({ files: [fichier], title: titre });
  } catch (erreur) {
    if (erreur.name === "AbortError") return false;
    throw erreur;
  }
  await noter(menu.id, "partage", navigator.userAgent.includes("iPhone") ? "iPhone" : "Telefono");
  return true;
}

export async function telechargerStory(menu, blob) {
  telecharger(nomFichierStory(menu), blob);
  await noter(menu.id, "telechargement", null);
}

async function noter(id, reseau, details) {
  const { error } = await etat.sb.rpc("noter_publication", { p_menu: id, p_reseau: reseau, p_details: details });
  if (error) console.warn("Condivisione non registrata:", error.message);
}
