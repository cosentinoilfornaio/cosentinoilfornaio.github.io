/* =====================================================================
   GUIDA (ecran-guida.js) : la guide d'utilisation, par chapitres
     #guida              la liste des chapitres, avec une recherche
     #guida/<chapitre>   un chapitre, avec précédent / suivant
   Le contenu est dans aide.js ; chacun ne voit que les chapitres de ses droits.
   ===================================================================== */

import { html, dessiner, sansAccents } from "./outils.js";
import { icone } from "./icones.js";
import { capitoliPermessi, testoCapitolo } from "./aide.js";

export async function afficher(zone, [idCapitolo] = []) {
  const capitoli = capitoliPermessi();
  const indice = capitoli.findIndex((c) => c.id === idCapitolo);
  if (indice < 0) afficherSommaire(zone, capitoli);
  else afficherCapitolo(zone, capitoli, indice);
}

function afficherSommaire(zone, capitoli) {
  dessiner(zone, html`
    <div class="titre-ecran">
      <p class="sur-titre">Aiuto</p>
      <h1>Guida all'uso</h1>
      <p>Come funziona l'app, capitolo per capitolo. In ogni pagina il pulsante <strong>?</strong> in alto
        spiega cosa puoi fare lì.</p>
    </div>
    <div class="recherche">${icone("cerca")}
      <input id="cerca-guida" type="search" placeholder="Cerca nella guida (es. password)" aria-label="Cerca nella guida">
    </div>
    <nav class="menu-altro guida-capitoli mt" aria-label="Capitoli">
      ${capitoli.map((c, i) => html`
        <a class="tuile" href="#guida/${c.id}" data-capitolo="${c.id}">${icone(c.icone)}
          <span><strong><span class="numero">${i + 1}</span>${c.titre}</strong><span>${c.resume}</span></span></a>`)}
    </nav>
    <div class="vide" id="guida-vuota" hidden>
      <h3>Nessun capitolo trovato</h3>
      <p>Prova con un'altra parola, o chiedi al tuo responsabile.</p>
    </div>
  `);

  // Recherche dans les titres et le texte des chapitres, sans tenir compte des accents
  const textes = new Map(capitoli.map((c) => [c.id, testoCapitolo(c)]));
  zone.querySelector("#cerca-guida").oninput = (evenement) => {
    const mots = sansAccents(evenement.target.value).split(/\s+/).filter(Boolean);
    let visibles = 0;
    for (const tuile of zone.querySelectorAll("[data-capitolo]")) {
      const trouve = mots.every((mot) => textes.get(tuile.dataset.capitolo).includes(mot));
      tuile.hidden = !trouve;
      if (trouve) visibles += 1;
    }
    zone.querySelector("#guida-vuota").hidden = visibles > 0;
  };
}

function afficherCapitolo(zone, capitoli, indice) {
  const capitolo = capitoli[indice];
  const precedent = capitoli[indice - 1];
  const suivant = capitoli[indice + 1];
  dessiner(zone, html`
    <div class="titre-ecran">
      <p class="sur-titre"><a href="#guida">Guida all'uso</a> · ${indice + 1} di ${capitoli.length}</p>
      <h1>${capitolo.titre}</h1>
      <p>${capitolo.resume}</p>
    </div>
    <article class="carte guida-testo">${capitolo.corps()}</article>
    <nav class="guida-nav" aria-label="Altri capitoli">
      ${precedent ? html`
        <a class="tuile tuile-piccola" href="#guida/${precedent.id}">${icone("indietro")}
          <span><span>Capitolo precedente</span><strong>${precedent.titre}</strong></span></a>` : html`<span></span>`}
      ${suivant ? html`
        <a class="tuile tuile-piccola guida-suivant" href="#guida/${suivant.id}">
          <span><span>Capitolo seguente</span><strong>${suivant.titre}</strong></span>${icone("avanti")}</a>` : ""}
    </nav>
    <p class="centre mt"><a class="btn btn-doux btn-petit" href="#guida">${icone("guida")} Tutti i capitoli</a></p>
  `);
}
