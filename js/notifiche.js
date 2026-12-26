/* =====================================================================
   NOTIFICATIONS SUR LE TÉLÉPHONE (notifiche.js)
   ---------------------------------------------------------------------
   Le téléphone s'abonne aux notifications (Web Push) ; la base prévient
   la fonction Supabase « notifiche » quand un menu change d'étape, et
   celle-ci envoie la notification aux bonnes personnes :
     menu envoyé   → les responsables du forno
     menu approuvé ou refusé → la personne qui l'a envoyé
   Sur iPhone : seulement si l'app est ajoutée à l'écran d'accueil (iOS 16.4+).
   ===================================================================== */

import { etat } from "./etat.js";
import { appInstallee, estIphone } from "./outils.js";

/** La clé publique des notifications : js/config.js, sinon la base (Impostazioni). */
export const clePubliqueVapid = () => CONFIG.vapidPublique || etat.parametres?.vapid_publique || "";

/** Où en est ce téléphone ? « indisponible », « installer-dabord », « refusees », « actives », « inactives » */
export async function etatNotifications() {
  if (!clePubliqueVapid()) return "non-configurees";
  if (estIphone() && !appInstallee()) return "installer-dabord";
  if (!("serviceWorker" in navigator) || !("PushManager" in window) || !("Notification" in window)) return "indisponible";
  if (Notification.permission === "denied") return "refusees";
  const enregistrement = await navigator.serviceWorker.ready;
  const abonnement = await enregistrement.pushManager.getSubscription();
  return abonnement ? "actives" : "inactives";
}

/** Demande la permission et abonne ce téléphone. ⚠️ À appeler depuis un clic. */
export async function activerNotifications() {
  const permission = await Notification.requestPermission();
  if (permission !== "granted") throw new Error("Notifiche non autorizzate: puoi attivarle dalle impostazioni del telefono.");
  const enregistrement = await navigator.serviceWorker.ready;
  const abonnement = await enregistrement.pushManager.subscribe({
    userVisibleOnly: true,
    applicationServerKey: base64UrlVersOctets(clePubliqueVapid()),
  });
  const json = abonnement.toJSON();
  const { error } = await etat.sb.rpc("abonner_notifications", {
    p_endpoint: json.endpoint, p_p256dh: json.keys.p256dh, p_auth: json.keys.auth, p_appareil: nomAppareil(),
  });
  if (error) {
    await abonnement.unsubscribe();
    throw error;
  }
}

export async function desactiverNotifications() {
  const enregistrement = await navigator.serviceWorker.ready;
  const abonnement = await enregistrement.pushManager.getSubscription();
  if (!abonnement) return;
  await etat.sb.rpc("desabonner_notifications", { p_endpoint: abonnement.endpoint });
  await abonnement.unsubscribe();
}

function nomAppareil() {
  const ua = navigator.userAgent;
  if (/iPhone/.test(ua)) return "iPhone";
  if (/iPad/.test(ua)) return "iPad";
  if (/Android/.test(ua)) return (ua.match(/Android[^;]*;\s*([^;)]+)/)?.[1] || "Android").slice(0, 60);
  if (/Mac/.test(ua)) return "Mac";
  if (/Windows/.test(ua)) return "Windows";
  return "Browser";
}

function base64UrlVersOctets(texte) {
  const base64 = (texte + "=".repeat((4 - (texte.length % 4)) % 4)).replace(/-/g, "+").replace(/_/g, "/");
  return Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));
}
