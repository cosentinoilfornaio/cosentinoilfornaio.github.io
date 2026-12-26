// =====================================================================
//  FONCTION « pubblica-storia » — ÉTAPE 2 : publication automatique
// ---------------------------------------------------------------------
//  ⚠️ À activer seulement quand les comptes Meta sont prêts (README,
//  « Étape 2 »). Tant que le réglage « Pubblicazione automatica » est
//  éteint dans l'application, la base n'appelle jamais cette fonction.
//  Non testée en conditions réelles : à vérifier avec les vrais comptes.
//
//  Appelée par la base à l'approbation d'un menu (secret NOTIF_SECRET) :
//    { menu: "<id>" }
//  1. Instagram : conteneur media_type=STORIES puis media_publish
//  2. Facebook  : photo envoyée sans publication, puis /photo_stories
//  Chaque résultat est noté dans « publications » (visible sur la fiche
//  du menu et dans le registre).
//
//  Secrets : META_JETON (jeton d'accès de la Page, longue durée),
//            META_PAGE_ID, META_IG_ID, META_VERSION (ex. v25.0)
//  Limites Meta : pas de sticker par l'API ; image publique au moment de
//  la publication ; 50 publications par 24 h sur Instagram.
// =====================================================================

import { clientAdmin, CORS, repondre, secretValide } from "../_condiviso/outils.ts";

const GRAPH = "https://graph.facebook.com";

Deno.serve(async (requete) => {
  if (requete.method === "OPTIONS") return new Response("ok", { headers: CORS });
  if (!secretValide(requete)) return repondre(401, { erreur: "Secret non valido." });

  const admin = clientAdmin();
  const jeton = Deno.env.get("META_JETON") ?? "";
  const page = Deno.env.get("META_PAGE_ID") ?? "";
  const instagram = Deno.env.get("META_IG_ID") ?? "";
  const version = Deno.env.get("META_VERSION") ?? "v25.0";

  const { menu: idMenu } = await requete.json().catch(() => ({ menu: null }));
  const { data: menu } = await admin.from("menus").select("id, statut, story").eq("id", idMenu).maybeSingle();
  if (!menu || menu.statut !== "approuve" || !menu.story) return repondre(400, { erreur: "Menù non approvato o senza storia." });
  const { data: reglage } = await admin.from("parametres").select("valeur").eq("cle", "publication_automatique").maybeSingle();
  if (reglage?.valeur !== "oui") return repondre(200, { ignore: "Pubblicazione automatica spenta." });

  const urlStory = `${Deno.env.get("SUPABASE_URL")}/storage/v1/object/public/immagini/${menu.story}?v=${Date.now()}`;
  const noter = (reseau: string, resultat: string, details: string) =>
    admin.from("publications").insert({ menu: menu.id, reseau, mode: "automatique", resultat, details: details.slice(0, 1000) });

  const resultats: Record<string, string> = {};

  // 1. Instagram
  if (jeton && instagram) {
    try {
      const conteneur = await graph(`${GRAPH}/${version}/${instagram}/media`, { image_url: urlStory, media_type: "STORIES", access_token: jeton });
      await attendrePret(`${GRAPH}/${version}/${conteneur.id}`, jeton);
      const publie = await graph(`${GRAPH}/${version}/${instagram}/media_publish`, { creation_id: conteneur.id, access_token: jeton });
      await noter("instagram", "ok", `Storia pubblicata (id ${publie.id})`);
      resultats.instagram = "ok";
    } catch (erreur) {
      await noter("instagram", "erreur", (erreur as Error).message);
      resultats.instagram = (erreur as Error).message;
    }
  }

  // 2. Facebook (Page)
  if (jeton && page) {
    try {
      const photo = await graph(`${GRAPH}/${version}/${page}/photos`, { url: urlStory, published: "false", access_token: jeton });
      const story = await graph(`${GRAPH}/${version}/${page}/photo_stories`, { photo_id: photo.id, access_token: jeton });
      await noter("facebook", "ok", `Storia pubblicata (post ${story.post_id ?? "?"})`);
      resultats.facebook = "ok";
    } catch (erreur) {
      await noter("facebook", "erreur", (erreur as Error).message);
      resultats.facebook = (erreur as Error).message;
    }
  }

  if (!jeton || (!page && !instagram)) return repondre(500, { erreur: "Segreti Meta mancanti (META_JETON, META_PAGE_ID, META_IG_ID)." });
  return repondre(200, resultats);
});

/** Un appel POST à l'API Graph de Meta ; lève une erreur lisible en cas d'échec. */
async function graph(url: string, parametres: Record<string, string>) {
  const reponse = await fetch(url, { method: "POST", body: new URLSearchParams(parametres) });
  const donnees = await reponse.json().catch(() => ({}));
  if (!reponse.ok || donnees.error) throw new Error(donnees.error?.message ?? `Meta HTTP ${reponse.status}`);
  return donnees;
}

/** Instagram prépare l'image quelques secondes : on attend que le conteneur soit prêt. */
async function attendrePret(url: string, jeton: string) {
  for (let essai = 0; essai < 10; essai++) {
    const reponse = await fetch(`${url}?fields=status_code&access_token=${encodeURIComponent(jeton)}`);
    const donnees = await reponse.json().catch(() => ({}));
    if (donnees.status_code === "FINISHED") return;
    if (donnees.status_code === "ERROR" || donnees.status_code === "EXPIRED") throw new Error(`Contenitore Instagram: ${donnees.status_code}`);
    await new Promise((r) => setTimeout(r, 2000));
  }
  throw new Error("Instagram non ha preparato la storia in tempo.");
}
