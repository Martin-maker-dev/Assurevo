/** Persists selected role during signup for step copy and routing (cabinet = 4-step flow). */
export const SIGNUP_SELECTED_ROLE_KEY = "assurevo_signup_selected_role";

export type SignupFlowRole = "mandataire" | "manager" | "cabinet" | "prospecteur";

export function readSignupSelectedRole(): SignupFlowRole | null {
  try {
    const v = sessionStorage.getItem(SIGNUP_SELECTED_ROLE_KEY);
    if (v === "mandataire" || v === "manager" || v === "cabinet" || v === "prospecteur") {
      return v;
    }
  } catch {
    // ignore
  }
  return null;
}

/** Role stored on Supabase Auth at signUp — survives email verification when sessionStorage does not. */
export function readRoleFromUserMetadata(
  metadata: { role?: unknown } | null | undefined
): SignupFlowRole | null {
  const r = metadata?.role;
  if (r === "mandataire" || r === "manager" || r === "cabinet" || r === "prospecteur") {
    return r;
  }
  return null;
}
