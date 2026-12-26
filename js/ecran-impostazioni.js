/* =====================================================================
   IMPOSTAZIONI (ecran-impostazioni.js) — droit « parametres.gerer »
   Les forni, ce qui s'écrit sur la story (Instagram, slogan, logo) et
   la publication automatique (étape 2, quand les comptes Meta sont prêts).
   ===================================================================== */

import { etat } from "./etat.js";
import { html, dessiner, avviso, signalerErreur, ouvrirFenetre, fermerFenetre, verifier, urlImage, formaterDate } from "./outils.js";
import { icone } from "./icones.js";
import { envoyerImage } from "./photos.js";
import { clePubliqueVapid } from "./notifiche.js";

export async function afficher(zone) {
  const [boutiques, parametres, historique] = await Promise.all([
    etat.sb.from("boutiques").select("*").order("ordre"),
    etat.sb.from("parametres").select("cle, valeur"),
    etat.sb.from("menus").select("id", { count: "exact", head: true }).eq("origine", "excel"),
  ]);
  if (boutiques.error) throw boutiques.error;
  etat.boutiques = boutiques.data;
  etat.parametres = Object.fromEntries((parametres.data || []).map((p) => [p.cle, p.valeur]));
  const p = etat.parametres;

  dessiner(zone, html`
    <div class="titre-ecran">
      <p class="sur-titre"><a href="#altro">Altro</a> · Amministrazione</p>
      <h1>Impostazioni</h1>
    </div>

    <section class="carte carte-liste">
      <h3>I forni</h3>
      ${boutiques.data.map((b) => html`
        <button class="ligne-liste" type="button" data-boutique="${b.id}">
          <span class="principal"><strong>${b.nom}${b.active ? "" : " · non attivo"}</strong><span>${b.adresse || "—"}</span></span>
          ${icone("modifica")}
        </button>`)}
      <button class="ligne-liste" type="button" data-action="nouveau-forno">
        <span class="principal"><strong>${icone("piu")} Aggiungi un forno</strong></span>
      </button>
    </section>

    <form class="carte formulaire" id="form-story" novalidate>
      <h2>La storia</h2>
      <p class="tenue">Questi testi appaiono in fondo a ogni storia.</p>
      <label for="p-instagram">Account Instagram</label>
      <input id="p-instagram" name="instagram" value="${p.instagram || ""}" placeholder="@cosentinoilfornaio" maxlength="60">
      <label for="p-facebook">Pagina Facebook</label>
      <input id="p-facebook" name="facebook" value="${p.facebook || ""}" placeholder="Cosentino il Fornaio" maxlength="80">
      <label for="p-slogan">Frase finale</label>
      <input id="p-slogan" name="slogan" value="${p.slogan || ""}" placeholder="Il buono dal Cilento" maxlength="60">
      <label>Logo in alto nella storia</label>
      <div class="photo-jour" id="zone-logo">${blocLogo(p.logo)}</div>
      <p class="aide">PNG o JPG, idealmente su sfondo trasparente. Senza logo, la storia mostra «Cosentino · il Fornaio».</p>
      <div class="actions"><button type="submit" class="btn btn-pieno">Salva</button></div>
    </form>

    <form class="carte formulaire" id="form-publication">
      <h2>Pubblicazione automatica</h2>
      <p class="tenue">Fase 2: quando gli account Meta sono pronti (account Instagram «Azienda» collegato alla Pagina Facebook,
        app Meta e chiavi installate nella funzione «pubblica-storia», vedi README), il menù approvato parte da solo
        in storia su Instagram e Facebook. Fino ad allora si usa il pulsante «Condividi».</p>
      <label class="case interrupteur"><span><strong>Pubblica automaticamente all'approvazione</strong>
        <small>Il pulsante «Condividi» resta sempre disponibile.</small></span>
        <input type="checkbox" name="auto" ${p.publication_automatique === "oui" ? "checked" : ""}></label>
    </form>

    <section class="carte">
      <div class="section-titre"><h3>Storico Excel</h3>
        <span class="tenue">${historique.count ? `${historique.count} menù importati` : "non ancora importato"}</span></div>
      <p class="tenue">I menù del 2024 del file «Menù_Giornaliero.xlsx», già puliti: servono a proporre i piatti
        quando si compone. Si può rifare senza rischi: nulla viene importato due volte.</p>
      <button class="btn ${historique.count ? "btn-contour" : "btn-pieno"}" type="button" data-action="importa">Importa lo storico</button>
    </section>

    <section class="carte meta-menu">
      <span><strong>Versione dell'app</strong> ${CONFIG.version}</span>
      <span><strong>Progetto Supabase</strong> ${CONFIG.supabaseUrl}</span>
      <span><strong>Notifiche</strong> ${clePubliqueVapid() ? "configurate" : "non configurate (chiavi VAPID mancanti, vedi README)"}</span>
      <span><strong>Ultimo backup automatico</strong> ${p.derniere_sauvegarde ? formaterDate(p.derniere_sauvegarde) : "nessuno (vedi README, «Sauvegardes»)"}</span>
    </section>
  `);

  zone.onclick = (evenement) => {
    const forno = evenement.target.closest("[data-boutique]");
    if (forno) return editerForno(zone, boutiques.data.find((b) => b.id === forno.dataset.boutique));
    if (evenement.target.closest('[data-action="nouveau-forno"]')) return editerForno(zone, null);
    if (evenement.target.closest('[data-action="importa"]')) return importerHistorique(zone, evenement.target.closest("button"));
    if (evenement.target.closest('[data-action="togli-logo"]')) {
      etat.parametres.logo = "";
      dessiner(zone.querySelector("#zone-logo"), blocLogo(""));
    }
  };

  zone.onchange = async (evenement) => {
    if (evenement.target.id === "fichier-logo" && evenement.target.files[0]) {
      const fichier = evenement.target.files[0];
      if (!["image/png", "image/jpeg", "image/webp"].includes(fichier.type) || fichier.size > 2 * 1024 * 1024) {
        return avviso("Il logo deve essere PNG, JPG o WebP, al massimo 2 MB.", { erreur: true });
      }
      try {
        etat.parametres.logo = await envoyerImage(fichier, "marchio");
        dessiner(zone.querySelector("#zone-logo"), blocLogo(etat.parametres.logo));
        avviso("Logo caricato: premi «Salva».");
      } catch (e) { signalerErreur(e); }
    }
    if (evenement.target.name === "auto") {
      await enregistrer({ publication_automatique: evenement.target.checked ? "oui" : "non" });
      avviso(evenement.target.checked ? "Pubblicazione automatica attivata ✓" : "Pubblicazione automatica disattivata.");
    }
  };

  zone.querySelector("#form-story").onsubmit = async (evenement) => {
    evenement.preventDefault();
    const f = evenement.target.elements;
    let instagram = f.instagram.value.trim();
    if (instagram && !instagram.startsWith("@")) instagram = `@${instagram}`;
    await enregistrer({ instagram, facebook: f.facebook.value.trim(), slogan: f.slogan.value.trim(), logo: etat.parametres.logo || "" });
    avviso("Impostazioni salvate ✓");
  };
}

async function enregistrer(valeurs) {
  try {
    const lignes = Object.entries(valeurs).map(([cle, valeur]) => ({ cle, valeur }));
    const { error } = await etat.sb.from("parametres").upsert(lignes);
    if (error) throw error;
    Object.assign(etat.parametres, valeurs);
  } catch (e) {
    signalerErreur(e);
  }
}

function blocLogo(chemin) {
  return html`
    ${chemin ? html`<img src="${urlImage(chemin)}" alt="Logo">` : ""}
    <div class="pile">
      <label class="btn btn-doux btn-petit sans-marge" for="fichier-logo">${icone("foto")} ${chemin ? "Cambia logo" : "Carica il logo"}</label>
      <input id="fichier-logo" type="file" accept="image/png,image/jpeg,image/webp" hidden>
      ${chemin ? html`<button class="btn-lien petit" type="button" data-action="togli-logo">Togli</button>` : ""}
    </div>`;
}

function editerForno(zone, boutique) {
  const fenetre = ouvrirFenetre(html`
    <form class="formulaire" novalidate>
      <h2>${boutique ? boutique.nom : "Nuovo forno"}</h2>
      ${boutique ? "" : html`
        <label for="b-id">Codice (maiuscole, senza spazi)</label>
        <input id="b-id" name="id" placeholder="ES.: PORTO" maxlength="20" required autofocus>`}
      <label for="b-nom">Nome</label>
      <input id="b-nom" name="nom" value="${boutique?.nom || ""}" maxlength="60" required>
      <label for="b-adresse">Indirizzo (appare sulla storia)</label>
      <input id="b-adresse" name="adresse" value="${boutique?.adresse || ""}" maxlength="120">
      <label for="b-ordre">Ordine di visualizzazione</label>
      <input id="b-ordre" name="ordre" type="number" min="0" max="99" value="${boutique?.ordre ?? etat.boutiques.length + 1}">
      ${boutique ? html`<label class="case interrupteur mt"><span><strong>Forno attivo</strong>
        <small>Spento: non appare più per comporre i menù. Lo storico resta.</small></span>
        <input type="checkbox" name="active" ${boutique.active ? "checked" : ""}></label>` : ""}
      <p class="erreur" role="alert" hidden></p>
      <div class="actions">
        <button type="button" class="btn btn-contour" data-fermer>Annulla</button>
        <button type="submit" class="btn btn-pieno">Salva</button>
      </div>
    </form>`);
  const form = fenetre.querySelector("form");
  form.onsubmit = async (evenement) => {
    evenement.preventDefault();
    const f = form.elements;
    const valeurs = { nom: f.nom.value.trim(), adresse: f.adresse.value.trim(), ordre: Number(f.ordre.value) || 0 };
    const erreur = form.querySelector(".erreur");
    erreur.hidden = true;
    try {
      if (boutique) {
        verifier(await etat.sb.from("boutiques").update({ ...valeurs, active: f.active.checked }).eq("id", boutique.id).select("id"));
      } else {
        const id = f.id.value.trim().toUpperCase().replace(/[^A-Z0-9_]/g, "");
        if (!/^[A-Z][A-Z0-9_]*$/.test(id)) throw new Error("Codice non valido (es.: PORTO).");
        verifier(await etat.sb.from("boutiques").insert({ id, ...valeurs }).select("id"));
      }
      fermerFenetre();
      avviso("Forno salvato ✓");
      await afficher(zone);
    } catch (e) {
      erreur.textContent = e.code === "23505" ? "Questo codice esiste già." : e.message;
      erreur.hidden = false;
    }
  };
}

/** L'historique du fichier Excel (supabase/storico.json, publié avec l'app) → la base. */
async function importerHistorique(zone, bouton) {
  bouton.disabled = true;
  bouton.textContent = "Importazione…";
  try {
    const reponse = await fetch("supabase/storico.json", { cache: "no-store" });
    if (!reponse.ok) throw new Error("File supabase/storico.json non trovato.");
    const { data, error } = await etat.sb.rpc("importer_storico", { p_donnees: await reponse.json() });
    if (error) throw error;
    avviso(data.menus || data.plats
      ? `Storico importato: ${data.menus} menù, ${data.plats} piatti ✓`
      : "Lo storico era già importato: nulla da aggiungere.");
    await afficher(zone);
  } catch (erreur) {
    signalerErreur(erreur);
    bouton.disabled = false;
    bouton.textContent = "Importa lo storico";
  }
}
