import { createCipheriv, createDecipheriv, pbkdf2Sync, randomBytes } from "node:crypto";
import { gunzipSync, gzipSync } from "node:zlib";

export const ITERATIONS = 600000;
export const deriveKey = (password, salt) => pbkdf2Sync(password.normalize("NFC"), salt, ITERATIONS, 32, "sha256");
/** Format : 12 octets d'IV, données compressées et chiffrées en AES-256-GCM, 16 octets de contrôle. */
export const seal = (key, value) => {
  const iv = randomBytes(12), c = createCipheriv("aes-256-gcm", key, iv);
  return Buffer.concat([iv, c.update(gzipSync(JSON.stringify(value))), c.final(), c.getAuthTag()]);
};
export const unseal = (key, buf) => {
  const d = createDecipheriv("aes-256-gcm", key, buf.subarray(0, 12));
  d.setAuthTag(buf.subarray(-16));
  return JSON.parse(gunzipSync(Buffer.concat([d.update(buf.subarray(12, -16)), d.final()])));
};
