import { redirect } from "next/navigation";
import { NextResponse } from "next/server";
import {
  getCurrentAlphaSession,
  type AlphaUserSession,
} from "./alpha-auth";

export const alphaAccessPath = "/alpha-access";

export async function requireAlphaSessionOrRedirect(): Promise<AlphaUserSession> {
  const session = await getCurrentAlphaSession();

  if (!session) {
    redirect(alphaAccessPath);
  }

  return session;
}

export function alphaAccessRedirectUrl(requestUrl: string | URL): URL {
  return new URL(alphaAccessPath, requestUrl);
}

export function alphaAccessRedirectResponse(requestUrl: string | URL): Response {
  return NextResponse.redirect(alphaAccessRedirectUrl(requestUrl));
}
