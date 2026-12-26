// =====================================================================
//  OUTILS COMMUNS DES FONCTIONS SUPABASE
// =====================================================================

import { createClient, type SupabaseClient } from "npm:@supabase/supabase-js@2.121.0";
import { corsHeaders } from "npm:@supabase/supabase-js@2.121.0/cors";

/**
 * L'application (sur GitHub Pages) appelle les fonctions depuis une autre adresse :
 * en-têtes CORS fournis par Supabase, toujours d'accord avec ce que la bibliothèque envoie.
 */
export const CORS: Record<string, string> = { ...corsHeaders, "Access-Control-Allow-Methods": "POST, OPTIONS" };

export function repondre(statut: number, corps: unknown): Response {
  return new Response(JSON.stringify(corps), {
    status: statut,
    headers: { ...CORS, "Content-Type": "application/json; charset=utf-8" },
  });
}

/**
 * Client Supabase avec la clé secrète (tous les droits).
 * Supabase fournit la clé aux fonctions automatiquement : elle ne quitte
 * jamais le serveur et n'apparaît jamais dans l'application.
 */
export function clientAdmin(): SupabaseClient {
  const url = Deno.env.get("SUPABASE_URL");
  // Nouvelles clés (« sb_secret_… », dictionnaire JSON), sinon l'ancienne clé service_role
  let cle: string | undefined;
  try {
    cle = JSON.parse(Deno.env.get("SUPABASE_SECRET_KEYS") ?? "{}").default;
  } catch {
    cle = undefined;
  }
  cle ??= Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!url || !cle) throw new Error("Clé secrète Supabase absente de la fonction.");
  return createClient(url, cle, { auth: { persistSession: false, autoRefreshToken: false } });
}

/** Une ligne dans le registre des activités, au nom de la personne qui a agi. */
export async function journaliser(
  admin: SupabaseClient, utilisateur: string, groupe: string | null, action: string, idLigne: string | null, details: string,
): Promise<void> {
  const { error } = await admin.from("journal").insert({
    utilisateur, groupe, action, table_cible: idLigne ? "utilisateurs" : null, id_ligne: idLigne, details,
  });
  if (error) console.error("Registro:", error.message);
}

/** « sabato 27 dicembre » */
export function jourLisible(iso: string): string {
  return new Intl.DateTimeFormat("it-IT", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" })
    .format(new Date(`${iso}T12:00:00Z`));
}

/** Vérifie le secret partagé avec la base (appels venant de pg_net). */
export function secretValide(requete: Request): boolean {
  const attendu = Deno.env.get("NOTIF_SECRET");
  return Boolean(attendu) && requete.headers.get("x-secret") === attendu;
}
