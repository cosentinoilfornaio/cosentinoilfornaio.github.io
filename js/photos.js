/* =====================================================================
   PHOTOS (photos.js)
   ---------------------------------------------------------------------
   La photo est réduite et compressée DANS le téléphone, puis envoyée
   dans Supabase Storage : rapide même avec une connexion faible.
   Réglages dans js/config.js (CONFIG.photo).
   ===================================================================== */

import { etat } from "./etat.js";

/** Réduit et compresse la photo choisie. Renvoie un fichier WebP (ou JPEG si WebP impossible). */
export async function preparerPhoto(fichier) {
  if (!fichier.type.startsWith("image/")) throw new Error("Il file scelto non è una foto.");

  // La photo, tournée dans le bon sens (informations EXIF du téléphone)
  const image = await createImageBitmap(fichier, { imageOrientation: "from-image" });
  const echelle = Math.min(1, CONFIG.photo.tailleMax / Math.max(image.width, image.height));
  const toile = document.createElement("canvas");
  toile.width = Math.round(image.width * echelle);
  toile.height = Math.round(image.height * echelle);
  toile.getContext("2d").drawImage(image, 0, 0, toile.width, toile.height);
  image.close();

  // On baisse la qualité jusqu'à passer sous le poids maximal
  const poidsMax = CONFIG.photo.poidsMaxKo * 1024;
  for (const format of ["image/webp", "image/jpeg"]) {
    for (const qualite of [0.85, 0.75, 0.65, 0.55, 0.45]) {
      const blob = await new Promise((resoudre) => toile.toBlob(resoudre, format, qualite));
      if (!blob || blob.type !== format) break;            // format non pris en charge
      if (blob.size <= poidsMax || qualite === 0.45) return blob;
    }
  }
  throw new Error("Impossibile preparare la foto su questo telefono.");
}

/**
 * Envoie une image dans le stockage et renvoie son chemin.
 *   dossier : « foto/SIRENE », « foto/ricettario », « marchio »…
 * Les règles de la base n'autorisent chacun qu'à écrire dans ses dossiers.
 */
export async function envoyerImage(blob, dossier) {
  const extension = { "image/webp": "webp", "image/png": "png" }[blob.type] || "jpg";
  const chemin = `${dossier}/${crypto.randomUUID()}.${extension}`;
  const { error } = await etat.sb.storage.from(CONFIG.bucket).upload(chemin, blob, {
    contentType: blob.type,
    cacheControl: "31536000",   // le fichier ne change jamais : gardé 1 an par les navigateurs
    upsert: false,
  });
  if (error) throw error;
  return chemin;
}
