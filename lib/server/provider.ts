import { randomBytes, createCipheriv, createDecipheriv } from "node:crypto";
function secret() {
  const value = process.env.FINDASH_KEY_SECRET;
  if (!value || !/^[a-f0-9]{64}$/i.test(value))
    throw Error(
      "Invalid server configuration. Optional connections need FINDASH_KEY_SECRET.",
    );
  return Buffer.from(value, "hex");
}
export function seal(key: string, user: string) {
  const nonce = randomBytes(12),
    cipher = createCipheriv("aes-256-gcm", secret(), nonce);
  cipher.setAAD(Buffer.from(user));
  const body = Buffer.concat([cipher.update(key, "utf8"), cipher.final()]);
  return [
    "fd1",
    nonce.toString("base64"),
    body.toString("base64"),
    cipher.getAuthTag().toString("base64"),
  ].join(".");
}
export function openKey(value: string, user: string) {
  const [version, nonce, body, tag] = value.split(".");
  if (version !== "fd1") throw Error("Reconnect your provider.");
  const cipher = createDecipheriv(
    "aes-256-gcm",
    secret(),
    Buffer.from(nonce, "base64"),
  );
  cipher.setAAD(Buffer.from(user));
  cipher.setAuthTag(Buffer.from(tag, "base64"));
  return Buffer.concat([
    cipher.update(Buffer.from(body, "base64")),
    cipher.final(),
  ]).toString();
}
