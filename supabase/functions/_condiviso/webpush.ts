// =====================================================================
//  ENVOI D'UNE NOTIFICATION WEB PUSH — sans bibliothèque, avec WebCrypto
// ---------------------------------------------------------------------
//  Normes : RFC 8030 (Web Push), RFC 8291 (chiffrement « aes128gcm »),
//  RFC 8292 (VAPID : le serveur prouve qui il est).
//  Les clés VAPID se fabriquent une fois (README, « Notifications ») :
//    publique : 65 octets (point P-256 non compressé), en base64url
//    privée   : 32 octets, en base64url
// =====================================================================

const texte = new TextEncoder();
/** WebCrypto veut un BufferSource (TypeScript ≥ 5.7 distingue ArrayBuffer et SharedArrayBuffer). */
const tampon = (octets: Uint8Array) => octets as BufferSource;

export type Abonnement = { endpoint: string; p256dh: string; auth: string };
export type CleVapid = { publique: string; privee: string; sujet: string };

/** Envoie le message (objet JSON) à un téléphone. Renvoie le code HTTP du service de notification. */
export async function envoyerPush(abonnement: Abonnement, message: unknown, vapid: CleVapid, ttl = 3600): Promise<number> {
  const corps = await chiffrer(texte.encode(JSON.stringify(message)), depuisBase64Url(abonnement.p256dh), depuisBase64Url(abonnement.auth));
  const jeton = await jetonVapid(new URL(abonnement.endpoint).origin, vapid);
  const reponse = await fetch(abonnement.endpoint, {
    method: "POST",
    headers: {
      "Content-Encoding": "aes128gcm",
      "Content-Type": "application/octet-stream",
      TTL: String(ttl),
      Urgency: "high",
      Authorization: `vapid t=${jeton}, k=${vapid.publique}`,
    },
    body: tampon(corps),
  });
  await reponse.body?.cancel();
  return reponse.status;
}

/** Le jeton VAPID : un JWT signé ES256 avec la clé privée du serveur. */
export async function jetonVapid(audience: string, vapid: CleVapid): Promise<string> {
  const publique = depuisBase64Url(vapid.publique);
  const cle = await crypto.subtle.importKey("jwk", {
    kty: "EC", crv: "P-256", ext: true,
    x: versBase64Url(publique.slice(1, 33)),
    y: versBase64Url(publique.slice(33, 65)),
    d: vapid.privee,
  }, { name: "ECDSA", namedCurve: "P-256" }, false, ["sign"]);
  const entete = versBase64Url(texte.encode(JSON.stringify({ typ: "JWT", alg: "ES256" })));
  const contenu = versBase64Url(texte.encode(JSON.stringify({
    aud: audience, exp: Math.floor(Date.now() / 1000) + 12 * 3600, sub: vapid.sujet,
  })));
  // WebCrypto donne directement la signature au format r || s attendu par les JWT
  const signature = new Uint8Array(await crypto.subtle.sign({ name: "ECDSA", hash: "SHA-256" }, cle, tampon(texte.encode(`${entete}.${contenu}`))));
  return `${entete}.${contenu}.${versBase64Url(signature)}`;
}

/** Chiffrement « aes128gcm » du message pour ce téléphone (RFC 8291). */
export async function chiffrer(message: Uint8Array, cleTelephone: Uint8Array, secretAuth: Uint8Array): Promise<Uint8Array> {
  // Une paire de clés éphémère, juste pour ce message
  const ephemere = await crypto.subtle.generateKey({ name: "ECDH", namedCurve: "P-256" }, true, ["deriveBits"]) as CryptoKeyPair;
  const clePubliqueServeur = new Uint8Array(await crypto.subtle.exportKey("raw", ephemere.publicKey));
  const telephone = await crypto.subtle.importKey("raw", tampon(cleTelephone), { name: "ECDH", namedCurve: "P-256" }, false, []);
  const secretPartage = new Uint8Array(await crypto.subtle.deriveBits({ name: "ECDH", public: telephone }, ephemere.privateKey, 256));

  // Dérivation des clés (HKDF avec HMAC-SHA-256)
  const prkCle = await hmac(secretAuth, secretPartage);
  const ikm = await hmac(prkCle, assembler(texte.encode("WebPush: info\0"), cleTelephone, clePubliqueServeur, new Uint8Array([1])));
  const sel = crypto.getRandomValues(new Uint8Array(16));
  const prk = await hmac(sel, ikm);
  const cleContenu = (await hmac(prk, assembler(texte.encode("Content-Encoding: aes128gcm\0"), new Uint8Array([1])))).slice(0, 16);
  const nonce = (await hmac(prk, assembler(texte.encode("Content-Encoding: nonce\0"), new Uint8Array([1])))).slice(0, 12);

  const cleAes = await crypto.subtle.importKey("raw", tampon(cleContenu), "AES-GCM", false, ["encrypt"]);
  const chiffre = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv: tampon(nonce) }, cleAes, tampon(assembler(message, new Uint8Array([2])))));

  // En-tête : sel (16) | taille d'enregistrement 4096 (4) | longueur de la clé (1) | clé publique du serveur (65)
  return assembler(sel, new Uint8Array([0, 0, 16, 0]), new Uint8Array([clePubliqueServeur.length]), clePubliqueServeur, chiffre);
}

async function hmac(cle: Uint8Array, donnees: Uint8Array): Promise<Uint8Array> {
  const k = await crypto.subtle.importKey("raw", tampon(cle), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return new Uint8Array(await crypto.subtle.sign("HMAC", k, tampon(donnees)));
}

function assembler(...morceaux: Uint8Array[]): Uint8Array {
  const total = new Uint8Array(morceaux.reduce((n, m) => n + m.length, 0));
  let position = 0;
  for (const m of morceaux) {
    total.set(m, position);
    position += m.length;
  }
  return total;
}

export function depuisBase64Url(valeur: string): Uint8Array {
  const base64 = (valeur + "=".repeat((4 - (valeur.length % 4)) % 4)).replace(/-/g, "+").replace(/_/g, "/");
  return Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));
}

export function versBase64Url(octets: Uint8Array): string {
  let binaire = "";
  for (const o of octets) binaire += String.fromCharCode(o);
  return btoa(binaire).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}
