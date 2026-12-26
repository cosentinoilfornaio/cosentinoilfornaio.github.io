/* =====================================================================
   GRUPPI (ecran-gruppi.js) — droit « utilisateurs.gerer »
   Les groupes d'utilisateurs et leurs droits. Les 3 groupes de base
   (Operatore, Responsabile, Amministratore) ne se suppriment pas ;
   l'Amministratore garde toujours la gestion des comptes.
   ===================================================================== */

import { etat, DROITS } from "./etat.js";
import { html, dessiner, avviso, signalerErreur, ouvrirFenetre, fermerFenetre, confirmer, sansAccents, verifier } from "./outils.js";
import { icone } from "./icones.js";

export async function afficher(zone) {
  const [groupes, utilisateurs] = await Promise.all([
    etat.sb.from("groupes").select("*").order("nom"),
    etat.sb.from("utilisateurs").select("email, groupe, actif"),
  ]);
  if (groupes.error) throw groupes.error;
  etat.groupes = groupes.data;
  const membres = (id) => (utilisateurs.data || []).filter((u) => u.groupe === id && u.actif).length;

  dessiner(zone, html`
    <div class="titre-ecran">
      <p class="sur-titre"><a href="#altro">Altro</a> · Amministrazione</p>
      <h1>Gruppi e diritti</h1>
      <p>Ogni utente appartiene a un gruppo; il gruppo decide cosa può fare.</p>
    </div>
    <p><button class="btn btn-pieno" type="button" data-action="nouveau">${icone("piu")} Nuovo gruppo</button></p>
    ${groupes.data.map((g) => html`
      <button class="carte ligne-liste" type="button" data-groupe="${g.id}">
        <span class="principal">
          <strong>${g.nom} ${g.systeme ? html`<span class="etiquette">di base</span>` : ""}</strong>
          <span>${g.description || "—"}</span>
          <span>${g.droits.length ? DROITS.filter((d) => g.droits.includes(d.id)).map((d) => d.titre).join(" · ") : "Nessun diritto"}</span>
        </span>
        <span class="droite">${membres(g.id)} ${membres(g.id) === 1 ? "persona" : "persone"}</span>
      </button>`)}
  `);

  zone.onclick = (evenement) => {
    if (evenement.target.closest('[data-action="nouveau"]')) return editer(zone, null, 0);
    const carte = evenement.target.closest("[data-groupe]");
    if (carte) editer(zone, groupes.data.find((g) => g.id === carte.dataset.groupe), membres(carte.dataset.groupe));
  };
}

function editer(zone, groupe, nombreMembres) {
  const fenetre = ouvrirFenetre(html`
    <form class="formulaire" novalidate>
      <h2>${groupe ? groupe.nom : "Nuovo gruppo"}</h2>
      <label for="g-nom">Nome del gruppo</label>
      <input id="g-nom" name="nom" value="${groupe?.nom || ""}" maxlength="60" required ${groupe?.systeme ? "disabled" : ""} ${groupe ? "" : "autofocus"}>
      ${groupe?.systeme ? html`<p class="aide">Gruppo di base: il nome non si cambia, i diritti sì.</p>` : ""}
      <label for="g-description">Descrizione</label>
      <input id="g-description" name="description" value="${groupe?.description || ""}" maxlength="200" placeholder="Es.: cucina di Via delle Sirene">
      <label>Diritti</label>
      <div class="cases">
        ${DROITS.map((d) => html`
          <label class="case"><input type="checkbox" name="droits" value="${d.id}" ${groupe?.droits.includes(d.id) ? "checked" : ""}>
            <span><strong>${d.titre}</strong><small>${d.aide}</small></span></label>`)}
      </div>
      <p class="erreur" role="alert" hidden></p>
      <div class="actions">
        ${groupe && !groupe.systeme ? html`<button type="button" class="btn btn-danger-contour" data-action="supprimer" ${nombreMembres ? "disabled" : ""}>Elimina</button>` : ""}
        <button type="button" class="btn btn-contour" data-fermer>Annulla</button>
        <button type="submit" class="btn btn-pieno">Salva</button>
      </div>
      ${groupe && !groupe.systeme && nombreMembres ? html`<p class="aide">Per eliminarlo, sposta prima i suoi ${nombreMembres} utenti in un altro gruppo.</p>` : ""}
    </form>`);
  const form = fenetre.querySelector("form");
  const erreur = form.querySelector(".erreur");

  form.onclick = async (evenement) => {
    if (evenement.target.closest('[data-action="supprimer"]')
        && await confirmer(`Eliminare il gruppo «${groupe.nom}»?`, { bouton: "Elimina", danger: true })) {
      try {
        verifier(await etat.sb.from("groupes").delete().eq("id", groupe.id).select("id"));
        fermerFenetre();
        avviso("Gruppo eliminato.");
        await afficher(zone);
      } catch (e) { signalerErreur(e); }
    }
  };

  form.onsubmit = async (evenement) => {
    evenement.preventDefault();
    erreur.hidden = true;
    const nom = groupe?.systeme ? groupe.nom : form.elements.nom.value.trim();
    const description = form.elements.description.value.trim();
    const droits = [...form.querySelectorAll('input[name="droits"]:checked')].map((c) => c.value);
    if (!nom) { erreur.textContent = "Scrivi il nome del gruppo."; erreur.hidden = false; return; }
    try {
      if (groupe) {
        verifier(await etat.sb.from("groupes").update({ nom, description, droits }).eq("id", groupe.id).select("id"));
      } else {
        let id = sansAccents(nom).replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 36) || "gruppo";
        if (etat.groupes.some((g) => g.id === id)) id = `${id}-${Date.now().toString(36).slice(-4)}`;
        verifier(await etat.sb.from("groupes").insert({ id, nom, description, droits }).select("id"));
      }
      fermerFenetre();
      avviso("Gruppo salvato ✓");
      // Mes propres droits ont peut-être changé
      const { data } = await etat.sb.rpc("mes_droits");
      if (data) etat.droits = data;
      await afficher(zone);
    } catch (e) {
      erreur.textContent = e.code === "23505" ? "Esiste già un gruppo con questo nome." : e.message;
      erreur.hidden = false;
    }
  };
}
