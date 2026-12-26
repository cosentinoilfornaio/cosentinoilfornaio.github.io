/* =====================================================================
   ICÔNES (icones.js) — dessins SVG simples, au trait, de la couleur du texte
   Utilisation : html`${icone("partage")} Condividi`
   ===================================================================== */

import { html } from "./outils.js";

const TRACES = {
  oggi:       '<path d="M4 10.5 12 4l8 6.5V20a1 1 0 0 1-1 1h-5v-6h-4v6H5a1 1 0 0 1-1-1z"/>',
  approva:    '<circle cx="12" cy="12" r="8.5"/><path d="m8.3 12.2 2.5 2.5 5-5.2"/>',
  storico:    '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>',
  ricettario: '<path d="M5 4.5h10.5a3 3 0 0 1 3 3V20H8a3 3 0 0 1-3-3z"/><path d="M5 17a3 3 0 0 1 3-3h10.5M9 8.5h6"/>',
  altro:      '<circle cx="5.5" cy="12" r="1.4"/><circle cx="12" cy="12" r="1.4"/><circle cx="18.5" cy="12" r="1.4"/>',
  utente:     '<circle cx="12" cy="8.5" r="3.5"/><path d="M5 20a7 7 0 0 1 14 0"/>',
  utenti:     '<circle cx="9" cy="9" r="3.2"/><path d="M3.5 19.5a5.5 5.5 0 0 1 11 0M15.5 6.2a3 3 0 0 1 0 5.6M17.5 14.5a5.5 5.5 0 0 1 3 5"/>',
  gruppi:     '<rect x="4" y="4" width="7" height="7" rx="1.5"/><rect x="13" y="4" width="7" height="7" rx="1.5"/><rect x="4" y="13" width="7" height="7" rx="1.5"/><rect x="13" y="13" width="7" height="7" rx="1.5"/>',
  forni:      '<path d="M3.5 20h17M5 20v-7a7 7 0 0 1 14 0v7"/><path d="M9 20v-3.5a3 3 0 0 1 6 0V20"/>',
  registro:   '<path d="M7 4h8l4 4v12H7z"/><path d="M15 4v4h4M10 12h6M10 16h6"/>',
  esporta:    '<path d="M12 4v11M7.5 10.5 12 15l4.5-4.5M5 19.5h14"/>',
  piu:        '<path d="M12 5v14M5 12h14"/>',
  chiudi:     '<path d="m6 6 12 12M18 6 6 18"/>',
  foto:       '<path d="M4 8.5h3l1.6-2.5h6.8L17 8.5h3V19H4z"/><circle cx="12" cy="13.3" r="3.3"/>',
  partage:    '<path d="M12 15V4M8 7.5 12 4l4 3.5"/><path d="M8 11H6v9h12v-9h-2"/>',
  scarica:    '<path d="M12 4v11M7.5 10.5 12 15l4.5-4.5M5 19.5h14"/>',
  modifica:   '<path d="M14.5 5.5 18.5 9.5 9 19H5v-4z"/><path d="m13 7 4 4"/>',
  cestino:    '<path d="M5 7h14M10 7V5h4v2M7 7l1 13h8l1-13"/>',
  impronta:   '<path d="M7.5 18.5c1.2-2 1.5-4 1.5-6.5a3 3 0 0 1 6 0c0 2-.2 3.7-.8 5.4"/><path d="M12 12c0 3-.6 5.6-2.1 8M5 15.5c.7-1.3 1-2.6 1-3.5a6 6 0 0 1 9-5.2M18 9.4c.3.8.5 1.7.5 2.6 0 2.3-.3 4.5-1 6.5"/>',
  campana:    '<path d="M6 16.5V11a6 6 0 0 1 12 0v5.5l1.5 1.5h-15z"/><path d="M10 20.5a2.2 2.2 0 0 0 4 0"/>',
  indietro:   '<path d="M15 5 8 12l7 7"/>',
  avanti:     '<path d="m9 5 7 7-7 7"/>',
  esci:       '<path d="M14 5H6v14h8M10.5 12H20M16.5 8.5 20 12l-3.5 3.5"/>',
  chiave:     '<circle cx="8" cy="15" r="3.5"/><path d="m10.5 12.5 8-8M15.5 7.5l2 2M13.5 9.5l1.5 1.5"/>',
  occhio:     '<path d="M3 12s3.5-6 9-6 9 6 9 6-3.5 6-9 6-9-6-9-6z"/><circle cx="12" cy="12" r="2.5"/>',
  unisci:     '<path d="M6 4v5a4 4 0 0 0 4 4h8M14 9l4 4-4 4M6 20v-3"/>',
  cerca:      '<circle cx="11" cy="11" r="6"/><path d="m20 20-4.5-4.5"/>',
  calendario: '<rect x="4" y="5.5" width="16" height="14.5" rx="2"/><path d="M4 10h16M8.5 3.5v4M15.5 3.5v4"/>',
  copia:      '<rect x="8" y="8" width="11" height="11" rx="2"/><path d="M16 8V5H5v11h3"/>',
  installa:   '<rect x="7" y="3.5" width="10" height="17" rx="2"/><path d="M12 8v6M9.5 11.5 12 14l2.5-2.5"/>',
  aiuto:      '<circle cx="12" cy="12" r="8.5"/><path d="M9.7 9.6a2.4 2.4 0 0 1 4.7.6c0 1.6-2.4 2-2.4 3.6M12 16.9v.1"/>',
  guida:      '<path d="M12 6.8C10.3 5.6 7.8 5 5 5v12.8c2.8 0 5.3.6 7 1.8 1.7-1.2 4.2-1.8 7-1.8V5c-2.8 0-5.3.6-7 1.8z"/><path d="M12 6.8v12.8"/>',
  attenzione: '<path d="M12 4.5 3.5 19h17z"/><path d="M12 10v4.2M12 16.8v.1"/>',
};

export function icone(nom, { classe = "" } = {}) {
  const trace = TRACES[nom] || "";
  // Les tracés sont des constantes de ce fichier : jamais de texte venu de l'extérieur.
  return html([`<svg class="icone ${classe}" viewBox="0 0 24 24" aria-hidden="true" focusable="false">${trace}</svg>`]);
}
