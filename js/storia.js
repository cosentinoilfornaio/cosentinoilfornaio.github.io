/* =====================================================================
   LA STORY INSTAGRAM / FACEBOOK (storia.js)
   ---------------------------------------------------------------------
   Une image verticale de 1080 × 1920 pixels, dessinée dans le téléphone
   aux couleurs du site officiel : fond crème, titres à empattements,
   plats par catégorie, prix s'ils sont remplis, photo si elle existe.
   La mise en page s'adapte au nombre de plats :
     • peu de plats : une colonne, en grand ;
     • beaucoup de plats : terra et mare côte à côte.
   ===================================================================== */

import { etat, nomBoutique, jourLisible, SERVIZI } from "./etat.js";
import { formaterPrix, urlImage } from "./outils.js";

const L = 1080;
const H = 1920;
const COULEURS = {
  fond: "#FBF7EF", cacao: "#30281E", bruno: "#684A25", tenue: "#7B6B57", trait: "#DCD2C2", cercle: "rgba(104, 74, 37, 0.13)",
};
const MARGE = 90;

/** Fabrique l'image de la story d'un menu (avec ses lignes_menu). Renvoie un Blob JPEG. */
export async function creerStory(menu) {
  await chargerPolices();
  // Glitten (police du site officiel) seulement si son fichier a vraiment été chargé :
  // document.fonts.check() répond « oui » pour une police qui n'existe pas du tout.
  const glitten = [...document.fonts].some((f) => f.family.replace(/["']/g, "") === "Glitten" && f.status === "loaded");
  const titres = glitten ? '"Glitten"' : '"Gloock"';
  const [logo, photo] = await Promise.all([
    chargerImage(urlImage(etat.parametres.logo)),
    chargerImage(urlImage(menu.photo)),
  ]);

  const toile = document.createElement("canvas");
  toile.width = L;
  toile.height = H;
  const ctx = toile.getContext("2d");
  const p = { ctx, titres };

  // Fond et cercles fins (le motif du site officiel)
  ctx.fillStyle = COULEURS.fond;
  ctx.fillRect(0, 0, L, H);
  cercles(ctx, photo);

  let y = 0;
  if (photo) {
    y = dessinerPhoto(ctx, photo, menu.lignes_menu.length > 12 ? 520 : 640);
  } else {
    y = dessinerEnTete(p, logo);
  }
  y = dessinerTitre(p, menu, y, Boolean(photo));

  // Le menu, entre le titre et le pied de page
  const basMenu = H - 250;
  dessinerPlats(p, menu.lignes_menu, y + 34, basMenu);
  dessinerPied(p, menu);

  return new Promise((resoudre, rejeter) =>
    toile.toBlob((blob) => (blob ? resoudre(blob) : rejeter(new Error("Impossibile creare l'immagine."))), "image/jpeg", 0.9));
}

/* ---------------------------------------------------------------------
   Préparation
   --------------------------------------------------------------------- */

async function chargerPolices() {
  await Promise.all([
    '400 80px "Gloock"', '500 40px "Raleway"', '600 40px "Raleway"', '700 40px "Raleway"', '400 80px "Glitten"',
  ].map((p) => document.fonts.load(p).catch(() => null)));
}

/** Charge une image publique (logo, photo) ; null si absente ou illisible. */
function chargerImage(url) {
  if (!url) return Promise.resolve(null);
  return new Promise((resoudre) => {
    const image = new Image();
    image.crossOrigin = "anonymous";    // sinon le dessin ne pourrait plus être exporté
    image.onload = () => resoudre(image);
    image.onerror = () => resoudre(null);
    image.src = url;
  });
}

/* ---------------------------------------------------------------------
   Morceaux de la story
   --------------------------------------------------------------------- */

function cercles(ctx, avecPhoto) {
  ctx.save();
  ctx.strokeStyle = COULEURS.cercle;
  ctx.lineWidth = 2;
  const centres = avecPhoto ? [[L / 2, 380, [420, 470]]] : [[L - 70, 170, [250, 320]], [60, H - 120, [190, 250]]];
  for (const [x, y, rayons] of centres) {
    for (const r of rayons) {
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.stroke();
    }
  }
  ctx.restore();
}

/** Logo (s'il a été envoyé dans les réglages) ou nom « Cosentino ». Renvoie le bas. */
function dessinerEnTete({ ctx, titres }, logo) {
  if (logo) {
    const echelle = Math.min(420 / logo.width, 170 / logo.height);
    const l = logo.width * echelle;
    const h = logo.height * echelle;
    ctx.drawImage(logo, (L - l) / 2, 110, l, h);
    return 110 + h + 40;
  }
  texte(ctx, "Cosentino", L / 2, 215, { police: titres, taille: 104, couleur: COULEURS.cacao });
  texte(ctx, "IL FORNAIO", L / 2, 268, { police: '"Raleway"', poids: 700, taille: 24, couleur: COULEURS.bruno, espacement: 9 });
  return 310;
}

/** Photo du jour dans une arche (comme une vitrine). Renvoie le bas. */
function dessinerPhoto(ctx, photo, hauteur) {
  const largeur = Math.round(hauteur * 0.86);
  const x = (L - largeur) / 2;
  const y = 80;
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(x, y + largeur / 2);
  ctx.arc(x + largeur / 2, y + largeur / 2, largeur / 2, Math.PI, 0);
  ctx.lineTo(x + largeur, y + hauteur);
  ctx.lineTo(x, y + hauteur);
  ctx.closePath();
  ctx.clip();
  const echelle = Math.max(largeur / photo.width, hauteur / photo.height);
  const lp = photo.width * echelle;
  const hp = photo.height * echelle;
  ctx.drawImage(photo, x + (largeur - lp) / 2, y + (hauteur - hp) / 2, lp, hp);
  ctx.restore();
  return y + hauteur + 30;
}

/** « MENÙ DEL GIORNO », le forno, le jour et le service. Renvoie le bas. */
function dessinerTitre({ ctx, titres }, menu, y, compact) {
  const s = compact ? 0.82 : 1;
  y += 46 * s;
  texte(ctx, "MENÙ DEL GIORNO", L / 2, y, { police: '"Raleway"', poids: 700, taille: 30 * s, couleur: COULEURS.bruno, espacement: 10 * s });
  y += 92 * s;
  texte(ctx, nomBoutique(menu.boutique), L / 2, y, { police: titres, taille: 86 * s, couleur: COULEURS.cacao, largeurMax: L - 2 * MARGE });
  y += 62 * s;
  const jour = jourLisible(menu.jour, { annee: false });
  texte(ctx, `${jour.charAt(0).toUpperCase()}${jour.slice(1)} · ${SERVIZI[menu.service]}`, L / 2, y,
    { police: '"Raleway"', poids: 500, taille: 38 * s, couleur: COULEURS.tenue });
  y += 46 * s;
  filet(ctx, y);
  return y;
}

/** Un trait fin avec un petit losange au milieu. */
function filet(ctx, y) {
  ctx.save();
  ctx.strokeStyle = COULEURS.trait;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(L / 2 - 170, y);
  ctx.lineTo(L / 2 - 18, y);
  ctx.moveTo(L / 2 + 18, y);
  ctx.lineTo(L / 2 + 170, y);
  ctx.stroke();
  ctx.fillStyle = COULEURS.bruno;
  ctx.beginPath();
  ctx.moveTo(L / 2, y - 7);
  ctx.lineTo(L / 2 + 7, y);
  ctx.lineTo(L / 2, y + 7);
  ctx.lineTo(L / 2 - 7, y);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function dessinerPied({ ctx, titres }, menu) {
  const boutique = etat.boutiques.find((b) => b.id === menu.boutique);
  let y = H - 190;
  filet(ctx, y);
  y += 62;
  // Les comptes des réglages (« Impostazioni › La storia ») : Instagram · page Facebook
  const comptes = [etat.parametres.instagram, etat.parametres.facebook].map((t) => (t || "").trim()).filter(Boolean).join("  ·  ");
  if (comptes) texte(ctx, comptes, L / 2, y, { police: '"Raleway"', poids: 700, taille: 32, couleur: COULEURS.bruno, espacement: 2, largeurMax: L - 2 * MARGE });
  y += 46;
  if (boutique?.adresse) texte(ctx, boutique.adresse, L / 2, y, { police: '"Raleway"', poids: 500, taille: 27, couleur: COULEURS.tenue, largeurMax: L - 2 * MARGE });
  y += 56;
  texte(ctx, etat.parametres.slogan || "Il buono dal Cilento", L / 2, y, { police: titres, taille: 40, couleur: COULEURS.cacao });
}

/* ---------------------------------------------------------------------
   Les plats : on essaie la mise en page la plus grande qui tient
   --------------------------------------------------------------------- */

const GROUPES = [
  { titre: "Primi", sections: [["primo_terra", "di terra"], ["primo_mare", "di mare"]] },
  { titre: "Secondi", sections: [["secondo_terra", "di terra"], ["secondo_mare", "di mare"]] },
  { titre: "Contorni", sections: [["contorno", ""]] },
];

function dessinerPlats(p, lignes, haut, bas) {
  const disponible = bas - haut;
  const blocs = preparerBlocs(lignes);
  // 1. Une colonne, en grand ; 2. sinon, deux colonnes ; on réduit jusqu'à ce que ça tienne
  for (const colonnes of [1, 2]) {
    for (let s = 1; s >= (colonnes === 1 ? 0.84 : 0.56); s -= 0.04) {
      const hauteur = mesurer(p, blocs, colonnes, s);
      if (hauteur <= disponible) {
        dessinerBlocs(p, blocs, colonnes, s, haut + (disponible - hauteur) / 2);
        return;
      }
    }
  }
  dessinerBlocs(p, blocs, 2, 0.56, haut);   // très long menu : on écrit quand même
}

/** Les groupes non vides : [{ titre, colonnes: [{ sous, lignes }] }] */
function preparerBlocs(lignes) {
  return GROUPES.map((g) => ({
    titre: g.titre,
    colonnes: g.sections
      .map(([section, sous]) => ({ sous, lignes: lignes.filter((l) => l.section === section) }))
      .filter((c) => c.lignes.length),
  })).filter((g) => g.colonnes.length);
}

/** Les colonnes réellement dessinées pour un groupe, selon la mise en page. */
function colonnesDuGroupe(groupe, colonnes) {
  if (colonnes === 1) {
    // Une colonne : terra puis mare, l'un sous l'autre, avec leur sous-titre
    return [groupe.colonnes.map((c) => ({ ...c, sous: groupe.colonnes.length > 1 ? c.sous : "" }))];
  }
  if (groupe.colonnes.length === 2) return groupe.colonnes.map((c) => [c]);
  // Une seule section (ex. contorni) : on la coupe en deux colonnes
  const seule = groupe.colonnes[0];
  if (seule.lignes.length <= 3) return [[{ ...seule, sous: "" }]];
  const moitie = Math.ceil(seule.lignes.length / 2);
  return [[{ sous: "", lignes: seule.lignes.slice(0, moitie) }], [{ sous: "", lignes: seule.lignes.slice(moitie) }]];
}

const tailles = (s) => ({
  groupe: 58 * s, sous: 24 * s, plat: 40 * s, prix: 32 * s, interligne: 1.28,
  apresGroupe: 26 * s, apresSous: 18 * s, entrePlats: 14 * s, entreGroupes: 44 * s,
});

function mesurer(p, blocs, colonnes, s) {
  const t = tailles(s);
  let total = 0;
  blocs.forEach((g, i) => {
    if (i) total += t.entreGroupes;
    total += t.groupe + t.apresGroupe;
    const cols = colonnesDuGroupe(g, colonnes);
    const largeur = largeurColonne(cols.length);
    total += Math.max(...cols.map((col) => hauteurColonne(p, col, largeur, t)));
  });
  return total;
}

function largeurColonne(nombre) {
  return nombre === 1 ? L - 2 * MARGE : (L - 2 * MARGE - 50) / 2;
}

function hauteurColonne(p, col, largeur, t) {
  let h = 0;
  col.forEach((partie, i) => {
    if (i) h += t.entrePlats * 2;
    if (partie.sous) h += t.sous + t.apresSous;
    for (const ligne of partie.lignes) {
      h += lignesDuPlat(p, ligne, largeur, t).length * t.plat * t.interligne + t.entrePlats;
    }
  });
  return h;
}

function lignesDuPlat({ ctx }, ligne, largeur, t) {
  ctx.font = `500 ${t.plat}px "Raleway"`;
  // Le prix forme un seul « mot » (espaces insécables) : il ne se coupe jamais en deux
  const prix = formaterPrix(ligne.prix).replace(/\s/g, "\u00A0");
  return couper(ctx, prix ? `${ligne.nom} ·\u00A0${prix}` : ligne.nom, largeur);
}

function dessinerBlocs(p, blocs, colonnes, s, y) {
  const { ctx, titres } = p;
  const t = tailles(s);
  blocs.forEach((g, i) => {
    if (i) y += t.entreGroupes;
    y += t.groupe;
    texte(ctx, g.titre, L / 2, y, { police: titres, taille: t.groupe, couleur: COULEURS.bruno });
    y += t.apresGroupe;
    const cols = colonnesDuGroupe(g, colonnes);
    const largeur = largeurColonne(cols.length);
    let basGroupe = y;
    cols.forEach((col, c) => {
      const centre = cols.length === 1 ? L / 2 : MARGE + largeur / 2 + c * (largeur + 50);
      let yc = y;
      col.forEach((partie, k) => {
        if (k) yc += t.entrePlats * 2;
        if (partie.sous) {
          yc += t.sous;
          texte(ctx, partie.sous.toUpperCase(), centre, yc, { police: '"Raleway"', poids: 700, taille: t.sous, couleur: COULEURS.tenue, espacement: 6 * s });
          yc += t.apresSous;
        }
        for (const ligne of partie.lignes) {
          const morceaux = lignesDuPlat(p, ligne, largeur, t);
          for (const morceau of morceaux) {
            yc += t.plat * t.interligne;
            textePlat(ctx, morceau, centre, yc - t.plat * 0.28, t);
          }
          yc += t.entrePlats;
        }
      });
      basGroupe = Math.max(basGroupe, yc);
    });
    y = basGroupe;
  });
}

/** Un nom de plat ; le prix (après « · ») s'écrit en brun. */
function textePlat(ctx, morceau, centre, y, t) {
  const [nom, prix] = morceau.startsWith("·\u00A0") ? ["", morceau.slice(2)] : morceau.split(" ·\u00A0");
  ctx.font = `500 ${t.plat}px "Raleway"`;
  if (!prix) {
    texte(ctx, nom, centre, y, { police: '"Raleway"', poids: 500, taille: t.plat, couleur: COULEURS.cacao });
    return;
  }
  const lNom = ctx.measureText(`${nom}  `).width;
  ctx.font = `600 ${t.prix}px "Raleway"`;
  const lPrix = ctx.measureText(prix).width;
  const depart = centre - (lNom + lPrix) / 2;
  ctx.textAlign = "left";
  ctx.fillStyle = COULEURS.cacao;
  ctx.font = `500 ${t.plat}px "Raleway"`;
  ctx.fillText(nom, depart, y);
  ctx.fillStyle = COULEURS.bruno;
  ctx.font = `600 ${t.prix}px "Raleway"`;
  ctx.fillText(prix, depart + lNom, y);
}

/* ---------------------------------------------------------------------
   Texte : centré, espacement des lettres, coupure en lignes
   --------------------------------------------------------------------- */

function texte(ctx, contenu, x, y, { police, poids = 400, taille, couleur, espacement = 0, largeurMax = 0 }) {
  let t = taille;
  ctx.font = `${poids} ${t}px ${police}`;
  // Trop long pour la largeur permise : on réduit la taille
  while (largeurMax && largeurTexte(ctx, contenu, espacement) > largeurMax && t > 12) {
    t -= 2;
    ctx.font = `${poids} ${t}px ${police}`;
  }
  ctx.fillStyle = couleur;
  ctx.textBaseline = "alphabetic";
  if (!espacement) {
    ctx.textAlign = "center";
    ctx.fillText(contenu, x, y);
    return;
  }
  // Espacement manuel des lettres (pris en charge par tous les navigateurs)
  const largeur = largeurTexte(ctx, contenu, espacement);
  let cx = x - largeur / 2;
  ctx.textAlign = "left";
  for (const lettre of contenu) {
    ctx.fillText(lettre, cx, y);
    cx += ctx.measureText(lettre).width + espacement;
  }
}

function largeurTexte(ctx, contenu, espacement) {
  return ctx.measureText(contenu).width + espacement * Math.max(0, [...contenu].length - 1);
}

/** Coupe un texte en lignes qui tiennent dans la largeur (2 lignes au plus pour un plat). */
function couper(ctx, contenu, largeur) {
  const mots = contenu.split(/ +/);     // espaces ordinaires seulement (pas les insécables)
  const lignes = [];
  let courante = "";
  for (const mot of mots) {
    const essai = courante ? `${courante} ${mot}` : mot;
    if (ctx.measureText(essai).width <= largeur || !courante) courante = essai;
    else {
      lignes.push(courante);
      courante = mot;
    }
  }
  if (courante) lignes.push(courante);
  // Le prix reste avec le dernier mot : « · 7,50 € » ne commence jamais une ligne
  for (let i = 1; i < lignes.length; i++) {
    if (lignes[i].startsWith("·\u00A0") && lignes[i - 1].includes(" ")) {
      const mots2 = lignes[i - 1].split(" ");
      lignes[i] = `${mots2.pop()} ${lignes[i]}`;
      lignes[i - 1] = mots2.join(" ");
    }
  }
  return lignes.filter(Boolean);
}
