/* =====================================================================
   EXPORTS (excel.js) : Excel (.xlsx), CSV et SQL, fabriqués dans le navigateur
   ---------------------------------------------------------------------
   Aucune bibliothèque externe : un fichier .xlsx n'est qu'un dossier zippé
   de quelques fichiers XML, écrits ici à la main.

   Une « feuille » se décrit ainsi :
     {
       nom: "Clienti",
       colonnes: [
         { titre: "Cognome", cle: "nom" },
         { titre: "Creato il", cle: "cree_le", type: "date" },
         { titre: "Forno", valeur: (ligne) => nomBoutique(ligne.id_boutique) },
       ],
       lignes: [ {…}, {…} ],
     }
   Types de colonne : "texte" (par défaut), "nombre", "euro", "date", "booleen".

   Utilisation :
     telecharger("clienti.xlsx", creerXlsx([feuille]));
     telecharger("clienti.csv", creerCsv(feuille));
     telecharger("backup.sql", creerSql([{ table: "public.clients", lignes }], "titre"));
   ===================================================================== */


/* =====================================================================
   1. EXCEL (.xlsx)
   ===================================================================== */

export function creerXlsx(feuilles) {
  const fichiers = [
    ["[Content_Types].xml", typesDeContenu(feuilles.length)],
    ["_rels/.rels", RELATIONS_RACINE],
    ["xl/workbook.xml", classeur(feuilles)],
    ["xl/_rels/workbook.xml.rels", relationsClasseur(feuilles.length)],
    ["xl/styles.xml", STYLES],
    ...feuilles.map((feuille, i) => [`xl/worksheets/sheet${i + 1}.xml`, feuilleXml(feuille)]),
  ];
  return new Blob(zipper(fichiers), {
    type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  });
}

/* Numéros de style (voir STYLES plus bas) */
const STYLE_ENTETE = 1;   // gras
const STYLE_DATE = 2;     // 23/12/2026 07:42
const STYLE_EURO = 3;     // 2,50

const STYLES = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
<numFmts count="1"><numFmt numFmtId="164" formatCode="dd/mm/yyyy hh:mm"/></numFmts>
<fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts>
<fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills>
<borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders>
<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>
<cellXfs count="4">
<xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>
<xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1"/>
<xf numFmtId="164" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/>
<xf numFmtId="4" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/>
</cellXfs>
<cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles>
</styleSheet>`;

const RELATIONS_RACINE = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>
</Relationships>`;

function typesDeContenu(nombre) {
  const feuilles = Array.from({ length: nombre }, (_, i) =>
    `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`
  ).join("");
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
<Default Extension="xml" ContentType="application/xml"/>
<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>
<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>
${feuilles}
</Types>`;
}

function classeur(feuilles) {
  const noms = feuilles.map((f, i) => nomDeFeuille(f.nom, i));
  const onglets = noms.map((nom, i) => `<sheet name="${xml(nom)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join("");
  // Zone des filtres automatiques (Excel l'attend pour chaque feuille filtrée)
  const filtres = feuilles.map((f, i) => (f.lignes.length && f.colonnes.length
    ? `<definedName name="_xlnm._FilterDatabase" localSheetId="${i}" hidden="1">'${xml(noms[i].replace(/'/g, "''"))}'!$A$1:$${colonne(f.colonnes.length - 1)}$${f.lignes.length + 1}</definedName>`
    : "")).join("");
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
<sheets>${onglets}</sheets>
${filtres ? `<definedNames>${filtres}</definedNames>` : ""}
</workbook>`;
}

function relationsClasseur(nombre) {
  const feuilles = Array.from({ length: nombre }, (_, i) =>
    `<Relationship Id="rId${i + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`
  ).join("");
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
${feuilles}
<Relationship Id="rIdStyles" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>
</Relationships>`;
}

/** Une feuille : ligne de titres en gras et figée, filtres, largeur des colonnes adaptée. */
function feuilleXml({ colonnes, lignes }) {
  const largeurs = colonnes.map((c) => {
    const exemples = lignes.slice(0, 300).map((l) => texteAffiche(valeurDe(l, c), c.type).length);
    return Math.min(60, Math.max(8, c.titre.length, ...exemples) + 2);
  });
  const entete = `<row r="1">${colonnes.map((c, j) => celluleTexte(`${colonne(j)}1`, c.titre, STYLE_ENTETE)).join("")}</row>`;
  const corps = lignes.map((ligne, i) => {
    const r = i + 2;
    return `<row r="${r}">${colonnes.map((c, j) => cellule(`${colonne(j)}${r}`, valeurDe(ligne, c), c.type)).join("")}</row>`;
  }).join("");
  const filtre = lignes.length && colonnes.length
    ? `<autoFilter ref="A1:${colonne(colonnes.length - 1)}${lignes.length + 1}"/>` : "";

  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
<sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>
${colonnes.length ? `<cols>${largeurs.map((l, j) => `<col min="${j + 1}" max="${j + 1}" width="${l}" customWidth="1"/>`).join("")}</cols>` : ""}
<sheetData>${entete}${corps}</sheetData>
${filtre}
</worksheet>`;
}

function cellule(ref, valeur, type) {
  if (valeur === null || valeur === undefined || valeur === "") return "";
  if ((type === "nombre" || type === "euro") && Number.isFinite(Number(valeur))) {
    return `<c r="${ref}"${type === "euro" ? ` s="${STYLE_EURO}"` : ""}><v>${Number(valeur)}</v></c>`;
  }
  if (type === "date") {
    const serie = dateExcel(valeur);
    if (serie !== null) return `<c r="${ref}" s="${STYLE_DATE}"><v>${serie}</v></c>`;
  }
  return celluleTexte(ref, texteAffiche(valeur, type));
}

function celluleTexte(ref, texte, style = 0) {
  const contenu = xml(String(texte).slice(0, 32767));   // limite d'Excel par cellule
  return `<c r="${ref}" t="inlineStr"${style ? ` s="${style}"` : ""}><is><t xml:space="preserve">${contenu}</t></is></c>`;
}

/** Excel compte les jours depuis le 30/12/1899 ; on écrit l'heure italienne. */
const PARTIES_ROME = new Intl.DateTimeFormat("en-GB", {
  timeZone: "Europe/Rome", year: "numeric", month: "2-digit", day: "2-digit",
  hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23",
});

function dateExcel(valeur) {
  const date = new Date(valeur);
  if (Number.isNaN(date.getTime())) return null;
  const p = Object.fromEntries(PARTIES_ROME.formatToParts(date).map((x) => [x.type, Number(x.value)]));
  const commeUtc = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second);
  return (commeUtc - Date.UTC(1899, 11, 30)) / 86400000;
}

/** 0 → A, 25 → Z, 26 → AA */
function colonne(index) {
  let nom = "";
  for (let n = index + 1; n > 0; n = Math.floor((n - 1) / 26)) {
    nom = String.fromCharCode(65 + ((n - 1) % 26)) + nom;
  }
  return nom;
}

/** Nom d'onglet accepté par Excel : 31 caractères, sans []:*?/\ */
function nomDeFeuille(nom, index) {
  return (String(nom || `Foglio${index + 1}`).replace(/[[\]:*?/\\]/g, " ").slice(0, 31)) || `Foglio${index + 1}`;
}

/** Protège un texte pour le XML (et retire les caractères interdits). */
function xml(texte) {
  return String(texte)
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\uFFFE\uFFFF]/g, "")
    .replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
}


/* =====================================================================
   2. CSV (pour les autres logiciels)
   Point-virgule, virgule décimale et BOM UTF-8 : ce qu'attend Excel en Italie.
   ===================================================================== */

export function creerCsv({ colonnes, lignes }) {
  const champ = (texte) => (/[";\r\n]/.test(texte) ? `"${texte.replace(/"/g, '""')}"` : texte);
  const valeurCsv = (ligne, c) => {
    const v = valeurDe(ligne, c);
    if (v === null || v === undefined) return "";
    if ((c.type === "nombre" || c.type === "euro") && Number.isFinite(Number(v))) return String(v).replace(".", ",");
    return texteAffiche(v, c.type);
  };
  const texte = [
    colonnes.map((c) => champ(c.titre)).join(";"),
    ...lignes.map((ligne) => colonnes.map((c) => champ(valeurCsv(ligne, c))).join(";")),
  ].join("\r\n");
  return new Blob(["\uFEFF" + texte + "\r\n"], { type: "text/csv;charset=utf-8" });
}


/* =====================================================================
   3. SQL (sauvegarde restaurable)
   Même format que la sauvegarde automatique (outils/sauvegarde.py).
   ===================================================================== */

export function creerSql(tables, titre) {
  const lignes = [
    `-- ${titre}`,
    "--",
    "-- RESTAURATION (sur un projet Supabase neuf, après supabase-setup.sql) :",
    "--   Supabase > SQL Editor > coller ce fichier > Run.",
    "--   ⚠️ Le contenu actuel des tables ci-dessous est REMPLACÉ par celui de la sauvegarde.",
    "--   Les comptes de connexion (mots de passe) ne sont pas inclus : recréez-les",
    "--   (Authentication > Users) avec les mêmes emails. Les photos restent dans Storage.",
    "",
    "begin;",
    "set local session_replication_role = replica;   -- pas de contrôles ni de journal pendant la restauration",
  ];
  for (const { table, lignes: rangs } of tables) {
    lignes.push("", `-- ${table} : ${rangs.length} ligne(s)`, `delete from ${table};`);
    if (!rangs.length) continue;
    const colonnes = Object.keys(rangs[0]);
    for (const rang of rangs) {
      lignes.push(`insert into ${table} (${colonnes.join(", ")}) values (${colonnes.map((c) => litteralSql(rang[c])).join(", ")});`);
    }
  }
  lignes.push(
    "",
    "select setval('public.journal_id_seq', greatest(coalesce((select max(id) from public.journal), 0), 1));",
    "commit;",
    "",
  );
  return new Blob([lignes.join("\n")], { type: "application/sql;charset=utf-8" });
}

function litteralSql(valeur) {
  if (valeur === null || valeur === undefined) return "null";
  if (typeof valeur === "boolean") return valeur ? "true" : "false";
  if (typeof valeur === "number") return String(valeur);
  if (Array.isArray(valeur)) return valeur.length ? `array[${valeur.map(litteralSql).join(", ")}]::text[]` : "'{}'::text[]";
  if (typeof valeur === "object") return `${texteSql(JSON.stringify(valeur))}::jsonb`;
  return texteSql(String(valeur));
}

const texteSql = (texte) => `'${texte.replace(/'/g, "''")}'`;


/* =====================================================================
   4. OUTILS COMMUNS
   ===================================================================== */

function valeurDe(ligne, colonne) {
  return colonne.valeur ? colonne.valeur(ligne) : ligne[colonne.cle];
}

/** Valeur lisible : oui/non, dates à l'italienne, objets en JSON. */
function texteAffiche(valeur, type) {
  if (valeur === null || valeur === undefined) return "";
  if (type === "booleen" || typeof valeur === "boolean") return valeur ? "sì" : "no";
  if (type === "date") {
    const date = new Date(valeur);
    if (!Number.isNaN(date.getTime())) {
      return new Intl.DateTimeFormat("it-IT", {
        day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit", timeZone: "Europe/Rome",
      }).format(date).replace(",", "");
    }
  }
  if (typeof valeur === "object") return JSON.stringify(valeur);
  return String(valeur);
}

/* ---- Le format ZIP, en mode « stocké » (sans compression) ----------- */

const TABLE_CRC = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});

function crc32(octets) {
  let crc = 0xffffffff;
  for (const octet of octets) crc = TABLE_CRC[(crc ^ octet) & 0xff] ^ (crc >>> 8);
  return (crc ^ 0xffffffff) >>> 0;
}

/** Renvoie les morceaux d'un fichier ZIP (à passer à new Blob). */
function zipper(fichiers) {
  const encodeur = new TextEncoder();
  const morceaux = [];
  const repertoire = [];
  let position = 0;

  for (const [nom, contenu] of fichiers) {
    const nomOctets = encodeur.encode(nom);
    const donnees = encodeur.encode(contenu);
    const crc = crc32(donnees);

    const local = new DataView(new ArrayBuffer(30));
    local.setUint32(0, 0x04034b50, true);         // signature « en-tête local »
    local.setUint16(4, 20, true);                 // version 2.0
    local.setUint16(6, 0x0800, true);             // noms en UTF-8
    local.setUint16(8, 0, true);                  // stocké, sans compression
    local.setUint16(12, 0x21, true);              // date : 01/01/1980
    local.setUint32(14, crc, true);
    local.setUint32(18, donnees.length, true);
    local.setUint32(22, donnees.length, true);
    local.setUint16(26, nomOctets.length, true);
    morceaux.push(local, nomOctets, donnees);

    const central = new DataView(new ArrayBuffer(46));
    central.setUint32(0, 0x02014b50, true);       // signature « répertoire central »
    central.setUint16(4, 20, true);
    central.setUint16(6, 20, true);
    central.setUint16(8, 0x0800, true);
    central.setUint16(14, 0x21, true);
    central.setUint32(16, crc, true);
    central.setUint32(20, donnees.length, true);
    central.setUint32(24, donnees.length, true);
    central.setUint16(28, nomOctets.length, true);
    central.setUint32(42, position, true);        // où commence le fichier
    repertoire.push(central, nomOctets);

    position += 30 + nomOctets.length + donnees.length;
  }

  const tailleRepertoire = repertoire.reduce((total, m) => total + m.byteLength, 0);
  const fin = new DataView(new ArrayBuffer(22));
  fin.setUint32(0, 0x06054b50, true);             // signature « fin du répertoire »
  fin.setUint16(8, fichiers.length, true);
  fin.setUint16(10, fichiers.length, true);
  fin.setUint32(12, tailleRepertoire, true);
  fin.setUint32(16, position, true);
  return [...morceaux, ...repertoire, fin];
}
