/**
 * Slow password hashing runs here, in the guest's browser, because the hosted
 * API has only 10 ms of CPU per request. The server stores a salted hash of
 * this key, so a leaked database still costs an attacker the full stretch for
 * every guess. The password itself never leaves the browser.
 *
 * Changing the salt or iterations locks out existing accounts.
 */
export async function stretch(email: string, password: string) {
  if (!globalThis.crypto?.subtle)
    throw Error("Sign-in needs a secure (HTTPS) connection.");
  const text = new TextEncoder();
  const material = await crypto.subtle.importKey(
    "raw",
    text.encode(password.normalize("NFKC")),
    "PBKDF2",
    false,
    ["deriveBits"],
  );
  const bits = await crypto.subtle.deriveBits(
    {
      name: "PBKDF2",
      hash: "SHA-256",
      iterations: 600000,
      salt: text.encode("saffron-courtyard:v2:" + email.trim().toLowerCase()),
    },
    material,
    256,
  );
  return Array.from(new Uint8Array(bits), (b) =>
    b.toString(16).padStart(2, "0"),
  ).join("");
}
