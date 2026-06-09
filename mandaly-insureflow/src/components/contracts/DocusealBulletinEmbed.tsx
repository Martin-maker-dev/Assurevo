import { useEffect, useState } from "react";
import { bff } from "@/lib/bff/client";
import { getUser } from "@/lib/auth";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Loader2, CheckCircle2, AlertCircle, Send } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { apiPost } from "@/lib/apiClient";
import { toast } from "sonner";
import { DocusealForm } from '@docuseal/react';

interface DocusealBulletinEmbedProps {
    contractId: string;
    leadId: string;
    documentId: string;
    onCompleted: () => void;
}

const DocusealBulletinEmbed = ({ contractId, leadId, documentId, onCompleted }: DocusealBulletinEmbedProps) => {
    const [loading, setLoading] = useState(true);
    const [embedUrl, setEmbedUrl] = useState<string | null>(null);
    const [submissionCompleted, setSubmissionCompleted] = useState(false);
    const [sendingToClient, setSendingToClient] = useState(false);
    const [sentToClient, setSentToClient] = useState(false);
    const [lead, setLead] = useState<any>(null);
    const [error, setError] = useState<string | null>(null);
    const [prefilledValues, setPrefilledValues] = useState<Record<string, any>>({});

    useEffect(() => {
        fetchLead();
        createDocusealSubmission();
    }, []);

    const fetchLead = async () => {
        try {
            const { data, error } = await bff
                .from("leads")
                .select("*")
                .eq("id", leadId)
                .single();

            if (error) throw error;
            setLead(data);
        } catch (error) {
            console.error("Error fetching lead:", error);
        }
    };

    const createDocusealSubmission = async () => {
        try {
            const user = await getUser();
            if (!user) throw new Error("Non authentifié");

            // Get agent profile
            const { data: profile } = await bff
                .from("profiles")
                .select("first_name, last_name, email")
                .eq("user_id", user.id)
                .single();

            const agentName = profile?.first_name && profile?.last_name
                ? `${profile.first_name} ${profile.last_name}`
                : profile?.email || 'Agent';

            // Get lead data
            const { data: leadData } = await bff
                .from("leads")
                .select("*")
                .eq("id", leadId)
                .single();

            // Get contract data
            const { data: contractData } = await bff
                .from("contracts")
                .select("*")
                .eq("id", contractId)
                .single();

            // Get document with metadata (form data)
            const { data: document, error: docError } = await bff
                .from("documents")
                .select("metadata")
                .eq("id", documentId)
                .single();

            if (docError) {
                console.error("Error fetching document metadata:", docError);
            }

            let formData = document?.metadata || {};
            console.log("📄 Document metadata:", document?.metadata ? 'Found' : 'Missing');
            console.log("📝 Form data for pre-filling:", JSON.stringify(formData, null, 2));

            // If no form data in metadata, create basic form data from lead info
            if (!formData || Object.keys(formData).length === 0) {
                console.warn("⚠️ No form data in metadata - creating from lead data");
                if (leadData) {
                    formData = {
                        dateEffet: new Date().toISOString().split('T')[0],
                        convention: "La Retraite",
                        adherent: {
                            civilite: leadData.civility || "Homme",
                            nomUsage: leadData.last_name || "",
                            prenom: leadData.first_name || "",
                            nomNaissance: leadData.last_name || "",
                            dateNaissance: leadData.date_of_birth || "",
                            adresse: leadData.address || "",
                            codePostal: leadData.postal_code || "",
                            ville: leadData.city || "",
                            pays: "France",
                            telephoneMobile: leadData.phone || "",
                            email: leadData.email || "",
                            profession: leadData.profession || "",
                            statutProfessionnel: leadData.professional_status || "TNS",
                            situationFamiliale: leadData.marital_status || "Célibataire",
                        },
                        lieuSignature: leadData.city || "",
                        dateSignature: new Date().toISOString().split('T')[0],
                    };
                    console.log("✅ Created form data from lead:", formData);
                }
            } else {
                console.log(`✅ Found ${Object.keys(formData).length} top-level fields in form data`);
                if (formData.adherent) {
                    console.log(`✅ Adherent data has ${Object.keys(formData.adherent).length} fields`);
                }
            }

            // Prepare values for DocuSeal form pre-filling
            // Map our form data to DocuSeal field names
            const docusealValues: Record<string, string> = {};

            // Section 1: Effet de l'adhésion
            if (formData.dateEffet) docusealValues["Date d'effet"] = formData.dateEffet;
            if (formData.convention) docusealValues["Convention"] = formData.convention;

            // Section 2: Adhérent (complete mapping - NOMS EXACTS DU TEMPLATE DOCUSEAL)
            if (formData.adherent) {
                const a = formData.adherent;
                if (a.civilite) docusealValues["Civilité"] = a.civilite;
                if (a.nomUsage) docusealValues["Nom d'usage"] = a.nomUsage;
                if (a.prenom) docusealValues["Prénom"] = a.prenom;
                if (a.nomNaissance) docusealValues["Nom de naissance"] = a.nomNaissance;
                if (a.dateNaissance) docusealValues["Date de naissance"] = a.dateNaissance;
                if (a.codePostalNaissance) docusealValues["Code postal de la commune de naissance"] = a.codePostalNaissance;
                if (a.communeNaissance) docusealValues["Commune de naissance"] = a.communeNaissance;
                if (a.departementNaissance) docusealValues["Département de naissance"] = a.departementNaissance;
                if (a.paysNaissance) docusealValues["Pays de naissance"] = a.paysNaissance;
                if (a.domicileFiscal) docusealValues["Domicile fiscal"] = a.domicileFiscal;
                if (a.situationFamiliale) docusealValues["Situation de famille"] = a.situationFamiliale;
                if (a.profession) docusealValues["Profession"] = a.profession;
                if (a.statutProfessionnel) docusealValues["Statut professionnel"] = a.statutProfessionnel;
                if (a.statutProfessionnel === "Autre" && a.statutProfessionnelAutre) {
                    docusealValues["Statut professionnel autre"] = a.statutProfessionnelAutre;
                }
                if (a.adresse) docusealValues["Adresse"] = a.adresse;
                if (a.codePostal) docusealValues["Code Postal"] = a.codePostal;
                if (a.ville) docusealValues["Ville"] = a.ville;
                if (a.pays) docusealValues["Pays"] = a.pays;
                if (a.telephoneFixe) docusealValues["N° de téléphone fixe"] = a.telephoneFixe;
                if (a.telephoneMobile) docusealValues["N° de téléphone mobile"] = a.telephoneMobile;
                if (a.email) docusealValues["Adresse Mail"] = a.email;
                if (a.documentPresente) docusealValues["Document présenté"] = a.documentPresente;
            }

            // Section 3: Option (nom du champ dans DocuSeal: "Option Rente")
            if (formData.option) {
                // Le champ s'appelle "Option Rente" dans DocuSeal (pas "Type d'option")
                if (formData.option.typeOption === "Rente individuelle") {
                    if (formData.option.optionRenteIndividuelle === "SR sans réversion") {
                        docusealValues["Option Rente"] = "SR";
                    }
                } else if (formData.option.typeOption === "Rente couple") {
                    if (formData.option.optionRenteCouple === "RT réversion totale (100 %)") {
                        docusealValues["Option Rente"] = "RT";
                    } else if (formData.option.optionRenteCouple === "RP réversion partielle (60 %)") {
                        docusealValues["Option Rente"] = "RP";
                    }
                }
            }

            // Section 4: Contractant personne morale (if applicable)
            if (formData.contractantMorale && formData.contractantMorale.raisonSociale) {
                const morale = formData.contractantMorale;
                docusealValues["Raison sociale"] = morale.raisonSociale;
                if (morale.representePar) docusealValues["Représentée par"] = morale.representePar;
                if (morale.siret) docusealValues["N Siret"] = morale.siret; // Pas d'accent dans DocuSeal
                if (morale.formeJuridique) docusealValues["Forme juridique"] = morale.formeJuridique;
                if (morale.dateCreation) docusealValues["Date de création"] = morale.dateCreation;
                // Champs sans nom descriptif (Unnamed fields)
                if (morale.adresse) docusealValues["Unnamed field 40"] = morale.adresse;
                if (morale.codePostal) docusealValues["Unnamed field 41"] = morale.codePostal;
                if (morale.ville) docusealValues["Unnamed field 42"] = morale.ville;
                if (morale.paysResidence) docusealValues["Pays de résidence"] = morale.paysResidence;
                if (morale.nomTitulairePaiement) docusealValues["Nom du titulaire du moyen de paiement"] = morale.nomTitulairePaiement;
            }

            // Section 5: Conjoint (pour rente couple uniquement)
            if (formData.conjoint && formData.conjoint.nomUsage) {
                const conjoint = formData.conjoint;
                // Champs avec noms descriptifs et Unnamed fields
                if (conjoint.civilite) docusealValues["Unnamed field 45"] = conjoint.civilite;
                docusealValues["Nom dusage du conjoint concubin ou partenaire lié par un PACS"] = conjoint.nomUsage;
                if (conjoint.prenom) docusealValues["Unnamed field 47"] = conjoint.prenom;
                if (conjoint.nomNaissance) docusealValues["Unnamed field 48"] = conjoint.nomNaissance;
                if (conjoint.dateNaissance) docusealValues["Unnamed field 49"] = conjoint.dateNaissance;
                if (conjoint.codePostalNaissance) docusealValues["Unnamed field 50"] = conjoint.codePostalNaissance;
                if (conjoint.communeNaissance) docusealValues["Unnamed field 51"] = conjoint.communeNaissance;
                if (conjoint.departementNaissance) docusealValues["Unnamed field 52"] = conjoint.departementNaissance;
                if (conjoint.paysNaissance) docusealValues["Unnamed field 53"] = conjoint.paysNaissance;
                if (conjoint.adresse) docusealValues["Unnamed field 54"] = conjoint.adresse;
                if (conjoint.codePostal) docusealValues["Unnamed field 55"] = conjoint.codePostal;
                if (conjoint.ville) docusealValues["Unnamed field 56"] = conjoint.ville;
                if (conjoint.pays) docusealValues["Unnamed field 57"] = conjoint.pays;
            }

            // Section 6: Cotisation (NOMS EXACTS DU TEMPLATE)
            if (formData.cotisation) {
                const c = formData.cotisation;
                docusealValues["Montant de la cotisation annuelle"] = String(c.montantAnnuel);
                // ATTENTION: "Periodicite" SANS accent dans DocuSeal
                docusealValues["Periodicite du paiement"] = c.periodicite;
                // Le champ dans DocuSeal est "Je règle mes cotisations par Prélèvement automatique"
                // C'est une checkbox, pas un champ texte
                // Le champ "Cotisation" est pour déductible Oui/Non
                docusealValues["Cotisation"] = c.cotisationsDeductibles ? "Oui" : "Non";
                if (c.cotisationsDeductibles && c.regimeFiscal) {
                    docusealValues["Régime fiscal"] = c.regimeFiscal;
                }
            }

            // Section 7: Plan d'investissement (NOMS EXACTS)
            if (formData.planInvestissement) {
                const plan = formData.planInvestissement;

                // Checkbox "Je choisis la gestion pilotée" pour gestion pilotée
                if (plan.typeGestion === "Gestion pilotée Horizon Retraite") {
                    docusealValues["Je choisis la gestion pilotée"] = "1"; // Cocher la checkbox
                    if (plan.profilGestionPilotee) {
                        // Le champ s'appelle "Horizon Retraite" dans DocuSeal
                        docusealValues["Horizon Retraite"] = plan.profilGestionPilotee;
                    }
                } else if (plan.typeGestion === "Gestion libre") {
                    // Champs pour gestion libre
                    if (plan.retraiteEnEuro !== undefined) {
                        docusealValues["Retraite en euros"] = plan.retraiteEnEuro.toString();
                    }
                    if (plan.epargneEnUC !== undefined) {
                        docusealValues["Epargne en UC"] = plan.epargneEnUC.toString();
                    }

                    // Fonds UC - les champs sont "Code ISIN X", "Nom du fonds X", "Unnamed field Y"
                    if (plan.fondsUC && plan.fondsUC.length > 0) {
                        plan.fondsUC.forEach((fonds: any, index: number) => {
                            const num = index + 1;
                            if (num <= 5) { // Max 5 fonds dans le template
                                docusealValues[`Code ISIN ${num}`] = fonds.codeISIN || "";
                                docusealValues[`Nom du fonds ${num}`] = fonds.nomFonds || "";
                                // Les champs de répartition sont : Unnamed field 67, 70, 73, 76, 79
                                const unnamedFieldNums = [67, 70, 73, 76, 79];
                                const unnamedNum = unnamedFieldNums[index];
                                if (unnamedNum && fonds.repartition !== undefined) {
                                    docusealValues[`Unnamed field ${unnamedNum}`] = fonds.repartition.toString();
                                }
                            }
                        });
                    }
                }

                // Le champ de taux de sortie en rente n'a pas de nom descriptif dans votre liste
            }

            // Section 8: Conversion (champ "Plan de conversion")
            if (formData.conversion && formData.conversion.typeConversion) {
                docusealValues["Plan de conversion"] = formData.conversion.typeConversion;
                // Champs Unnamed pour âge et durée
                if (formData.conversion.ageDebut) {
                    docusealValues["Unnamed field 98"] = formData.conversion.ageDebut.toString();
                }
                if (formData.conversion.duree) {
                    docusealValues["Unnamed field 99"] = formData.conversion.duree.toString();
                }
            }

            // Section 9: Clause Bénéficiaire (champs "Clause" et "Liste des bénéficiaires")
            if (formData.clauseBeneficiaire) {
                docusealValues["Clause"] = formData.clauseBeneficiaire.typeClause;
                if (formData.clauseBeneficiaire.clauseSpeciale) {
                    docusealValues["Liste des bénéficiaires"] = formData.clauseBeneficiaire.clauseSpeciale;
                }
            }

            // Section 10: Signatures (champs "LIeu de la signature" et "Date de la signature")
            // ATTENTION: "LIeu" avec un I majuscule dans DocuSeal (probablement une typo)
            if (formData.lieuSignature) docusealValues["LIeu de la signature"] = formData.lieuSignature;
            if (formData.dateSignature) docusealValues["Date de la signature"] = formData.dateSignature;

            // Métadonnées additionnelles (NOMS EXACTS)
            if (formData.numeroProposition) {
                docusealValues["N° de proposition"] = formData.numeroProposition;
            }
            if (formData.codeConseil || profile?.id) {
                docusealValues["Code conseil"] = formData.codeConseil || profile?.id || "";
            }
            // Le champ s'appelle juste "Nom" dans DocuSeal
            if (formData.nomConseil || (profile?.first_name && profile?.last_name)) {
                docusealValues["Nom"] = formData.nomConseil || (profile?.first_name && profile?.last_name ? `${profile.first_name} ${profile.last_name}` : "");
            }
            if (formData.nomInspecteur) {
                docusealValues["Nom inspecteur"] = formData.nomInspecteur;
            }

            // Contract data - pas de champ "Numéro de contrat" visible dans votre liste
            // On le garde au cas où il existe dans le template

            console.log("📋 Prepared DocuSeal values:", Object.keys(docusealValues).length, "fields");
            console.log("📝 Sample field mappings (first 15):");
            Object.entries(docusealValues).slice(0, 15).forEach(([key, value]) => {
                console.log(`  - "${key}": "${value}"`);
            });
            if (Object.keys(docusealValues).length > 15) {
                console.log(`  ... and ${Object.keys(docusealValues).length - 15} more fields`);
            }
            setPrefilledValues(docusealValues);

            // Call edge function to create DocuSeal submission for agent preview/signature
            // IMPORTANT: Include client info so both Agent and Client submitters are created from the start
            console.log('🚀 Creating DocuSeal submission with:', {
                contractId,
                documentId,
                agentEmail: profile?.email || user.email,
                agentName,
                clientEmail: leadData?.email,
                clientName: leadData ? `${leadData.first_name} ${leadData.last_name}` : undefined,
            });

            const data = await apiPost<{ embedUrl?: string; submissionId?: string; agentSubmitterId?: string; clientSubmitterId?: string }>(
                '/docuseal/create-submission',
                {
                    contractId,
                    documentId,
                    leadData,
                    contractData,
                    formData,
                    agentEmail: profile?.email || user.email,
                    agentName,
                    clientEmail: leadData?.email,
                    clientName: leadData ? `${leadData.first_name} ${leadData.last_name}` : undefined,
                    isAgentPreview: true,
                }
            );

            if (!data || !data.embedUrl) {
                console.error('❌ Invalid response from docuseal-create-submission:', data);
                throw new Error('Réponse invalide de la fonction de création');
            }

            console.log('✅ DocuSeal submission created:', {
                submissionId: data.submissionId,
                agentSubmitterId: data.agentSubmitterId,
                clientSubmitterId: data.clientSubmitterId,
            });

            setEmbedUrl(data.embedUrl);
            setLoading(false);
            setError(null);
        } catch (error: any) {
            console.error("Error creating DocuSeal submission:", error);
            const errorMessage = error?.message || "Erreur inconnue";
            setError(errorMessage);
            toast.error("Erreur lors de la création du formulaire", {
                description: errorMessage
            });
            setLoading(false);
        }
    };

    const handleSubmissionComplete = async () => {
        console.log("DocuSeal form completed!");
        setSubmissionCompleted(true);
        toast.success("Vous avez signé le bulletin avec succès !");

        // Note: Document status will be updated to "agent_signed" by the webhook
        // We just set the local state to show the "Send to client" button
    };

    const handleSendToClient = async () => {
        if (!lead) {
            toast.error("Informations du client manquantes");
            return;
        }

        setSendingToClient(true);

        try {
            const user = await getUser();
            if (!user) throw new Error("Non authentifié");

            const { data: profile } = await bff
                .from("profiles")
                .select("first_name, last_name, email")
                .eq("user_id", user.id)
                .single();

            const agentName = profile?.first_name && profile?.last_name
                ? `${profile.first_name} ${profile.last_name}`
                : profile?.email || 'Agent';

            await apiPost('/docuseal/send-to-client', {
                contractId,
                documentId,
                clientEmail: lead.email,
                clientName: `${lead.first_name} ${lead.last_name}`,
                agentEmail: profile?.email || user.email,
                agentName,
            });

            toast.success("Bulletin envoyé au client pour signature !");

            // Update document status locally
            const { error: updateError } = await bff
                .from("documents")
                .update({
                    signature_status: "sent",
                    sent_at: new Date().toISOString()
                })
                .eq("id", documentId);

            if (updateError) {
                console.error("Error updating document status:", updateError);
            }

            console.log('🔄 Refreshing document state after sending to client...');

            // Force a re-fetch of the document to update the UI
            const { data: updatedDoc } = await bff
                .from("documents")
                .select("*")
                .eq("id", documentId)
                .single();

            console.log('📄 Updated document state:', updatedDoc);

            // Call onCompleted to refresh parent component state
            await onCompleted();

            // Mark as sent to client
            setSentToClient(true);
        } catch (error: any) {
            console.error("Error sending to client:", error);
            toast.error("Erreur lors de l'envoi au client", {
                description: error.message
            });
        } finally {
            setSendingToClient(false);
        }
    };

    if (loading) {
        return (
            <Card className="p-8 text-center">
                <Loader2 className="w-8 h-8 animate-spin mx-auto text-primary" />
                <p className="mt-4 text-sm text-muted-foreground">Chargement du formulaire...</p>
            </Card>
        );
    }

    if (error || !embedUrl) {
        return (
            <Card className="p-8 text-center">
                <AlertCircle className="w-8 h-8 mx-auto text-destructive" />
                <p className="mt-4 text-sm font-medium">Impossible de charger le formulaire</p>
                {error && <p className="mt-2 text-xs text-muted-foreground">{error}</p>}
                <Button
                    onClick={createDocusealSubmission}
                    className="mt-4"
                    variant="outline"
                >
                    Réessayer
                </Button>
            </Card>
        );
    }

    return (
        <div className="space-y-4">
            {!submissionCompleted ? (
                <>
                    <Card className="p-4 bg-blue-500/10 border-blue-500/20">
                        <div className="flex items-start gap-3">
                            <AlertCircle className="w-5 h-5 text-blue-500 flex-shrink-0 mt-0.5" />
                            <div className="flex-1">
                                <p className="text-sm font-medium text-blue-500">Vérification et signature requise</p>
                                <p className="text-xs text-muted-foreground mt-1">
                                    Veuillez vérifier les informations du bulletin et signer avant de l'envoyer au client.
                                </p>
                            </div>
                        </div>
                    </Card>

                    <Card className="p-0 overflow-hidden border-primary/20" style={{ minHeight: '800px' }}>
                        <DocusealForm
                            src={embedUrl}
                            email={lead?.email}
                            values={prefilledValues}
                            onComplete={handleSubmissionComplete}
                            withTitle={false}
                        />
                    </Card>
                </>
            ) : (
                <>
                    {!sentToClient ? (
                        <>
                            <Card className="p-4 bg-success/10 border-success/20">
                                <div className="flex items-start gap-3">
                                    <CheckCircle2 className="w-5 h-5 text-success flex-shrink-0 mt-0.5" />
                                    <div className="flex-1">
                                        <p className="text-sm font-medium text-success">Bulletin signé avec succès</p>
                                        <p className="text-xs text-muted-foreground mt-1">
                                            Vous pouvez maintenant envoyer le bulletin au client pour sa signature.
                                        </p>
                                    </div>
                                </div>
                            </Card>

                            <div className="space-y-3">
                                <Button
                                    onClick={handleSendToClient}
                                    disabled={sendingToClient}
                                    className="w-full bg-gradient-primary hover:opacity-90"
                                >
                                    {sendingToClient ? (
                                        <>
                                            <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                                            Envoi en cours...
                                        </>
                                    ) : (
                                        <>
                                            <Send className="w-4 h-4 mr-2" />
                                            Envoyer au client pour signature
                                        </>
                                    )}
                                </Button>
                                <p className="text-xs text-muted-foreground text-center">
                                    Le bulletin sera envoyé à {lead?.email}
                                </p>
                            </div>
                        </>
                    ) : (
                        <Card className="p-6 bg-primary/5 border-primary/20 text-center">
                            <CheckCircle2 className="w-12 h-12 mx-auto text-primary mb-3" />
                            <h3 className="text-lg font-semibold text-primary mb-2">
                                Document envoyé au client !
                            </h3>
                            <p className="text-sm text-muted-foreground mb-1">
                                Un email avec le lien de signature a été envoyé à :
                            </p>
                            <p className="text-sm font-medium mb-3">
                                {lead?.email}
                            </p>
                            <p className="text-xs text-muted-foreground">
                                Le client recevra une notification dès qu'il aura signé le document.
                            </p>
                        </Card>
                    )}
                </>
            )}
        </div>
    );
};

export default DocusealBulletinEmbed;
