import { randomBytes, scrypt, timingSafeEqual } from "node:crypto";

function derive(password, salt) {
  return new Promise((resolve, reject) => {
    scrypt(
      password,
      salt,
      64,
      { N: 131072, r: 8, p: 1, maxmem: 160 * 1024 ** 2 },
      (error, value) => (error ? reject(error) : resolve(value)),
    );
  });
}

export async function hashPassword(password) {
  const salt = randomBytes(16).toString("hex");
  return `${salt}:${(await derive(password, salt)).toString("hex")}`;
}

export async function matches(password, stored) {
  const [salt, hash] = (stored ?? "missing:").split(":");
  const derived = await derive(password, salt);
  return Boolean(hash) && timingSafeEqual(derived, Buffer.from(hash, "hex"));
}
