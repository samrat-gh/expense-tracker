import { betterAuth } from "better-auth";
import { prismaAdapter } from "better-auth/adapters/prisma";
import { nextCookies } from "better-auth/next-js";
import { prisma } from "./prisma";

export const auth = betterAuth({
  // OAuth redirect URIs are built from this. Unset (local dev) falls back to
  // BETTER_AUTH_URL, then the request's origin.
  baseURL: process.env.HOST_URL || undefined,
  plugins: [nextCookies()],
  database: prismaAdapter(prisma, {
    provider: "mongodb",
  }),
  // Validate sessions from a signed cookie instead of the DB on every
  // request. ponytail: a revoked session stays valid for up to 5 minutes.
  session: { cookieCache: { enabled: true, maxAge: 5 * 60 } },
  emailAndPassword: {
    enabled: true,
  },
  socialProviders: {
    google: {
      clientId: process.env.OAUTH_GOOGLE_CLIENT_ID || "",
      clientSecret: process.env.OAUTH_GOOGLE_CLIENT_SECRET || "",
    },
  },
  // Trust the host the request arrived on, so any Vercel alias/preview works
  trustedOrigins: (request) => {
    const host =
      request?.headers.get("x-forwarded-host") ?? request?.headers.get("host");
    const proto = request?.headers.get("x-forwarded-proto") ?? "https";
    return [
      process.env.HOST_URL || "http://localhost:3000",
      host && `${proto}://${host}`,
    ];
  },
});
