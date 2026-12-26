// =====================================================================
//  FONCTION « notifiche » : prévient les bonnes personnes sur leur téléphone
// ---------------------------------------------------------------------
//  Appelée par la base (trigger « annoncer » sur la table menus, via
//  pg_net) avec le secret partagé NOTIF_SECRET :
//    { evenement: "menu_envoye" | "menu_approuve" | "menu_refuse", menu: "<id>" }
//  menu envoyé   → les personnes qui peuvent approuver pour ce forno
//  approuvé / refusé → la personne qui avait envoyé le menu
//
//  Secrets de la fonction (README, « Notifications ») :
//    NOTIF_SECRET, VAPID_PUBLIQUE, VAPID_PRIVEE, VAPID_CONTACT (mailto:…)
// =====================================================================

import { clientAdmin, CORS, jourLisible, repondre, secretValide } from "../_condiviso/outils.ts";
import { envoyerPush } from "../_condiviso/webpush.ts";

const SERVIZI: Record<string, string> = { pranzo: "Pranzo", cena: "Cena" };

Deno.serve(async (requete) => {
  if (requete.method === "OPTIONS") return new Response("ok", { headers: CORS });
  if (!secretValide(requete)) return repondre(401, { erreur: "Secret non valido." });

  try {
    const vapid = {
      publique: Deno.env.get("VAPID_PUBLIQUE") ?? "",
      privee: Deno.env.get("VAPID_PRIVEE") ?? "",
      sujet: Deno.env.get("VAPID_CONTACT") ?? "mailto:info@cosentinoilfornaio.it",
    };
    if (!vapid.publique || !vapid.privee) return repondre(500, { erreur: "Chiavi VAPID mancanti." });

    const { evenement, menu: idMenu } = await requete.json();
    const admin = clientAdmin();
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
