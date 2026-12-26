"use client";

import { createAuthClient } from "better-auth/react";

export const authClient = createAuthClient({
  // ponytail: no baseURL, so requests go to the current origin (works on any deploy)
});

export const { signIn, signUp, signOut, useSession, $Infer } = authClient;
