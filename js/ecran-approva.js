/* =====================================================================
   MENUS À APPROUVER (ecran-approva.js) — pour le droit « menu.approuver »
   Les menus envoyés par les opérateurs, du plus ancien au plus récent.
   ===================================================================== */

import { nomBoutique, nomPersonne, SERVIZI, jourRelatif } from "./etat.js";
import { html, dessiner, formaterHeure, formaterDate } from "./outils.js";
import { icone } from "./icones.js";
import { menusEnAttente, resumePlats } from "./menus.js";

export const tables = ["menus"];

export async function afficher(zone) {
  const menus = await menusEnAttente();
  dessiner(zone, html`
    <div class="titre-ecran">
      <p class="sur-titre">Responsabile</p>
      <h1>Da approvare</h1>
      <p>${menus.length ? `${menus.length} menù in attesa` : "Tutto approvato"}</p>
    </div>
    ${menus.length ? html`
      <section class="carte carte-liste">
        ${menus.map((m) => html`
          <a class="ligne-liste" href="#menu/${m.id}">
            <span class="principal">
              <strong>${nomBoutique(m.boutique)} · ${SERVIZI[m.service]}</strong>
              <span>${jourRelatif(m.jour)} · ${resumePlats(m.lignes_menu)}</span>
              <span>Inviato da ${nomPersonne(m.envoye_par)} ${sameDay(m.envoye_le) ? `alle ${formaterHeure(m.envoye_le)}` : `il ${formaterDate(m.envoye_le)}`}</span>
            </span>
            <span class="btn btn-pieno btn-petit">Rivedi</span>
          </a>`)}
      </section>` : html`
      <div class="vide">
        ${icone("approva", { classe: "grande" })}
        <h3>Nessun menù da approvare</h3>
        <p>Riceverai una notifica quando un operatore invia un menù.</p>
      </div>`}
  `);
}

function sameDay(iso) {
  return iso && new Date(iso).toDateString() === new Date().toDateString();
}
