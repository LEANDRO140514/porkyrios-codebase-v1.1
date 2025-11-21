"use client";

import { useState, useEffect, memo } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { ShoppingCart, Search, Plus, Loader2, Image as ImageIcon, Zap } from "lucide-react";
import { useCart } from "@/contexts/CartContext";
import { toast } from "sonner";
import Image from "next/image";

type Category = {
  id: number;
  name: string;
  emoji: string;
  image: string | null;
  active: boolean;
};

type Product = {
  id: number;
  name: string;
  description: string | null;
  price: number;
  categoryId: number | null;
  stock: number;
  image: string | null;
  active: boolean;
};

// Memoized ProductCard component
const ProductCard = memo(({ 
  product, 
  getCategoryName, 
  getItemQuantityInCart, 
  handleAddToCart 
}: { 
  product: Product;
  getCategoryName: (id: number | null) => string;
  getItemQuantityInCart: (id: number) => number;
  handleAddToCart: (product: Product) => void;
}) => {
  const quantityInCart = getItemQuantityInCart(product.id);
  const availableStock = product.stock - quantityInCart;
  
  const getStockIndicator = (stock: number) => {
    if (stock === 0) {
      return { label: "🚫 Agotado", color: "bg-red-500/90 text-white border-red-400", show: true };
    }
    if (stock <= 3) {
      return { label: `⚡ ¡Solo ${stock}!`, color: "bg-red-500/90 text-white border-red-400", show: true, urgent: true };
    }
    if (stock <= 5) {
      return { label: `⚠️ Últimas ${stock}`, color: "bg-yellow-500/90 text-white border-yellow-400", show: true };
    }
    if (stock <= 10) {
      return { label: `📦 Quedan ${stock}`, color: "bg-orange-500/80 text-white border-orange-400", show: true };
    }
    return { label: "", color: "", show: false };
  };

  const stockIndicator = getStockIndicator(product.stock);

  return (
    <Card
      className={`bg-gray-800 border-gray-700 overflow-hidden transition-all ${
        stockIndicator.urgent 
          ? "border-red-500/50 shadow-lg shadow-red-500/20 hover:border-red-500" 
          : "hover:border-[#FF6B35]"
      }`}
    >
      {/* Product Image */}
      {product.image ? (
        <div className="relative w-full h-48 bg-gray-700">
          <img
            src={product.image}
            alt={product.name}
            className="w-full h-full object-cover"
            loading="lazy"
          />
          {stockIndicator.show && (
            <div className="absolute top-2 right-2">
              <span className={`px-3 py-1.5 rounded-full text-sm font-bold ${stockIndicator.color} border shadow-lg ${
                stockIndicator.urgent ? "animate-pulse" : ""
              }`}>
                {stockIndicator.label}
              </span>
            </div>
          )}
        </div>
      ) : (
        <div className="relative w-full h-48 bg-gradient-to-br from-gray-700 to-gray-600 flex items-center justify-center">
          <ImageIcon className="w-16 h-16 text-gray-500" />
          {stockIndicator.show && (
            <div className="absolute top-2 right-2">
              <span className={`px-3 py-1.5 rounded-full text-sm font-bold ${stockIndicator.color} border shadow-lg ${
                stockIndicator.urgent ? "animate-pulse" : ""
              }`}>
                {stockIndicator.label}
              </span>
            </div>
          )}
        </div>
      )}

      <div className="p-6">
        {/* Category Badge */}
        <div className="mb-3">
          <span className="text-gray-400 text-sm">
            {getCategoryName(product.categoryId)}
          </span>
        </div>

        {/* Product Info */}
        <h3 className="text-xl font-bold text-white mb-2">
          {product.name}
        </h3>
        {product.description && (
          <p className="text-gray-400 text-sm mb-4 line-clamp-2">
            {product.description}
          </p>
        )}

        {/* Price and Action */}
        <div className="flex items-center justify-between">
          <div>
            <p className="text-3xl font-bold text-[#FF6B35]">
              ${product.price.toFixed(2)}
            </p>
            <p className="text-gray-500 text-xs">
              Disponible: {availableStock}
            </p>
          </div>

          <Button
            onClick={() => handleAddToCart(product)}
            disabled={availableStock === 0}
            className={`font-bold ${
              availableStock === 0
                ? "bg-gray-600 cursor-not-allowed"
                : "bg-[#FF6B35] hover:bg-[#FF8E53] text-white"
            }`}
          >
            {availableStock === 0 ? (
              <>Sin stock</>
            ) : (
              <>
                <Plus className="w-4 h-4 mr-1" />
                Agregar
              </>
            )}
          </Button>
        </div>

        {/* Critical Stock Warning */}
        {product.stock <= 3 && product.stock > 0 && (
          <div className="mt-3 pt-3 border-t border-red-500/30">
            <div className="bg-red-500/10 border border-red-500/30 rounded-lg p-2 flex items-center gap-2">
              <Zap className="w-4 h-4 text-red-400 flex-shrink-0" />
              <p className="text-red-400 text-xs font-bold">
                ¡Últimas unidades! Ordena ahora
              </p>
            </div>
          </div>
        )}

        {/* In Cart Indicator */}
        {quantityInCart > 0 && (
          <div className="mt-3 pt-3 border-t border-gray-700">
            <p className="text-sm text-green-400 flex items-center gap-2">
              <ShoppingCart className="w-4 h-4" />
              {quantityInCart} en el carrito
            </p>
          </div>
        )}
      </div>
    </Card>
  );
});

ProductCard.displayName = "ProductCard";

export default function MenuPage() {
  const router = useRouter();
  const { cart, addToCart, getItemCount } = useCart();
  
  const [categories, setCategories] = useState<Category[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [filteredProducts, setFilteredProducts] = useState<Product[]>([]);
  const [selectedCategory, setSelectedCategory] = useState<number | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    fetchData();
  }, []);

  useEffect(() => {
    filterProducts();
  }, [selectedCategory, searchQuery, products]);

  const fetchData = async () => {
    setIsLoading(true);
    try {
      const [categoriesRes, productsRes] = await Promise.all([
        fetch("/api/categories?limit=100"),
        fetch("/api/products?limit=100"),
      ]);

      if (categoriesRes.ok && productsRes.ok) {
        const categoriesData = await categoriesRes.json();
        const productsData = await productsRes.json();
        
        setCategories(categoriesData.filter((c: Category) => c.active));
        setProducts(productsData.filter((p: Product) => p.active && p.stock > 0));
      }
    } catch (error) {
      console.error("Error fetching data:", error);
      toast.error("Error al cargar el menú");
    } finally {
      setIsLoading(false);
    }
  };

  const filterProducts = () => {
    let filtered = products;

    // Filter by category
    if (selectedCategory !== null) {
      filtered = filtered.filter((p) => p.categoryId === selectedCategory);
    }

    // Filter by search query
    if (searchQuery.trim()) {
      const query = searchQuery.toLowerCase();
      filtered = filtered.filter(
        (p) =>
          p.name.toLowerCase().includes(query) ||
          p.description?.toLowerCase().includes(query)
      );
    }

    setFilteredProducts(filtered);
  };

  const getCategoryName = (categoryId: number | null) => {
    if (!categoryId) return "";
    const category = categories.find((c) => c.id === categoryId);
    return category ? `${category.emoji} ${category.name}` : "";
  };

  const getItemQuantityInCart = (productId: number) => {
    const item = cart.find((i) => i.id === productId);
    return item ? item.quantity : 0;
  };

  const handleAddToCart = (product: Product) => {
    const quantityInCart = getItemQuantityInCart(product.id);
    
    // Check if adding would exceed stock
    if (quantityInCart >= product.stock) {
      toast.error(`⚠️ Stock insuficiente. Solo quedan ${product.stock} unidades`);
      return;
    }

    addToCart({
      id: product.id,
      name: product.name,
      price: product.price,
      stock: product.stock,
      categoryId: product.categoryId,
      image: product.image,
    });
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-900 via-gray-800 to-gray-900">
      {/* Header */}
      <div className="bg-gray-800 border-b border-gray-700 sticky top-0 z-10">
        <div className="container mx-auto px-4 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-4">
              {/* Logo */}
              <div className="relative w-12 h-12 cursor-pointer" onClick={() => router.push("/")}>
                <Image
                  src="https://slelguoygbfzlpylpxfs.supabase.co/storage/v1/render/image/public/document-uploads/Porkyrios-1763088561391.png?width=8000&height=8000&resize=contain"
                  alt="Porkyrios"
                  fill
                  className="object-contain"
                />
              </div>
              <div>
                <h1 className="text-3xl font-bold text-white flex items-center gap-2">
                  🌮 Porkyrios
                </h1>
                <p className="text-gray-400 text-sm">Menú Digital</p>
              </div>
            </div>
            <div className="flex items-center gap-3">
              <Button
                variant="outline"
                className="border-gray-600 text-gray-300 hover:bg-gray-700"
                onClick={() => router.push("/")}
              >
                🏠 Inicio
              </Button>
              <Button
                onClick={() => router.push("/cart")}
                className="bg-[#FF6B35] hover:bg-[#FF8E53] text-white font-bold relative"
              >
                <ShoppingCart className="w-5 h-5 mr-2" />
                Carrito
                {getItemCount() > 0 && (
                  <span className="absolute -top-2 -right-2 bg-red-500 text-white text-xs font-bold rounded-full w-6 h-6 flex items-center justify-center">
                    {getItemCount()}
                  </span>
                )}
              </Button>
            </div>
          </div>

          {/* Search Bar */}
          <div className="mt-4">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-5 h-5" />
              <Input
                type="text"
                placeholder="Buscar productos..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-10 bg-gray-700 border-gray-600 text-white placeholder:text-gray-400"
              />
            </div>
          </div>

          {/* Category Filters */}
          <div className="flex gap-2 mt-4 overflow-x-auto pb-2">
            <Button
              variant={selectedCategory === null ? "default" : "outline"}
              onClick={() => setSelectedCategory(null)}
              className={
                selectedCategory === null
                  ? "bg-[#FF6B35] hover:bg-[#FF8E53]"
                  : "border-gray-600 text-gray-300 hover:bg-gray-700"
              }
            >
              Todos
            </Button>
            {categories.map((category) => (
              <Button
                key={category.id}
                variant={selectedCategory === category.id ? "default" : "outline"}
                onClick={() => setSelectedCategory(category.id)}
                className={
                  selectedCategory === category.id
                    ? "bg-[#FF6B35] hover:bg-[#FF8E53]"
                    : "border-gray-600 text-gray-300 hover:bg-gray-700"
                }
              >
                {category.emoji} {category.name}
              </Button>
            ))}
          </div>
        </div>
      </div>

      {/* Products Grid */}
      <div className="container mx-auto px-4 py-8">
        {isLoading ? (
          <div className="flex items-center justify-center py-20">
            <Loader2 className="w-12 h-12 animate-spin text-[#FF6B35]" />
          </div>
        ) : filteredProducts.length === 0 ? (
          <div className="text-center py-20">
            <div className="text-6xl mb-4">🍽️</div>
            <h2 className="text-2xl font-bold text-white mb-2">
              No se encontraron productos
            </h2>
            <p className="text-gray-400">
              Intenta con otra búsqueda o categoría
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {filteredProducts.map((product) => (
              <ProductCard
                key={product.id}
                product={product}
                getCategoryName={getCategoryName}
                getItemQuantityInCart={getItemQuantityInCart}
                handleAddToCart={handleAddToCart}
              />
            ))}
          </div>
        )}
      </div>

      {/* Floating Cart Button (Mobile) */}
      {getItemCount() > 0 && (
        <div className="fixed bottom-6 right-6 md:hidden">
          <Button
            onClick={() => router.push("/cart")}
            className="bg-[#FF6B35] hover:bg-[#FF8E53] text-white font-bold rounded-full w-16 h-16 shadow-lg relative"
          >
            <ShoppingCart className="w-6 h-6" />
            <span className="absolute -top-2 -right-2 bg-red-500 text-white text-xs font-bold rounded-full w-7 h-7 flex items-center justify-center">
              {getItemCount()}
            </span>
          </Button>
        </div>
      )}
    </div>
  );
}