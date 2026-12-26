/* =====================================================================
   ÉTAT PARTAGÉ (etat.js)
   ---------------------------------------------------------------------
   Ce que tous les écrans ont besoin de savoir : la connexion à la base,
   la personne connectée, ses droits, les forni, l'équipe, le ricettario.
   Rempli par app.js à l'ouverture de session.
   ===================================================================== */

export const etat = {
  sb: null,           // client Supabase
  moi: null,          // ma fiche « utilisateurs »
  droits: [],         // mes droits (ceux de mon groupe)
  boutiques: [],      // tous les forni, dans l'ordre
  groupes: [],        // les groupes d'utilisateurs
  equipe: [],         // l'équipe : pour afficher des noms
  parametres: {},     // { instagram: "@…", slogan: "…", logo: "…" }
  plats: null,        // le ricettario (chargé à la demande)
  mdpFaible: false,   // mot de passe tapé à la connexion plus faible que la règle actuelle
};

/** Ai-je ce droit ? */
export const peut = (droit) => etat.droits.includes(droit);

/** L'onglet « Altro » n'apparaît que s'il contient quelque chose pour moi. */
export const DROITS_ALTRO = ["utilisateurs.gerer", "parametres.gerer", "journal.lire", "donnees.exporter"];
export const aAltro = () => DROITS_ALTRO.some(peut);

/** Les forni de mon périmètre (vide dans ma fiche = tous), seulement ceux actifs si demandé. */
export function mesBoutiques({ actives = true } = {}) {
  const miennes = etat.moi?.boutiques?.length ? etat.moi.boutiques : null;
  return etat.boutiques.filter((b) => (!actives || b.active) && (!miennes || miennes.includes(b.id)));
}

export function nomBoutique(id) {
  return etat.boutiques.find((b) => b.id === id)?.nom || id || "—";
}

/** Le nom d'une personne à partir de son email. */
export function nomPersonne(email) {
  if (!email) return "—";
  if (email === "sistema") return "Sistema";
  if (email === "excel") return "Archivio Excel";
  if (email === etat.moi?.email) return `${etat.moi.nom} (tu)`;
  return etat.equipe.find((u) => u.email === email)?.nom || email;
}

export function nomGroupe(id) {
  return etat.groupes.find((g) => g.id === id)?.nom || id || "—";
}

/* ---------------------------------------------------------------------
   Libellés affichés (en italien)
   --------------------------------------------------------------------- */

/** Les 5 sections d'un menu, dans l'ordre, avec leur nombre de cases. */
export const SECTIONS = [
  { id: "primo_terra",   titre: "Primi di terra",   court: "Primi · terra",   max: 3 },
  { id: "primo_mare",    titre: "Primi di mare",    court: "Primi · mare",    max: 3 },
  { id: "secondo_terra", titre: "Secondi di terra", court: "Secondi · terra", max: 4 },
  { id: "secondo_mare",  titre: "Secondi di mare",  court: "Secondi · mare",  max: 4 },
  { id: "contorno",      titre: "Contorni",         court: "Contorni",        max: 6 },
];

export const SERVIZI = { pranzo: "Pranzo", cena: "Cena" };

export const STATUTS = {
  brouillon:  { libelle: "Bozza",       classe: "bozza" },
  en_attente: { libelle: "In attesa",   classe: "attesa" },
  approuve:   { libelle: "Approvato",   classe: "approvato" },
  refuse:     { libelle: "Rifiutato",   classe: "rifiutato" },
  remplace:   { libelle: "Sostituito",  classe: "sostituito" },
};

/** Les 8 droits possibles, expliqués pour l'écran « Gruppi ». */
export const DROITS = [
  { id: "menu.composer",      titre: "Comporre i menù",          aide: "Compone e invia il menù del giorno dei suoi forni." },
  { id: "menu.approuver",     titre: "Approvare i menù",         aide: "Approva o rifiuta i menù inviati, anche correggendoli." },
  { id: "menu.partager",      titre: "Condividere le storie",    aide: "Condivide o scarica la storia di un menù approvato." },
  { id: "plats.gerer",        titre: "Gestire il ricettario",    aide: "Rinomina i piatti, unisce i doppioni, prezzi e foto." },
  { id: "journal.lire",       titre: "Leggere il registro",      aide: "Vede chi ha fatto cosa e quando (audit trail)." },
  { id: "donnees.exporter",   titre: "Esportare in Excel",       aide: "Scarica menù, ricettario e registro in Excel." },
  { id: "utilisateurs.gerer", titre: "Gestire utenti e gruppi",  aide: "Crea gli account, le password, i gruppi e i diritti." },
  { id: "parametres.gerer",   titre: "Gestire le impostazioni",  aide: "Forni, Instagram, Facebook, logo e pubblicazione." },
];

/* ---------------------------------------------------------------------
   Dates (toujours à l'heure italienne)
   --------------------------------------------------------------------- */

/** « 2026-12-27 » pour aujourd'hui (+ décalage en jours) à Marina di Camerota. */
export function jourIso(decalage = 0) {
  const d = new Date(Date.now() + decalage * 86400000);
  const p = Object.fromEntries(new Intl.DateTimeFormat("en-GB", {
    year: "numeric", month: "2-digit", day: "2-digit", timeZone: "Europe/Rome",
  }).formatToParts(d).map((x) => [x.type, x.value]));
  return `${p.year}-${p.month}-${p.day}`;
}

/** « 2026-12-27 » + n jours */
export function ajouterJours(iso, n) {
  const d = new Date(`${iso}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

/** « sabato 27 dicembre » (avec l'année si ce n'est pas l'année en cours) */
export function jourLisible(iso, { annee = null, court = false } = {}) {
  const d = new Date(`${iso}T12:00:00Z`);
  const avecAnnee = annee ?? iso.slice(0, 4) !== jourIso().slice(0, 4);
  return new Intl.DateTimeFormat("it-IT", {
    weekday: court ? "short" : "long", day: "numeric", month: court ? "short" : "long",
    ...(avecAnnee ? { year: "numeric" } : {}), timeZone: "UTC",
  }).format(d);
}

/** « Oggi », « Domani », « Ieri » ou la date lisible */
export function jourRelatif(iso) {
  if (iso === jourIso()) return "Oggi";
  if (iso === jourIso(1)) return "Domani";
  if (iso === jourIso(-1)) return "Ieri";
  return jourLisible(iso);
}
