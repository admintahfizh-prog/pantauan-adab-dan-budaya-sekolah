/**
 * Real AES-256-GCM Encryption & Decryption using Web Crypto API
 * Ensures student PII, NISN, and worship progress logs are protected at rest and during cloud/Drive export.
 */

export interface EncryptedPayload {
  version: 'AES-256-GCM-PBKDF2-v1';
  createdAt: string;
  saltBase64: string;
  ivBase64: string;
  ciphertextBase64: string;
  sha256Checksum: string;
}

function bufferToBase64(buf: ArrayBuffer | Uint8Array): string {
  const bytes = buf instanceof Uint8Array ? buf : new Uint8Array(buf);
  let binary = '';
  for (let i = 0; i < bytes.byteLength; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

function base64ToUint8Array(base64: string): Uint8Array {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

async function deriveAesGcmKey(passphrase: string, salt: Uint8Array): Promise<CryptoKey> {
  const enc = new TextEncoder();
  const keyMaterial = await window.crypto.subtle.importKey(
    'raw',
    enc.encode(passphrase),
    { name: 'PBKDF2' },
    false,
    ['deriveKey']
  );

  return window.crypto.subtle.deriveKey(
    {
      name: 'PBKDF2',
      salt: salt as unknown as BufferSource,
      iterations: 100000,
      hash: 'SHA-256',
    },
    keyMaterial,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt']
  );
}

export async function computeSha256Hex(text: string): Promise<string> {
  const enc = new TextEncoder();
  const hashBuffer = await window.crypto.subtle.digest('SHA-256', enc.encode(text));
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  return hashArray.map((b) => b.toString(16).padStart(2, '0')).join('');
}

export async function encryptStudentData(
  plainData: unknown,
  passphrase: string
): Promise<EncryptedPayload> {
  const jsonString = JSON.stringify(plainData);
  const enc = new TextEncoder();
  const salt = window.crypto.getRandomValues(new Uint8Array(16));
  const iv = window.crypto.getRandomValues(new Uint8Array(12));
  const key = await deriveAesGcmKey(passphrase, salt);

  const cipherBuffer = await window.crypto.subtle.encrypt(
    {
      name: 'AES-GCM',
      iv: iv as unknown as BufferSource,
    },
    key,
    enc.encode(jsonString)
  );

  const checksum = await computeSha256Hex(jsonString);

  return {
    version: 'AES-256-GCM-PBKDF2-v1',
    createdAt: new Date().toISOString(),
    saltBase64: bufferToBase64(salt),
    ivBase64: bufferToBase64(iv),
    ciphertextBase64: bufferToBase64(cipherBuffer),
    sha256Checksum: checksum,
  };
}

export async function decryptStudentData<T = unknown>(
  payload: EncryptedPayload,
  passphrase: string
): Promise<{ data: T; verifiedChecksum: boolean }> {
  const salt = base64ToUint8Array(payload.saltBase64);
  const iv = base64ToUint8Array(payload.ivBase64);
  const ciphertext = base64ToUint8Array(payload.ciphertextBase64);
  const key = await deriveAesGcmKey(passphrase, salt);

  const decryptedBuffer = await window.crypto.subtle.decrypt(
    {
      name: 'AES-GCM',
      iv: iv as unknown as BufferSource,
    },
    key,
    ciphertext as unknown as BufferSource
  );

  const dec = new TextDecoder();
  const jsonString = dec.decode(decryptedBuffer);
  const computedChecksum = await computeSha256Hex(jsonString);

  return {
    data: JSON.parse(jsonString) as T,
    verifiedChecksum: computedChecksum === payload.sha256Checksum,
  };
}
