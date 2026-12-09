// Chiffrement : AES-256-GCM + dérivation de clé PBKDF2-SHA256 (WebCrypto, aucune dépendance).
// Fonctionne à l'identique dans le navigateur et dans Node ≥ 20.
const subtle = globalThis.crypto.subtle;
const te = new TextEncoder();
const td = new TextDecoder();

export const KDF_ITERATIONS = 600000;

export class CryptoError extends Error {
  constructor(code) { super(code); this.code = code; }
}

export const b64 = {
  enc(u8) {
    let s = '';
    for (let i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode.apply(null, u8.subarray(i, i + 0x8000));
    return btoa(s);
  },
  dec(str) {
    const s = atob(str);
    const u = new Uint8Array(s.length);
    for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i);
    return u;
  },
};

export const randomBytes = (n) => globalThis.crypto.getRandomValues(new Uint8Array(n));
export const toHex = (u8) => Array.from(u8, (b) => b.toString(16).padStart(2, '0')).join('');
export const sha256 = async (u8) => new Uint8Array(await subtle.digest('SHA-256', u8));

// Le code de déblocage est saisi « tolérant » (majuscules, tirets, espaces ignorés).
export const normalizeCode = (s) => String(s || '').normalize('NFKC').toUpperCase().replace(/[\s\-_.·]+/g, '');
export const normalizePassword = (s) => String(s || '').normalize('NFKC');

async function wrapKey(secret, salt, iterations) {
  const base = await subtle.importKey('raw', te.encode(secret), 'PBKDF2', false, ['deriveKey']);
  return subtle.deriveKey({ name: 'PBKDF2', salt, iterations, hash: 'SHA-256' }, base,
    { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
}

export const newKey = () => subtle.generateKey({ name: 'AES-GCM', length: 256 }, true, ['encrypt', 'decrypt']);
export const exportKey = async (k) => new Uint8Array(await subtle.exportKey('raw', k));
export const importKey = (raw, extractable = false) =>
  subtle.importKey('raw', raw, { name: 'AES-GCM' }, extractable, ['encrypt', 'decrypt']);

async function pipe(u8, stream) {
  return new Uint8Array(await new Response(new Blob([u8]).stream().pipeThrough(stream)).arrayBuffer());
}
export const gzip = (u8) => pipe(u8, new CompressionStream('gzip'));
export const gunzip = (u8) => pipe(u8, new DecompressionStream('gzip'));

// Format d'un fichier chiffré : [1 octet de drapeaux][12 octets IV][données chiffrées + tag GCM]
// drapeaux : bit 0 = données compressées en gzip avant chiffrement.
export async function seal(key, plain, { compress = false } = {}) {
  let data = plain;
  let flags = 0;
  if (compress && typeof CompressionStream !== 'undefined') { data = await gzip(plain); flags = 1; }
  const iv = randomBytes(12);
  const ct = new Uint8Array(await subtle.encrypt({ name: 'AES-GCM', iv, additionalData: Uint8Array.of(flags) }, key, data));
  const out = new Uint8Array(13 + ct.length);
  out[0] = flags; out.set(iv, 1); out.set(ct, 13);
  return out;
}

export async function open(key, sealed) {
  const flags = sealed[0];
  let plain;
  try {
    plain = new Uint8Array(await subtle.decrypt(
      { name: 'AES-GCM', iv: sealed.subarray(1, 13), additionalData: Uint8Array.of(flags) }, key, sealed.subarray(13)));
  } catch { throw new CryptoError('BAD_KEY'); }
  return flags & 1 ? gunzip(plain) : plain;
}

export const sealJSON = (key, obj, opts) => seal(key, te.encode(JSON.stringify(obj)), opts);
export const openJSON = async (key, sealed) => JSON.parse(td.decode(await open(key, sealed)));

// « Enveloppe » d'une clé de contenu : la clé brute est chiffrée par une clé dérivée d'un secret (code ou mot de passe).
export async function wrapRaw(secret, raw, iterations = KDF_ITERATIONS) {
  const salt = randomBytes(16);
  const iv = randomBytes(12);
  const k = await wrapKey(secret, salt, iterations);
  const ct = new Uint8Array(await subtle.encrypt({ name: 'AES-GCM', iv }, k, raw));
  return { kdf: 'PBKDF2-SHA256', iter: iterations, salt: b64.enc(salt), iv: b64.enc(iv), ct: b64.enc(ct) };
}

export async function unwrapRaw(secret, w) {
  const k = await wrapKey(secret, b64.dec(w.salt), w.iter);
  try {
    return new Uint8Array(await subtle.decrypt({ name: 'AES-GCM', iv: b64.dec(w.iv) }, k, b64.dec(w.ct)));
  } catch { throw new CryptoError('BAD_SECRET'); }
}

// Générateurs de secrets (sans caractères ambigus 0/O/1/I/L).
const ALPHA = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
export function randomCode(groups = 4, size = 5) {
  const out = [];
  for (let g = 0; g < groups; g++) {
    let s = '';
    for (let i = 0; i < size; i++) {
      let r;
      do { r = randomBytes(1)[0]; } while (r >= 248); // 248 = 8 × 31 : tirage sans biais
      s += ALPHA[r % ALPHA.length];
    }
    out.push(s);
  }
  return out.join('-');
}
