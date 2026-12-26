/* =====================================================================
   UTENTI (ecran-utenti.js) — droit « utilisateurs.gerer »
   ---------------------------------------------------------------------
   Créer un compte : l'administrateur remplit la fiche (nom, email,
   groupe, forni) ; la fonction Supabase « gestione-utenti » crée le
   compte de connexion avec un mot de passe PROVISOIRE, affiché une seule
   fois. Au premier accès, la personne choisit son propre mot de passe.
   Désactiver (jamais supprimer : l'historique reste), réinitialiser le
   mot de passe, retirer les empreintes (téléphone perdu).
   ===================================================================== */

import { etat, nomBoutique, nomGroupe } from "./etat.js";
import {
  html, dessiner, avviso, signalerErreur, ouvrirFenetre, fermerFenetre, confirmer, emailValide, initiales,
  verifier, formaterDate, appelerFonction,
} from "./outils.js";
import { icone } from "./icones.js";

export async function afficher(zone) {
  const { data, error } = await etat.sb.from("utilisateurs").select("*").order("actif", { ascending: false }).order("nom");
  if (error) throw error;
  etat.equipe = data;

  dessiner(zone, html`
    <div class="titre-ecran">
      <p class="sur-titre"><a href="#altro">Altro</a> · Amministrazione</p>
      <h1>Utenti</h1>
      <p>${data.filter((u) => u.actif).length} account attivi</p>
    </div>
    <p><button class="btn btn-pieno" type="button" data-action="nouveau">${icone("piu")} Nuovo utente</button></p>
    <section class="carte carte-liste">
      ${data.map((u) => html`
        <button class="ligne-liste" type="button" data-email="${u.email}">
          <span class="puce-utente ${u.actif ? "" : "inactif"}">${initiales(u.nom)}</span>
          <span class="principal">
            <strong>${u.nom}${u.actif ? "" : " · disattivato"}</strong>
            <span>${u.email}</span>
            <span>${nomGroupe(u.groupe)} · ${forniDe(u)}</span>
          </span>
          <span class="droite">${u.derniere_connexion ? html`Ultimo accesso<br>${formaterDate(u.derniere_connexion)}` : "Mai entrato"}</span>
        </button>`)}
    </section>
  `);

  zone.onclick = (evenement) => {
    if (evenement.target.closest('[data-action="nouveau"]')) return editer(zone, null);
    const ligne = evenement.target.closest("[data-email]");
    if (ligne) editer(zone, data.find((u) => u.email === ligne.dataset.email));
  };
}

const forniDe = (u) => (u.boutiques?.length ? u.boutiques.map(nomBoutique).join(", ") : "Tutti i forni");

function editer(zone, utilisateur) {
  const moi = utilisateur?.email === etat.moi.email;
  const fenetre = ouvrirFenetre(html`
    <form class="formulaire" novalidate>
      <h2>${utilisateur ? utilisateur.nom : "Nuovo utente"}</h2>
      <label for="u-nom">Nome e cognome</label>
      <input id="u-nom" name="nom" value="${utilisateur?.nom || ""}" maxlength="80" required ${utilisateur ? "" : "autofocus"}>
      <label for="u-email">Email (serve per accedere)</label>
      <input id="u-email" name="email" type="email" value="${utilisateur?.email || ""}" ${utilisateur ? "disabled" : ""} required>
      ${utilisateur ? html`<p class="aide">L'email non si cambia: per un nuovo indirizzo crea un nuovo utente.</p>` : ""}

      <label for="u-groupe">Gruppo</label>
      <select id="u-groupe" name="groupe">
        ${etat.groupes.map((g) => html`<option value="${g.id}" ${(utilisateur?.groupe || "operatore") === g.id ? "selected" : ""}>${g.nom}</option>`)}
      </select>
      <p class="aide">I diritti di ogni gruppo si regolano in Altro › Gruppi.</p>

      <label>Forni</label>
      <div class="cases">
        ${etat.boutiques.map((b) => html`
          <label class="case"><input type="checkbox" name="boutiques" value="${b.id}" ${utilisateur?.boutiques?.includes(b.id) ? "checked" : ""}>
            <span><strong>${b.nom}</strong>${b.active ? "" : html` <small>(non attivo)</small>`}</span></label>`)}
      </div>
      <p class="aide">Nessun forno spuntato = tutti i forni (es. il responsabile dei 3 forni).</p>

      ${utilisateur ? html`
        <label class="case interrupteur mt"><span><strong>Account attivo</strong>
          <small>Spento: la persona non può più entrare. Lo storico resta.</small></span>
          <input type="checkbox" name="actif" ${utilisateur.actif ? "checked" : ""} ${moi ? "disabled" : ""}></label>
        <div class="pile mt">
          <button type="button" class="btn btn-doux" data-action="reimposta">${icone("chiave")} Nuova password provvisoria</button>
          <button type="button" class="btn btn-doux" data-action="impronte">${icone("impronta")} Togli le impronte / Face ID (telefono perso)</button>
        </div>` : ""}

      <p class="erreur" role="alert" hidden></p>
      <div class="actions">
        <button type="button" class="btn btn-contour" data-fermer>Annulla</button>
        <button type="submit" class="btn btn-pieno">${utilisateur ? "Salva" : "Crea l'account"}</button>
      </div>
    </form>`);

  const form = fenetre.querySelector("form");
  const erreur = form.querySelector(".erreur");
  const montrerErreur = (texte) => { erreur.textContent = texte; erreur.hidden = false; };

  form.onclick = async (evenement) => {
    const action = evenement.target.closest("[data-action]")?.dataset.action;
    try {
      if (action === "reimposta") {
        if (!(await confirmer(`Nuova password per ${utilisateur.nom}?`, {
          detail: "La password attuale non funzionerà più. Al prossimo accesso ne sceglierà una sua.", bouton: "Crea password",
        }))) return;
        const { motDePasse } = await appelerFonction("gestione-utenti", { azione: "reimposta", email: utilisateur.email });
        montrerMotDePasse(utilisateur, motDePasse, false);
      }
      if (action === "impronte") {
        if (!(await confirmer(`Togliere le impronte di ${utilisateur.nom}?`, {
          detail: "Dovrà entrare con la password e riattivare l'impronta sul nuovo telefono.", bouton: "Togli", danger: true,
        }))) return;
        const { nombre } = await appelerFonction("gestione-utenti", { azione: "togli-impronte", email: utilisateur.email });
        avviso(nombre ? `${nombre} accessi con impronta tolti ✓` : "Nessuna impronta registrata.");
      }
    } catch (e) {
      montrerErreur(e.message);
    }
  };

  form.onsubmit = async (evenement) => {
    evenement.preventDefault();
    erreur.hidden = true;
    const nom = form.elements.nom.value.trim();
    const email = (utilisateur?.email || form.elements.email.value).trim().toLowerCase();
    const groupe = form.elements.groupe.value;
    const boutiques = [...form.querySelectorAll('input[name="boutiques"]:checked')].map((c) => c.value);
    if (!nom) return montrerErreur("Scrivi il nome.");
    if (!emailValide(email)) return montrerErreur("Email non valida.");

    const bouton = form.querySelector('button[type="submit"]');
    bouton.disabled = true;
    try {
      if (!utilisateur) {
        const { error } = await etat.sb.from("utilisateurs").insert({ email, nom, groupe, boutiques: boutiques.length ? boutiques : null });
        if (error) throw error.code === "23505" ? new Error("Esiste già un utente con questa email.") : error;
        try {
          const { motDePasse } = await appelerFonction("gestione-utenti", { azione: "crea", email });
          fermerFenetre();
          montrerMotDePasse({ nom, email }, motDePasse, true);
        } catch (e) {
          fermerFenetre();
          avviso(`Scheda creata, ma l'account di accesso no: ${e.message}`, { erreur: true });
        }
      } else {
        const actif = moi ? true : form.elements.actif.checked;
        verifier(await etat.sb.from("utilisateurs")
          .update({ nom, groupe, boutiques: boutiques.length ? boutiques : null, actif })
          .eq("email", email).select("email"));
        if (actif !== utilisateur.actif) {
          await appelerFonction("gestione-utenti", { azione: actif ? "riattiva" : "disattiva", email })
            .catch((e) => avviso(`Scheda aggiornata; accesso non aggiornato: ${e.message}`, { erreur: true }));
        }
        fermerFenetre();
        avviso("Utente aggiornato ✓");
      }
      await afficher(zone);
    } catch (e) {
      montrerErreur(e.message);
    } finally {
      bouton.disabled = false;
    }
  };
}

/** Le mot de passe provisoire, affiché une seule fois, avec un bouton « Copia ». */
function montrerMotDePasse(utilisateur, motDePasse, nouveau) {
  const fenetre = ouvrirFenetre(html`
    <div class="formulaire">
      <h2>${nouveau ? "Account creato ✓" : "Nuova password ✓"}</h2>
      <p>Comunica a <strong>${utilisateur.nom}</strong> questa password provvisoria. Al primo accesso ne sceglierà una sua.</p>
      <div class="mot-de-passe-provisoire"><span>${motDePasse}</span>
        <button type="button" class="btn-icone" data-action="copia" aria-label="Copia la password">${icone("copia")}</button></div>
      <p class="aide">Indirizzo dell'app: ${location.origin + location.pathname} · Email: ${utilisateur.email}</p>
      <p class="aide">Questa password non sarà più mostrata.</p>
      <div class="actions"><button type="button" class="btn btn-pieno" data-fermer>Fatto</button></div>
    </div>`);
  fenetre.querySelector('[data-action="copia"]').onclick = async () => {
    try {
      await navigator.clipboard.writeText(motDePasse);
      avviso("Password copiata ✓");
    } catch (e) {
      avviso("Copia non riuscita: scrivila a mano.", { erreur: true });
    }
  };
}
