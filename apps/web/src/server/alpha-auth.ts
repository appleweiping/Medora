import { createHmac, timingSafeEqual } from "node:crypto";
import { prisma } from "../../../../packages/db/client/index";
import { AlphaRecordService } from "../../../../packages/db/services/alpha-record-service";

export const alphaAccessCookieName = "medora_alpha_access";
export const alphaUserEmailCookieName = "medora_alpha_email";

const demoEmail = "demo.patient@medora.local";
const devAlphaAccessCode = "medora-alpha";
const devSessionSecret = "medora-alpha-local-session-secret";
const accessTokenVersion = "v1";

export type AlphaUserSession = {
  user: {
    id: string;
    email: string;
    name: string | null;
  };
  patient: {
    id: string;
    userId: string;
    displayName: string;
    locale: string;
    archivedAt: Date | null;
    state: string;
  } | null;
  source: "cookie" | "environment" | "demo";
};

export function getAlphaAccessCode(): string {
  const configuredCode =
    readOptionalEnv("MEDORA_ALPHA_ACCESS_CODE") ?? readOptionalEnv("ALPHA_ACCESS_CODE");

  if (configuredCode) {
    return configuredCode;
  }

  if (isProductionEnvironment()) {
    throw new Error(
      "MEDORA_ALPHA_ACCESS_CODE or ALPHA_ACCESS_CODE is required in production."
    );
  }

  return devAlphaAccessCode;
}

export function isAlphaAccessRequired(): boolean {
  return process.env.MEDORA_ALPHA_ACCESS_REQUIRED !== "false";
}

export async function getCurrentAlphaSession(): Promise<AlphaUserSession | null> {
  assertAlphaAuthConfigured();

  const cookieAccess = await readCookie(alphaAccessCookieName);
  const cookieEmail = normalizeEmail(await readCookie(alphaUserEmailCookieName));

  if (cookieAccess && cookieEmail) {
    if (isValidAccessToken(cookieAccess, cookieEmail)) {
      return getSessionForEmail(cookieEmail, "cookie");
    }

    return null;
  }

  // MEDORA_ALPHA_USER_EMAIL propagates the already-authenticated user's identity
  // to spawned scripts (see actions.ts, which sets it from a validated cookie
  // session) and is a local dev convenience. It must NOT bypass the cookie gate in
  // a production request: only honor it in non-request contexts (CLI / spawned
  // scripts, where the parent already authenticated) or outside production.
  const envEmail = normalizeEmail(process.env.MEDORA_ALPHA_USER_EMAIL);
  if (envEmail && (!isRequestContextAvailable() || !isProductionEnvironment())) {
    return getSessionForEmail(envEmail, "environment");
  }

  if (!isRequestContextAvailable()) {
    return getSessionForEmail(demoEmail, "demo");
  }

  return isAlphaAccessRequired() ? null : getSessionForEmail(demoEmail, "demo");
}

export async function requireCurrentAlphaSession(): Promise<AlphaUserSession> {
  const session = await getCurrentAlphaSession();

  if (!session) {
    throw new Error("Alpha access is required.");
  }

  return session;
}

export async function getCurrentAlphaPatient() {
  const session = await getCurrentAlphaSession();
  return session?.patient ?? null;
}

export async function requireCurrentAlphaPatient() {
  const session = await requireCurrentAlphaSession();

  if (!session.patient) {
    throw new Error("No active patient profile is available for the current alpha user.");
  }

  return session.patient;
}

export async function signInAlphaUser(input: {
  email: string;
  name?: string;
  accessCode: string;
}): Promise<AlphaUserSession> {
  assertAlphaAuthConfigured();

  const email = normalizeEmail(input.email);

  if (!email) {
    throw new Error("Email is required for private alpha access.");
  }

  if (input.accessCode !== getAlphaAccessCode()) {
    throw new Error("The private alpha access code was not accepted.");
  }

  const user = await prisma.user.upsert({
    where: { email },
    update: {
      name: input.name?.trim() || undefined,
    },
    create: {
      email,
      name: input.name?.trim() || undefined,
    },
  });
  const service = new AlphaRecordService(prisma);
  const patient = await service.ensurePatientForUser({
    userId: user.id,
    displayName: input.name?.trim() || user.name || user.email.split("@")[0],
    primaryHealthGoal: "Organize health information for doctor conversations.",
    locale: "en",
  });
  const accessToken = createAccessToken(email);

  await setCookie(alphaUserEmailCookieName, email);
  await setCookie(alphaAccessCookieName, accessToken);

  return {
    user: {
      id: user.id,
      email: user.email,
      name: user.name,
    },
    patient: {
      id: patient.id,
      userId: patient.userId,
      displayName: patient.displayName,
      locale: patient.locale,
      archivedAt: patient.archivedAt,
      state: patient.state,
    },
    source: "cookie",
  };
}

export async function clearAlphaSessionCookies(): Promise<void> {
  await deleteCookie(alphaUserEmailCookieName);
  await deleteCookie(alphaAccessCookieName);
}

export async function assertPatientAccess(patientId: string): Promise<void> {
  const session = await requireCurrentAlphaSession();
  const service = new AlphaRecordService(prisma);
  await service.assertPatientOwnedByUser({
    userId: session.user.id,
    patientId,
  });
}

async function getSessionForEmail(
  email: string,
  source: AlphaUserSession["source"]
): Promise<AlphaUserSession | null> {
  const user = await prisma.user.findUnique({
    where: { email },
  });

  if (!user) {
    return null;
  }

  const service = new AlphaRecordService(prisma);
  const patient = await service.getActivePatientForUser({ userId: user.id });

  return {
    user: {
      id: user.id,
      email: user.email,
      name: user.name,
    },
    patient: patient
      ? {
          id: patient.id,
          userId: patient.userId,
          displayName: patient.displayName,
          locale: patient.locale,
          archivedAt: patient.archivedAt,
          state: patient.state,
        }
      : null,
    source,
  };
}

export function createAccessToken(email: string): string {
  const normalizedEmail = normalizeEmail(email);

  if (!normalizedEmail) {
    throw new Error("Email is required for private alpha access.");
  }

  const payload = Buffer.from(normalizedEmail, "utf8").toString("base64url");
  return `${accessTokenVersion}.${payload}.${signTokenPayload(payload)}`;
}

export function isValidAccessToken(token: string, email: string): boolean {
  const normalizedEmail = normalizeEmail(email);

  if (!normalizedEmail) {
    return false;
  }

  const parts = token.split(".");

  if (parts.length !== 3) {
    return false;
  }

  const [version, payload, signature] = parts;

  if (version !== accessTokenVersion || !payload || !signature) {
    return false;
  }

  let tokenEmail: string;
  try {
    tokenEmail = Buffer.from(payload, "base64url").toString("utf8");
  } catch {
    return false;
  }

  if (tokenEmail !== normalizedEmail) {
    return false;
  }

  return hasValidSignature(`${version}.${payload}`, signature);
}

function normalizeEmail(value?: string | null): string | null {
  const normalized = value?.trim().toLowerCase();
  return normalized && normalized.includes("@") ? normalized : null;
}

function assertAlphaAuthConfigured(): void {
  if (!isProductionEnvironment()) {
    return;
  }

  getAlphaAccessCode();
  getAlphaSessionSecret();
}

function getAlphaSessionSecret(): string {
  const configuredSecret = readOptionalEnv("MEDORA_SESSION_SECRET");

  if (configuredSecret) {
    return configuredSecret;
  }

  if (isProductionEnvironment()) {
    throw new Error("MEDORA_SESSION_SECRET is required in production.");
  }

  return devSessionSecret;
}

function readOptionalEnv(name: string): string | undefined {
  const value = process.env[name]?.trim();
  return value ? value : undefined;
}

function isProductionEnvironment(): boolean {
  return process.env.NODE_ENV === "production";
}

function signTokenPayload(payload: string): string {
  return createHmac("sha256", getAlphaSessionSecret())
    .update(`${accessTokenVersion}.${payload}`)
    .digest("base64url");
}

function hasValidSignature(signedValue: string, signature: string): boolean {
  let actualSignature: Buffer;

  try {
    actualSignature = Buffer.from(signature, "base64url");
  } catch {
    return false;
  }

  const expectedSignature = createHmac("sha256", getAlphaSessionSecret())
    .update(signedValue)
    .digest();

  return (
    actualSignature.length === expectedSignature.length &&
    timingSafeEqual(actualSignature, expectedSignature)
  );
}

async function readCookie(name: string): Promise<string | undefined> {
  try {
    const { cookies } = await import("next/headers");
    const store = await cookies();
    markRequestContextAvailable();
    return store.get(name)?.value;
  } catch {
    return undefined;
  }
}

async function setCookie(name: string, value: string): Promise<void> {
  const { cookies } = await import("next/headers");
  const store = await cookies();
  store.set(name, value, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 24 * 14,
  });
}

async function deleteCookie(name: string): Promise<void> {
  try {
    const { cookies } = await import("next/headers");
    const store = await cookies();
    store.delete(name);
  } catch {
    // Script contexts do not have a mutable cookie store.
  }
}

let requestContextWasAvailable = false;

function markRequestContextAvailable(): void {
  requestContextWasAvailable = true;
}

function isRequestContextAvailable(): boolean {
  return requestContextWasAvailable;
}
