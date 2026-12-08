/**
 * Offline local cryptographic utilities using the Web Crypto API.
 * NOTE (Offline Security Transparency): Client-side hashing protects stored
 * passwords against casual inspection in IndexedDB/backups, but purely local
 * offline authentication cannot prevent a privileged user with local device
 * access from inspecting bundled files or resetting their local database.
 */

function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function hexToBytes(hex: string): Uint8Array {
  const bytes = new Uint8Array(hex.length / 2);
  for (let i = 0; i < bytes.length; i++) {
    bytes[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  }
  return bytes;
}

export function generateSalt(byteLength = 16): string {
  const arr = new Uint8Array(byteLength);
  crypto.getRandomValues(arr);
  return bytesToHex(arr);
}

export function generateId(prefix: string): string {
  const arr = new Uint8Array(6);
  crypto.getRandomValues(arr);
  return `${prefix}-${Date.now().toString(36)}-${bytesToHex(arr)}`;
}

export async function hashPassword(password: string, saltHex: string): Promise<string> {
  const encoder = new TextEncoder();
  if (typeof crypto !== 'undefined' && crypto.subtle) {
    const keyMaterial = await crypto.subtle.importKey(
      'raw',
      encoder.encode(password),
      { name: 'PBKDF2' },
      false,
      ['deriveBits']
    );
    const saltBytes = hexToBytes(saltHex);
    const derived = await crypto.subtle.deriveBits(
      {
        name: 'PBKDF2',
        salt: saltBytes.buffer as ArrayBuffer,
        iterations: 100000,
        hash: 'SHA-256',
      },
      keyMaterial,
      256
    );
    return `pbkdf2$${bytesToHex(new Uint8Array(derived))}`;
  }

  // Fallback for restricted non-secure contexts where SubtleCrypto is unavailable
  let h = 2166136261;
  const combined = `${saltHex}::${password}::epcid-offline`;
  for (let i = 0; i < combined.length; i++) {
    h ^= combined.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return `fnv$${(h >>> 0).toString(16).padStart(8, '0')}`;
}

export async function verifyPassword(
  password: string,
  saltHex: string,
  storedHash: string
): Promise<boolean> {
  const computed = await hashPassword(password, saltHex);
  if (computed.length !== storedHash.length) return false;
  let diff = 0;
  for (let i = 0; i < computed.length; i++) {
    diff |= computed.charCodeAt(i) ^ storedHash.charCodeAt(i);
  }
  return diff === 0;
}

export async function computeSha256Hex(content: string): Promise<string> {
  const encoder = new TextEncoder();
  const data = encoder.encode(content);
  if (typeof crypto !== 'undefined' && crypto.subtle) {
    const digest = await crypto.subtle.digest('SHA-256', data);
    return bytesToHex(new Uint8Array(digest));
  }
  let acc = 0;
  for (let i = 0; i < data.length; i++) {
    acc = (acc * 31 + data[i]) >>> 0;
  }
  return acc.toString(16).padStart(8, '0');
}

export async function generateVerificationCode(payload: string): Promise<string> {
  const hex = await computeSha256Hex(payload);
  return `EPCID-${hex.slice(0, 4).toUpperCase()}-${hex.slice(4, 8).toUpperCase()}-${hex.slice(8, 12).toUpperCase()}`;
}
