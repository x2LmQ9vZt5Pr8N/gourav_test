
"use client";

import Link from 'next/link';
import Image from 'next/image';
import { Menu, Download, ShoppingCart, User } from 'lucide-react';
import { useCart } from '@/context/CartContext';
import { Button } from '@/components/ui/button';
import { Sheet, SheetContent, SheetTrigger, SheetTitle } from '@/components/ui/sheet';
import { useState, useEffect, useRef } from 'react';
import { usePwaInstall } from '@/hooks/usePwaInstall';
import { usePathname } from 'next/navigation';

const navItems = [
  { href: '/rent', label: 'Home' },
  { href: '/plans', label: 'Rental Plans' },
  { href: '/about', label: 'About Us' },
  { href: '/contact', label: 'Contact Us' },
];

const getFilenameFromUrl = (url: string): string => {
  const parts = url.split('/');
  return parts[parts.length -1];
}

export default function Header() {
  const { cartCount } = useCart();
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [isHeaderVisible, setIsHeaderVisible] = useState(true);
  const [promo, setPromo] = useState<any>(null);
  const lastScrollY = useRef(0);
  const { canInstall, installPwa } = usePwaInstall();
  const pathname = usePathname();
  const logoPath = "/logo.png";
  const logoFilename = getFilenameFromUrl(logoPath);
  const [user, setUser] = useState<any>(null);

  useEffect(() => {
    const storedUser = localStorage.getItem('droppurity_user');
    if (storedUser) {
      try {
        setUser(JSON.parse(storedUser));
      } catch (e) {
        console.error('Failed to parse user session in Header:', e);
      }
    }
  }, []);

  const handleLogout = () => {
    localStorage.removeItem('droppurity_user');
    setUser(null);
    window.location.reload();
  };

  // Show prominent Buy Purifier CTA on rent/city pages (not /buy, /plans, /about, /contact)
  const isRentOrCityPage = pathname === '/rent' || pathname === '/' || (pathname !== '/buy' && pathname !== '/plans' && pathname !== '/about' && pathname !== '/contact' && pathname !== '/faq' && pathname !== '/blog' && pathname !== '/careers' && pathname !== '/privacy' && pathname !== '/terms' && pathname.length > 1);

  useEffect(() => {
    const fetchPromo = async () => {
      try {
        const res = await fetch('/api/buy/catalog');
        if (res.ok) {
          const data = await res.json();
          if (data && data.promoBanner && data.promoBanner.enabled) {
            setPromo(data.promoBanner);
          }
        }
      } catch (err) {
        console.error('Error fetching promo settings in Header:', err);
      }
    };
    fetchPromo();
  }, []);

  useEffect(() => {
    let ignoreScrollUntil = 0;

    const handleScroll = () => {
      if (Date.now() < ignoreScrollUntil) return;

      const currentScrollY = window.scrollY;
      if (currentScrollY > lastScrollY.current && currentScrollY > 56) { // 56px is header height
        setIsHeaderVisible(false);
      } else {
        setIsHeaderVisible(true);
      }
      lastScrollY.current = currentScrollY;
    };

    const handleHideHeader = () => {
      setIsHeaderVisible(false);
      ignoreScrollUntil = Date.now() + 1500; // Ignore scroll events for 1.5s during smooth scroll
    };

    window.addEventListener('scroll', handleScroll, { passive: true });
    window.addEventListener('hide-header', handleHideHeader);

    return () => {
      window.removeEventListener('scroll', handleScroll);
      window.removeEventListener('hide-header', handleHideHeader);
    };
  }, []);

  return (
    <header
      className={`bg-card shadow-sm sticky top-0 z-50 transition-transform duration-300 ease-in-out ${
        isHeaderVisible ? 'transform-none' : '-translate-y-full'
      }`}
    >
      <div className="container mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-14">
          <Link href="/rent" className="flex items-center animate-logo-float logo-hover-effect">
            <Image src={logoPath} alt={logoFilename} width={72} height={28} className="object-contain" priority />
          </Link>

          {/* Desktop Navigation */}
          <nav className="hidden md:flex items-center gap-1">
            {navItems.map((item) => (
                <Button key={item.label} variant="ghost" asChild className="text-sm px-3 py-1.5 h-auto">
                  <Link href={item.href} className="text-foreground">
                    {item.label}
                  </Link>
                </Button>
            ))}

            {user ? (
              <div className="flex items-center gap-3 ml-2 text-sm select-none">
                <Link href="/profile" className="text-foreground hover:text-blue-500 font-semibold max-w-[120px] truncate flex items-center gap-1.5 transition-colors">
                  <User className="h-4 w-4 text-blue-500" />
                  Hi, {user.fullName.split(' ')[0]}
                </Link>
                <Button variant="ghost" onClick={handleLogout} className="text-red-500 hover:text-red-650 px-3 py-1.5 h-auto text-sm font-bold uppercase">
                  Log Out
                </Button>
              </div>
            ) : (
              <Button variant="ghost" asChild className="text-sm px-3 py-1.5 h-auto ml-2">
                <Link href="/login" className="text-foreground font-bold">
                  Log In
                </Link>
              </Button>
            )}

            {/* Desktop Shopping Cart Icon */}
            <Link href="/cart" className="relative p-2 ml-2 hover:text-blue-500 transition-colors text-foreground flex items-center">
              <ShoppingCart className="h-5 w-5" />
              {cartCount > 0 && (
                <span className="absolute -top-0.5 -right-0.5 bg-blue-600 text-white text-[9px] font-black rounded-full h-4 w-4 flex items-center justify-center animate-pulse">
                  {cartCount}
                </span>
              )}
            </Link>

            {/* Prominent Glassmorphism Buy Purifier CTA for rent/city pages */}
            {isRentOrCityPage && (
              <Link href="/buy" className="ml-3 relative group flex flex-col items-center no-underline overflow-visible hover:scale-[1.02] transition-transform duration-300">
                {/* Offer headline */}
                <span className="absolute -top-2 left-1/2 bg-gradient-to-r from-red-600 via-red-500 to-red-600 text-white text-[11.5px] font-black uppercase px-3.5 py-[3px] rounded-full leading-none whitespace-nowrap z-20 tracking-wide animate-badge-live">
                  {promo?.badge || "50% OFF"}
                </span>
                {/* Glassy button */}
                <span className="relative flex items-center gap-1.5 px-4 py-1.5 rounded-lg text-sm font-semibold text-white bg-white/10 backdrop-blur-xl border shadow-[inset_0_1px_0_rgba(255,255,255,0.05)] hover:shadow-[0_4px_32px_rgba(59,130,246,0.25),inset_0_1px_0_rgba(255,255,255,0.1)] hover:bg-white/15 transition-all duration-300 cursor-pointer overflow-hidden animate-btn-live-glow"
                  style={{ background: 'linear-gradient(135deg, #1f1f1f 0%, #121212 50%, #000000 100%)' }}>
                  {/* Shimmer sweep */}
                  <span className="absolute inset-0 bg-gradient-to-r from-transparent via-white/10 to-transparent -translate-x-full group-hover:translate-x-full transition-transform duration-700 ease-in-out pointer-events-none" />
                  <ShoppingCart className="h-3.5 w-3.5 relative z-10" />
                  <span className="relative z-10">Buy Purifier</span>
                </span>
              </Link>
            )}
            {canInstall && (
              <Button onClick={installPwa} size="sm" className="ml-2">
                <Download className="mr-2 h-4 w-4" />
                Install App
              </Button>
            )}
          </nav>

          {/* Mobile Navigation Trigger */}
          <div className="md:hidden flex items-center">
            {/* Mobile Glassmorphism Buy Purifier CTA */}
            {isRentOrCityPage && (
              <Link href="/buy" className="mr-1.5 relative group flex flex-col items-center no-underline overflow-visible active:scale-95 transition-transform duration-200">
                {/* Offer headline */}
                <span className="absolute -top-1.5 left-1/2 bg-gradient-to-r from-red-600 via-red-500 to-red-600 text-white text-[8.5px] font-black uppercase px-2.5 py-[2px] rounded-full leading-none whitespace-nowrap z-20 tracking-wide animate-badge-live">
                  {promo?.badge || "50% OFF"}
                </span>
                {/* Glassy button */}
                <span className="relative flex items-center gap-1.5 px-3 py-1 rounded-md text-[11px] font-semibold text-white backdrop-blur-xl border shadow-[inset_0_1px_0_rgba(255,255,255,0.05)] cursor-pointer overflow-hidden animate-btn-live-glow"
                  style={{ background: 'linear-gradient(135deg, #1f1f1f 0%, #121212 50%, #000000 100%)' }}>
                  <span className="absolute inset-0 bg-gradient-to-r from-transparent via-white/10 to-transparent -translate-x-full group-hover:translate-x-full transition-transform duration-700 ease-in-out pointer-events-none" />
                  <ShoppingCart className="h-3 w-3 relative z-10" />
                  <span className="relative z-10">Buy Purifier</span>
                </span>
              </Link>
            )}
            {canInstall && (
              <Button onClick={installPwa} variant="ghost" size="icon" className="mr-1">
                <Download className="h-5 w-5" />
                 <span className="sr-only">Install App</span>
              </Button>
            )}

            {/* Mobile Shopping Cart Icon */}
            <Link href="/cart" className="relative p-2 mr-1 hover:text-blue-500 transition-colors text-foreground flex items-center" onClick={() => setIsMobileMenuOpen(false)}>
              <ShoppingCart className="h-5 w-5" />
              {cartCount > 0 && (
                <span className="absolute -top-0.5 -right-0.5 bg-blue-600 text-white text-[9px] font-black rounded-full h-4 w-4 flex items-center justify-center animate-pulse">
                  {cartCount}
                </span>
              )}
            </Link>

            <Sheet open={isMobileMenuOpen} onOpenChange={setIsMobileMenuOpen}>
              <SheetTrigger asChild>
                <Button variant="ghost" size="icon">
                  <Menu className="h-6 w-6" />
                  <span className="sr-only">Open menu</span>
                </Button>
              </SheetTrigger>
              <SheetContent side="right" className="w-full max-w-xs bg-card p-0">
                <div className="flex flex-col h-full">
                  <div className="flex items-center p-4 border-b">
                    <SheetTitle asChild>
                      <Link href="/rent" className="flex items-center animate-logo-float logo-hover-effect" onClick={() => setIsMobileMenuOpen(false)}>
                         <Image src={logoPath} alt={logoFilename} width={72} height={28} className="object-contain" />
                      </Link>
                    </SheetTitle>
                  </div>
                  <nav className="flex flex-col gap-1 p-4 flex-grow overflow-y-auto">
                    {navItems.map((item) => (
                        <Button
                          key={item.label}
                          variant="ghost"
                          className="justify-start text-base py-2.5"
                          asChild
                          onClick={() => setIsMobileMenuOpen(false)}
                        >
                          <Link href={item.href} className="w-full">
                            {item.label}
                          </Link>
                        </Button>
                    ))}

                    {user ? (
                      <div className="flex flex-col gap-2 p-4 border-t border-border mt-auto">
                        <Button
                          variant="outline"
                          asChild
                          onClick={() => setIsMobileMenuOpen(false)}
                          className="w-full text-xs font-bold uppercase tracking-wider border-blue-500/20 text-blue-500 hover:bg-blue-50"
                        >
                          <Link href="/profile">My Profile</Link>
                        </Button>
                        <span className="text-foreground font-bold text-md select-none text-center py-1">
                          Hi, {user.fullName}!
                        </span>
                        <Button
                          variant="destructive"
                          onClick={() => {
                            setIsMobileMenuOpen(false);
                            handleLogout();
                          }}
                          className="w-full text-xs font-bold uppercase tracking-wider"
                        >
                          Log Out
                        </Button>
                      </div>
                    ) : (
                      <Button
                        variant="default"
                        className="w-full font-bold uppercase tracking-wider mt-auto"
                        asChild
                        onClick={() => setIsMobileMenuOpen(false)}
                      >
                        <Link href="/login">
                          Log In
                        </Link>
                      </Button>
                    )}
                  </nav>
                </div>
              </SheetContent>
            </Sheet>
          </div>
        </div>
      </div>
    </header>
  );
}
