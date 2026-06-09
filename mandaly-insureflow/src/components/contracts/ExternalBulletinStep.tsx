import React, { useState, useEffect } from 'react';
import { bff } from "@/lib/bff/client";
import { getUser } from "@/lib/auth";
import {
    ExternalLink,
    ShieldCheck,
    CheckCircle2,
    FileText,
    Send,
    Clock
} from 'lucide-react';
import { Spinner } from "@/components/ui/spinner"
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';

interface ExternalBulletinStepProps {
    contractId: string;
    leadId: string;
    companyName: string;
    productName: string;
    externalUrl: string;
    onCompleted: () => void;
}

type BulletinStatus = 'not_started' | 'in_progress' | 'generated' | 'signed';

const ExternalBulletinStep: React.FC<ExternalBulletinStepProps> = ({
    contractId,
    leadId,
    companyName,
    productName,
    externalUrl,
    onCompleted
}) => {
    const [saving, setSaving] = useState(false);
    const [bulletinStatus, setBulletinStatus] = useState<BulletinStatus>('not_started');
    const [existingDocument, setExistingDocument] = useState<{ id: string; signature_status?: string } | null>(null);

    useEffect(() => {
        const fetchDoc = async () => {
            try {
                const { data, error: fetchError } = await bff
                    .from("documents")
                    .select("*")
                    .eq("contract_id", contractId)
                    .eq("document_type", "bulletin_souscription")
                    .order("created_at", { ascending: false })
                    .limit(1)
                    .maybeSingle();

                if (fetchError) throw fetchError;

                if (data) {
                    setExistingDocument(data);
                    // Mapper le statut de signature au statut du bulletin
                    if (data.signature_status === 'completed') {
                        setBulletinStatus('signed');
                    } else if (data.signature_status === 'sent' || data.signature_status === 'pending') {
                        setBulletinStatus('generated');
                    } else {
                        setBulletinStatus('in_progress');
                    }
                }
            } catch (err) {
                console.error("Error fetching document:", err);
            }
        };

        fetchDoc();
    }, [contractId]);

    const handleOpenExternalPlatform = () => {
        window.open(externalUrl, '_blank', 'noopener,noreferrer');
        // Marquer comme "en cours" dès que l'utilisateur ouvre la plateforme
        if (bulletinStatus === 'not_started') {
            setBulletinStatus('in_progress');
        }
    };

    const handleMarkAsGenerated = async () => {
        setSaving(true);
        try {
            const user = await getUser();
            if (!user) throw new Error("Non authentifié");

            // Récupérer le profil
            const { data: profile } = await bff
                .from("profiles")
                .select("id")
                .eq("user_id", user.id)
                .single();

            if (!profile) throw new Error("Profil non trouvé");

            if (existingDocument) {
                // Mettre à jour le document existant
                const { error } = await bff
                    .from("documents")
                    .update({
                        signature_status: 'pending',
                        updated_at: new Date().toISOString()
                    })
                    .eq("id", existingDocument.id);

                if (error) throw error;
            } else {
                // Créer un nouveau document
                const { data, error } = await bff
                    .from("documents")
                    .insert({
                        name: `Bulletin de souscription externe - ${productName}`,
                        contract_id: contractId,
                        lead_id: leadId,
                        created_by: profile.id,
                        document_type: "bulletin_souscription",
                        signature_status: "pending",
                        metadata: {
                            external_integration: true,
                            company_name: companyName,
                            product_name: productName,
                            external_url: externalUrl
                        }
                    })
                    .select()
                    .single();

                if (error) throw error;
                setExistingDocument(data);
            }

            setBulletinStatus('generated');
            toast.success("Bulletin marqué comme généré");

            // Mettre à jour le statut du contrat
            await bff
                .from("contracts")
                .update({ status: 'en_attente_signature_bulletin' })
                .eq("id", contractId);

        } catch (error: unknown) {
            console.error("Error marking as generated:", error);
            toast.error(error instanceof Error ? error.message : "Erreur lors de la mise à jour");
        } finally {
            setSaving(false);
        }
    };

    const handleMarkAsSigned = async () => {
        setSaving(true);
        try {
            if (!existingDocument) {
                // Créer d'abord le document s'il n'existe pas
                await handleMarkAsGenerated();
            }

            const { error } = await bff
                .from("documents")
                .update({
                    signature_status: 'completed',
                    signed_at: new Date().toISOString(),
                    updated_at: new Date().toISOString()
                })
                .eq("contract_id", contractId)
                .eq("document_type", "bulletin_souscription");

            if (error) throw error;

            setBulletinStatus('signed');
            toast.success("Bulletin marqué comme signé !");

            // Mettre à jour le statut du contrat
            await bff
                .from("contracts")
                .update({ status: 'actif' })
                .eq("id", contractId);

            // Mettre à jour le lead
            await bff
                .from("leads")
                .update({ status: 'converti' })
                .eq("id", leadId);

        } catch (error: unknown) {
            console.error("Error marking as signed:", error);
            toast.error(error instanceof Error ? error.message : "Erreur lors de la mise à jour");
        } finally {
            setSaving(false);
        }
    };

    const getStatusBadge = () => {
        switch (bulletinStatus) {
            case 'not_started':
                return <Badge variant="outline" className="gap-1"><Clock className="w-3 h-3" /> Non commencé</Badge>;
            case 'in_progress':
                return <Badge variant="outline" className="gap-1 bg-blue-500/10 text-blue-500 border-blue-500/20"><FileText className="w-3 h-3" /> En cours</Badge>;
            case 'generated':
                return <Badge variant="outline" className="gap-1 bg-orange-500/10 text-orange-500 border-orange-500/20"><Send className="w-3 h-3" /> Généré</Badge>;
            case 'signed':
                return <Badge variant="outline" className="gap-1 bg-green-500/10 text-green-500 border-green-500/20"><CheckCircle2 className="w-3 h-3" /> Signé</Badge>;
        }
    };

    return (
        <div className="space-y-6 animate-fade-in">
            {/* En-tête */}
            <div className="text-center space-y-2">
                <div className="flex items-center justify-center gap-2 mb-2">
                    <h2 className="text-2xl font-bold text-foreground">Bulletin de souscription</h2>
                    <Badge className="bg-primary/10 text-primary border-primary/20">
                        Externe intégré
                    </Badge>
                </div>
                <p className="text-sm text-muted-foreground font-light">
                    Effectuez la souscription sur la plateforme <strong className="text-foreground">{companyName}</strong> pour <strong className="text-primary">{productName}</strong>
                </p>
            </div>

            {/* Carte d'accès à la plateforme externe */}
            <Card className="p-8 glass-card border-border/30">
                <div className="flex flex-col items-center text-center space-y-6">
                    <div className="p-4 bg-primary/10 rounded-2xl">
                        <ExternalLink className="w-12 h-12 text-primary" />
                    </div>

                    <div className="space-y-2">
                        <h3 className="text-xl font-semibold text-foreground">Accès à la plateforme {companyName}</h3>
                        <p className="text-sm text-muted-foreground font-light max-w-md">
                            La plateforme de <strong>{companyName}</strong> n'autorise pas l'affichage intégré.
                            Cliquez sur le bouton ci-dessous pour ouvrir la plateforme dans un nouvel onglet et effectuer la souscription.
                        </p>
                    </div>

                    <Button
                        onClick={handleOpenExternalPlatform}
                        size="lg"
                        className="gap-2 bg-gradient-primary hover:opacity-90 shadow-glow px-8"
                    >
                        <ExternalLink className="w-5 h-5" />
                        Ouvrir la plateforme {companyName}
                    </Button>

                    <p className="text-xs text-muted-foreground font-light">
                        Une fois la souscription effectuée sur la plateforme, revenez ici pour valider l'étape.
                    </p>
                </div>
            </Card>

            {/* Actions de validation */}
            <Card className="p-6 glass-card border-border/30">
                <div className="space-y-4">
                    <div className="flex items-start gap-3">
                        <div className="p-2 bg-primary/10 rounded-lg">
                            <FileText className="w-5 h-5 text-primary" />
                        </div>
                        <div className="flex-1">
                            <h4 className="text-sm font-semibold text-foreground mb-1">Validation manuelle</h4>
                            <p className="text-xs text-muted-foreground font-light">
                                Une fois la souscription effectuée sur la plateforme externe, validez manuellement l'étape pour continuer.
                            </p>
                        </div>
                    </div>

                    <div className="flex flex-col sm:flex-row gap-3 pt-2">
                        <Button
                            onClick={handleMarkAsGenerated}
                            disabled={saving || bulletinStatus === 'generated' || bulletinStatus === 'signed'}
                            variant="outline"
                            className="flex-1 gap-2"
                        >
                            {saving ? <Spinner className="w-4 h-4" /> : <Send className="w-4 h-4" />}
                            {bulletinStatus === 'generated' || bulletinStatus === 'signed' ? 'Déjà généré' : 'Marquer comme généré'}
                        </Button>

                        <Button
                            onClick={handleMarkAsSigned}
                            disabled={saving || bulletinStatus === 'signed'}
                            className="flex-1 gap-2 bg-gradient-primary hover:opacity-90 shadow-glow"
                        >
                            {saving ? <Spinner className="w-4 h-4" /> : <CheckCircle2 className="w-4 h-4" />}
                            {bulletinStatus === 'signed' ? 'Déjà signé' : 'Marquer comme signé et continuer'}
                        </Button>
                    </div>
                </div>
            </Card>

            {/* Bouton de progression vers l'étape suivante */}
            {(bulletinStatus === 'generated' || bulletinStatus === 'signed') && (
                <div className="flex items-center justify-center pt-4">
                    <Button
                        onClick={onCompleted}
                        className="bg-gradient-primary hover:opacity-90 shadow-glow px-8"
                        size="lg"
                    >
                        Continuer vers le suivi
                    </Button>
                </div>
            )}
        </div>
    );
};

export default ExternalBulletinStep;
