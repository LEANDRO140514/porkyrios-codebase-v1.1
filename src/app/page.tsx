"use client";

import Image from "next/image";
import { Button } from "@/components/ui/button";
import { Zap, Beef, Heart, User, LogOut, Star, Download } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useState, useRef, lazy, Suspense } from "react";
import { authClient, useSession } from "@/lib/auth-client";
import { toast } from "sonner";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

// Lazy load heavy components
const InstallPWA = lazy(() => import("@/components/InstallPWA"));
const NotificationPermissionPrompt = lazy(() => import("@/components/NotificationPermissionPrompt"));
const ReviewDialog = lazy(() => import("@/components/ReviewDialog").then(mod => ({ default: mod.ReviewDialog })));

interface Review {
  id: number;
  rating: number;
  comment: string;
  userName: string;
  isVerifiedPurchase: boolean;
  createdAt: string;
}

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

export default function Home() {
  const router = useRouter();
  const { data: session, isPending, refetch } = useSession();
  const [clickCount, setClickCount] = useState(0);
  const [konamiIndex, setKonamiIndex] = useState(0);
  const clickTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const konamiTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  
  // Reviews state
  const [reviews, setReviews] = useState<Review[]>([]);
  const [averageRating, setAverageRating] = useState(0);
  const [isLoadingReviews, setIsLoadingReviews] = useState(true);
  const [reviewDialogOpen, setReviewDialogOpen] = useState(false);

  // PWA Install state
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [showInstallButton, setShowInstallButton] = useState(false);

  const konamiCode = [
    "ArrowUp",
    "ArrowUp",
    "ArrowDown",
    "ArrowDown",
    "ArrowLeft",
    "ArrowRight",
    "ArrowLeft",
    "ArrowRight",
  ];

  // Load reviews from API
  const loadReviews = async () => {
    try {
      setIsLoadingReviews(true);
      const response = await fetch("/api/reviews?limit=3");
      
      if (!response.ok) {
        throw new Error("Failed to load reviews");
      }
      
      const data = await response.json();
      setReviews(data.reviews || []);
      setAverageRating(data.averageRating || 0);
    } catch (error) {
      console.error("Error loading reviews:", error);
      toast.error("Error al cargar las reseñas");
    } finally {
      setIsLoadingReviews(false);
    }
  };

  useEffect(() => {
    loadReviews();

    // Setup PWA install prompt listener
    const handler = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
      setShowInstallButton(true);
    };

    window.addEventListener("beforeinstallprompt", handler);

    // Check if already installed
    if (window.matchMedia("(display-mode: standalone)").matches) {
      setShowInstallButton(false);
    }

    return () => {
      window.removeEventListener("beforeinstallprompt", handler);
    };
  }, []);

  // Handle logout
  const handleSignOut = async () => {
    const token = localStorage.getItem("bearer_token");

    const { error } = await authClient.signOut({
      fetchOptions: {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      },
    });

    if (error?.code) {
      toast.error("Error al cerrar sesión");
    } else {
      localStorage.removeItem("bearer_token");
      refetch();
      toast.success("Sesión cerrada exitosamente");
      router.push("/");
    }
  };

  // Handle review submission click
  const handleReviewClick = () => {
    if (!session?.user) {
      router.push("/login?redirect=/");
      toast.error("Inicia sesión para dejar una reseña");
    } else {
      setReviewDialogOpen(true);
    }
  };

  // Handle logo click
  const handleLogoClick = () => {
    setClickCount((prev) => prev + 1);

    if (clickTimeoutRef.current) {
      clearTimeout(clickTimeoutRef.current);
    }

    clickTimeoutRef.current = setTimeout(() => {
      setClickCount(0);
    }, 500);
  };

  useEffect(() => {
    if (clickCount >= 3) {
      sessionStorage.removeItem("admin_auth");
      router.push("/admin");
      setClickCount(0);
    }
  }, [clickCount, router]);

  // Handle Konami Code
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key.startsWith("Arrow")) {
        e.preventDefault();
      }

      if (e.key === konamiCode[konamiIndex]) {
        const newIndex = konamiIndex + 1;
        setKonamiIndex(newIndex);

        if (konamiTimeoutRef.current) {
          clearTimeout(konamiTimeoutRef.current);
        }

        if (newIndex < konamiCode.length) {
          konamiTimeoutRef.current = setTimeout(() => {
            setKonamiIndex(0);
          }, 2000);
        }
      } else if (e.key.startsWith("Arrow")) {
        setKonamiIndex(0);
        if (konamiTimeoutRef.current) {
          clearTimeout(konamiTimeoutRef.current);
        }
      }
    };

    window.addEventListener("keydown", handleKeyDown);

    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      if (konamiTimeoutRef.current) {
        clearTimeout(konamiTimeoutRef.current);
      }
    };
  }, [konamiIndex]);

  useEffect(() => {
    if (konamiIndex === konamiCode.length) {
      sessionStorage.removeItem("admin_auth");
      toast.success("🎮 ¡Código secreto activado!");
      router.push("/admin");
      setKonamiIndex(0);
      if (konamiTimeoutRef.current) {
        clearTimeout(konamiTimeoutRef.current);
      }
    }
  }, [konamiIndex, router]);

  // Handle PWA installation from button
  const handleInstallApp = async () => {
    if (!deferredPrompt) {
      toast.error("La instalación no está disponible en este dispositivo");
      return;
    }

    deferredPrompt.prompt();
    const { outcome } = await deferredPrompt.userChoice;

    if (outcome === "accepted") {
      toast.success("¡App instalada exitosamente! 🎉");
      setShowInstallButton(false);
    }

    setDeferredPrompt(null);
  };

  // Get user initials for avatar
  const getUserInitial = (name: string) => {
    return name.charAt(0).toUpperCase();
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-[#FF6B35] to-[#FF8E53]">
      {/* Auth Header */}
      <div className="container mx-auto px-4 pt-6">
        <div className="flex justify-end">
          {!isPending && (
            <>
              {session?.user ? (
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button
                      variant="outline"
                      className="bg-white/10 text-white border-white hover:bg-white/20 backdrop-blur"
                    >
                      <User className="w-4 h-4 mr-2" />
                      {session.user.name}
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end" className="w-56">
                    <DropdownMenuLabel>Mi Cuenta</DropdownMenuLabel>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem onClick={() => router.push("/tracking")}>
                      Mis Pedidos
                    </DropdownMenuItem>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem onClick={handleSignOut} className="text-red-600">
                      <LogOut className="w-4 h-4 mr-2" />
                      Cerrar Sesión
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              ) : (
                <div className="flex gap-3">
                  <Button
                    onClick={() => router.push("/login")}
                    variant="outline"
                    className="bg-white/10 text-white border-white hover:bg-white/20 backdrop-blur"
                  >
                    Iniciar Sesión
                  </Button>
                  <Button
                    onClick={() => router.push("/register")}
                    className="bg-white text-[#FF6B35] hover:bg-white/90 font-bold"
                  >
                    Registrarse
                  </Button>
                </div>
              )}
            </>
          )}
        </div>
      </div>

      {/* Hero Section */}
      <div className="container mx-auto px-4 py-16 md:py-24">
        <div className="text-center space-y-8 max-w-4xl mx-auto">
          <div className="flex justify-center">
            <div 
              className="relative w-48 h-48 md:w-64 md:h-64 cursor-pointer transition-transform hover:scale-105"
              onClick={handleLogoClick}
            >
              <Image
                src="https://slelguoygbfzlpylpxfs.supabase.co/storage/v1/render/image/public/document-uploads/Porkyrios-1763088561391.png?width=8000&height=8000&resize=contain"
                alt="Porkyrios Logo"
                fill
                className="object-contain drop-shadow-2xl"
                priority
              />
            </div>
          </div>

          <h1 className="text-4xl md:text-6xl lg:text-7xl font-bold text-white tracking-tight leading-tight px-4">
            EL VERDADERO LUJO ESTÁ EN EL SABOR
          </h1>

          <div className="pt-4 flex flex-col sm:flex-row gap-4 justify-center items-center">
            <Button
              onClick={() => router.push("/menu")}
              size="lg"
              className="bg-white text-[#FF6B35] hover:bg-white/90 text-lg md:text-xl px-8 py-6 h-auto font-bold shadow-2xl"
            >
              🍽️ ¡Hacer mi pedido!
            </Button>
            <Button
              onClick={() => router.push("/tracking")}
              size="lg"
              variant="outline"
              className="bg-white/10 text-white border-2 border-white hover:bg-white/20 text-lg md:text-xl px-8 py-6 h-auto font-bold shadow-2xl backdrop-blur"
            >
              📍 Rastrear Pedido
            </Button>
            {showInstallButton && (
              <Button
                onClick={handleInstallApp}
                size="lg"
                variant="outline"
                className="bg-white/10 text-white border-2 border-white hover:bg-white/20 text-lg md:text-xl px-8 py-6 h-auto font-bold shadow-2xl backdrop-blur"
              >
                <Download className="w-6 h-6 mr-2" />
                Instalar App
              </Button>
            )}
          </div>

          {/* Link to dedicated download page */}
          <p className="text-white/90 text-sm">
            ¿Quieres instalar la app?{" "}
            <button
              onClick={() => router.push("/descargar")}
              className="underline font-bold hover:text-white transition-colors"
            >
              Más información aquí
            </button>
          </p>
        </div>
      </div>

      {/* Benefits Section */}
      <div className="container mx-auto px-4 pb-16 md:pb-24">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 max-w-5xl mx-auto">
          <div className="bg-white/95 backdrop-blur rounded-2xl p-8 text-center space-y-4 shadow-xl hover:shadow-2xl transition-shadow">
            <div className="flex justify-center">
              <div className="w-16 h-16 bg-[#FF6B35] rounded-full flex items-center justify-center">
                <Zap className="w-8 h-8 text-white" />
              </div>
            </div>
            <h3 className="text-2xl font-bold text-gray-900">
              ⚡ Entrega Rápida
            </h3>
            <p className="text-gray-600 text-lg">
              15-20 minutos
            </p>
          </div>

          <div className="bg-white/95 backdrop-blur rounded-2xl p-8 text-center space-y-4 shadow-xl hover:shadow-2xl transition-shadow">
            <div className="flex justify-center">
              <div className="w-16 h-16 bg-[#FF6B35] rounded-full flex items-center justify-center">
                <Beef className="w-8 h-8 text-white" />
              </div>
            </div>
            <h3 className="text-2xl font-bold text-gray-900">
              🥩 Ingredientes Premium
            </h3>
            <p className="text-gray-600 text-lg">
              La mejor calidad
            </p>
          </div>

          <div className="bg-white/95 backdrop-blur rounded-2xl p-8 text-center space-y-4 shadow-xl hover:shadow-2xl transition-shadow">
            <div className="flex justify-center">
              <div className="w-16 h-16 bg-[#FF6B35] rounded-full flex items-center justify-center">
                <Heart className="w-8 h-8 text-white" />
              </div>
            </div>
            <h3 className="text-2xl font-bold text-gray-900">
              ❤️ Hecho con Pasión
            </h3>
            <p className="text-gray-600 text-lg">
              Amor en cada platillo
            </p>
          </div>
        </div>
      </div>

      {/* Reviews Section */}
      <div className="container mx-auto px-4 pb-16 md:pb-24">
        <div className="max-w-6xl mx-auto">
          {/* Section Title */}
          <div className="text-center mb-12">
            <h2 className="text-4xl md:text-5xl font-bold text-white mb-4">
              ⭐ Lo Que Dicen Nuestros Clientes
            </h2>
            <p className="text-xl text-white/90">
              {averageRating > 0 && (
                <>
                  Calificación promedio: {averageRating.toFixed(1)}/5.0 ⭐
                </>
              )}
            </p>
          </div>

          {/* Reviews Grid */}
          {isLoadingReviews ? (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {[1, 2, 3].map((i) => (
                <div
                  key={i}
                  className="bg-white/95 backdrop-blur rounded-2xl p-6 shadow-xl animate-pulse"
                >
                  <div className="flex gap-1 mb-4">
                    {[...Array(5)].map((_, j) => (
                      <div key={j} className="w-5 h-5 bg-gray-200 rounded" />
                    ))}
                  </div>
                  <div className="space-y-2 mb-4">
                    <div className="h-4 bg-gray-200 rounded w-full" />
                    <div className="h-4 bg-gray-200 rounded w-5/6" />
                    <div className="h-4 bg-gray-200 rounded w-4/6" />
                  </div>
                  <div className="flex items-center gap-3">
                    <div className="w-12 h-12 bg-gray-200 rounded-full" />
                    <div className="space-y-2 flex-1">
                      <div className="h-4 bg-gray-200 rounded w-2/3" />
                      <div className="h-3 bg-gray-200 rounded w-1/2" />
                    </div>
                  </div>
                </div>
              ))}
            </div>
          ) : reviews.length === 0 ? (
            <div className="text-center py-12">
              <p className="text-white text-lg mb-4">
                Aún no hay reseñas. ¡Sé el primero en compartir tu experiencia!
              </p>
              <Button
                onClick={handleReviewClick}
                size="lg"
                className="bg-white text-[#FF6B35] hover:bg-white/90 text-lg px-8 py-6 h-auto font-bold shadow-2xl"
              >
                ⭐ Dejar una Reseña
              </Button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {reviews.map((review) => (
                <div
                  key={review.id}
                  className="bg-white/95 backdrop-blur rounded-2xl p-6 shadow-xl hover:shadow-2xl transition-all hover:scale-105"
                >
                  <div className="flex gap-1 mb-4">
                    {[...Array(5)].map((_, i) => (
                      <Star
                        key={i}
                        className={`w-5 h-5 ${
                          i < review.rating
                            ? "fill-yellow-400 text-yellow-400"
                            : "text-gray-300"
                        }`}
                      />
                    ))}
                  </div>
                  <p className="text-gray-700 mb-4 text-lg leading-relaxed">
                    {review.comment}
                  </p>
                  <div className="flex items-center gap-3">
                    <div className="w-12 h-12 bg-gradient-to-br from-[#FF6B35] to-[#FF8E53] rounded-full flex items-center justify-center text-white font-bold text-xl">
                      {getUserInitial(review.userName)}
                    </div>
                    <div>
                      <p className="font-bold text-gray-900">{review.userName}</p>
                      <p className="text-sm text-gray-500">
                        {review.isVerifiedPurchase ? "Compra verificada" : "Cliente"}
                      </p>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* CTA to leave review */}
          {!isLoadingReviews && reviews.length > 0 && (
            <div className="text-center mt-12">
              <Button
                onClick={handleReviewClick}
                size="lg"
                className="bg-white text-[#FF6B35] hover:bg-white/90 text-lg px-8 py-6 h-auto font-bold shadow-2xl"
              >
                ⭐ Comparte tu Experiencia
              </Button>
            </div>
          )}
        </div>
      </div>

      {/* PWA Install Banner - Lazy loaded */}
      <Suspense fallback={null}>
        <InstallPWA />
      </Suspense>

      {/* Notification Permission Prompt - Lazy loaded */}
      <Suspense fallback={null}>
        <NotificationPermissionPrompt />
      </Suspense>

      {/* Review Dialog - Lazy loaded */}
      <Suspense fallback={null}>
        <ReviewDialog
          open={reviewDialogOpen}
          onOpenChange={setReviewDialogOpen}
          onSuccess={loadReviews}
        />
      </Suspense>
    </div>
  );
}