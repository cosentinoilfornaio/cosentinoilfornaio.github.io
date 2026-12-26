/* =====================================================================
   SERVICE WORKER (sw.js) : l'app s'ouvre vite, même avec une connexion
   faible, et reçoit les notifications.
   ---------------------------------------------------------------------
   ⚠️ Après une modification du code, augmentez VERSION pour que les
      téléphones prennent la nouvelle version.
   Les données (Supabase) ne sont jamais gardées ici : toujours fraîches.
   ===================================================================== */

const VERSION = "menu-del-giorno-4";
const FICHIERS = [
  "./",
  "index.html",
  "manifest.webmanifest",
  "css/app.css",
  "js/actions-menu.js",
  "js/aide.js",
  "js/app.js",
  "js/config.js",
  "js/ecran-altro.js",
  "js/ecran-approva.js",
  "js/ecran-componi.js",
  "js/ecran-gruppi.js",
  "js/ecran-guida.js",
  "js/ecran-impostazioni.js",
  "js/ecran-menu.js",
  "js/ecran-oggi.js",
  "js/ecran-profilo.js",
  "js/ecran-registro.js",
  "js/ecran-ricettario.js",
  "js/ecran-storico.js",
  "js/ecran-utenti.js",
  "js/etat.js",
  "js/excel.js",
  "js/icones.js",
  "js/lib/supabase-2.121.0.js",
  "js/menus.js",
  "js/notifiche.js",
  "js/outils.js",
  "js/photos.js",
  "js/storia.js",
  "fonts/gloock-latin-400-normal.woff2",
  "fonts/raleway-latin-400-normal.woff2",
  "fonts/raleway-latin-500-normal.woff2",
  "fonts/raleway-latin-600-normal.woff2",
  "fonts/raleway-latin-700-normal.woff2",
  "img/apple-touch-icon.png",
  "img/favicon.png",
  "img/icone-192.png",
  "img/icone-512.png",
  "img/icone-maskable-512.png",
];

self.addEventListener("install", (evenement) => {
  // « reload » : toujours la version du serveur, jamais une copie gardée par le navigateur
  evenement.waitUntil(caches.open(VERSION)
    .then((cache) => cache.addAll(FICHIERS.map((f) => new Request(f, { cache: "reload" }))))
    .then(() => self.skipWaiting()));
});

self.addEventListener("activate", (evenement) => {
  evenement.waitUntil(
    caches.keys()
      .then((cles) => Promise.all(cles.filter((c) => c !== VERSION).map((c) => caches.delete(c))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (evenement) => {
  const requete = evenement.request;
  if (requete.method !== "GET") return;
  const url = new URL(requete.url);
  const portee = new URL(self.registration.scope);
  if (url.origin !== portee.origin) return;                // Supabase : jamais en cache

  // Les pages : le réseau d'abord (nouvelle version), la copie si pas de réseau
  if (requete.mode === "navigate") {
    evenement.respondWith(fetch(requete).catch(() => caches.match("index.html")));
    return;
  }
  // Seulement les fichiers de l'app (liste ci-dessus) : la copie tout de suite,
  // mise à jour en arrière-plan pour la prochaine ouverture
  const relatif = url.pathname.startsWith(portee.pathname) ? url.pathname.slice(portee.pathname.length) : null;
  if (relatif === null || !FICHIERS.includes(relatif)) return;
  evenement.respondWith(
    caches.open(VERSION).then(async (cache) => {
      const copie = await cache.match(requete, { ignoreSearch: true });
      const frais = fetch(requete, { cache: "no-cache" }).then((reponse) => {
        if (reponse.ok) cache.put(requete, reponse.clone());
        return reponse;
      }).catch(() => copie);
      return copie || frais;
    }),
  );
});

/* ---------------------------------------------------------------------
   Notifications envoyées par la fonction Supabase « notifiche » :
   { "titre": "…", "corps": "…", "url": "#menu/…", "tag": "menu-…" }
   --------------------------------------------------------------------- */

self.addEventListener("push", (evenement) => {
  let message = {};
  try {
    message = evenement.data ? evenement.data.json() : {};
  } catch (e) {
    message = { corps: evenement.data ? evenement.data.text() : "" };
  }
  evenement.waitUntil(self.registration.showNotification(message.titre || "Menù del giorno", {
    body: message.corps || "",
    icon: "img/icone-192.png",
    badge: "img/favicon.png",
    tag: message.tag || undefined,
    renotify: Boolean(message.tag),
    data: { url: message.url || "#oggi" },
  }));
});

self.addEventListener("notificationclick", (evenement) => {
  evenement.notification.close();
  const hash = (evenement.notification.data && evenement.notification.data.url) || "#oggi";
  evenement.waitUntil((async () => {
    const portee = new URL(self.registration.scope).pathname;
    const fenetres = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
    const fenetre = fenetres.find((c) => new URL(c.url).pathname.startsWith(portee));
    if (fenetre) {
      await fenetre.focus();
      fenetre.postMessage({ type: "naviguer", hash: hash.replace(/^#/, "") });
      return;
    }
    await self.clients.openWindow(new URL(hash, self.registration.scope).href);
  })());
});
