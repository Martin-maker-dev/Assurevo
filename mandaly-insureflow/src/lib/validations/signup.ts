import { z } from "zod";

// Strong password validation
const passwordSchema = z
  .string()
  .min(6, "Le mot de passe doit contenir au moins 6 caractères")
  .regex(/[A-Z]/, "Le mot de passe doit contenir au moins une lettre majuscule")
  .regex(/[a-z]/, "Le mot de passe doit contenir au moins une lettre minuscule")
  .regex(/[0-9]/, "Le mot de passe doit contenir au moins un chiffre")
  .regex(/[^A-Za-z0-9]/, "Le mot de passe doit contenir au moins un caractère spécial (!@#$%^&*...)")
  .refine(
    (password) => {
      // Check for common weak passwords
      const commonPasswords = [
        'password123!', 'Password123!', 'Azerty123!',
        'Qwerty123!', 'Admin123!', '12345678!'
      ];
      return !commonPasswords.includes(password);
    },
    { message: "Ce mot de passe est trop commun, veuillez en choisir un autre" }
  );

export const signupSchema = z.object({
  firstName: z.string().min(1, "Le prénom est obligatoire"),
  lastName: z.string().min(1, "Le nom est obligatoire"),
  email: z.string().email("Format d'email invalide"),
  password: passwordSchema,
  confirmPassword: z.string()
}).refine((data) => data.password === data.confirmPassword, {
  message: "Les mots de passe ne correspondent pas",
  path: ["confirmPassword"]
});

export const profileSchema = z.object({
  firstName: z.string().min(1, "Le prénom est obligatoire"),
  lastName: z.string().min(1, "Le nom est obligatoire"),
  phone: z.string().optional(),
  cabinet: z.string().optional()
});

export const objectivesSchema = z.object({
  yearlyGoal: z.number().min(0).max(200000),
  priorities: z.array(z.string()).min(1, "Sélectionnez au moins 1 priorité").max(3, "Maximum 3 priorités")
});

export type SignupFormData = z.infer<typeof signupSchema>;
export type ProfileFormData = z.infer<typeof profileSchema>;
export type ObjectivesFormData = z.infer<typeof objectivesSchema>;
