// =====================================================================
//  FONCTION « gestione-utenti » : les comptes de connexion
// ---------------------------------------------------------------------
//  Appelée par l'écran Utenti de l'application, uniquement par une
//  personne qui a le droit « utilisateurs.gerer ». Elle utilise la clé
//  secrète de Supabase, qui reste sur le serveur.
//
//  { azione: "crea",           email }  crée le compte, mot de passe provisoire
//  { azione: "reimposta",      email }  nouveau mot de passe provisoire
//  { azione: "disattiva",      email }  bloque la connexion
//  { azione: "riattiva",       email }  débloque la connexion
//  { azione: "togli-impronte", email }  retire empreintes / Face ID (téléphone perdu)
//
//  La fiche (nom, groupe, forni, actif) est écrite par l'application
//  elle-même, sous les règles de la base : ici, seulement l'accès.
// =====================================================================

import { clientAdmin, CORS, journaliser, repondre } from "../_condiviso/outils.ts";

const MOTS = ["Forno", "Pane", "Sirena", "Mare", "Pizza", "Ulivo", "Faro", "Molo", "Grano", "Sole",
  "Vela", "Onda", "Lievito", "Cilento", "Porto", "Scoglio", "Limone", "Basilico", "Farina", "Cornetto"];

/** « Faro-4821-Grano » : facile à dicter, à usage unique. */
function motDePasseProvisoire(): string {
  const hasard = crypto.getRandomValues(new Uint32Array(3));
  return `${MOTS[hasard[0] % MOTS.length]}-${String(1000 + (hasard[1] % 9000))}-${MOTS[hasard[2] % MOTS.length]}`;
}

Deno.serve(async (requete) => {
  if (requete.method === "OPTIONS") return new Response("ok", { headers: CORS });
  if (requete.method !== "POST") return repondre(405, { erreur: "Metodo non permesso." });

  try {
    const admin = clientAdmin();

    // 1. Qui appelle ? Le jeton de la personne connectée, vérifié par Supabase Auth
    const jeton = (requete.headers.get("Authorization") ?? "").replace(/^Bearer\s+/i, "");
    const { data: session, error: erreurSession } = await admin.auth.getUser(jeton);
    const moi = session?.user?.email?.toLowerCase();
    if (erreurSession || !moi) return repondre(401, { erreur: "Sessione non valida: esci e accedi di nuovo." });

    const { data: fiche } = await admin.from("utilisateurs")
      .select("email, actif, groupe, groupes(droits)").eq("email", moi).maybeSingle();
    const droits: string[] = (fiche?.groupes as { droits?: string[] } | null)?.droits ?? [];
    if (!fiche?.actif || !droits.includes("utilisateurs.gerer")) {
      return repondre(403, { erreur: "Non hai il diritto di gestire gli utenti." });
    }

    // 2. La demande
    const corps = await requete.json().catch(() => ({}));
    const action = String(corps.azione ?? "");
    const email = String(corps.email ?? "").trim().toLowerCase();
    const { data: cible } = await admin.from("utilisateurs").select("email, nom, actif").eq("email", email).maybeSingle();
    if (!cible) return repondre(404, { erreur: "Utente non trovato: crea prima la sua scheda." });
    const { data: idCompte } = await admin.rpc("id_compte", { p_email: email });

    switch (action) {
      case "crea":
      case "reimposta": {
        if (!cible.actif) return repondre(400, { erreur: "L'utente è disattivato: riattivalo prima." });
        const motDePasse = motDePasseProvisoire();
        if (idCompte) {
          const { error } = await admin.auth.admin.updateUserById(idCompte, { password: motDePasse, ban_duration: "none" });
          if (error) throw error;
        } else {
          const { error } = await admin.auth.admin.createUser({ email, password: motDePasse, email_confirm: true });
          if (error) throw error;
        }
        await admin.from("utilisateurs").update({ doit_changer_mdp: true }).eq("email", email);
        await journaliser(admin, moi, fiche.groupe, action === "crea" && !idCompte ? "compte_cree" : "mot_de_passe_reinitialise",
          email, `Password provvisoria per ${cible.nom}`);
        return repondre(200, { motDePasse });
      }

      case "disattiva":
      case "riattiva": {
        if (email === moi) return repondre(400, { erreur: "Non puoi disattivare il tuo stesso account." });
        if (idCompte) {
          const { error } = await admin.auth.admin.updateUserById(idCompte, {
            ban_duration: action === "disattiva" ? "876000h" : "none",   // 100 ans = bloqué
          });
          if (error) throw error;
        }
        await journaliser(admin, moi, fiche.groupe, action === "disattiva" ? "compte_desactive" : "compte_reactive",
          email, `${action === "disattiva" ? "Accesso bloccato" : "Accesso riattivato"} per ${cible.nom}`);
        return repondre(200, { ok: true });
      }

      case "togli-impronte": {
        if (!idCompte) return repondre(200, { nombre: 0 });
        const { data: liste, error } = await admin.auth.admin.passkey.listPasskeys({ userId: idCompte });
        if (error) throw error;
        const cles = Array.isArray(liste) ? liste : [];
        for (const cle of cles) {
          await admin.auth.admin.passkey.deletePasskey({ userId: idCompte, passkeyId: cle.id });
        }
        await journaliser(admin, moi, fiche.groupe, "empreintes_supprimees", email,
          `${cles.length} accessi con impronta tolti a ${cible.nom}`);
        return repondre(200, { nombre: cles.length });
      }

      default:
        return repondre(400, { erreur: `Azione sconosciuta: ${action}` });
    }
  } catch (erreur) {
    console.error(erreur);
    return repondre(500, { erreur: (erreur as Error).message ?? "Errore del servizio account." });
  }
});
