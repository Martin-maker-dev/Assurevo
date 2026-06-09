import { useForm, type FieldErrors } from "react-hook-form";
import { toast } from "sonner";
import { zodResolver } from "@hookform/resolvers/zod";
import { bulletinSouscriptionSchema, type BulletinSouscriptionFormData } from "@/lib/validations/bulletin";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Checkbox } from "@/components/ui/checkbox";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { Plus, Trash2 } from "lucide-react";
import { useState, useEffect, useRef } from "react";

interface BulletinSouscriptionFormProps {
  contractId: string;
  defaultValues?: Partial<BulletinSouscriptionFormData>;
  onSubmit: (data: BulletinSouscriptionFormData) => void;
  isLoading?: boolean;
}

function firstFieldErrorMessage(errors: FieldErrors<BulletinSouscriptionFormData>): string | undefined {
  for (const err of Object.values(errors)) {
    if (!err) continue;
    if (
      typeof err === "object" &&
      err !== null &&
      "message" in err &&
      typeof (err as { message: unknown }).message === "string"
    ) {
      return (err as { message: string }).message;
    }
    const nested = firstFieldErrorMessage(err as FieldErrors<BulletinSouscriptionFormData>);
    if (nested) return nested;
  }
  return undefined;
}

export function BulletinSouscriptionForm({
  contractId,
  defaultValues,
  onSubmit,
  isLoading = false
}: BulletinSouscriptionFormProps) {
  const form = useForm<BulletinSouscriptionFormData>({
    resolver: zodResolver(bulletinSouscriptionSchema),
    mode: "onChange",
    defaultValues: {
      ...defaultValues,
    },
  });

  const prefillMergedRef = useRef(false);
  useEffect(() => {
    if (prefillMergedRef.current || !defaultValues?.adherent) return;
    prefillMergedRef.current = true;
    const cur = form.getValues();
    form.reset({
      ...cur,
      ...defaultValues,
      adherent: { ...cur.adherent, ...defaultValues.adherent },
      lieuSignature: defaultValues.lieuSignature ?? cur.lieuSignature,
    } as BulletinSouscriptionFormData);
  }, [defaultValues, form]);

  const [showConjoint, setShowConjoint] = useState(
    defaultValues?.option?.typeOption === "Rente couple"
  );
  const [showContractantMorale, setShowContractantMorale] = useState(
    !!defaultValues?.contractantMorale
  );

  const typeGestion = form.watch("planInvestissement.typeGestion");
  const typeConversion = form.watch("conversion.typeConversion");
  const typeOption = form.watch("option.typeOption");

  // Watch for option change to show/hide conjoint section
  form.watch((data) => {
    if (data.option?.typeOption === "Rente couple") {
      setShowConjoint(true);
    } else {
      setShowConjoint(false);
    }
  });

  return (
    <form
      onSubmit={form.handleSubmit(onSubmit, (errors) => {
        const msg = firstFieldErrorMessage(errors);
        toast.error("Le formulaire est incomplet ou invalide", {
          description:
            msg ??
            "Vérifiez les champs obligatoires, les listes déroulantes et les cases à cocher requises.",
        });
      })}
      className="space-y-6"
    >
      {/* Section 1: Effet de l'adhésion */}
      <Card>
        <CardHeader>
          <CardTitle>1. Effet de l'adhésion</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <Label htmlFor="dateEffet">Date d'effet *</Label>
              <Input
                id="dateEffet"
                type="date"
                {...form.register("dateEffet")}
              />
              {form.formState.errors.dateEffet && (
                <p className="text-sm text-red-500 mt-1">
                  {form.formState.errors.dateEffet.message}
                </p>
              )}
            </div>
            <div>
              <Label htmlFor="convention">Convention *</Label>
              <Select
                value={form.watch("convention")}
                onValueChange={(value) =>
                  form.setValue("convention", value as "La Retraite" | "La Retraite Salariés")
                }
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="La Retraite">La Retraite (convention 171741)</SelectItem>
                  <SelectItem value="La Retraite Salariés">La Retraite Salariés (convention 171742)</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Section 2: Adhérent */}
      <Card>
        <CardHeader>
          <CardTitle>2. Adhérent</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <Label>Civilité *</Label>
              <Select
                value={form.watch("adherent.civilite")}
                onValueChange={(value) =>
                  form.setValue("adherent.civilite", value as "Femme" | "Homme")
                }
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="Femme">Femme</SelectItem>
                  <SelectItem value="Homme">Homme</SelectItem>
                </SelectContent>
              </Select>
              {form.formState.errors.adherent?.civilite && (
                <p className="text-sm text-red-500 mt-1">
                  {form.formState.errors.adherent.civilite.message}
                </p>
              )}
            </div>
            <div>
              <Label htmlFor="adherent.nomUsage">Nom d'usage *</Label>
              <Input
                id="adherent.nomUsage"
                {...form.register("adherent.nomUsage")}
              />
              {form.formState.errors.adherent?.nomUsage && (
                <p className="text-sm text-red-500 mt-1">
                  {form.formState.errors.adherent.nomUsage.message}
                </p>
              )}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <Label htmlFor="adherent.prenom">Prénom *</Label>
              <Input
                id="adherent.prenom"
                {...form.register("adherent.prenom")}
              />
              {form.formState.errors.adherent?.prenom && (
                <p className="text-sm text-red-500 mt-1">
                  {form.formState.errors.adherent.prenom.message}
                </p>
              )}
            </div>
            <div>
              <Label htmlFor="adherent.nomNaissance">Nom de naissance *</Label>
              <Input
                id="adherent.nomNaissance"
                {...form.register("adherent.nomNaissance")}
              />
              {form.formState.errors.adherent?.nomNaissance && (
                <p className="text-sm text-red-500 mt-1">
                  {form.formState.errors.adherent.nomNaissance.message}
                </p>
              )}
            </div>
          </div>

          <div className="grid grid-cols-3 gap-4">
            <div>
              <Label htmlFor="adherent.dateNaissance">Date de naissance *</Label>
              <Input
                id="adherent.dateNaissance"
                type="date"
                {...form.register("adherent.dateNaissance")}
              />
              {form.formState.errors.adherent?.dateNaissance && (
                <p className="text-sm text-red-500 mt-1">
                  {form.formState.errors.adherent.dateNaissance.message}
                </p>
              )}
            </div>
            <div>
              <Label htmlFor="adherent.codePostalNaissance">Code postal de naissance *</Label>
              <Input
                id="adherent.codePostalNaissance"
                {...form.register("adherent.codePostalNaissance")}
              />
            </div>
            <div>
              <Label htmlFor="adherent.communeNaissance">Commune de naissance *</Label>
              <Input
                id="adherent.communeNaissance"
                {...form.register("adherent.communeNaissance")}
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <Label htmlFor="adherent.departementNaissance">Département de naissance *</Label>
              <Input
                id="adherent.departementNaissance"
                {...form.register("adherent.departementNaissance")}
              />
            </div>
            <div>
              <Label htmlFor="adherent.paysNaissance">Pays de naissance *</Label>
              <Input
                id="adherent.paysNaissance"
                {...form.register("adherent.paysNaissance")}
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <Label>Domicile fiscal *</Label>
              <Select
                value={form.watch("adherent.domicileFiscal")}
                onValueChange={(value) =>
                  form.setValue("adherent.domicileFiscal", value as "France métropolitaine" | "Autre")
                }
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="France métropolitaine">France métropolitaine</SelectItem>
                  <SelectItem value="Autre">Autre</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label>Situation de famille *</Label>
              <Select
                value={form.watch("adherent.situationFamiliale")}
                onValueChange={(value) =>
                  form.setValue("adherent.situationFamiliale", value as any)
                }
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="Célibataire">Célibataire</SelectItem>
                  <SelectItem value="Divorcé(e)">Divorcé(e)</SelectItem>
                  <SelectItem value="Veuf(ve)">Veuf(ve)</SelectItem>
                  <SelectItem value="Marié(e)">Marié(e)</SelectItem>
                  <SelectItem value="Partenaire lié par un Pacte Civil de Solidarité">PACS</SelectItem>
                  <SelectItem value="Concubin(e)">Concubin(e)</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <Label htmlFor="adherent.profession">Profession (nature exacte) *</Label>
              <Input
                id="adherent.profession"
                {...form.register("adherent.profession")}
              />
            </div>
            <div>
              <Label>Statut professionnel *</Label>
              <Select
                value={form.watch("adherent.statutProfessionnel")}
                onValueChange={(value) =>
                  form.setValue("adherent.statutProfessionnel", value as any)
                }
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="Exploitant Agricole">Exploitant Agricole</SelectItem>
                  <SelectItem value="TNS">TNS</SelectItem>
                  <SelectItem value="Fonctionnaire">Fonctionnaire</SelectItem>
                  <SelectItem value="Salarié">Salarié</SelectItem>
                  <SelectItem value="Autre">Autre</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          {form.watch("adherent.statutProfessionnel") === "Autre" && (
            <div>
              <Label htmlFor="adherent.statutProfessionnelAutre">Précisez *</Label>
              <Input
                id="adherent.statutProfessionnelAutre"
                {...form.register("adherent.statutProfessionnelAutre")}
              />
            </div>
          )}

          <Separator />

          <div>
            <Label htmlFor="adherent.adresse">Adresse *</Label>
            <Input
              id="adherent.adresse"
              {...form.register("adherent.adresse")}
            />
          </div>

          <div className="grid grid-cols-3 gap-4">
            <div>
              <Label htmlFor="adherent.codePostal">Code postal *</Label>
              <Input
                id="adherent.codePostal"
                {...form.register("adherent.codePostal")}
              />
            </div>
            <div>
              <Label htmlFor="adherent.ville">Ville *</Label>
              <Input
                id="adherent.ville"
                {...form.register("adherent.ville")}
              />
            </div>
            <div>
              <Label htmlFor="adherent.pays">Pays *</Label>
              <Input
                id="adherent.pays"
                {...form.register("adherent.pays")}
              />
            </div>
          </div>

          <div className="grid grid-cols-3 gap-4">
            <div>
              <Label htmlFor="adherent.telephoneFixe">Téléphone fixe</Label>
              <Input
                id="adherent.telephoneFixe"
                type="tel"
                {...form.register("adherent.telephoneFixe")}
              />
            </div>
            <div>
              <Label htmlFor="adherent.telephoneMobile">Téléphone mobile *</Label>
              <Input
                id="adherent.telephoneMobile"
                type="tel"
                {...form.register("adherent.telephoneMobile")}
              />
            </div>
            <div>
              <Label htmlFor="adherent.email">Email *</Label>
              <Input
                id="adherent.email"
                type="email"
                {...form.register("adherent.email")}
              />
            </div>
          </div>

          <div>
            <Label>Document présenté *</Label>
            <Select
              value={form.watch("adherent.documentPresente")}
              onValueChange={(value) =>
                form.setValue("adherent.documentPresente", value as any)
              }
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="CNI">CNI</SelectItem>
                <SelectItem value="Passeport">Passeport</SelectItem>
                <SelectItem value="Permis de conduire">Permis de conduire</SelectItem>
                <SelectItem value="Carte de séjour ou de résident">Carte de séjour ou de résident</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </CardContent>
      </Card>

      {/* Section 3: Choix de l'option */}
      <Card>
        <CardHeader>
          <CardTitle>3. Choix de l'option</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <Label>Type d'option *</Label>
              <Select
                value={form.watch("option.typeOption")}
                onValueChange={(value) =>
                  form.setValue("option.typeOption", value as "Rente individuelle" | "Rente couple")
                }
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="Rente individuelle">Rente individuelle</SelectItem>
                  <SelectItem value="Rente couple">Rente couple</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {form.watch("option.typeOption") === "Rente individuelle" && (
              <div>
                <Label>Option rente individuelle</Label>
                <Select
                  value={form.watch("option.optionRenteIndividuelle")}
                  onValueChange={(value) =>
                    form.setValue("option.optionRenteIndividuelle", value as any)
                  }
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="SR sans réversion">SR sans réversion</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            )}

            {form.watch("option.typeOption") === "Rente couple" && (
              <div>
                <Label>Option rente couple</Label>
                <Select
                  value={form.watch("option.optionRenteCouple")}
                  onValueChange={(value) =>
                    form.setValue("option.optionRenteCouple", value as any)
                  }
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="RT réversion totale (100 %)">RT réversion totale (100 %)</SelectItem>
                    <SelectItem value="RP réversion partielle (60 %)">RP réversion partielle (60 %)</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Section 4: Contractant personne morale (optionnel) */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center justify-between">
            <span>4. Contractant personne morale (optionnel)</span>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setShowContractantMorale(!showContractantMorale)}
            >
              {showContractantMorale ? "Masquer" : "Afficher"}
            </Button>
          </CardTitle>
        </CardHeader>
        {showContractantMorale && (
          <CardContent className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label htmlFor="contractantMorale.raisonSociale">Raison sociale</Label>
                <Input
                  id="contractantMorale.raisonSociale"
                  {...form.register("contractantMorale.raisonSociale")}
                />
              </div>
              <div>
                <Label htmlFor="contractantMorale.representePar">Représentée par</Label>
                <Input
                  id="contractantMorale.representePar"
                  {...form.register("contractantMorale.representePar")}
                />
              </div>
            </div>

            <div className="grid grid-cols-3 gap-4">
              <div>
                <Label htmlFor="contractantMorale.siret">N° Siret</Label>
                <Input
                  id="contractantMorale.siret"
                  {...form.register("contractantMorale.siret")}
                />
              </div>
              <div>
                <Label htmlFor="contractantMorale.formeJuridique">Forme juridique</Label>
                <Input
                  id="contractantMorale.formeJuridique"
                  {...form.register("contractantMorale.formeJuridique")}
                />
              </div>
              <div>
                <Label htmlFor="contractantMorale.dateCreation">Date de création</Label>
                <Input
                  id="contractantMorale.dateCreation"
                  type="date"
                  {...form.register("contractantMorale.dateCreation")}
                />
              </div>
            </div>

            <div>
              <Label htmlFor="contractantMorale.adresse">Adresse</Label>
              <Input
                id="contractantMorale.adresse"
                {...form.register("contractantMorale.adresse")}
              />
            </div>

            <div className="grid grid-cols-3 gap-4">
              <div>
                <Label htmlFor="contractantMorale.codePostal">Code postal</Label>
                <Input
                  id="contractantMorale.codePostal"
                  {...form.register("contractantMorale.codePostal")}
                />
              </div>
              <div>
                <Label htmlFor="contractantMorale.ville">Ville</Label>
                <Input
                  id="contractantMorale.ville"
                  {...form.register("contractantMorale.ville")}
                />
              </div>
              <div>
                <Label htmlFor="contractantMorale.paysResidence">Pays de résidence</Label>
                <Input
                  id="contractantMorale.paysResidence"
                  {...form.register("contractantMorale.paysResidence")}
                />
              </div>
            </div>

            <div>
              <Label htmlFor="contractantMorale.nomTitulairePaiement">Nom du titulaire du moyen de paiement</Label>
              <Input
                id="contractantMorale.nomTitulairePaiement"
                {...form.register("contractantMorale.nomTitulairePaiement")}
              />
            </div>
          </CardContent>
        )}
      </Card>

      {/* Section 5: Conjoint (si rente couple) */}
      {showConjoint && (
        <Card>
          <CardHeader>
            <CardTitle>5. Conjoint</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label>Civilité *</Label>
                <Select
                  value={form.watch("conjoint.civilite")}
                  onValueChange={(value) =>
                    form.setValue("conjoint.civilite", value as "Femme" | "Homme")
                  }
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="Femme">Femme</SelectItem>
                    <SelectItem value="Homme">Homme</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label htmlFor="conjoint.nomUsage">Nom d'usage *</Label>
                <Input
                  id="conjoint.nomUsage"
                  {...form.register("conjoint.nomUsage")}
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label htmlFor="conjoint.prenom">Prénom *</Label>
                <Input
                  id="conjoint.prenom"
                  {...form.register("conjoint.prenom")}
                />
              </div>
              <div>
                <Label htmlFor="conjoint.nomNaissance">Nom de naissance *</Label>
                <Input
                  id="conjoint.nomNaissance"
                  {...form.register("conjoint.nomNaissance")}
                />
              </div>
            </div>

            <div className="grid grid-cols-3 gap-4">
              <div>
                <Label htmlFor="conjoint.dateNaissance">Date de naissance *</Label>
                <Input
                  id="conjoint.dateNaissance"
                  type="date"
                  {...form.register("conjoint.dateNaissance")}
                />
              </div>
              <div>
                <Label htmlFor="conjoint.codePostalNaissance">Code postal de naissance *</Label>
                <Input
                  id="conjoint.codePostalNaissance"
                  {...form.register("conjoint.codePostalNaissance")}
                />
              </div>
              <div>
                <Label htmlFor="conjoint.communeNaissance">Commune de naissance *</Label>
                <Input
                  id="conjoint.communeNaissance"
                  {...form.register("conjoint.communeNaissance")}
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label htmlFor="conjoint.departementNaissance">Département de naissance *</Label>
                <Input
                  id="conjoint.departementNaissance"
                  {...form.register("conjoint.departementNaissance")}
                />
              </div>
              <div>
                <Label htmlFor="conjoint.paysNaissance">Pays de naissance *</Label>
                <Input
                  id="conjoint.paysNaissance"
                  {...form.register("conjoint.paysNaissance")}
                />
              </div>
            </div>

            <div>
              <Label htmlFor="conjoint.adresse">Adresse *</Label>
              <Input
                id="conjoint.adresse"
                {...form.register("conjoint.adresse")}
              />
            </div>

            <div className="grid grid-cols-3 gap-4">
              <div>
                <Label htmlFor="conjoint.codePostal">Code postal *</Label>
                <Input
                  id="conjoint.codePostal"
                  {...form.register("conjoint.codePostal")}
                />
              </div>
              <div>
                <Label htmlFor="conjoint.ville">Ville *</Label>
                <Input
                  id="conjoint.ville"
                  {...form.register("conjoint.ville")}
                />
              </div>
              <div>
                <Label htmlFor="conjoint.pays">Pays *</Label>
                <Input
                  id="conjoint.pays"
                  {...form.register("conjoint.pays")}
                />
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Section 6: Cotisation */}
      <Card>
        <CardHeader>
          <CardTitle>6. Cotisation</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <Label htmlFor="cotisation.montantAnnuel">Montant de la cotisation annuelle (€) *</Label>
              <Input
                id="cotisation.montantAnnuel"
                type="number"
                step="0.01"
                {...form.register("cotisation.montantAnnuel", { valueAsNumber: true })}
              />
              {form.formState.errors.cotisation?.montantAnnuel && (
                <p className="text-sm text-red-500 mt-1">
                  {form.formState.errors.cotisation.montantAnnuel.message}
                </p>
              )}
            </div>
            <div>
              <Label>Périodicité du paiement *</Label>
              <Select
                value={form.watch("cotisation.periodicite")}
                onValueChange={(value) =>
                  form.setValue("cotisation.periodicite", value as any)
                }
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="Mensuelle">Mensuelle</SelectItem>
                  <SelectItem value="Trimestrielle">Trimestrielle</SelectItem>
                  <SelectItem value="Semestrielle">Semestrielle</SelectItem>
                  <SelectItem value="Annuelle">Annuelle</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          {form.watch("adherent.statutProfessionnel") === "TNS" && (
            <div>
              <Label htmlFor="cotisation.dateEcheancePrincipale">Date d'échéance principale (mois)</Label>
              <Input
                id="cotisation.dateEcheancePrincipale"
                placeholder="Ex: 01 pour janvier, 12 pour décembre"
                {...form.register("cotisation.dateEcheancePrincipale")}
              />
              <p className="text-xs text-muted-foreground mt-1">
                Correspond à l'exercice fiscal (TNS uniquement)
              </p>
            </div>
          )}

          <div className="flex items-center space-x-2">
            <Checkbox
              id="cotisationsDeductibles"
              checked={form.watch("cotisation.cotisationsDeductibles")}
              onCheckedChange={(checked) =>
                form.setValue("cotisation.cotisationsDeductibles", checked as boolean)
              }
            />
            <Label htmlFor="cotisationsDeductibles" className="font-normal">
              Cotisations périodiques déductibles de l'impôt sur le revenu
            </Label>
          </div>

          {form.watch("cotisation.cotisationsDeductibles") && (
            <div>
              <Label>Régime fiscal des cotisations déductibles</Label>
              <Select
                value={form.watch("cotisation.regimeFiscal")}
                onValueChange={(value) =>
                  form.setValue("cotisation.regimeFiscal", value as any)
                }
              >
                <SelectTrigger>
                  <SelectValue placeholder="Sélectionnez un régime fiscal" />
                </SelectTrigger>
                <SelectContent>
                  {form.watch("adherent.statutProfessionnel") === "TNS" && (
                    <SelectItem value="Article 154 bis et 154 bis 0-A du CGI">
                      Article 154 bis et 154 bis 0-A du CGI (Revenu catégoriel - TNS)
                    </SelectItem>
                  )}
                  <SelectItem value="Article 163 quatervicies du CGI">
                    Article 163 quatervicies du CGI (Revenu net global)
                  </SelectItem>
                </SelectContent>
              </Select>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Section 7: Plan d'investissement - TO BE CONTINUED... */}
      <Card>
        <CardHeader>
          <CardTitle>7. Plan d'investissement</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div>
            <Label>Type de gestion *</Label>
            <Select
              value={form.watch("planInvestissement.typeGestion")}
              onValueChange={(value) =>
                form.setValue("planInvestissement.typeGestion", value as any)
              }
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="Gestion pilotée Horizon Retraite">Gestion pilotée Horizon Retraite</SelectItem>
                <SelectItem value="Gestion libre">Gestion libre</SelectItem>
              </SelectContent>
            </Select>
          </div>

          {typeGestion === "Gestion pilotée Horizon Retraite" && (
            <>
              <div>
                <Label>Profil de gestion *</Label>
                <Select
                  value={form.watch("planInvestissement.profilGestionPilotee")}
                  onValueChange={(value) =>
                    form.setValue("planInvestissement.profilGestionPilotee", value as any)
                  }
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="Équilibre Horizon Retraite">Équilibre Horizon Retraite (par défaut)</SelectItem>
                    <SelectItem value="Prudent Horizon Retraite">Prudent Horizon Retraite</SelectItem>
                    <SelectItem value="Dynamique Horizon Retraite">Dynamique Horizon Retraite</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              {(form.watch("planInvestissement.profilGestionPilotee") === "Prudent Horizon Retraite" ||
                form.watch("planInvestissement.profilGestionPilotee") === "Dynamique Horizon Retraite") && (
                  <div className="flex items-center space-x-2">
                    <Checkbox
                      id="demandeNonSecurisation"
                      checked={form.watch("planInvestissement.demandeNonSecurisation")}
                      onCheckedChange={(checked) =>
                        form.setValue("planInvestissement.demandeNonSecurisation", checked as boolean)
                      }
                    />
                    <Label htmlFor="demandeNonSecurisation" className="font-normal text-sm">
                      Je demande expressément que l'organisme d'assurance n'applique pas la règle de sécurisation (L.224-3 du Code monétaire)
                    </Label>
                  </div>
                )}
            </>
          )}

          {typeGestion === "Gestion libre" && (
            <>
              <div className="p-4 bg-amber-50 border border-amber-200 rounded-md">
                <p className="text-sm text-amber-800">
                  ⚠️ En cas de choix pour la gestion libre, vous demandez expressément que l'organisme d'assurance n'applique pas la règle de sécurisation prévue à l'article L.224-3 du Code monétaire et financier.
                </p>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label htmlFor="planInvestissement.retraiteEnEuro">RETRAITE EN EURO (%)</Label>
                  <Input
                    id="planInvestissement.retraiteEnEuro"
                    type="number"
                    min="0"
                    max="100"
                    step="0.01"
                    placeholder="0"
                    {...form.register("planInvestissement.retraiteEnEuro", { valueAsNumber: true })}
                  />
                  {form.formState.errors.planInvestissement?.retraiteEnEuro && (
                    <p className="text-sm text-red-500 mt-1">
                      {form.formState.errors.planInvestissement.retraiteEnEuro.message}
                    </p>
                  )}
                </div>
                <div>
                  <Label htmlFor="planInvestissement.epargneEnUC">ÉPARGNE EN UC (%)</Label>
                  <Input
                    id="planInvestissement.epargneEnUC"
                    type="number"
                    min="0"
                    max="100"
                    step="0.01"
                    placeholder="0"
                    {...form.register("planInvestissement.epargneEnUC", { valueAsNumber: true })}
                  />
                  {form.formState.errors.planInvestissement?.epargneEnUC && (
                    <p className="text-sm text-red-500 mt-1">
                      {form.formState.errors.planInvestissement.epargneEnUC.message}
                    </p>
                  )}
                </div>
              </div>

              <p className="text-xs text-muted-foreground">
                Total doit égaler 100% : RETRAITE EN EURO + ÉPARGNE EN UC = 100%. Entrez des valeurs entre 0 et 100.
              </p>

              <Separator />

              <div>
                <Label className="text-base font-semibold">Répartition des fonds en Unités de Compte</Label>
                <p className="text-sm text-muted-foreground mb-4">
                  La répartition des fonds UC doit totaliser 100%
                </p>
                {/* This would be a dynamic array of funds - simplified for now */}
                <p className="text-sm text-muted-foreground italic">
                  Fonctionnalité de sélection de fonds à implémenter
                </p>
              </div>

              <div>
                <Label htmlFor="planInvestissement.tauxSortieRente">Taux de sortie en rente (%)</Label>
                <Input
                  id="planInvestissement.tauxSortieRente"
                  type="number"
                  min="0"
                  max="100"
                  step="1"
                  placeholder="0"
                  defaultValue="0"
                  {...form.register("planInvestissement.tauxSortieRente", {
                    valueAsNumber: true,
                    setValueAs: (v) => v === "" ? 0 : parseFloat(v)
                  })}
                />
                {form.formState.errors.planInvestissement?.tauxSortieRente && (
                  <p className="text-sm text-red-500 mt-1">
                    {form.formState.errors.planInvestissement.tauxSortieRente.message}
                  </p>
                )}
                <p className="text-xs text-muted-foreground mt-1">
                  Par défaut : 0% (choix au terme entre rente et/ou capital)
                </p>
              </div>
            </>
          )}
        </CardContent>
      </Card>

      {/* Section 8: Conversion */}
      <Card>
        <CardHeader>
          <CardTitle>8. Conversion</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div>
            <Label>Type de plan de conversion</Label>
            <Select
              value={form.watch("conversion.typeConversion")}
              onValueChange={(value) =>
                form.setValue("conversion.typeConversion", value as any)
              }
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="Aucun plan de conversion">Aucun plan de conversion</SelectItem>
                <SelectItem value="Plan de conversion 55">Plan de conversion 55 (effet 1er avril)</SelectItem>
                <SelectItem value="Plan de conversion libre">Plan de conversion libre (effet 1er avril)</SelectItem>
                <SelectItem value="Plan de sécurisation des plus-values">Plan de sécurisation des plus-values (effet 1er janvier)</SelectItem>
              </SelectContent>
            </Select>
          </div>

          {typeConversion === "Plan de conversion libre" && (
            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label htmlFor="conversion.ageDebut">Âge de début du plan (ans) *</Label>
                <Input
                  id="conversion.ageDebut"
                  type="number"
                  min="18"
                  max="65"
                  {...form.register("conversion.ageDebut", { valueAsNumber: true })}
                />
              </div>
              <div>
                <Label htmlFor="conversion.duree">Durée du plan (années) *</Label>
                <Input
                  id="conversion.duree"
                  type="number"
                  min="1"
                  max="47"
                  {...form.register("conversion.duree", { valueAsNumber: true })}
                />
              </div>
            </div>
          )}

          {typeConversion === "Plan de conversion libre" && (
            <p className="text-xs text-amber-600">
              ⚠️ Âge + durée ≤ 65 ans
            </p>
          )}

          {typeConversion === "Plan de sécurisation des plus-values" && (
            <div className="space-y-4">
              <p className="text-sm text-muted-foreground">
                Arbitrage des Plus-values des fonds en Unités de Compte vers le fonds « GENERALI TRÉSORERIE »
              </p>
              <div className="flex items-center space-x-2">
                <Checkbox
                  id="securisationTousFonds"
                  checked={form.watch("conversion.securisationTousFonds")}
                  onCheckedChange={(checked) =>
                    form.setValue("conversion.securisationTousFonds", checked as boolean)
                  }
                />
                <Label htmlFor="securisationTousFonds" className="font-normal">
                  De tous les fonds en Unités de Compte
                </Label>
              </div>
              {!form.watch("conversion.securisationTousFonds") && (
                <div>
                  <Label>Fonds spécifiques à sécuriser</Label>
                  <p className="text-sm text-muted-foreground italic">
                    Fonctionnalité de sélection de fonds à implémenter
                  </p>
                </div>
              )}
            </div>
          )}

          <div className="p-4 bg-blue-50 border border-blue-200 rounded-md">
            <p className="text-xs text-blue-800">
              ℹ️ Le choix du plan de conversion est révocable à tout moment sur simple demande écrite à : Generali Retraite - Retraite individuelle - TSA 30022 - 75437 Paris Cedex 09
            </p>
          </div>
        </CardContent>
      </Card>

      {/* Section 9: Clause Bénéficiaire */}
      <Card>
        <CardHeader>
          <CardTitle>9. Clause Bénéficiaire</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div>
            <Label>Type de clause *</Label>
            <Select
              value={form.watch("clauseBeneficiaire.typeClause")}
              onValueChange={(value) =>
                form.setValue("clauseBeneficiaire.typeClause", value as "Clause standard" | "Clause spéciale")
              }
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="Clause standard">Clause standard de la Notice d'information contractuelle</SelectItem>
                <SelectItem value="Clause spéciale">Clause spéciale stipulée ci-après</SelectItem>
              </SelectContent>
            </Select>
          </div>

          {form.watch("clauseBeneficiaire.typeClause") === "Clause spéciale" && (
            <div>
              <Label htmlFor="clauseBeneficiaire.clauseSpeciale">Clause spéciale *</Label>
              <Textarea
                id="clauseBeneficiaire.clauseSpeciale"
                rows={4}
                placeholder="Veuillez mentionner : civilité, nom d'usage, nom de naissance, prénom, date de naissance, lieu de naissance (commune, département et pays), adresse, code postal, ville, pays de chaque bénéficiaire"
                {...form.register("clauseBeneficiaire.clauseSpeciale")}
              />
              <p className="text-xs text-muted-foreground mt-1">
                Indiquez les informations complètes de chaque bénéficiaire
              </p>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Section 10: Déclarations */}
      <Card>
        <CardHeader>
          <CardTitle>10. Déclarations</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-3">
            <div className="flex items-start space-x-2">
              <Checkbox
                id="accepteStatutsAssociation"
                checked={form.watch("declarations.accepteStatutsAssociation")}
                onCheckedChange={(checked) =>
                  form.setValue("declarations.accepteStatutsAssociation", checked as boolean, { shouldValidate: true })
                }
              />
              <Label htmlFor="accepteStatutsAssociation" className="font-normal text-sm leading-tight">
                Je déclare adhérer à la convention et à l'association Le Cercle des épargnants *
              </Label>
            </div>
            {form.formState.errors.declarations?.accepteStatutsAssociation && (
              <p className="text-sm text-red-500">
                {form.formState.errors.declarations.accepteStatutsAssociation.message}
              </p>
            )}

            <div className="flex items-start space-x-2">
              <Checkbox
                id="accepteDocumentsContractuels"
                checked={form.watch("declarations.accepteDocumentsContractuels")}
                onCheckedChange={(checked) =>
                  form.setValue("declarations.accepteDocumentsContractuels", checked as boolean, { shouldValidate: true })
                }
              />
              <Label htmlFor="accepteDocumentsContractuels" className="font-normal text-sm leading-tight">
                Je reconnais avoir reçu et pris connaissance de la Notice d'information contractuelle et de tous les documents requis *
              </Label>
            </div>
            {form.formState.errors.declarations?.accepteDocumentsContractuels && (
              <p className="text-sm text-red-500">
                {form.formState.errors.declarations.accepteDocumentsContractuels.message}
              </p>
            )}

            <div className="flex items-start space-x-2">
              <Checkbox
                id="accepteInformationDonnees"
                checked={form.watch("declarations.accepteInformationDonnees")}
                onCheckedChange={(checked) =>
                  form.setValue("declarations.accepteInformationDonnees", checked as boolean, { shouldValidate: true })
                }
              />
              <Label htmlFor="accepteInformationDonnees" className="font-normal text-sm leading-tight">
                Je reconnais avoir pris connaissance de l'Information sur la Protection des Données Personnelles *
              </Label>
            </div>
            {form.formState.errors.declarations?.accepteInformationDonnees && (
              <p className="text-sm text-red-500">
                {form.formState.errors.declarations.accepteInformationDonnees.message}
              </p>
            )}

            <Separator />

            <div className="flex items-start space-x-2">
              <Checkbox
                id="accepteOffresCommerciales"
                checked={form.watch("declarations.accepteOffresCommerciales")}
                onCheckedChange={(checked) =>
                  form.setValue("declarations.accepteOffresCommerciales", checked as boolean, { shouldValidate: true })
                }
              />
              <Label htmlFor="accepteOffresCommerciales" className="font-normal text-sm leading-tight">
                J'accepte de recevoir par voie électronique des informations et offres commerciales du Groupe Generali
              </Label>
            </div>

            <div className="flex items-start space-x-2">
              <Checkbox
                id="refuseDematerialisation"
                checked={form.watch("declarations.refuseDematerialisation")}
                onCheckedChange={(checked) => {
                  form.setValue("declarations.refuseDematerialisation", checked as boolean, { shouldValidate: true });
                  if (checked) {
                    form.setValue("declarations.accepteDematerialisation", false, { shouldValidate: true });
                  } else {
                    form.setValue("declarations.accepteDematerialisation", true, { shouldValidate: true });
                  }
                }}
              />
              <Label htmlFor="refuseDematerialisation" className="font-normal text-sm leading-tight">
                Je refuse la dématérialisation des informations et documents (je recevrai les documents en format papier)
              </Label>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Section 11: Signature */}
      <Card>
        <CardHeader>
          <CardTitle>11. Signature</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <Label htmlFor="lieuSignature">Fait à *</Label>
              <Input
                id="lieuSignature"
                {...form.register("lieuSignature")}
              />
              {form.formState.errors.lieuSignature && (
                <p className="text-sm text-red-500 mt-1">
                  {form.formState.errors.lieuSignature.message}
                </p>
              )}
            </div>
            <div>
              <Label htmlFor="dateSignature">Le *</Label>
              <Input
                id="dateSignature"
                type="date"
                {...form.register("dateSignature")}
              />
              {form.formState.errors.dateSignature && (
                <p className="text-sm text-red-500 mt-1">
                  {form.formState.errors.dateSignature.message}
                </p>
              )}
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Submit Button */}
      <div className="flex justify-end space-x-4 relative z-50 pt-4">
        <Button
          type="submit"
          disabled={isLoading}
          size="lg"
          className="cursor-pointer pointer-events-auto"
        >
          {isLoading ? "Génération en cours..." : "Générer le bulletin de souscription"}
        </Button>
      </div>
    </form>
  );
}
