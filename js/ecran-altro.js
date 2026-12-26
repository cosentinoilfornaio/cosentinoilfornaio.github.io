/* =====================================================================
   ALTRO (ecran-altro.js) : l'administration et les exports, selon les
   droits de la personne, plus le profil.
   ===================================================================== */

import { peut } from "./etat.js";
import { html, dessiner } from "./outils.js";
import { icone } from "./icones.js";

export async function afficher(zone) {
  const tuiles = [
    peut("utilisateurs.gerer") && ["#utenti", "utenti", "Utenti", "Account, password e accesso con impronta"],
    peut("utilisateurs.gerer") && ["#gruppi", "gruppi", "Gruppi e diritti", "Chi può comporre, approvare, gestire"],
    peut("parametres.gerer") && ["#impostazioni", "forni", "Impostazioni", "Forni, storia, logo, pubblicazione"],
    peut("journal.lire") && ["#registro", "registro", "Registro delle attività", "Audit trail: chi ha fatto cosa e quando"],
    peut("donnees.exporter") && ["#storico", "esporta", "Esporta in Excel", "Dallo storico, dal ricettario o dal registro"],
    ["#profilo", "utente", "Il mio profilo", "Password, impronta, notifiche"],
    ["#guida", "guida", "Guida all'uso", "Come funziona l'app, capitolo per capitolo"],
  ].filter(Boolean);

  dessiner(zone, html`
    <div class="titre-ecran">
      <p class="sur-titre">Altro</p>
      <h1>Gestione</h1>
    </div>
    <nav class="menu-altro">
      ${tuiles.map(([lien, ic, titre, aide]) => html`
        <a class="tuile" href="${lien}">${icone(ic)}<span><strong>${titre}</strong><span>${aide}</span></span></a>`)}
    </nav>
  `);
}
