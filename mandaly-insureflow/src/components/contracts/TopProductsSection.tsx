import { useState, useEffect } from "react";
import { bff } from "@/lib/bff/client";
import { supabase } from "@/integrations/supabase/client";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Sparkles, ArrowRight } from "lucide-react";
import { toast } from "sonner";
import { findExternalProductConfig, isExternalIntegrated } from "@/lib/constants/external-products";

interface TopProductsSectionProps {
  onSelectProduct: (product: any) => void;
}

type CategoryCode = 'per' | 'vie' | 'prevoyance' | 'mutuelle';

interface Product {
  id: string;
  name: string;
  description: string;
  company_id: string;
  category_id: string;
  is_active: boolean;
  company: {
    id: string;
    name: string;
    logo_img: string;
  };
  category: {
    id: string;
    name: string;
    code: CategoryCode;
  };
}

const TopProductsSection = ({ onSelectProduct }: TopProductsSectionProps) => {
  const [activeTab, setActiveTab] = useState<CategoryCode>('per');
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchProductsFromDatabase();
  }, []);

  const fetchProductsFromDatabase = async () => {
    try {
      const { data: productsData, error } = await bff
        .from("insurance_products")
        .select(`
          *,
          category:insurance_categories(id, name, code),
          company:insurance_companies(id, name, logo_img)
        `)
        .eq("is_active", true)
        .order("name");

      if (error) throw error;

      setProducts(productsData || []);
    } catch (error: any) {
      console.error("Error fetching products:", error);
      toast.error("Erreur lors du chargement des produits");
    } finally {
      setLoading(false);
    }
  };

  const handleProductSelect = (product: Product) => {
    onSelectProduct({
      id: product.id,
      company_id: product.company_id,
      category_id: product.category_id,
      company: product.company?.name,
      productName: product.name,
    });
  };

  const categories = [
    { key: 'per' as CategoryCode, label: 'PER' },
    { key: 'vie' as CategoryCode, label: 'Assurance Vie' },
    { key: 'prevoyance' as CategoryCode, label: 'Prévoyance Santé' },
    { key: 'mutuelle' as CategoryCode, label: 'Mutuelle Santé' },
  ];

  // Grouper les produits par catégorie
  const productsByCategory = products.reduce((acc, product) => {
    const categoryCode = product.category?.code;
    if (!categoryCode) return acc;
    if (!acc[categoryCode]) acc[categoryCode] = [];
    acc[categoryCode].push(product);
    return acc;
  }, {} as Record<CategoryCode, Product[]>);

  // Fonction pour obtenir le badge en fonction de la position
  const getRankBadge = (index: number) => {
    const rankColors = {
      0: 'bg-gradient-to-br from-yellow-400 to-yellow-600',
      1: 'bg-gradient-to-br from-slate-300 to-slate-500',
      2: 'bg-gradient-to-br from-orange-400 to-orange-600'
    };
    return rankColors[index as keyof typeof rankColors] || 'bg-muted';
  };

  const getInfoBadge = (index: number) => {
    switch (index) {
      case 0:
        return 'Meilleur choix';
      case 1:
        return 'Populaire';
      case 2:
        return 'Bon rapport';
      default:
        return 'Recommandé';
    }
  };

  if (loading) {
    return (
      <div className="bg-gradient-to-br from-primary/5 via-background to-background rounded-2xl p-6 md:p-8 mb-8 border border-border/50">
        <div className="text-center py-12">
          <p className="text-sm text-muted-foreground font-light">Chargement des produits...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="bg-gradient-to-br from-primary/5 via-background to-background rounded-2xl p-6 md:p-8 mb-8 border border-border/50 animate-fade-in">
      {/* Header */}
      <div className="mb-6">
        <div className="flex items-center gap-2 mb-2">
          <Sparkles className="w-6 h-6 text-primary" />
          <h2 className="text-2xl font-bold bg-gradient-primary bg-clip-text text-transparent">
            Meilleurs produits du moment
          </h2>
        </div>
        <p className="text-muted-foreground font-light text-sm">
          Nos recommandations basées sur les performances et la satisfaction client
        </p>
      </div>

      {/* Tabs pour les catégories */}
      <Tabs value={activeTab} onValueChange={(value) => setActiveTab(value as CategoryCode)} className="w-full">
        <TabsList className="grid w-full grid-cols-2 md:grid-cols-4 mb-6 h-auto p-1 glass-card">
          {categories.map((category) => {
            return (
              <TabsTrigger
                key={category.key}
                value={category.key}
                className="data-[state=active]:bg-gradient-primary data-[state=active]:text-white data-[state=active]:shadow-glow transition-all duration-300 font-light py-2.5 relative disabled:opacity-50 disabled:cursor-not-allowed"
              >
                <span className="flex items-center gap-2">
                  {category.label}
                </span>
              </TabsTrigger>
            );
          })}
        </TabsList>

        {categories.map((category) => {
          const categoryProducts = productsByCategory[category.key] || [];

          return (
            <TabsContent key={category.key} value={category.key} className="mt-0">
              {categoryProducts.length === 0 ? (
                <div className="text-center py-8">
                  <p className="text-sm text-muted-foreground/60 font-light">
                    Aucun produit disponible dans cette catégorie
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  {categoryProducts.map((product, index) => {
                    const companyName = product.company?.name || "";
                    const categoryName = product.category?.name || "";
                    const externalConfig = findExternalProductConfig(companyName, categoryName);
                    const isExternal = externalConfig?.type === 'external_integrated' && !!externalConfig.externalUrl;
                    const isAvailable = isExternal || (product.company?.name?.toLowerCase().includes('generali'));

                    return (
                      <Card
                        key={product.id}
                        className={`relative p-6 transition-all duration-300 group glass-card border-border/30 ${!isAvailable
                          ? 'opacity-60 cursor-not-allowed'
                          : 'hover:shadow-xl cursor-pointer hover:border-primary/20'
                          }`}
                      >
                        {/* Badge TOP, Externe ou Bientôt en haut à droite */}
                        <div className="absolute top-4 right-4">
                          {!isAvailable ? (
                            <Badge className="bg-primary/20 text-primary font-semibold px-3 py-1.5 shadow-lg border-0">
                              Bientôt
                            </Badge>
                          ) : isExternal ? (
                            <Badge className="bg-primary/20 text-primary font-semibold px-3 py-1.5 shadow-lg border-0">
                              Externe intégré
                            </Badge>
                          ) : index < 3 ? (
                            <Badge className={`${getRankBadge(index)} text-white font-semibold px-3 py-1.5 shadow-lg`}>
                              Top {index + 1}
                            </Badge>
                          ) : null}
                        </div>

                        {/* Logo compagnie */}
                        <div className="flex justify-center mb-4">
                          <div className="h-20 w-20 rounded-xl bg-white flex items-center justify-center border border-primary/10 transition-all duration-300 group-hover:scale-110 overflow-hidden">
                            {product.company?.logo_img ? (
                              <img
                                src={product.company.logo_img}
                                alt={product.company?.name || 'Logo'}
                                className="w-full h-full object-contain p-2"
                              />
                            ) : (
                              <span className="text-2xl font-bold text-primary">
                                {product.company?.name?.substring(0, 2).toUpperCase() || "??"}
                              </span>
                            )}
                          </div>
                        </div>

                        {/* Nom du produit */}
                        <h3 className="text-lg font-semibold text-foreground mb-1 text-center min-h-[3.5rem] flex items-center justify-center">
                          {product.name}
                        </h3>

                        {/* Nom compagnie */}
                        <p className="text-sm text-muted-foreground mb-4 text-center font-light">
                          {product.company?.name}
                        </p>

                        {/* Badge info */}
                        <div className="flex justify-center mb-6">
                          <Badge variant="outline" className="bg-primary/5 text-primary border-primary/20 font-light">
                            {getInfoBadge(index)}
                          </Badge>
                        </div>

                        {/* Bouton CTA */}
                        <Button
                          className="w-full bg-gradient-primary hover:opacity-90 shadow-glow transition-all duration-300 hover:shadow-lg group-hover:scale-105"
                          onClick={() => isAvailable && handleProductSelect(product)}
                          disabled={!isAvailable}
                        >
                          {!isAvailable ? 'Bientôt disponible' : isExternal ? 'Souscrire (externe)' : 'Choisir ce produit'}
                          {isAvailable && <ArrowRight className="ml-2 h-4 w-4 group-hover:translate-x-1 transition-transform" />}
                        </Button>
                      </Card>
                    );
                  })}
                </div>
              )}
            </TabsContent>
          );
        })}
      </Tabs>
    </div>
  );
};

export default TopProductsSection;
