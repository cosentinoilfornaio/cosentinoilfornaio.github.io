// =====================================================================
//  FONCTION « notifiche » : prévient les bonnes personnes sur leur téléphone
// ---------------------------------------------------------------------
//  Appelée par la base (trigger « annoncer » sur la table menus, via
//  pg_net) avec le secret partagé (config_privee.secret_notifications) :
//    { evenement: "menu_envoye" | "menu_approuve" | "menu_refuse", menu: "<id>" }
//    { evenement: "initialiser" }  crée les clés des notifications si elles
//                                   n'existent pas (README, étape 3) : la clé
//                                   privée ne quitte jamais Supabase.
//  menu envoyé   → les personnes qui peuvent approuver pour ce forno
//  approuvé / refusé → la personne qui avait envoyé le menu
//
//  Clés des notifications (README, étape 3) : clé publique dans parametres
//  (vapid_publique), clé privée et contact dans config_privee (vapid_privee,
//  vapid_contact) ; ou, au choix, secrets de la fonction VAPID_PUBLIQUE,
//  VAPID_PRIVEE, VAPID_CONTACT, NOTIF_SECRET (tableau de bord Supabase).
// =====================================================================

import { clientAdmin, CORS, jourLisible, lireReglages, repondre, secretValide } from "../_condiviso/outils.ts";
import { envoyerPush, versBase64Url } from "../_condiviso/webpush.ts";

const SERVIZI: Record<string, string> = { pranzo: "Pranzo", cena: "Cena" };

Deno.serve(async (requete) => {
  if (requete.method === "OPTIONS") return new Response("ok", { headers: CORS });

  try {
    const admin = clientAdmin();
    if (!(await secretValide(requete, admin))) return repondre(401, { erreur: "Secret non valido." });

    const { evenement, menu: idMenu } = await requete.json();
    if (evenement === "initialiser") return repondre(200, await creerClesSiBesoin(admin));

    const reglages = await lireReglages(admin, ["vapid_privee", "vapid_contact"]);
    const { data: publique } = await admin.from("parametres").select("valeur").eq("cle", "vapid_publique").maybeSingle();
    const vapid = {
      publique: Deno.env.get("VAPID_PUBLIQUE") || publique?.valeur || "",
      privee: reglages.vapid_privee,
      sujet: reglages.vapid_contact || "mailto:info@cosentinoilfornaio.it",
    };
    if (!vapid.publique || !vapid.privee) return repondre(500, { erreur: "Chiavi VAPID mancanti (vedi README, passo 3)." });

    const { data: menu } = await admin.from("menus")
      .select("id, boutique, jour, service, statut, motif, envoye_par, decide_par, boutiques(nom)")
      .eq("id", idMenu).maybeSingle();
    if (!menu) return repondre(404, { erreur: "Menù non trovato." });

    const { data: equipe } = await admin.from("utilisateurs")
      .select("email, nom, boutiques, actif, groupes(droits)").eq("actif", true);
    const personnes = equipe ?? [];
    const nom = (email: string | null) => personnes.find((u) => u.email === email)?.nom ?? email ?? "";
    const forno = (menu.boutiques as { nom?: string } | null)?.nom ?? menu.boutique;
    const quand = `${SERVIZI[menu.service] ?? menu.service} di ${jourLisible(menu.jour)}`;

    let destinataires: string[] = [];
    let titre = "";
    let corps = "";
    if (evenement === "menu_envoye") {
      destinataires = personnes.filter((u) =>
        ((u.groupes as { droits?: string[] } | null)?.droits ?? []).includes("menu.approuver")
        && (!u.boutiques?.length || u.boutiques.includes(menu.boutique))
        && u.email !== menu.envoye_par).map((u) => u.email);
      titre = `Menù da approvare · ${forno}`;
      corps = `${quand} · inviato da ${nom(menu.envoye_par)}`;
    } else if (evenement === "menu_approuve") {
      destinataires = menu.envoye_par && menu.envoye_par !== menu.decide_par ? [menu.envoye_par] : [];
      titre = `Menù approvato ✓ · ${forno}`;
      corps = `${quand}: la storia è pronta da condividere.`;
    } else if (evenement === "menu_refuse") {
      destinataires = menu.envoye_par ? [menu.envoye_par] : [];
      titre = `Menù rifiutato · ${forno}`;
      corps = `${quand}: ${menu.motif ?? ""}`;
    } else {
      return repondre(400, { erreur: "Evento sconosciuto." });
    }

    if (!destinataires.length) return repondre(200, { envoyees: 0 });
    const { data: abonnements } = await admin.from("abonnements_push").select("*").in("email", destinataires);
    let envoyees = 0;
    for (const abonnement of abonnements ?? []) {
      try {
        const statut = await envoyerPush(abonnement,
          { titre, corps, url: `#menu/${menu.id}`, tag: `menu-${menu.id}` }, vapid);
        if (statut === 404 || statut === 410) {
          await admin.from("abonnements_push").delete().eq("id", abonnement.id);   // téléphone désinscrit
        } else if (statut < 300) {
          envoyees += 1;
        } else {
          console.warn("Notifica rifiutata", statut, abonnement.endpoint.slice(0, 40));
        }
      } catch (erreur) {
        console.error("Notifica non inviata:", erreur);
      }
    }
    return repondre(200, { envoyees, destinataires: destinataires.length });
  } catch (erreur) {
    console.error(erreur);
    return repondre(500, { erreur: (erreur as Error).message });
  }
});

/**
 * Les clés VAPID (P-256) des notifications : créées une seule fois, ici même.
 * Publique → parametres.vapid_publique (lue par l'app) ; privée → config_privee.
 */
async function creerClesSiBesoin(admin: ReturnType<typeof clientAdmin>) {
  const { vapid_privee: existante } = await lireReglages(admin, ["vapid_privee"]);
  const { data: publique } = await admin.from("parametres").select("valeur").eq("cle", "vapid_publique").maybeSingle();
  if (existante && publique?.valeur) return { creees: false, publique: publique.valeur };

  const paire = await crypto.subtle.generateKey({ name: "ECDSA", namedCurve: "P-256" }, true, ["sign", "verify"]) as CryptoKeyPair;
  const jwk = await crypto.subtle.exportKey("jwk", paire.privateKey);
  const clePublique = versBase64Url(new Uint8Array(await crypto.subtle.exportKey("raw", paire.publicKey)));
  const { error: e1 } = await admin.from("config_privee").upsert({ cle: "vapid_privee", valeur: jwk.d });
  const { error: e2 } = await admin.from("parametres").upsert({ cle: "vapid_publique", valeur: clePublique });
  if (e1 || e2) throw new Error((e1 ?? e2)!.message);
  return { creees: true, publique: clePublique };
}
