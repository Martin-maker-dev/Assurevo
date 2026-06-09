import { useState, useEffect } from "react";
import { bff } from "@/lib/bff/client";
import { supabase } from "@/integrations/supabase/client";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Search, Building2, Tag, ArrowRight } from "lucide-react";
import { toast } from "sonner";

interface ProductsTableProps {
  onSelectProduct: (product: any) => void;
}

const ProductsTable = ({ onSelectProduct }: ProductsTableProps) => {
  const [products, setProducts] = useState<any[]>([]);
  const [categories, setCategories] = useState<any[]>([]);
  const [companies, setCompanies] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  
  const [searchTerm, setSearchTerm] = useState("");
  const [categoryFilter, setCategoryFilter] = useState<string>("all");
  const [companyFilter, setCompanyFilter] = useState<string>("all");

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    try {
      // Fetch products avec relations
      const { data: productsData, error: productsError } = await bff
        .from("insurance_products")
        .select(`
          *,
          category:insurance_categories(id, name, code),
          company:insurance_companies(id, name, logo_url)
        `)
        .eq("is_active", true)
        .order("name");

      if (productsError) throw productsError;

      // Fetch categories
      const { data: categoriesData, error: categoriesError } = await bff
        .from("insurance_categories")
        .select("*")
        .order("name");

      if (categoriesError) throw categoriesError;

      // Fetch companies
      const { data: companiesData, error: companiesError } = await bff
        .from("insurance_companies")
        .select("*")
        .order("name");

      if (companiesError) throw companiesError;

      setProducts(productsData || []);
      setCategories(categoriesData || []);
      setCompanies(companiesData || []);
    } catch (error: any) {
      toast.error("Erreur lors du chargement des produits");
      console.error(error);
    } finally {
      setLoading(false);
    }
  };

  const filteredProducts = products.filter((product) => {
    const matchesSearch = 
      product.name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      product.company?.name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      product.description?.toLowerCase().includes(searchTerm.toLowerCase());
    
    const matchesCategory = categoryFilter === "all" || product.category_id === categoryFilter;
    const matchesCompany = companyFilter === "all" || product.company_id === companyFilter;
    
    return matchesSearch && matchesCategory && matchesCompany;
  });

  const handleSelectProduct = (product: any) => {
    onSelectProduct({
      company: product.company?.name || "N/A",
      productName: product.name,
      productId: product.id,
      categoryId: product.category_id,
      companyId: product.company_id,
    });
  };

  return (
    <div className="mt-12 space-y-6 animate-fade-in">
      {/* Header avec compteur et filtres */}
      <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-foreground">
            Tous les produits disponibles
          </h2>
          <p className="text-sm text-muted-foreground font-light mt-1">
            {filteredProducts.length} produit{filteredProducts.length > 1 ? 's' : ''} {searchTerm || categoryFilter !== 'all' || companyFilter !== 'all' ? 'trouvé' + (filteredProducts.length > 1 ? 's' : '') : ''}
          </p>
        </div>
        
        {/* Filtres */}
        <div className="flex flex-col sm:flex-row gap-3 w-full md:w-auto">
          <div className="relative w-full sm:w-[250px]">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground/40" />
            <Input
              placeholder="Rechercher un produit..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="pl-10 h-10 glass-card border-border/30 font-light"
            />
          </div>

          <Select value={categoryFilter} onValueChange={setCategoryFilter}>
            <SelectTrigger className="w-full sm:w-[180px] h-10 glass-card border-border/30">
              <Tag className="w-4 h-4 mr-2 text-muted-foreground" />
              <SelectValue placeholder="Catégorie" />
            </SelectTrigger>
            <SelectContent className="glass-card border-border/30">
              <SelectItem value="all">Toutes les catégories</SelectItem>
              {categories.map((cat) => (
                <SelectItem key={cat.id} value={cat.id}>
                  {cat.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          <Select value={companyFilter} onValueChange={setCompanyFilter}>
            <SelectTrigger className="w-full sm:w-[180px] h-10 glass-card border-border/30">
              <Building2 className="w-4 h-4 mr-2 text-muted-foreground" />
              <SelectValue placeholder="Compagnie" />
            </SelectTrigger>
            <SelectContent className="glass-card border-border/30">
              <SelectItem value="all">Toutes les compagnies</SelectItem>
              {companies.map((company) => (
                <SelectItem key={company.id} value={company.id}>
                  {company.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      {/* Liste des produits */}
      {loading ? (
        <div className="text-center py-12">
          <p className="text-sm text-muted-foreground font-light">Chargement des produits...</p>
        </div>
      ) : filteredProducts.length === 0 ? (
        <Card className="glass-card border-border/30">
          <CardContent className="text-center py-12">
            <Search className="w-10 h-10 mx-auto text-muted-foreground/40 mb-4" />
            <p className="text-sm text-muted-foreground/60 font-light">
              Aucun produit ne correspond à vos critères
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredProducts.map((product, index) => (
            <Card
              key={product.id}
              className="glass-card border-border/30 hover:border-primary/20 transition-all duration-300 group cursor-pointer animate-fade-in"
              style={{ animationDelay: `${index * 30}ms` }}
            >
              <CardContent className="p-5 space-y-4">
                {/* En-tête avec logo */}
                <div className="flex items-start justify-between">
                  <div className="flex items-center gap-3 flex-1">
                    <div className="h-12 w-12 rounded-lg bg-gradient-to-br from-primary/10 to-primary/5 flex items-center justify-center border border-primary/10 flex-shrink-0">
                      <span className="text-sm font-bold text-primary">
                        {product.company?.name?.substring(0, 2).toUpperCase() || "??"}
                      </span>
                    </div>
                    <div className="flex-1 min-w-0">
                      <h3 className="text-sm font-semibold text-foreground line-clamp-2 group-hover:text-primary transition-colors">
                        {product.name}
                      </h3>
                      <p className="text-xs text-muted-foreground font-light mt-0.5">
                        {product.company?.name}
                      </p>
                    </div>
                  </div>
                </div>

                {/* Catégorie */}
                {product.category && (
                  <Badge variant="outline" className="bg-primary/5 text-primary border-primary/20 text-xs font-light">
                    {product.category.name}
                  </Badge>
                )}

                {/* Description */}
                {product.description && (
                  <p className="text-xs text-muted-foreground/80 font-light line-clamp-2">
                    {product.description}
                  </p>
                )}

                {/* Bouton d'action */}
                <Button
                  size="sm"
                  className="w-full bg-gradient-primary hover:opacity-90 shadow-glow transition-all duration-300 h-9 text-xs group-hover:scale-105"
                  onClick={() => handleSelectProduct(product)}
                >
                  Sélectionner
                  <ArrowRight className="ml-2 h-3 w-3 group-hover:translate-x-1 transition-transform" />
                </Button>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
};

export default ProductsTable;
