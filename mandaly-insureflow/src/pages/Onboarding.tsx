import React, { useState, useEffect, useMemo } from 'react';
import { bff } from "@/lib/bff/client";
import { getUser } from "@/lib/auth";
import { Check, MonitorPlay, UserPlus, FileText, Receipt, Users, Percent } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { useNavigate, useSearchParams } from 'react-router-dom';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import { useSubscriptionStatus } from '@/hooks/useSubscriptionStatus';
import { useUserRole } from '@/hooks/useUserRole';

interface TaskProgress {
    [key: string]: boolean;
}

interface OnboardingTask {
    id: string;
    title: string;
    description: string;
    action: string;
    icon: LucideIcon;
    onClick: () => void;
}


const Onboarding: React.FC = () => {
    const navigate = useNavigate();
    const [searchParams, setSearchParams] = useSearchParams();
    const [taskProgress, setTaskProgress] = useState<TaskProgress>({});
    const [loading, setLoading] = useState(true);
    const { isSubscribed, refetch: refetchSubscription } = useSubscriptionStatus();
    const [showVideo, setShowVideo] = useState(false);
    const { role, loading: roleLoading } = useUserRole();

    // Force refetch subscription when returning from Stripe payment
    useEffect(() => {
        const success = searchParams.get('success');
        if (success === 'true') {
            console.log('[Onboarding] Returning from Stripe, forcing subscription refetch');
            // Force refetch subscription status after payment
            refetchSubscription();
            // Show success message
            toast.success('Paiement réussi ! Bienvenue sur Assurevo.');
            // Clean URL params
            setSearchParams({});
        }
    }, [searchParams, refetchSubscription, setSearchParams]);

    useEffect(() => {
        loadProgress();
    }, []);


    const loadProgress = async () => {
        try {
            const user = await getUser();
            if (!user) {
                setLoading(false);
                return;
            }

            const { data, error } = await bff
                .from('onboarding_progress')
                .select('task_id, completed')
                .eq('user_id', user.id);

            if (error) throw error;

            const progress: TaskProgress = {};
            data?.forEach(item => {
                progress[item.task_id] = item.completed;
            });
            setTaskProgress(progress);
        } catch (error) {
            console.error('Error loading progress:', error);
            toast.error('Erreur lors du chargement de votre progression');
        } finally {
            setLoading(false);
        }
    };

    const toggleTask = async (taskId: string) => {
        try {
            const user = await getUser();
            if (!user) return;

            const isCompleted = !taskProgress[taskId];

            const { error } = await bff
                .from('onboarding_progress')
                .upsert({
                    user_id: user.id,
                    task_id: taskId,
                    completed: isCompleted,
                    completed_at: isCompleted ? new Date().toISOString() : null,
                    updated_at: new Date().toISOString()
                }, {
                    onConflict: 'user_id,task_id'
                });

            if (error) throw error;

            setTaskProgress(prev => ({
                ...prev,
                [taskId]: isCompleted
            }));

            if (isCompleted) {
                toast.success('Tâche complétée ! 🎉');
            }
        } catch (error) {
            console.error('Error updating progress:', error);
            toast.error('Erreur lors de la mise à jour');
        }
    };

    const handleTaskAction = (taskOnClick: () => void) => {
        // Si l'utilisateur n'a pas d'abonnement actif, rediriger vers /abonnement
        if (!isSubscribed) {
            navigate('/abonnement');
            return;
        }
        // Sinon, exécuter l'action normale de la tâche
        taskOnClick();
    };

    const tasks: OnboardingTask[] = useMemo(() => {
        const defaultTasks: OnboardingTask[] = [
            {
                id: 'watch_demo',
                title: "Regarder la démo",
                description: "Faites un tour pour voir comment Assurevo va vous aider à réussir.",
                action: "Regarder maintenant",
                icon: MonitorPlay,
                onClick: () => {
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                }
            },
            {
                id: 'create_lead',
                title: "Créer votre premier lead",
                description: "Ajoutez un nouveau prospect dans votre CRM pour démarrer votre suivi commercial.",
                action: "Créer un lead",
                icon: UserPlus,
                onClick: () => navigate('/leads')
            },
            {
                id: 'create_contract',
                title: "Créer votre premier contrat",
                description: "Générez et signez votre premier contrat client pour officialiser une vente.",
                action: "Créer un contrat",
                icon: FileText,
                onClick: () => navigate('/contrats')
            },
            {
                id: 'view_bordereau',
                title: "Obtenir votre bordereau",
                description: "Accédez à vos documents financiers et éditez votre premier bordereau.",
                action: "Voir les bordereaux",
                icon: Receipt,
                onClick: () => navigate('/bordereaux')
            }
        ];

        const cabinetTasks: OnboardingTask[] = [
            {
                id: 'watch_demo',
                title: "Regarder la démo",
                description: "Découvrez comment piloter votre cabinet et vos équipes sur Assurevo.",
                action: "Regarder maintenant",
                icon: MonitorPlay,
                onClick: () => {
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                }
            },
            {
                id: 'cabinet_invite_team',
                title: "Inviter votre premier collaborateur",
                description: "Ajoutez un mandataire ou un manager depuis la gestion des équipes.",
                action: "Ouvrir les équipes",
                icon: Users,
                onClick: () => navigate('/cabinet/equipes')
            },
            {
                id: 'cabinet_commissions',
                title: "Configurer les commissions",
                description: "Définissez les règles de rémunération pour aligner votre cabinet.",
                action: "Configurer les commissions",
                icon: Percent,
                onClick: () => navigate('/cabinet/commissions')
            },
            {
                id: 'cabinet_first_lead',
                title: "Créer votre premier lead",
                description: "Centralisez la prospection : créez un lead au niveau cabinet pour le suivi.",
                action: "Créer un lead",
                icon: UserPlus,
                onClick: () => navigate('/cabinet/leads')
            }
        ];

        if (role === 'cabinet') {
            return cabinetTasks;
        }
        return defaultTasks;
    }, [role, navigate]);

    const completedCount = tasks.filter(t => taskProgress[t.id]).length;
    const progress = (completedCount / tasks.length) * 100;

    if (loading || roleLoading) {
        return (
            <div className="min-h-screen bg-background flex items-center justify-center">
                <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
            </div>
        );
    }

    const headerTitle =
        role === 'cabinet'
            ? "Configurer votre cabinet"
            : "Ton plan d'action vers la première vente";
    const headerSubtitle =
        role === 'cabinet'
            ? "Étapes clés pour structurer votre organisation et lancer l'activité."
            : "Suivez ces étapes pour configurer votre compte optimalement.";

    return (
        <div className="min-h-screen bg-background">
            <div className="max-w-5xl mx-auto p-6 md:p-8 pb-10 space-y-8">

                {/* Video Section - Loom Embed */}
                <div className="relative group w-full aspect-[7/3] rounded-2xl overflow-hidden border border-border/30 shadow-2xl bg-gradient-to-br from-zinc-900 via-zinc-950 to-black mt-5">
                    {/* Preview image (poster) always visible, iframe par-dessus si showVideo */}
                    <img
                        src="https://image.mux.com/aoP9Itd4JaTsuDqeLnhKMZcWNpLlGC5yPP2dWD9tOE00/thumbnail.jpg?time=1"
                        alt="Preview vidéo Assurevo"
                        className="absolute top-0 left-0 w-full h-full object-cover aspect-[7/3]"
                        draggable={false}
                    />
                    {showVideo && (
                        <iframe
                            src="https://player.mux.com/aoP9Itd4JaTsuDqeLnhKMZcWNpLlGC5yPP2dWD9tOE00?accent-color=%23fbd59c&autoplay=1"
                            style={{ width: "100%", height: "100%", border: "none" }}
                            allow="accelerometer; gyroscope; autoplay; encrypted-media; picture-in-picture; fullscreen"
                            allowFullScreen
                            className="absolute top-0 left-0 w-full h-full aspect-[7/3] object-cover"
                        ></iframe>
                    )}
                    {!showVideo && (
                        <div className="absolute inset-0 flex flex-col justify-end w-full h-full p-4 sm:p-8 bg-gradient-to-t from-black/90 via-black/50 to-transparent z-10">
                            <h1 className="text-2xl font-black text-white tracking-tighter uppercase leading-none">Commencer avec Assurevo</h1>
                            <p className="text-[10px] text-gray-500 font-bold uppercase tracking-[0.3em] mt-1">Votre guide complet pour maîtriser la plateforme</p>
                            <button
                                className="mt-3 sm:mt-8 self-start bg-primary text-primary-foreground px-2 sm:px-6 py-2 rounded-lg shadow-lg font-medium text-sm m:text-lg hover:bg-primary/90 transition"
                                onClick={() => setShowVideo(true)}
                            >
                                ▶ Regarder la vidéo
                            </button>
                        </div>
                    )}
                </div>

                {/* Tasks Section */}
                <Card className="glass-card border-border/30">

                    {/* Header with Progress */}
                    <CardHeader className="pb-6">
                        <div className="flex flex-col md:flex-row md:items-start justify-between gap-6">
                            <div className="space-y-1">
                                <CardTitle className="text-xl font-light tracking-tight">
                                    {headerTitle}
                                </CardTitle>
                                <p className="text-muted-foreground text-sm font-light">
                                    {headerSubtitle}
                                </p>
                            </div>

                            <div className="min-w-[220px] space-y-2">
                                <div className="flex justify-between text-xs font-medium">
                                    <span className="text-primary">{completedCount} sur {tasks.length} terminées</span>
                                    <span className="text-muted-foreground">{Math.round(progress)}%</span>
                                </div>
                                <div className="h-2 w-full bg-muted rounded-full overflow-hidden">
                                    <div
                                        className="h-full bg-primary rounded-full transition-all duration-500"
                                        style={{ width: `${progress}%` }}
                                    />
                                </div>
                            </div>
                        </div>
                    </CardHeader>

                    {/* Task List */}
                    <CardContent className="space-y-4">
                        {tasks.map((task) => {
                            const isCompleted = taskProgress[task.id];
                            return (
                                <div
                                    key={task.id}
                                    className={`flex flex-col md:flex-row md:items-center justify-between p-5 rounded-xl border transition-all duration-300 ${isCompleted
                                        ? 'bg-primary/5 border-primary/20'
                                        : 'bg-card/50 border-border/50 hover:border-primary/30 hover:bg-card/80'
                                        }`}
                                >
                                    <div className="flex items-start gap-4 mb-4 md:mb-0 flex-1">
                                        {/* Status Icon - Clickable */}
                                        <button
                                            onClick={() => toggleTask(task.id)}
                                            className="mt-1 flex-shrink-0 transition-transform hover:scale-110 focus:outline-none focus:ring-2 focus:ring-primary/50 rounded-full"
                                        >
                                            {isCompleted ? (
                                                <div className="w-6 h-6 rounded-full bg-primary flex items-center justify-center cursor-pointer">
                                                    <Check className="w-4 h-4 text-primary-foreground" strokeWidth={3} />
                                                </div>
                                            ) : (
                                                <div className="w-6 h-6 rounded-full border-2 border-muted-foreground/30 cursor-pointer hover:border-primary/50" />
                                            )}
                                        </button>

                                        {/* Content */}
                                        <div className="flex-1">
                                            <h3 className={`font-medium text-base mb-1 ${isCompleted ? 'text-primary' : 'text-foreground'
                                                }`}>
                                                {task.title}
                                            </h3>
                                            <p className="text-muted-foreground text-sm leading-relaxed font-light">
                                                {task.description}
                                            </p>
                                        </div>
                                    </div>

                                    {/* Action Button */}
                                    <Button
                                        onClick={() => handleTaskAction(task.onClick)}
                                        variant={isCompleted ? 'outline' : 'default'}
                                        className={`flex items-center gap-2 whitespace-nowrap ${isCompleted
                                            ? 'border-primary/30 text-primary hover:bg-primary/10'
                                            : 'bg-primary hover:bg-primary/90'
                                            }`}
                                    >
                                        {task.icon && <task.icon className="w-4 h-4" />}
                                        {task.action}
                                    </Button>
                                </div>
                            );
                        })}
                    </CardContent>

                </Card>
            </div>
        </div>
    );
};

export default Onboarding;
