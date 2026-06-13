import {
  createAccessToken,
  getAlphaAccessCode,
  isValidAccessToken,
} from "../src/server/alpha-auth.js";
import { alphaAccessRedirectUrl } from "../src/server/alpha-redirect.js";

const originalEnv = {
  ALPHA_ACCESS_CODE: process.env.ALPHA_ACCESS_CODE,
  MEDORA_ALPHA_ACCESS_CODE: process.env.MEDORA_ALPHA_ACCESS_CODE,
  MEDORA_SESSION_SECRET: process.env.MEDORA_SESSION_SECRET,
  NODE_ENV: process.env.NODE_ENV,
};

try {
  validateDevelopmentDefaults();
  validateSignedTokenSecret();
  validateMalformedAndTamperedTokens();
  validateProductionFailClosed();
  validateAlphaAccessRedirectTarget();

  console.log(
    JSON.stringify(
      {
        ok: true,
        checked: [
          "development default access code",
          "legacy forged token rejection",
          "malformed token rejection",
          "token version rejection",
          "tampered payload rejection",
          "tampered signature rejection",
          "email-bound signed token validation",
          "secret-bound signed token validation",
          "production access code fail-closed",
          "production session secret fail-closed",
          "protected alpha surfaces redirect unauthenticated requests to alpha access",
        ],
      },
      null,
      2
    )
  );
} finally {
  restoreEnv();
}

function validateDevelopmentDefaults(): void {
  resetAlphaEnv();
  setOrDeleteEnv("NODE_ENV", "development");

  assert(
    getAlphaAccessCode() === "medora-alpha",
    "Development should keep the local alpha access code default."
  );

  const email = "demo.patient@medora.local";
  const token = createAccessToken(email);
  const legacyForgedToken = Buffer.from(`${email}:medora-alpha`, "utf8").toString("base64url");

  assert(token !== legacyForgedToken, "Access token should not use the legacy reversible format.");
  assert(isValidAccessToken(token, email), "Signed token should validate for its email.");
  assert(!isValidAccessToken(token, "other@medora.local"), "Signed token should be bound to its email.");
  assert(!isValidAccessToken(legacyForgedToken, email), "Legacy forged token should be rejected.");
}

function validateMalformedAndTamperedTokens(): void {
  resetAlphaEnv();
  setOrDeleteEnv("NODE_ENV", "development");
  process.env.MEDORA_SESSION_SECRET = "alpha-auth-malformed-validation-secret";

  const email = "alpha@example.com";
  const token = createAccessToken(email);
  const parts = token.split(".");
  assert(parts.length === 3, "Signed token should contain version, payload, and signature.");

  const [version, payload, signature] = parts;
  const otherPayload = Buffer.from("other@example.com", "utf8").toString("base64url");
  const tamperedSignature =
    signature.slice(0, -1) + (signature.endsWith("a") ? "b" : "a");

  assert(!isValidAccessToken("", email), "Empty token should be rejected.");
  assert(!isValidAccessToken("v1.only-two-parts", email), "Two-part token should be rejected.");
  assert(!isValidAccessToken(`v2.${payload}.${signature}`, email), "Wrong token version should be rejected.");
  assert(
    !isValidAccessToken(`${version}.${otherPayload}.${signature}`, email),
    "Payload tampering should be rejected."
  );
  assert(
    !isValidAccessToken(`${version}.${payload}.${tamperedSignature}`, email),
    "Signature tampering should be rejected."
  );
  assert(
    !isValidAccessToken(`${version}.${payload}.not-base64url-signature`, email),
    "Malformed signature should be rejected."
  );
}

function validateSignedTokenSecret(): void {
  resetAlphaEnv();
  setOrDeleteEnv("NODE_ENV", "development");
  process.env.MEDORA_SESSION_SECRET = "alpha-auth-validation-secret-one";

  const token = createAccessToken("alpha@example.com");
  assert(isValidAccessToken(token, "alpha@example.com"), "Token should validate with the signing secret.");

  process.env.MEDORA_SESSION_SECRET = "alpha-auth-validation-secret-two";
  assert(!isValidAccessToken(token, "alpha@example.com"), "Token should fail with a different secret.");
}

function validateProductionFailClosed(): void {
  resetAlphaEnv();
  setOrDeleteEnv("NODE_ENV", "production");

  assertThrows(
    () => getAlphaAccessCode(),
    /MEDORA_ALPHA_ACCESS_CODE|ALPHA_ACCESS_CODE/,
    "Production should require an alpha access code."
  );

  process.env.MEDORA_ALPHA_ACCESS_CODE = "production-alpha-code";
  assert(
    getAlphaAccessCode() === "production-alpha-code",
    "Production should use the configured access code."
  );

  assertThrows(
    () => createAccessToken("alpha@example.com"),
    /MEDORA_SESSION_SECRET/,
    "Production should require a session secret."
  );

  process.env.MEDORA_SESSION_SECRET = "production-session-secret";
  const token = createAccessToken("alpha@example.com");
  assert(isValidAccessToken(token, "alpha@example.com"), "Configured production token should validate.");
}

function validateAlphaAccessRedirectTarget(): void {
  const redirectUrl = alphaAccessRedirectUrl("https://medora.local/settings");

  assert(
    redirectUrl.toString() === "https://medora.local/alpha-access",
    "Protected alpha surfaces should redirect unauthenticated requests to /alpha-access."
  );
}

function resetAlphaEnv(): void {
  delete process.env.ALPHA_ACCESS_CODE;
  delete process.env.MEDORA_ALPHA_ACCESS_CODE;
  delete process.env.MEDORA_SESSION_SECRET;
}

function restoreEnv(): void {
  setOrDeleteEnv("ALPHA_ACCESS_CODE", originalEnv.ALPHA_ACCESS_CODE);
  setOrDeleteEnv("MEDORA_ALPHA_ACCESS_CODE", originalEnv.MEDORA_ALPHA_ACCESS_CODE);
  setOrDeleteEnv("MEDORA_SESSION_SECRET", originalEnv.MEDORA_SESSION_SECRET);
  setOrDeleteEnv("NODE_ENV", originalEnv.NODE_ENV);
}

function setOrDeleteEnv(name: string, value: string | undefined): void {
  if (value === undefined) {
    delete process.env[name];
    return;
  }

  process.env[name] = value;
}

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) {
    throw new Error(message);
  }
}

function assertThrows(callback: () => unknown, pattern: RegExp, message: string): void {
  try {
    callback();
  } catch (error) {
    assert(
      error instanceof Error && pattern.test(error.message),
      `${message} Unexpected error: ${String(error)}`
    );
    return;
  }

  throw new Error(message);
}
