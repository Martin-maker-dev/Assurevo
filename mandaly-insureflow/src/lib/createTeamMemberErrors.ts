type CreateTeamMemberErrorPayload = {
  success?: boolean;
  error?: string;
  code?: string;
};

type ErrorToast = {
  title: string;
  description?: string;
};

export async function extractFunctionErrorPayload(error: unknown): Promise<CreateTeamMemberErrorPayload | null> {
  const maybeError = error as { context?: { json?: () => Promise<unknown> } };
  if (!maybeError?.context?.json) return null;

  try {
    const payload = await maybeError.context.json();
    if (!payload || typeof payload !== "object") return null;
    return payload as CreateTeamMemberErrorPayload;
  } catch {
    return null;
  }
}

export function getCreateTeamMemberErrorToast(payload: CreateTeamMemberErrorPayload | null, fallback: string): ErrorToast {
  const code = payload?.code;
  const backendMessage = payload?.error;

  if (code === "email_exists") {
    return {
      title: "Cet email est deja associe a un compte",
      description: "Utilisez un autre email ou connectez-vous avec ce compte.",
    };
  }

  if (code === "already_invited") {
    return {
      title: "Invitation deja envoyee",
      description: "Cet utilisateur a deja une invitation en attente.",
    };
  }

  if (code === "insufficient_permissions") {
    return {
      title: "Action non autorisee",
      description: "Seuls les managers et le cabinet peuvent creer des membres.",
    };
  }

  if (code === "team_not_found_or_forbidden") {
    return {
      title: "Equipe introuvable",
      description: "Vous n'avez pas les droits pour ajouter un membre sur cette equipe.",
    };
  }

  if (code === "invalid_role") {
    return {
      title: "Role invalide",
      description: "Roles autorises: manager, mandataire, prospecteur.",
    };
  }

  if (code === "cross_cabinet_forbidden") {
    return {
      title: "Action interdite",
      description: "Cette action depasse le perimetre de votre cabinet.",
    };
  }

  if (code === "manager_limited_action") {
    return {
      title: "Action non autorisee",
      description: "Un manager ne peut inviter qu'un mandataire dans sa propre equipe.",
    };
  }

  if (code === "team_required_for_manager") {
    return {
      title: "Equipe requise",
      description: "Un manager doit cibler une equipe pour inviter un membre.",
    };
  }

  if (code === "manager_has_teams") {
    return {
      title: "Reaffectation requise",
      description: "Ce manager gere encore une ou plusieurs equipes. Reassignez-les avant de changer son role.",
    };
  }

  if (code === "cannot_change_cabinet_role") {
    return {
      title: "Role non modifiable",
      description: "Le role cabinet ne peut pas etre modifie depuis cet ecran.",
    };
  }

  if (backendMessage) {
    return { title: backendMessage };
  }

  return { title: fallback };
}
