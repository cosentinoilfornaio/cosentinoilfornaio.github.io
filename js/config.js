/* =====================================================================
   CONFIGURATION (config.js) — le seul fichier à remplir à l'installation
   ---------------------------------------------------------------------
   Supabase > Project Settings > API Keys :
     supabaseUrl : la « Project URL »        (https://xxxx.supabase.co)
     supabaseCle : la clé « publishable »    (ou « anon public »)
   ⚠️ JAMAIS la clé « secret » / « service_role » ici : ce fichier est public.

   vapidPublique : facultatif. Vide = la clé publique des notifications est
   lue dans la base (réglage « vapid_publique », README étape 3).
   ===================================================================== */

window.CONFIG = {
  supabaseUrl: "https://zdgtuknvvqeiuqozjsea.supabase.co",
  supabaseCle: "sb_publishable_EdnHyiHt2m7d5MPOMteT6A_uUD4eI2P",
  vapidPublique: "",

  // Photos : réduites dans le téléphone avant l'envoi
  photo: { tailleMax: 1400, poidsMaxKo: 350 },

  // Bucket Supabase Storage des stories, des photos et du logo
  bucket: "immagini",

  version: "1.0.0",
};

window.CONFIG.supabasePret =
  !window.CONFIG.supabaseUrl.includes("VOTRE-PROJET") && !window.CONFIG.supabaseCle.includes("VOTRE-CLE");
