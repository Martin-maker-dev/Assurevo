import { useState } from 'react';
import { CheckCircle, Shield, Heart, Sun, Zap, Info, TrendingUp, Play, X, Phone } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { TutorialButton } from "@/components/TutorialButton";
import { PageHeader } from "@/components/PageHeader";

type Category = 'sante' | 'prevoyance' | 'retraite';

const LeadGeneration = () => {
    const [selectedCategory, setSelectedCategory] = useState<Category>('sante');
    const [showTutorial, setShowTutorial] = useState(false);

    const calendarUrl = "https://cal.com/rayan-assurevo/appel-strategique-generation-de-rendez-vous-qualifies";

    const handleBookCall = () => {
        window.open(calendarUrl, '_blank');
    };

    const categories = [
        { id: 'sante', label: 'Santé', icon: Heart },
        { id: 'prevoyance', label: 'Prévoyance', icon: Shield },
        { id: 'retraite', label: 'Retraite', icon: Sun },
    ];

    const packages = {
        sante: [
            { id: 1, name: 'Pack Découverte', count: 10, price: 700, featured: false },
            { id: 2, name: 'Pack Croissance', count: 15, price: 1050, featured: true },
            { id: 3, name: 'Pack Expansion', count: 20, price: 1400, featured: false },
        ],
        prevoyance: [
            { id: 4, name: 'Pack Découverte', count: 10, price: 700, featured: false },
            { id: 5, name: 'Pack Croissance', count: 15, price: 1050, featured: true },
            { id: 6, name: 'Pack Expansion', count: 20, price: 1400, featured: false },
        ],
        retraite: [
            { id: 7, name: 'Pack Découverte', count: 10, price: 700, featured: false },
            { id: 8, name: 'Pack Croissance', count: 15, price: 1050, featured: true },
            { id: 9, name: 'Pack Expansion', count: 20, price: 1400, featured: false },
        ]
    };

    const benefits = [
        "Rendez-vous qualifiés & exclusifs",
        "Taux de conversion estimé à 25%",
        "Remplacement en cas de inéligibilité",
        "Intégration directe dans 'Mes Leads'"
    ];

    return (
        <div className="p-8 space-y-6">
            {/* Header */}
            <PageHeader
                title="Génération de Leads"
                subtitle="Boostez votre activité commerciale en commandant des packs de rendez-vous qualifiés"
            />

            <div className="flex justify-end gap-2">
                <TutorialButton
                    videoUrl="https://www.tella.tv/video/explication-generation-de-leadsrendez-vous-qualifies-1iz1"
                    title="Tutoriel - Génération de Leads"
                    description="Découvrez comment commander des packs de rendez-vous qualifiés"
                />
                <Button className="gap-2" onClick={handleBookCall}>
                    <Phone className="w-4 h-4" />
                    Prendre un appel
                </Button>
            </div>

            {/* Category Tabs */}
            <div className="flex p-1 bg-card rounded-xl border w-fit">
                {categories.map((cat) => (
                    <Button
                        key={cat.id}
                        variant={selectedCategory === cat.id ? "default" : "ghost"}
                        onClick={() => setSelectedCategory(cat.id as Category)}
                        className="gap-2"
                    >
                        <cat.icon className="w-4 h-4" />
                        {cat.label}
                    </Button>
                ))}
            </div>

            {/* Content Grid */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">

                {/* Packages Cards */}
                {packages[selectedCategory].map((pack) => (
                    <Card
                        key={pack.id}
                        className={`relative transition-all duration-300 flex flex-col ${pack.featured
                            ? 'border-primary shadow-lg scale-105'
                            : 'hover:border-primary/50'
                            }`}
                    >
                        {pack.featured && (
                            <Badge className="absolute -top-3 left-1/2 -translate-x-1/2" variant="default">
                                Populaire
                            </Badge>
                        )}

                        <CardHeader>
                            <CardTitle className="text-muted-foreground font-medium uppercase text-xs tracking-wider mb-2">
                                {pack.name}
                            </CardTitle>
                            <div className="flex items-baseline gap-1">
                                <span className="text-4xl font-bold">{pack.price}€</span>
                                <span className="text-muted-foreground text-sm">/ pack</span>
                            </div>
                        </CardHeader>

                        <CardContent className="flex-1 space-y-6">
                            <div className="flex items-center gap-4 bg-primary/5 p-4 rounded-lg border">
                                <div className="w-12 h-12 rounded-full bg-primary/10 flex items-center justify-center">
                                    <span className="text-xl font-bold text-primary">{pack.count}</span>
                                </div>
                                <div>
                                    <div className="font-bold">Rendez-vous</div>
                                    <div className="text-xs text-muted-foreground">Qualifiés & exclusifs</div>
                                </div>
                            </div>

                            <ul className="space-y-3">
                                {benefits.map((benefit, idx) => (
                                    <li key={idx} className="flex items-start gap-2 text-sm">
                                        <CheckCircle className="w-5 h-5 text-primary flex-shrink-0 mt-0.5" />
                                        <span>{benefit}</span>
                                    </li>
                                ))}
                            </ul>

                            <Button
                                className="w-full gap-2"
                                variant={pack.featured ? "default" : "outline"}
                                onClick={handleBookCall}
                            >
                                <Phone className="w-4 h-4" />
                                Réserver un appel
                            </Button>
                        </CardContent>
                    </Card>
                ))}
            </div>

            {/* Info Footer */}
            <Card className="bg-gradient-to-r from-blue-500/10 to-purple-500/10 border-blue-500/20">
                <CardContent className="p-6 flex items-start gap-4">
                    <div className="p-2 bg-blue-500/20 rounded-lg">
                        <Info className="w-6 h-6 text-blue-400" />
                    </div>
                    <div>
                        <h4 className="font-bold mb-1 flex items-center gap-2">
                            Performance estimée
                            <TrendingUp className="w-4 h-4" />
                        </h4>
                        <p className="text-muted-foreground text-sm leading-relaxed">
                            Nos leads sont générés via des campagnes marketing ciblées sur les réseaux sociaux et le search.
                            Sur la thématique <strong>{categories.find(c => c.id === selectedCategory)?.label}</strong>,
                            nos partenaires constatent un taux de transformation moyen de <strong>25%</strong>.
                            Le retour sur investissement est généralement atteint dès la première vente.
                        </p>
                    </div>
                </CardContent>
            </Card>
        </div>
    );
};

export default LeadGeneration;
