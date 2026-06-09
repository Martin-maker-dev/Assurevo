/** Canonical roles shown in cabinet UI (matches public.user_roles legacy strings). */
export type AppRole = "cabinet" | "manager" | "mandataire" | "prospecteur";

/**
 * Map DB `user_roles.role` (and public.users enum-style values) to UI `AppRole`.
 */
export function normalizeUserRoleFromDb(raw: string | null | undefined): AppRole {
  const r = (raw ?? "").trim().toLowerCase();
  if (r === "back_office") return "cabinet";
  if (r === "prospector") return "prospecteur";
  if (r === "cabinet" || r === "manager" || r === "mandataire" || r === "prospecteur") return r;
  return "mandataire";
}
