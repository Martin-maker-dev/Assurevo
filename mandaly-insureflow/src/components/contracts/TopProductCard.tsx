import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ArrowRight } from "lucide-react";
import { TopProduct } from "@/lib/constants/top-products";

interface TopProductCardProps {
  product: TopProduct;
  onSelect: () => void;
}

const TopProductCard = ({ product, onSelect }: TopProductCardProps) => {
  const rankColors = {
    1: 'bg-gradient-to-br from-yellow-400 to-yellow-600',
    2: 'bg-gradient-to-br from-slate-300 to-slate-500',
    3: 'bg-gradient-to-br from-orange-400 to-orange-600'
  };

  return (
    <Card className="relative p-6 hover:shadow-xl transition-all duration-300 cursor-pointer group glass-card border-border/30 hover:border-primary/20">
      {/* Badge TOP en haut à droite */}
      <div className="absolute top-4 right-4">
        <Badge className={`${rankColors[product.rank]} text-white font-semibold px-3 py-1.5 shadow-lg`}>
          Top {product.rank}
        </Badge>
      </div>

      {/* Logo compagnie (placeholder avec initiales) */}
      <div className="flex justify-center mb-4">
        <div className="h-20 w-20 rounded-xl bg-gradient-to-br from-primary/10 to-primary/5 flex items-center justify-center border border-primary/10 grayscale group-hover:grayscale-0 transition-all duration-300 group-hover:scale-110">
          <span className="text-2xl font-bold text-primary">{product.logo}</span>
        </div>
      </div>

      {/* Nom du produit */}
      <h3 className="text-lg font-semibold text-foreground mb-1 text-center min-h-[3.5rem] flex items-center justify-center">
        {product.productName}
      </h3>

      {/* Nom compagnie */}
      <p className="text-sm text-muted-foreground mb-4 text-center font-light">
        {product.company}
      </p>

      {/* Badge info */}
      <div className="flex justify-center mb-6">
        <Badge variant="outline" className="bg-primary/5 text-primary border-primary/20 font-light">
          {product.badge}
        </Badge>
      </div>

      {/* Bouton CTA */}
      <Button 
        className="w-full bg-gradient-primary hover:opacity-90 shadow-glow transition-all duration-300 hover:shadow-lg group-hover:scale-105"
        onClick={onSelect}
      >
        Choisir ce produit
        <ArrowRight className="ml-2 h-4 w-4 group-hover:translate-x-1 transition-transform" />
      </Button>
    </Card>
  );
};

export default TopProductCard;
