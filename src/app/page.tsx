"use client";

import { motion, AnimatePresence } from 'motion/react';
import Link from 'next/link';
import { useToast } from '@/hooks/use-toast';
import { 
  Droplets, 
  Smartphone, 
  ShieldCheck, 
  Leaf, 
  Zap, 
  Wrench, 
  RotateCcw, 
  CheckCircle2, 
  ArrowRight, 
  Menu, 
  X, 
  Instagram, 
  Twitter, 
  Linkedin, 
  Phone, 
  Mail,
  Waves,
  Sparkles,
  Star,
  Check,
  Atom,
  TrendingDown,
  CreditCard,
  Lock,
  Shield,
  MapPin,
  User,
  Loader2,
  Wallet
} from 'lucide-react';
import { useState, useEffect, useMemo } from 'react';

// --- Constants for Dynamic Color Systems ---
const colorThemes = {
  blue: {
    accent: 'from-[#3b82f6] to-blue-700',
    text: 'text-blue-400',
    glow: 'shadow-[0_0_30px_rgba(59,130,246,0.3)]',
    border: 'border-blue-500/30',
    bg: 'bg-blue-500/10',
    pulse: 'bg-blue-500',
    accentRaw: '#3b82f6'
  },
  copper: {
    accent: 'from-[#f97316] to-[#c2410c]',
    text: 'text-orange-400',
    glow: 'shadow-[0_0_30px_rgba(249,115,22,0.3)]',
    border: 'border-orange-500/30',
    bg: 'bg-orange-500/10',
    pulse: 'bg-orange-500',
    accentRaw: '#f97316'
  },
  teal: {
    accent: 'from-[#14b8a6] to-[#0f766e]',
    text: 'text-teal-400',
    glow: 'shadow-[0_0_30px_rgba(20,184,166,0.3)]',
    border: 'border-teal-500/30',
    bg: 'bg-teal-500/10',
    pulse: 'bg-teal-500',
    accentRaw: '#14b8a6'
  }
};

// --- Components ---

const TopBanner = ({ promo }: { promo?: any }) => {
  const badgeText = promo?.badge || "50% OFF";
  const items = [
    { icon: ShieldCheck, text: "2 Year No-Questions-Asked Warranty" },
    { icon: Zap, text: "Same Day Service Guarantee" },
    { icon: Droplets, text: "Active Copper + Alkaline Tech" },
    { icon: CheckCircle2, text: `${badgeText} — Limited Time` },
    { icon: RotateCcw, text: "Exchange Up to ₹5000 Off" },
  ];

  return (
    <div className="w-full h-9 bg-gradient-to-r from-[#1d4ed8] via-[#3b82f6] to-[#1d4ed8] text-white fixed top-0 left-0 right-0 z-[60] overflow-hidden flex items-center border-b border-blue-400/20 select-none shadow-[0_2px_20px_rgba(59,130,246,0.2)]">
      <motion.div 
        animate={{ x: ["-33.33%", "0%"] }}
        transition={{ duration: 25, repeat: Infinity, ease: "linear" }}
        className="flex whitespace-nowrap gap-12 items-center will-change-transform"
      >
        {[...items, ...items, ...items, ...items].map((item, index) => (
          <div key={index} className="flex items-center gap-2 text-[9px] md:text-[11px] font-bold uppercase tracking-[0.15em]">
            <item.icon className="w-3.5 h-3.5 text-blue-200" />
            <span>{item.text}</span>
          </div>
        ))}
      </motion.div>
    </div>
  );
};

const HamburgerIcon = ({ isOpen }: { isOpen: boolean }) => {
  return (
    <div className="w-6 h-5 flex flex-col justify-between items-center relative cursor-pointer">
      <motion.span
        animate={isOpen ? { rotate: 45, y: 8.5 } : { rotate: 0, y: 0 }}
        transition={{ duration: 0.3, ease: "easeInOut" }}
        className="w-6 h-[2.5px] bg-current rounded-full block origin-center"
      />
      <motion.span
        animate={isOpen ? { opacity: 0, scale: 0.8 } : { opacity: 1, scale: 1 }}
        transition={{ duration: 0.2 }}
        className="w-6 h-[2.5px] bg-current rounded-full block"
      />
      <motion.span
        animate={isOpen ? { rotate: -45, y: -8.5 } : { rotate: 0, y: 0 }}
        transition={{ duration: 0.3, ease: "easeInOut" }}
        className="w-6 h-[2.5px] bg-current rounded-full block origin-center"
      />
    </div>
  );
};

const Navbar = () => {
  const { toast } = useToast();
  const [isScrolled, setIsScrolled] = useState(false);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [isVisible, setIsVisible] = useState(true);
  const [lastScrollY, setLastScrollY] = useState(0);
  const [activeSection, setActiveSection] = useState('home');
  const [user, setUser] = useState<any>(null);

  useEffect(() => {
    const storedUser = localStorage.getItem('droppurity_user');
    if (storedUser) {
      try {
        setUser(JSON.parse(storedUser));
      } catch (e) {
        console.error('Failed to parse active session:', e);
      }
    }
  }, []);

  const handleLogout = () => {
    localStorage.removeItem('droppurity_user');
    setUser(null);
    toast({
      title: "Logged Out",
      description: "You have been logged out of your session.",
    });
  };

  useEffect(() => {
    const handleScroll = () => {
      const currentScrollY = window.scrollY;

      // Scrolled style (bg blur & border)
      setIsScrolled(currentScrollY > 20);

      // Auto-hide navbar logic (only if mobile menu is closed)
      if (!isMobileMenuOpen) {
        if (currentScrollY > lastScrollY && currentScrollY > 80) {
          setIsVisible(false); // Scrolling down - hide
        } else {
          setIsVisible(true); // Scrolling up - show
        }
      }

      setLastScrollY(currentScrollY);
    };

    const handleScrollspy = () => {
      const scrollPosition = window.scrollY + 120; // offset for navbar height
      
      if (window.scrollY < 100) {
        setActiveSection('home');
        return;
      }

      const sections = ['features', 'simulator', 'pricing', 'reviews'];
      for (const section of sections) {
        const el = document.getElementById(section);
        if (el) {
          const top = el.offsetTop;
          const height = el.offsetHeight;
          if (scrollPosition >= top && scrollPosition < top + height) {
            setActiveSection(section);
            break;
          }
        }
      }
    };

    window.addEventListener('scroll', handleScroll, { passive: true });
    window.addEventListener('scroll', handleScrollspy, { passive: true });
    return () => {
      window.removeEventListener('scroll', handleScroll);
      window.removeEventListener('scroll', handleScrollspy);
    };
  }, [lastScrollY, isMobileMenuOpen]);

  const handleScrollTo = (e: React.MouseEvent<HTMLAnchorElement>, id: string) => {
    e.preventDefault();
    setIsMobileMenuOpen(false);
    const element = document.getElementById(id);
    if (element) {
      const yOffset = -80; // height of navbar
      const y = element.getBoundingClientRect().top + window.pageYOffset + yOffset;
      window.scrollTo({ top: y, behavior: 'smooth' });
    }
  };

  return (
    <>
      <nav 
        className={`fixed top-0 left-0 right-0 z-50 transition-all duration-500 ${
          isScrolled 
            ? 'nav-blur py-3.5 shadow-[0_4px_30px_rgba(0,0,0,0.03)] dark:shadow-[0_4px_30px_rgba(0,0,0,0.2)] border-b border-slate-200/50 dark:border-white/5 bg-white/70 dark:bg-black/70' 
            : 'bg-transparent py-6'
        } ${isVisible ? 'translate-y-0' : '-translate-y-full'}`}
      >
        <div className="max-w-7xl mx-auto px-6 flex justify-between items-center">
          <motion.div 
            initial={{ opacity: 0, x: -20 }}
            animate={{ opacity: 1, x: 0 }}
            className="flex items-center z-50"
          >
            <img 
              src="/logo.png" 
              alt="Droppurity Logo" 
              className="h-10 md:h-12 w-auto object-contain cursor-pointer" 
              onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
            />
          </motion.div>

          {/* Desktop Nav */}
          <div className="hidden md:flex items-center gap-8 text-sm font-medium">
            {['Features', 'Simulator', 'Pricing', 'Reviews'].map((item) => {
              const sectionId = item.toLowerCase().replace(' ', '-');
              const isActive = activeSection === sectionId;
              return (
                <a 
                  key={item} 
                  href={`#${sectionId}`} 
                  onClick={(e) => handleScrollTo(e, sectionId)}
                  className={`relative transition-colors duration-300 cursor-pointer tracking-wider pb-1 ${
                    isActive 
                      ? 'text-[#3b82f6] font-semibold' 
                      : 'text-foreground/75 dark:text-white/70 hover:text-[#3b82f6]'
                  }`}
                >
                  {item}
                  {isActive && (
                    <motion.span 
                      layoutId="activeNavIndicator"
                      className="absolute bottom-0 left-0 right-0 h-[2.5px] bg-[#3b82f6] rounded-full"
                      transition={{ type: "spring", stiffness: 380, damping: 30 }}
                    />
                  )}
                </a>
              );
            })}
            
            {user ? (
              <div className="flex items-center gap-4 text-xs select-none">
                <span className="text-foreground/75 dark:text-white/70 font-semibold max-w-[100px] truncate">
                  Hi, {user.fullName.split(' ')[0]}
                </span>
                <button
                  onClick={handleLogout}
                  className="text-red-500 hover:text-red-650 font-bold uppercase transition-colors"
                >
                  Log Out
                </button>
              </div>
            ) : (
              <Link 
                href="/login"
                className="text-foreground/75 dark:text-white/70 hover:text-[#3b82f6] transition-colors cursor-pointer tracking-wider text-xs uppercase font-bold"
              >
                Log In
              </Link>
            )}

            <motion.div
              whileHover={{ scale: 1.05 }}
              whileTap={{ scale: 0.95 }}
              className="inline-block"
            >
              <Link 
                href="/buy"
                className="px-6 py-2.5 bg-primary text-white rounded-full font-bold text-xs tracking-wider glow-blue transition-all animate-btn-live-glow block text-center select-none"
              >
                ORDER NOW
              </Link>
            </motion.div>
          </div>

          {/* Mobile Toggle */}
          <button 
            className="md:hidden text-foreground dark:text-white p-2.5 hover:bg-slate-100 dark:hover:bg-white/5 rounded-full transition-colors relative z-50 focus:outline-none focus:ring-2 focus:ring-blue-500/50" 
            onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
            aria-label="Toggle Navigation Menu"
          >
            <HamburgerIcon isOpen={isMobileMenuOpen} />
          </button>
        </div>
      </nav>

      {/* Mobile Full Screen Menu Overlay */}
      <AnimatePresence>
        {isMobileMenuOpen && (
          <motion.div 
            initial={{ opacity: 0, x: '100%' }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: '100%' }}
            transition={{ type: "spring", bounce: 0, duration: 0.4 }}
            className="md:hidden fixed inset-0 z-40 bg-background/95 dark:bg-black/95 backdrop-blur-3xl p-8 pt-36 flex flex-col gap-6 text-center text-foreground dark:text-white border-l border-border/80 dark:border-white/5"
          >
            <div className="absolute top-1/4 left-1/4 w-64 h-64 bg-blue-500/10 blur-[100px] rounded-full pointer-events-none" />
            {['Features', 'Simulator', 'Pricing', 'Reviews'].map((item, index) => {
              const sectionId = item.toLowerCase().replace(' ', '-');
              const isActive = activeSection === sectionId;
              return (
                <motion.a 
                  initial={{ opacity: 0, x: 30 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: index * 0.05 + 0.1 }}
                  key={item} 
                  href={`#${sectionId}`} 
                  onClick={(e) => handleScrollTo(e, sectionId)}
                  className={`text-2xl font-extrabold py-3 border-b border-border dark:border-white/5 tracking-widest transition-colors ${
                    isActive ? 'text-[#3b82f6]' : 'text-foreground/85 dark:text-white/80 hover:text-[#3b82f6]'
                  }`}
                >
                  {item}
                </motion.a>
              );
            })}

            {user ? (
              <div className="flex flex-col items-center gap-3 py-2 select-none border-b border-border dark:border-white/5 pb-5">
                <span className="text-foreground dark:text-white font-bold text-lg">
                  Hi, {user.fullName}!
                </span>
                <button
                  onClick={handleLogout}
                  className="text-red-500 hover:text-red-650 font-bold uppercase text-xs tracking-widest transition-colors pt-1"
                >
                  Log Out
                </button>
              </div>
            ) : (
              <Link 
                href="/login"
                onClick={() => setIsMobileMenuOpen(false)}
                className="text-2xl font-extrabold py-3 border-b border-border dark:border-white/5 tracking-widest text-foreground/85 dark:text-white/80 hover:text-[#3b82f6] transition-colors"
              >
                LOG IN
              </Link>
            )}

            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.3 }}
              whileTap={{ scale: 0.98 }}
              className="mt-8 w-full"
            >
              <Link 
                href="/buy"
                onClick={() => setIsMobileMenuOpen(false)}
                className="bg-gradient-to-r from-blue-500 to-blue-700 text-white py-4 rounded-full font-bold text-lg glow-blue select-none tracking-widest block text-center w-full"
              >
                ORDER NOW
              </Link>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
};

const Hero = ({ gallery, promo }: { gallery?: any[]; promo?: any }) => {
  const [mounted, setMounted] = useState(false);
  const defaultGallery = [
    { src: '/product.png', label: 'i8 RO+ Smart' },
    { src: '/1.png', label: 'i8 Copper' },
    { src: '/9.png', label: 'i8 Alkaline' },
    { src: '/2.png', label: 'Side View' },
  ];
  const activeGallery = gallery && gallery.length > 0 ? gallery : defaultGallery;
  const [activeIdx, setActiveIdx] = useState(0);

  const defaultPromo = {
    enabled: true,
    badge: "Special Offer",
    text: "50% OFF | No Cost EMI available on all credit cards | Free Installation",
    items: ["🔥 50% OFF", "💳 NO COST EMI", "🚚 FREE INSTALLATION"]
  };
  const activePromo = promo && typeof promo === 'object' ? promo : defaultPromo;

  useEffect(() => {
    setMounted(true);
  }, []);

  return (
    <section className="relative min-h-screen pt-36 pb-16 px-6 overflow-hidden flex flex-col items-center justify-center">
      {/* Background Glows */}
      <div className="absolute top-1/4 -left-20 w-80 h-80 md:w-96 md:h-96 bg-[#3b82f6]/20 blur-[120px] rounded-full pointer-events-none" />
      <div className="absolute bottom-1/4 -right-20 w-80 h-80 md:w-96 md:h-96 bg-blue-400/10 blur-[120px] rounded-full pointer-events-none" />
      
      {/* Floating Particles */}
      {mounted && [...Array(6)].map((_, i) => (
        <motion.div
          key={i}
          className="absolute bg-blue-500/10 rounded-full pointer-events-none"
          initial={{ 
            x: Math.random() * 800 - 400, 
            y: Math.random() * 800 - 400,
            width: Math.random() * 6 + 3,
            height: Math.random() * 6 + 3
          }}
          animate={{ 
            y: [0, -100, 0],
            x: [0, Math.random() * 30 - 15, 0],
            opacity: [0.15, 0.4, 0.15]
          }}
          transition={{
            duration: Math.random() * 8 + 6,
            repeat: Infinity,
            ease: "easeInOut"
          }}
          style={{
            left: `${Math.random() * 100}%`,
            top: `${Math.random() * 100}%`,
            willChange: "transform"
          }}
        />
      ))}

      {/* Dynamic DB-Controlled Promo Showcase Box */}
      {activePromo && activePromo.enabled && (
        <div className="w-full max-w-7xl mx-auto mb-10 px-4">
          <motion.div 
            initial={{ opacity: 0, y: -15, scale: 0.99 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={{ duration: 0.6, delay: 0.1 }}
            className="w-full px-6 py-3 rounded-full bg-blue-500/[0.04] dark:bg-white/[0.02] border border-blue-500/15 dark:border-white/10 backdrop-blur-xl shadow-[0_8px_30px_rgba(59,130,246,0.05)] relative overflow-hidden group select-none"
          >
            {/* Ambient overlay light */}
            <div className="absolute inset-0 bg-gradient-to-r from-blue-500/5 via-transparent to-blue-500/5 opacity-0 group-hover:opacity-100 transition-opacity duration-700 pointer-events-none" />
            
            <div className="flex flex-col md:flex-row items-center justify-between gap-4 relative z-10 w-full">
              <div className="flex items-center gap-3 text-center md:text-left">
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-blue-600 text-white text-[9px] font-extrabold uppercase tracking-wider shadow-md shadow-blue-500/20 shrink-0">
                  <Sparkles className="w-2.5 h-2.5 text-blue-200" />
                  {activePromo.badge || "Special Offer"}
                </span>
                <p className="text-[11px] sm:text-xs font-semibold tracking-wide text-blue-800 dark:text-blue-200">
                  {activePromo.text || "Exclusive deals active today!"}
                </p>
              </div>
              
              {/* Dynamic Items Badge Array - Sticks to the right */}
              <div className="flex flex-wrap justify-center md:justify-end gap-1.5 shrink-0 md:ml-auto">
                {(activePromo.items || []).map((item: string, idx: number) => (
                  <span 
                    key={idx}
                    className="px-3 py-1 rounded-full bg-white/90 dark:bg-white/5 border border-slate-200/60 dark:border-white/10 text-slate-700 dark:text-white/90 text-[9px] font-bold uppercase tracking-wider hover:border-blue-500/30 transition-all duration-300 shadow-sm"
                  >
                    {item}
                  </span>
                ))}
              </div>
            </div>
          </motion.div>
        </div>
      )}

      <div className="max-w-7xl mx-auto grid lg:grid-cols-2 gap-12 items-center relative z-10 w-full">
        <motion.div
          initial={{ opacity: 0, y: 30 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.8 }}
          className="text-center lg:text-left flex flex-col items-center lg:items-start"
        >
          <motion.div
            initial={{ scale: 0.9, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            className="flex flex-wrap items-center justify-center lg:justify-start gap-2 mb-6"
          >
            <span className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full bg-gradient-to-r from-red-500/10 to-amber-500/10 border border-red-500/20 text-red-600 dark:text-red-400 text-[10px] md:text-xs font-bold tracking-widest uppercase animate-pulse">
              <Sparkles className="w-3 h-3" />
              {activePromo?.badge || "50% OFF"} — Limited Offer
            </span>
            <span className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full bg-blue-500/10 border border-blue-500/20 text-primary text-[10px] md:text-xs font-bold tracking-widest uppercase">
              <ShieldCheck className="w-3 h-3" />
              2 Year Warranty
            </span>
          </motion.div>
          <h1 className="text-4xl sm:text-5xl md:text-7xl font-bold leading-[1.1] mb-4 text-gradient text-center lg:text-left tracking-tight">
            Smart Water Purifiers <br /> for Modern Homes
          </h1>
          <div className="flex flex-wrap items-center justify-center lg:justify-start gap-2 mb-6">
            <span className="text-2xl md:text-3xl font-black text-foreground">₹6,999</span>
            <span className="text-sm md:text-base text-muted-foreground/60 line-through">₹15,999</span>
            <span className="px-2 py-0.5 rounded bg-emerald-500/10 border border-emerald-500/20 text-emerald-700 dark:text-emerald-400 text-[10px] font-bold uppercase tracking-wider">Save ₹9,000</span>
          </div>
          <p className="text-sm md:text-lg text-muted-foreground mb-8 max-w-xl mx-auto lg:mx-0 leading-relaxed font-light text-center lg:text-left">
            App-controlled RO purifiers with 2-year no-questions warranty, same-day service guarantee, and 7-stage filtration.
          </p>
          
          <div className="flex flex-col sm:flex-row items-center gap-4 w-full sm:w-auto">
            <motion.div
              whileHover={{ scale: 1.05 }}
              whileTap={{ scale: 0.95 }}
              className="w-full sm:w-auto"
            >
              <Link 
                href="/buy"
                className="w-full px-8 py-3.5 bg-primary text-white rounded-full font-bold glow-blue text-md flex items-center justify-center gap-2 group tracking-wide select-none text-center"
              >
                Order Online
                <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
              </Link>
            </motion.div>
            <motion.a 
              href="#simulator"
              whileHover={{ scale: 1.05, backgroundColor: 'rgba(0,0,0,0.03)' }}
              whileTap={{ scale: 0.95 }}
              className="w-full sm:w-auto px-8 py-3.5 border border-slate-300 dark:border-white/20 rounded-full font-bold text-md text-slate-700 dark:text-white/90 flex items-center justify-center select-none"
            >
              Interactive Demo
            </motion.a>
          </div>
          
          <div className="mt-10 flex items-center justify-center lg:justify-start gap-8 opacity-75 border-t border-slate-200/80 dark:border-white/5 pt-6 w-full max-w-md text-slate-700 dark:text-slate-400">
            <div className="flex flex-col items-center lg:items-start">
              <span className="text-xl md:text-2xl font-bold text-foreground">10k+</span>
              <span className="text-[9px] uppercase tracking-widest mt-0.5 opacity-60">Active Users</span>
            </div>
            <div className="flex flex-col items-center lg:items-start">
              <span className="text-xl md:text-2xl font-bold text-foreground">4.9/5</span>
              <span className="text-[9px] uppercase tracking-widest mt-0.5 opacity-60">Google Rating</span>
            </div>
            <div className="flex flex-col items-center lg:items-start">
              <span className="text-xl md:text-2xl font-bold text-foreground">50+</span>
              <span className="text-[9px] uppercase tracking-widest mt-0.5 opacity-60">Cities Covered</span>
            </div>
          </div>
        </motion.div>

        {/* 3D Floating Product Image and Gallery */}
        <div className="flex flex-col items-center w-full">
          <motion.div
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 1, delay: 0.15 }}
            className="relative max-w-xs sm:max-w-md mx-auto lg:max-w-[460px] lg:ml-auto w-full px-4"
          >
            <div className="absolute -inset-8 bg-[#3b82f6]/10 blur-[80px] rounded-full animate-pulse pointer-events-none" />
            
            <motion.div 
              animate={{ y: [0, -10, 0] }}
              transition={{ duration: 6, repeat: Infinity, ease: "easeInOut" }}
              className="relative z-10 glass-card p-4 shadow-[0_20px_50px_rgba(0,0,0,0.06)] dark:shadow-[0_30px_60px_rgba(0,0,0,0.4)] aspect-[773/915] flex items-center justify-center group overflow-hidden border-slate-200/60 dark:border-white/10"
            >
              <AnimatePresence mode="wait">
                <motion.img 
                  key={activeIdx}
                  src={activeGallery[activeIdx]?.src || activeGallery[0]?.src || ''} 
                  alt={activeGallery[activeIdx]?.label || ''} 
                  initial={{ opacity: 0, scale: 0.95 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 1.05 }}
                  transition={{ duration: 0.4 }}
                  className="w-full h-full object-contain rounded-xl" 
                />
              </AnimatePresence>

              {/* Live Indicator Overlay */}
              <motion.div 
                animate={{ y: [0, -4, 0] }}
                transition={{ repeat: Infinity, duration: 4, ease: "easeInOut" }}
                className="absolute top-6 right-6 p-2.5 glass-card shadow-lg z-20 border-blue-500/20 text-slate-800 dark:text-white select-none"
              >
                <div className="flex items-center gap-2">
                  <div className="w-2 h-2 bg-emerald-500 rounded-full animate-pulse" />
                  <span className="text-[10px] font-bold uppercase tracking-wider">SYSTEM: ACTIVE</span>
                </div>
              </motion.div>
              
              <div className="absolute inset-0 bg-gradient-to-t from-black/5 via-transparent to-transparent dark:from-black/50 pointer-events-none rounded-xl" />
            </motion.div>
          </motion.div>

          {/* Interactive Thumbnail Selectors */}
          <div className="flex justify-center gap-3 mt-8 relative z-20">
            {activeGallery.map((img, idx) => {
              const isSelected = activeIdx === idx;
              return (
                <button
                  key={idx}
                  onClick={() => setActiveIdx(idx)}
                  className={`relative p-1.5 rounded-xl border transition-all duration-300 select-none overflow-hidden h-14 w-14 bg-white border shadow-sm active:scale-95 flex items-center justify-center ${
                    isSelected ? 'border-blue-500 shadow-[0_0_15px_rgba(59,130,246,0.2)] bg-slate-50' : 'border-slate-200 hover:border-slate-300 dark:border-white/10 dark:hover:border-white/20'
                  }`}
                  aria-label={`View ${img.label}`}
                >
                  <img src={img.src} alt={img.label} className="h-full object-contain filter drop-shadow-[0_2px_4px_rgba(0,0,0,0.15)]" />
                  {isSelected && (
                    <motion.div 
                      layoutId="activeThumbBorder" 
                      className="absolute inset-0 border border-blue-500 rounded-xl pointer-events-none" 
                    />
                  )}
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
};

const Features = () => {
  const features = [
    { title: '₹5000 Exchange Offer', desc: 'Upgrade your old purifier and save big.', icon: RotateCcw, color: 'from-blue-400 to-blue-600' },
    { title: 'Smart Mobile Control', desc: 'Manage everything from your smartphone.', icon: Smartphone, color: 'from-cyan-400 to-blue-500' },
    { title: 'One-Tap Self Cleaning', desc: 'Automatic membrane washing for long life.', icon: Zap, color: 'from-indigo-400 to-[#3b82f6]' },
    { title: 'Active Copper Tech + Cu', desc: 'Enriches water with essential minerals.', icon: Droplets, color: 'from-orange-400 to-orange-600' },
    { title: 'Real-Time Alerts', desc: 'Get notified for filter change or service.', icon: Smartphone, color: 'from-blue-500 to-indigo-600' },
    { title: 'Advanced RO + UV + UF', desc: 'Seven-stage filtration technology.', icon: ShieldCheck, color: 'from-blue-400 to-cyan-500' },
    { title: 'Water Saving Tech', desc: 'Up to 60% less water wastage.', icon: Leaf, color: 'from-green-400 to-emerald-500' },
    { title: 'Same Day Service', desc: 'Resolved in 24hrs or get a free replacement.', icon: Wrench, color: 'from-blue-400 to-indigo-400' },
  ];

  return (
    <section id="features" className="py-24 px-6 relative bg-slate-50/30 dark:bg-white/[0.01]">
      <div className="max-w-7xl mx-auto">
        <div className="text-center mb-16">
          <h2 className="text-3xl md:text-5xl font-bold mb-4 tracking-tight text-foreground">Cutting-Edge Features</h2>
          <p className="text-muted-foreground text-sm md:text-base max-w-xl mx-auto">Designed for ultimate health, premium convenience, and modern homes.</p>
        </div>

        {/* 2-column mobile responsive grid */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 md:gap-6">
          {features.map((feature, i) => (
            <motion.div
              key={i}
              initial={{ opacity: 0, y: 15 }}
              whileInView={{ opacity: 1, y: 0 }}
              transition={{ delay: i * 0.05 }}
              whileHover={{ y: -6 }}
              className="glass-card p-4 md:p-8 group relative overflow-hidden flex flex-col justify-between border-slate-200/50 dark:border-white/5"
            >
              <div className={`absolute top-0 right-0 w-24 h-24 bg-gradient-to-br ${feature.color} opacity-0 group-hover:opacity-10 transition-opacity rounded-full -mr-12 -mt-12 pointer-events-none`} />
              <div>
                <div className={`w-10 h-10 md:w-14 md:h-14 rounded-xl md:rounded-2xl bg-gradient-to-br ${feature.color} flex items-center justify-center mb-4 md:mb-6 shadow-lg group-hover:scale-105 transition-transform`}>
                  <feature.icon className="text-white w-5 h-5 md:w-7 md:h-7" />
                </div>
                <h3 className="text-sm md:text-xl font-bold mb-2 tracking-tight line-clamp-1 text-foreground">{feature.title}</h3>
                <p className="text-[11px] md:text-sm text-muted-foreground leading-relaxed line-clamp-2 md:line-clamp-none">{feature.desc}</p>
              </div>
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  );
};

// --- Simulated Live App Controls (Interactive Simulator) ---
const SmartAppSection = () => {
  const [activeTab, setActiveTab] = useState<'quality' | 'controls' | 'analytics'>('quality');
  const [waterState, setWaterState] = useState<'tap' | 'pure'>('pure');
  const [tds, setTds] = useState(12);
  const [ph, setPh] = useState(8.2);
  const [powerOn, setPowerOn] = useState(true);
  const [childLock, setChildLock] = useState(false);
  const [cleanProgress, setCleanProgress] = useState(0);
  const [filterHealth, setFilterHealth] = useState(92);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  // Simulated clean trigger interval
  useEffect(() => {
    if (cleanProgress > 0 && cleanProgress < 100) {
      const t = setTimeout(() => {
        setCleanProgress(p => p + 5);
      }, 70);
      return () => clearTimeout(t);
    } else if (cleanProgress >= 100) {
      setCleanProgress(0);
      setFilterHealth(98);
      showToast("Filter purged! Membrane health restored.");
    }
  }, [cleanProgress]);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => {
      setToastMessage(null);
    }, 3000);
  };

  // Animated Counter simulation
  useEffect(() => {
    if (!powerOn) return;
    let interval: any;
    if (waterState === 'pure') {
      interval = setInterval(() => {
        setTds(prev => {
          if (prev <= 12) {
            clearInterval(interval);
            return 12;
          }
          return Math.max(12, prev - Math.ceil((prev - 12) * 0.25));
        });
        setPh(prev => {
          if (prev >= 8.2) return 8.2;
          return Number((prev + 0.1).toFixed(1));
        });
      }, 40);
    } else {
      interval = setInterval(() => {
        setTds(prev => {
          if (prev >= 380) {
            clearInterval(interval);
            return 380;
          }
          return Math.min(380, prev + Math.ceil((380 - prev) * 0.25));
        });
        setPh(prev => {
          if (prev <= 6.2) return 6.2;
          return Number((prev - 0.1).toFixed(1));
        });
      }, 40);
    }
    return () => clearInterval(interval);
  }, [waterState, powerOn]);

  return (
    <section id="simulator" className="py-24 px-6 overflow-hidden relative">
       <div className="max-w-7xl mx-auto grid lg:grid-cols-2 gap-16 items-center">
         
         {/* Live Simulated Phone Mock (Responsive layout first/second) */}
         <motion.div
            initial={{ opacity: 0, x: -30 }}
            whileInView={{ opacity: 1, x: 0 }}
            className="relative order-2 lg:order-1"
         >
          {/* Outer Phone Shell */}
          <div className="w-[290px] sm:w-[320px] h-[580px] sm:h-[620px] bg-neutral-950 rounded-[44px] border-[8px] border-neutral-800 relative mx-auto shadow-[0_40px_80px_rgba(59,130,246,0.15)] overflow-hidden flex flex-col justify-between">
            {/* Dynamic island */}
            <div className="absolute top-0 left-1/2 -translate-x-1/2 w-28 h-5.5 bg-neutral-800 rounded-b-xl z-30" />
            
            {/* Notification Toast */}
            <AnimatePresence>
              {toastMessage && (
                <motion.div 
                  initial={{ opacity: 0, y: -40, x: '-50%' }}
                  animate={{ opacity: 1, y: 15, x: '-50%' }}
                  exit={{ opacity: 0, y: -40, x: '-50%' }}
                  className="absolute top-6 left-1/2 z-40 bg-blue-600 text-white font-bold text-[9px] px-4 py-2.5 rounded-full uppercase tracking-wider shadow-2xl whitespace-nowrap text-center"
                >
                  {toastMessage}
                </motion.div>
              )}
            </AnimatePresence>

            <div className="p-5 flex-1 flex flex-col justify-between relative z-10 pt-8 select-none bg-slate-50 text-slate-800">
              
              {/* Phone Header */}
              <div className="flex justify-between items-center pb-4 border-b border-slate-200/80">
                <div className="flex flex-col text-left">
                  <span className="text-[7px] font-bold text-slate-400 tracking-widest uppercase">SMART CONTROL</span>
                  <span className="text-[11px] font-extrabold text-slate-800">i8 Purewater Hub</span>
                </div>
                <span className="text-[8px] font-bold uppercase tracking-widest px-2.5 py-0.5 rounded-full bg-blue-50 border border-blue-100 text-blue-600">
                  {powerOn ? 'Connected' : 'Standby'}
                </span>
              </div>
              
              {/* SCREEN INTERACTION BODY */}
              <div className="flex-1 flex flex-col justify-between py-4 min-h-[380px]">
                
                {!powerOn ? (
                  /* Power Standby Screen */
                  <div className="flex-1 flex flex-col items-center justify-center text-center p-4">
                    <motion.button
                      onClick={() => setPowerOn(true)}
                      whileTap={{ scale: 0.9 }}
                      className="w-16 h-16 rounded-full bg-white border border-slate-200 flex items-center justify-center shadow-md hover:border-blue-500/40 hover:bg-blue-50 transition-colors cursor-pointer"
                      aria-label="Wake System"
                    >
                      <Zap className="w-8 h-8 text-blue-500 animate-pulse" />
                    </motion.button>
                    <span className="text-[10px] font-bold tracking-widest text-slate-400 uppercase mt-4 block">System Suspended</span>
                    <span className="text-[8px] text-slate-400/80 uppercase mt-1">Tap to Wake</span>
                  </div>
                ) : cleanProgress > 0 ? (
                  /* Self-Cleaning Screen */
                  <div className="flex-1 flex flex-col items-center justify-center text-center p-4 relative overflow-hidden bg-blue-50 border border-blue-100 rounded-2xl">
                    <div className="relative w-20 h-20 flex items-center justify-center mb-6">
                      <motion.div
                        animate={{ rotate: 360 }}
                        transition={{ duration: 1.5, repeat: Infinity, ease: "linear" }}
                        className="absolute inset-0 border-4 border-blue-500/10 border-t-blue-500 rounded-full"
                      />
                      <Droplets className="w-8 h-8 text-blue-500 animate-bounce" />
                    </div>
                    <span className="text-[10px] font-bold text-slate-800 tracking-widest uppercase mb-1">Self-Cleaning</span>
                    <span className="text-[8px] text-slate-500 mb-3 uppercase">Membrane Flush Mode</span>
                    <div className="w-full bg-slate-200 rounded-full h-1.5 max-w-[150px] overflow-hidden">
                      <motion.div 
                        className="bg-blue-50 h-full" 
                        style={{ width: `${cleanProgress}%` }}
                      />
                    </div>
                    <span className="text-[9px] font-bold font-mono mt-2 text-blue-600">{cleanProgress}%</span>
                  </div>
                ) : activeTab === 'quality' ? (
                  /* Screen 1: Quality (Live TDS and pH) */
                  <div className="flex-grow flex flex-col justify-between h-full">
                    {/* Live Quality indices */}
                    <motion.div 
                      layout
                      className={`p-4.5 rounded-2xl border transition-all duration-500 ${
                        waterState === 'pure' 
                          ? 'bg-blue-50 border-blue-100 shadow-sm text-slate-800' 
                          : 'bg-amber-50 border-amber-100 shadow-sm text-slate-800'
                      }`}
                    >
                      <div className="flex justify-between items-center mb-1">
                        <span className="text-[8px] font-bold text-slate-400 uppercase tracking-widest block">Live Quality Index</span>
                        {childLock && <ShieldCheck className="w-3.5 h-3.5 text-orange-550" />}
                      </div>
                      <div className="flex justify-between items-end">
                        <div>
                          <span className="text-4xl font-extralight tracking-tight font-mono text-slate-900">{tds}</span>
                          <span className="text-[9px] font-bold text-slate-400 ml-1">PPM (TDS)</span>
                        </div>
                        <span className={`text-[8px] font-bold px-2 py-0.5 rounded-full ${
                          waterState === 'pure' ? 'bg-blue-100 text-blue-700' : 'bg-amber-100 text-amber-700'
                        }`}>
                          {waterState === 'pure' ? 'PURE' : 'UNSAFE'}
                        </span>
                      </div>

                      <div className="mt-4 pt-3 border-t border-slate-200/60 flex justify-between text-[8px] text-slate-500">
                        <span>pH Balance: <strong className="text-slate-700">{ph}</strong></span>
                        <span>Safety Status: <strong className={waterState === 'pure' ? 'text-emerald-600' : 'text-amber-600'}>
                          {waterState === 'pure' ? 'HEALTHY' : 'WARN'}
                        </strong></span>
                      </div>
                    </motion.div>

                    {/* Animated Moving Custom Wave Graphic */}
                    <div className="relative h-24 bg-white border border-slate-200 rounded-2xl overflow-hidden flex items-center justify-center shadow-inner">
                      <div className="absolute inset-0 opacity-10">
                        <div className="absolute inset-0 bg-blue-500 animate-pulse" />
                      </div>
                      <div className="relative z-10 text-center">
                        <Droplets className={`w-8 h-8 mx-auto mb-1.5 transition-colors duration-500 ${waterState === 'pure' ? 'text-blue-500' : 'text-amber-500'}`} />
                        <span className="text-[8px] font-bold uppercase tracking-wider block text-slate-500">Filtration Engine</span>
                      </div>

                      {/* Moving SVG Sine Waves */}
                      <svg className="w-full h-10 absolute bottom-0 left-0 right-0 pointer-events-none" viewBox="0 0 120 28" preserveAspectRatio="none">
                        <motion.path
                          d="M0 15 Q 30 5, 60 15 T 120 15 T 180 15 T 240 15 L 240 28 L 0 28 Z"
                          fill={waterState === 'pure' ? 'rgba(59,130,246,0.15)' : 'rgba(245,158,11,0.15)'}
                          animate={{ x: [0, -120] }}
                          transition={{ duration: 4, repeat: Infinity, ease: "linear" }}
                          className="transition-colors duration-500"
                        />
                        <motion.path
                          d="M0 18 Q 30 10, 60 18 T 120 18 T 180 18 T 240 18 L 240 28 L 0 28 Z"
                          fill={waterState === 'pure' ? 'rgba(59,130,246,0.25)' : 'rgba(245,158,11,0.25)'}
                          animate={{ x: [-120, 0] }}
                          transition={{ duration: 3, repeat: Infinity, ease: "linear" }}
                          className="transition-colors duration-500"
                        />
                      </svg>
                    </div>

                    {/* Action switches and indices */}
                    <div className="space-y-3.5">
                      <div className="p-3 bg-white border border-slate-200 rounded-xl flex items-center justify-between shadow-sm">
                        <div className="flex items-center gap-2">
                          <CheckCircle2 className="w-3.5 h-3.5 text-blue-500" />
                          <span className="text-[8px] font-bold uppercase text-slate-500">Filter Health</span>
                        </div>
                        <span className="text-[10px] font-bold font-mono text-slate-800">{filterHealth}%</span>
                      </div>

                      {/* Simulated Clickable Switch */}
                      <button 
                        onClick={() => {
                          if (childLock) {
                            showToast("Unlock controls first!");
                            return;
                          }
                          setWaterState(prev => prev === 'pure' ? 'tap' : 'pure');
                        }}
                        className="w-full py-3.5 rounded-xl text-center text-[10px] font-bold uppercase tracking-widest transition-all duration-300 shadow-md select-none bg-slate-900 text-white hover:bg-slate-800 active:scale-98 cursor-pointer"
                      >
                        {waterState === 'pure' ? '⚡ Tap Water Mode' : '💧 Droppurity Filter'}
                      </button>
                    </div>
                  </div>
                ) : activeTab === 'controls' ? (
                  /* Screen 2: Controls */
                  <div className="flex-1 p-1.5 space-y-4 pt-4 text-left">
                    <span className="text-[8px] font-bold text-slate-400 uppercase tracking-widest block">System Diagnostics</span>
                    
                    {/* Power Switch Row */}
                    <div className="p-3.5 bg-white border border-slate-200 rounded-xl flex items-center justify-between shadow-sm">
                      <div className="flex items-center gap-2.5">
                        <Zap className="w-4 h-4 text-blue-500" />
                        <div className="flex flex-col text-left">
                          <span className="text-[10px] font-bold text-slate-800">System Power</span>
                          <span className="text-[8px] text-slate-400 uppercase">Purifier Standby</span>
                        </div>
                      </div>
                      <button 
                        onClick={() => {
                          if (childLock) {
                            showToast("Unlock controls first!");
                            return;
                          }
                          setPowerOn(false);
                        }}
                        className="w-10 h-6 bg-blue-100 rounded-full relative p-0.5 transition-colors border border-blue-200 flex items-center justify-end cursor-pointer"
                        aria-label="Power Down"
                      >
                        <div className="w-4.5 h-4.5 bg-blue-500 rounded-full shadow-md" />
                      </button>
                    </div>

                    {/* Child Lock Row */}
                    <div className="p-3.5 bg-white border border-slate-200 rounded-xl flex items-center justify-between shadow-sm">
                      <div className="flex items-center gap-2.5">
                        <ShieldCheck className="w-4 h-4 text-blue-500" />
                        <div className="flex flex-col text-left">
                          <span className="text-[10px] font-bold text-slate-800">Child Lock Security</span>
                          <span className="text-[8px] text-slate-400 uppercase">Disable Switch Toggles</span>
                        </div>
                      </div>
                      <button 
                        onClick={() => setChildLock(!childLock)}
                        className={`w-10 h-6 rounded-full relative p-0.5 transition-colors border flex items-center cursor-pointer ${
                          childLock ? 'bg-orange-100 border-orange-200 justify-end' : 'bg-slate-100 border-slate-200 justify-start'
                        }`}
                        aria-label="Toggle Child Lock"
                      >
                        <div className={`w-4.5 h-4.5 rounded-full shadow-md ${childLock ? 'bg-orange-550' : 'bg-slate-300'}`} />
                      </button>
                    </div>

                    {/* Membrane Purging Clean Mode Row */}
                    <div className="p-3.5 bg-white border border-slate-200 rounded-xl flex items-center justify-between shadow-sm">
                      <div className="flex items-center gap-2.5">
                        <Droplets className="w-4 h-4 text-blue-500" />
                        <div className="flex flex-col text-left">
                          <span className="text-[10px] font-bold text-slate-800">Membrane Purge</span>
                          <span className="text-[8px] text-slate-400 uppercase">Flush Filter Elements</span>
                        </div>
                      </div>
                      <button 
                        onClick={() => {
                          if (childLock) {
                            showToast("Unlock controls first!");
                            return;
                          }
                          setCleanProgress(5);
                        }}
                        className="px-3.5 py-1.5 bg-blue-500 text-white rounded-lg text-[9px] font-bold uppercase tracking-wider glow-blue select-none active:scale-95 transition-transform cursor-pointer"
                      >
                        Clean
                      </button>
                    </div>
                  </div>
                ) : (
                  /* Screen 3: Analytics (Consumption Chart) */
                  <div className="flex-1 p-1.5 space-y-4 pt-4 text-left">
                    <span className="text-[8px] font-bold text-slate-400 uppercase tracking-widest block">Usage Telemetry</span>
                    
                    {/* Today's Stats */}
                    <div className="p-3.5 bg-white border border-slate-200 rounded-xl text-left shadow-sm">
                      <span className="text-[8px] uppercase tracking-widest text-slate-400 font-bold block mb-1">Today's Consumption</span>
                      <div className="flex justify-between items-end">
                        <div>
                          <span className="text-3xl font-extralight font-mono text-slate-800">6.4</span>
                          <span className="text-[9px] font-bold text-slate-400 ml-1">Liters</span>
                        </div>
                        <span className="text-[8px] font-bold text-emerald-600 uppercase bg-emerald-50 border border-emerald-100 px-2 py-0.5 rounded-full">Target 64%</span>
                      </div>
                    </div>

                    {/* Weekly Bar Chart */}
                    <div className="h-28 bg-white border border-slate-200 rounded-xl p-3 flex flex-col justify-between shadow-sm">
                      <div className="flex justify-between items-end h-20 px-2">
                        {[
                          { day: 'M', val: 5.2 },
                          { day: 'T', val: 6.8 },
                          { day: 'W', val: 4.1 },
                          { day: 'T', val: 7.5 },
                          { day: 'F', val: 6.4 },
                          { day: 'S', val: 9.0 },
                          { day: 'S', val: 8.2 }
                        ].map((d, i) => (
                          <div key={i} className="flex flex-col items-center gap-1 h-full justify-end">
                            <motion.div
                              initial={{ height: 0 }}
                              animate={{ height: `${(d.val / 10) * 100}%` }}
                              transition={{ duration: 0.8, delay: i * 0.05 }}
                              className={`w-2.5 rounded-t-full shadow-lg ${
                                i === 4 ? 'bg-blue-500 shadow-blue-500/20' : 'bg-slate-200'
                              }`}
                            />
                            <span className="text-[7px] font-bold text-slate-400">{d.day}</span>
                          </div>
                        ))}
                      </div>
                      <span className="text-[8px] font-bold uppercase text-slate-400 tracking-wider block text-center">Weekly Saved Water: <strong className="text-slate-600">14.2 L</strong></span>
                    </div>
                  </div>
                )}
                
              </div>
              
            </div>

            {/* Simulated Native Bottom Navigation Bar */}
            <div className="border-t border-slate-200/80 pt-2 pb-3.5 flex justify-around text-[9px] font-bold text-slate-500 relative z-20 bg-white px-2">
              {['Quality', 'Controls', 'Analytics'].map((tab) => {
                const isTabActive = activeTab === tab.toLowerCase();
                return (
                  <button
                    key={tab}
                    onClick={() => {
                      if (!powerOn) return;
                      setActiveTab(tab.toLowerCase() as any);
                    }}
                    className={`flex flex-col items-center gap-1.5 py-1 px-3 transition-colors cursor-pointer ${
                      !powerOn ? 'opacity-30' : isTabActive ? 'text-blue-600' : 'text-slate-400 hover:text-slate-600'
                    }`}
                  >
                    {/* Tab specific icons */}
                    {tab === 'Quality' && <Droplets className="w-4 h-4 shrink-0" />}
                    {tab === 'Controls' && <Zap className="w-4 h-4 shrink-0" />}
                    {tab === 'Analytics' && <Smartphone className="w-4 h-4 shrink-0" />}
                    <span className="text-[8px] tracking-tight">{tab}</span>
                  </button>
                );
              })}
            </div>

          </div>
          
          {/* Ambient light ring decoration */}
          <div className="absolute -z-10 top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-72 sm:w-80 aspect-square bg-blue-500/10 blur-[130px] rounded-full pointer-events-none" />
         </motion.div>

         {/* Simulator Text */}
         <motion.div
            initial={{ opacity: 0, x: 30 }}
            whileInView={{ opacity: 1, x: 0 }}
            transition={{ delay: 0.15 }}
            className="order-1 lg:order-2 flex flex-col items-center lg:items-start text-center lg:text-left"
         >
          <span className="inline-block px-4 py-1.5 rounded-full bg-blue-500/10 border border-blue-500/20 text-[#3b82f6] text-[10px] md:text-xs font-bold tracking-widest uppercase mb-6">Interactive Demo</span>
          <h2 className="text-3xl md:text-5xl font-bold leading-tight mb-6 tracking-tight text-foreground">Your Water Quality, Live</h2>
          <p className="text-sm md:text-lg text-muted-foreground mb-8 leading-relaxed font-light">
            Stay in complete control from anywhere. Monitor real-time TDS levels, precise pH balance, and filter health with your fingertips. Droppurity delivers peace of mind directly to your smart home.
          </p>
          
          <ul className="space-y-4 text-left w-full max-w-md">
            {[
              { text: 'Dynamic real-time TDS & pH telemetry' },
              { text: 'AI-driven filter life prediction analytics' },
              { text: 'One-click automated cleaning cycles' },
              { text: 'Secure guest mode setup for high usage' }
            ].map((item, i) => (
              <li key={i} className="flex items-center gap-3 text-foreground/80">
                <CheckCircle2 className="w-5 h-5 text-blue-500 shrink-0" />
                <span className="text-sm md:text-md font-medium">{item.text}</span>
              </li>
            ))}
          </ul>
        </motion.div>

      </div>
    </section>
  );
};

// --- Outright Purchase Configurations ---
interface BuyPurifier {
  id: string;
  name: string;
  shortDescription: string;
  tagline: string;
  image: string;
  basePrice: number;
  mrp: number;
  accentColor: 'blue' | 'copper' | 'teal';
  keyFeatures: Array<{ name: string }>;
}

const BUY_PURIFIERS: BuyPurifier[] = [
  {
    id: 'droppurity-g1-standard',
    name: 'Droppurity G1 Standard',
    shortDescription: '7-stage RO+UV+UF filtration in a compact design.',
    tagline: 'Best Value',
    image: '/5.png',
    basePrice: 6999,
    mrp: 14999,
    accentColor: 'blue',
    keyFeatures: [
      { name: '7-Stage Advanced RO+UV+UF Filtration' },
      { name: '2-Year No-Questions-Asked Warranty' },
      { name: 'Same-Day Service Guarantee' },
      { name: '10 Litre Anti-bacterial Food-Grade Storage' }
    ],
  },
  {
    id: 'droppurity-g1-pro',
    name: 'Droppurity G1 Pro',
    shortDescription: 'Active Copper + Alkaline pH Boost and Smart IoT app tracking.',
    tagline: 'Recommended',
    image: '/5.png',
    basePrice: 8999,
    mrp: 17999,
    accentColor: 'blue',
    keyFeatures: [
      { name: '7-Stage Advanced RO+UV+UF Filtration' },
      { name: 'Active Copper & Zinc Mineralizer' },
      { name: 'Alkaline pH Balance Boost' },
      { name: 'Real-Time TDS & pH Smart App Tracking' },
      { name: '2-Year No-Questions-Asked Warranty' },
      { name: 'Same-Day Service Guarantee' }
    ],
  },
  {
    id: 'droppurity-g2-standard',
    name: 'Droppurity G2 Standard',
    shortDescription: 'Advanced multi-stage RO purification with high recovery rate.',
    tagline: 'Bestseller',
    image: '/1.png',
    basePrice: 8999,
    mrp: 18999,
    accentColor: 'copper',
    keyFeatures: [
      { name: '7-Stage Advanced RO+UV+UF Filtration' },
      { name: 'High Recovery Rate Membrane' },
      { name: '2-Year No-Questions-Asked Warranty' },
      { name: 'Same-Day Service Guarantee' }
    ],
  },
  {
    id: 'droppurity-g2-pro',
    name: 'Droppurity G2 Pro',
    shortDescription: 'Active Copper + Alkaline pH Boost and Smart IoT app tracking.',
    tagline: 'Bestseller Pro',
    image: '/1.png',
    basePrice: 10999,
    mrp: 21999,
    accentColor: 'copper',
    keyFeatures: [
      { name: '7-Stage Advanced RO+UV+UF Filtration' },
      { name: 'Active Copper & Zinc Mineralizer' },
      { name: 'Alkaline pH Balance Boost' },
      { name: 'Real-Time TDS & pH Smart App Tracking' },
      { name: '2-Year No-Questions-Asked Warranty' },
      { name: 'Same-Day Service Guarantee' }
    ],
  },
  {
    id: 'droppurity-g3-standard',
    name: 'Droppurity G3 Standard',
    shortDescription: 'Flagship high-speed filtration system with premium aesthetics.',
    tagline: 'Flagship',
    image: '/9.png',
    basePrice: 11999,
    mrp: 24999,
    accentColor: 'teal',
    keyFeatures: [
      { name: '7-Stage Advanced RO+UV+UF Filtration' },
      { name: 'High Flow Rate & Fast Delivery' },
      { name: 'Premium High-Fidelity Design' },
      { name: '2-Year No-Questions-Asked Warranty' }
    ],
  },
  {
    id: 'droppurity-g3-pro',
    name: 'Droppurity G3 Pro',
    shortDescription: 'Active Copper + Alkaline pH Boost and Smart IoT app tracking.',
    tagline: 'Flagship Pro',
    image: '/9.png',
    basePrice: 13999,
    mrp: 27999,
    accentColor: 'teal',
    keyFeatures: [
      { name: '7-Stage Advanced RO+UV+UF Filtration' },
      { name: 'Active Copper & Zinc Mineralizer' },
      { name: 'Alkaline pH Balance Boost' },
      { name: 'Real-Time TDS & pH Smart App Tracking' },
      { name: '2-Year No-Questions-Asked Warranty' },
      { name: 'Same-Day Service Guarantee' }
    ],
  },
];

const COLOR_OPTIONS = [
  { id: 'midnight-black', name: 'Midnight Black', premium: 0, previewClass: 'bg-neutral-900 border-neutral-700' },
  { id: 'arctic-white', name: 'Arctic White', premium: 0, previewClass: 'bg-neutral-100 border-neutral-300' },
  { id: 'champagne-gold', name: 'Champagne Gold', premium: 999, previewClass: 'bg-gradient-to-br from-[#d4af37] to-[#f3e5ab] border-[#b8860b]' },
];

const WARRANTY_OPTIONS = [
  { id: '2y', displayName: '2 Years Care', price: 0, description: '2 Yrs No-Questions-Asked Warranty — Included FREE' },
  { id: '3y', displayName: '3 Years Care', price: 1499, description: '3 Yrs Comprehensive Protection (+₹1,499)' },
  { id: '5y', displayName: '5 Years Care', price: 2999, description: '5 Yrs Ultimate Peace of Mind (+₹2,999)' },
];

// --- Dynamic Interactive Checkout & Purchase Configurator ---
// --- Dynamic Interactive Checkout & Purchase Configurator ---
const PlanConfigurator = ({ catalog }: { catalog?: any }) => {
  return (
    <section id="pricing" className="py-24 px-6 bg-slate-50/50 dark:bg-white/[0.01]">
      <div className="max-w-7xl mx-auto">
        <div className="text-center mb-16">
          <span className="inline-block px-4 py-1.5 rounded-full bg-blue-500/10 border border-blue-500/20 text-[#3b82f6] text-[10px] md:text-xs font-bold tracking-widest uppercase mb-6">
            Lifetime Smart Ownership
          </span>
          <h2 className="text-3xl md:text-5xl font-bold mb-4 tracking-tight text-foreground">
            Choose Your Droppurity Purifier
          </h2>
          <p className="text-muted-foreground text-sm md:text-base max-w-xl mx-auto">
            Explore our range of premium smart purifiers, customized aesthetic finishes, and extended care plans. Configure and order your unit online.
          </p>
        </div>

        <div className="grid md:grid-cols-3 gap-8 items-stretch">
          {/* Card 1: G1 */}
          <div className="glass-card p-8 border border-slate-200 dark:border-white/5 bg-white dark:bg-white/[0.03] flex flex-col justify-between rounded-3xl shadow-sm relative group overflow-hidden transition-all duration-300 hover:shadow-xl hover:border-blue-500/20">
            <div className="absolute top-0 right-0 w-24 h-24 bg-blue-500/5 blur-2xl rounded-full" />
            <div>
              <div className="flex justify-between items-center mb-6">
                <span className="text-[9px] font-bold uppercase tracking-widest px-2.5 py-1 rounded-full bg-blue-500/10 text-blue-500">
                  Best Value
                </span>
                <span className="text-xs text-muted-foreground font-mono">Series G1</span>
              </div>
              <h3 className="text-2xl font-black text-slate-900 dark:text-white mb-2">Droppurity G1</h3>
              <p className="text-xs text-muted-foreground leading-relaxed mb-6">
                Compact, essential cabinet design featuring 7-stage RO+UV+UF advanced filtration.
              </p>
              
              <div className="h-44 w-full relative flex items-center justify-center mb-8">
                <img 
                  src="/5.png" 
                  alt="Droppurity G1" 
                  className="h-full object-contain filter drop-shadow-[0_15px_20px_rgba(0,0,0,0.12)] group-hover:scale-105 transition-transform duration-300"
                />
              </div>

              <ul className="space-y-3.5 text-xs text-slate-650 dark:text-white/70 mb-8 border-t border-slate-100 dark:border-white/5 pt-6">
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-blue-500 flex-shrink-0" />
                  <span>7-Stage Advanced Filtration</span>
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-blue-500 flex-shrink-0" />
                  <span>2-Year No-Questions Warranty</span>
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-blue-500 flex-shrink-0" />
                  <span>Same-Day Service Guarantee</span>
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-blue-500 flex-shrink-0" />
                  <span>10L Food-Grade Storage</span>
                </li>
              </ul>
            </div>

            <div>
              <div className="mb-6 flex items-baseline gap-2">
                <span className="text-xs text-muted-foreground">Starting from</span>
                <span className="text-3xl font-black text-slate-900 dark:text-white">₹6,999</span>
                <span className="text-xs text-muted-foreground/55 line-through">₹14,999</span>
              </div>
              <Link 
                href="/buy" 
                className="w-full py-3.5 bg-slate-950 dark:bg-white text-white dark:text-black font-bold rounded-2xl text-xs uppercase tracking-widest text-center shadow-md transition-all duration-300 hover:bg-blue-600 hover:text-white block"
              >
                Configure & Order
              </Link>
            </div>
          </div>

          {/* Card 2: G2 */}
          <div className="glass-card p-8 border-2 border-orange-500/30 dark:border-orange-500/20 bg-white dark:bg-white/[0.03] flex flex-col justify-between rounded-3xl shadow-lg relative group overflow-hidden transition-all duration-300 hover:shadow-2xl hover:border-orange-500/40">
            <div className="absolute top-0 right-0 w-32 h-32 bg-orange-500/10 blur-3xl rounded-full" />
            <div className="absolute top-4 right-4 bg-orange-500 text-white font-extrabold text-[8px] uppercase tracking-widest px-2.5 py-1 rounded-full z-10">
              POPULAR
            </div>
            <div>
              <div className="flex justify-between items-center mb-6">
                <span className="text-[9px] font-bold uppercase tracking-widest px-2.5 py-1 rounded-full bg-orange-500/10 text-orange-500">
                  Bestseller
                </span>
                <span className="text-xs text-muted-foreground font-mono">Series G2</span>
              </div>
              <h3 className="text-2xl font-black text-slate-900 dark:text-white mb-2">Droppurity G2</h3>
              <p className="text-xs text-muted-foreground leading-relaxed mb-6">
                Signature elegant cabinet design with high recovery rate and Active Copper mineralizer.
              </p>
              
              <div className="h-44 w-full relative flex items-center justify-center mb-8">
                <img 
                  src="/1.png" 
                  alt="Droppurity G2" 
                  className="h-full object-contain filter drop-shadow-[0_15px_20px_rgba(0,0,0,0.12)] group-hover:scale-105 transition-transform duration-300"
                />
              </div>

              <ul className="space-y-3.5 text-xs text-slate-650 dark:text-white/70 mb-8 border-t border-slate-100 dark:border-white/5 pt-6">
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-orange-500 flex-shrink-0" />
                  <span>7-Stage RO+UV+UF Filtration</span>
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-orange-500 flex-shrink-0" />
                  <span>Active Copper & Zinc minerals</span>
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-orange-500 flex-shrink-0" />
                  <span>Alkaline pH Balance Boost</span>
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-orange-500 flex-shrink-0" />
                  <span>Real-time TDS App Telemetry</span>
                </li>
              </ul>
            </div>

            <div>
              <div className="mb-6 flex items-baseline gap-2">
                <span className="text-xs text-muted-foreground">Starting from</span>
                <span className="text-3xl font-black text-slate-900 dark:text-white">₹8,999</span>
                <span className="text-xs text-muted-foreground/55 line-through">₹18,999</span>
              </div>
              <Link 
                href="/buy" 
                className="w-full py-3.5 bg-orange-600 text-white font-bold rounded-2xl text-xs uppercase tracking-widest text-center shadow-md transition-all duration-300 hover:bg-orange-750 block"
              >
                Configure & Order
              </Link>
            </div>
          </div>

          {/* Card 3: G3 */}
          <div className="glass-card p-8 border border-slate-200 dark:border-white/5 bg-white dark:bg-white/[0.03] flex flex-col justify-between rounded-3xl shadow-sm relative group overflow-hidden transition-all duration-300 hover:shadow-xl hover:border-teal-500/20">
            <div className="absolute top-0 right-0 w-24 h-24 bg-teal-500/5 blur-2xl rounded-full" />
            <div>
              <div className="flex justify-between items-center mb-6">
                <span className="text-[9px] font-bold uppercase tracking-widest px-2.5 py-1 rounded-full bg-teal-500/10 text-teal-500">
                  Flagship Prestige
                </span>
                <span className="text-xs text-muted-foreground font-mono">Series G3</span>
              </div>
              <h3 className="text-2xl font-black text-slate-900 dark:text-white mb-2">Droppurity G3</h3>
              <p className="text-xs text-muted-foreground leading-relaxed mb-6">
                Premium high-fidelity cabinet aesthetics combined with ultra-high flow rate filtration.
              </p>
              
              <div className="h-44 w-full relative flex items-center justify-center mb-8">
                <img 
                  src="/9.png" 
                  alt="Droppurity G3" 
                  className="h-full object-contain filter drop-shadow-[0_15px_20px_rgba(0,0,0,0.12)] group-hover:scale-105 transition-transform duration-300"
                />
              </div>

              <ul className="space-y-3.5 text-xs text-slate-650 dark:text-white/70 mb-8 border-t border-slate-100 dark:border-white/5 pt-6">
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-teal-500 flex-shrink-0" />
                  <span>Ultra High Flow Rate Membrane</span>
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-teal-500 flex-shrink-0" />
                  <span>Luxury High-Fidelity Cabinets</span>
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-teal-500 flex-shrink-0" />
                  <span>Champagne Gold Finish options</span>
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-teal-500 flex-shrink-0" />
                  <span>5-Year Extended Warranty Support</span>
                </li>
              </ul>
            </div>

            <div>
              <div className="mb-6 flex items-baseline gap-2">
                <span className="text-xs text-muted-foreground">Starting from</span>
                <span className="text-3xl font-black text-slate-900 dark:text-white">₹11,999</span>
                <span className="text-xs text-muted-foreground/55 line-through">₹24,999</span>
              </div>
              <Link 
                href="/buy" 
                className="w-full py-3.5 bg-slate-950 dark:bg-white text-white dark:text-black font-bold rounded-2xl text-xs uppercase tracking-widest text-center shadow-md transition-all duration-300 group-hover:bg-teal-600 group-hover:text-white block"
              >
                Configure & Order
              </Link>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};


const WhyChoose = () => {
    const reasons = [
        { title: 'Fast support', icon: Waves, desc: 'Instant response from our dedicated technical team.' },
        { title: 'Smart Technology', icon: Zap, desc: 'AI-driven systems for optimal purification.' },
        { title: 'Trusted Service', icon: ShieldCheck, desc: 'Highest rated service network across the country.' },
        { title: 'Healthy Water', icon: Droplets, desc: 'Mineral rich water with perfect pH balance.' },
        { title: 'Modern Design', icon: Leaf, desc: 'Aesthetics that complement your premium kitchen.' },
    ];

    return (
        <section id="why-us" className="py-24 px-6 bg-slate-50/20 dark:bg-white/[0.005]">
            <div className="max-w-7xl mx-auto">
                {/* 2-column on mobile layout */}
                <div className="grid grid-cols-2 lg:grid-cols-5 gap-4 md:gap-6">
                    {reasons.map((r, i) => (
                        <motion.div
                            key={i}
                            initial={{ opacity: 0, scale: 0.95 }}
                            whileInView={{ opacity: 1, scale: 1 }}
                            transition={{ delay: i * 0.05 }}
                            className={`glass-card p-6 md:p-10 text-center flex flex-col items-center group cursor-default border-slate-200/50 dark:border-white/5 ${
                              i === reasons.length - 1 ? 'col-span-2 lg:col-span-1' : ''
                            }`}
                        >
                            <div className="w-12 h-12 md:w-16 md:h-16 rounded-full bg-slate-100 border border-slate-200 group-hover:bg-[#3b82f6] group-hover:border-primary flex items-center justify-center mb-4 md:mb-6 transition-colors">
                                <r.icon className="w-6 h-6 md:w-8 md:h-8 text-slate-650 opacity-70 group-hover:opacity-100 group-hover:text-white dark:text-white" />
                            </div>
                            <h4 className="font-bold text-xs md:text-sm mb-2 text-slate-800 dark:text-white/90 tracking-tight">{r.title}</h4>
                            <p className="text-[10px] md:text-xs text-slate-500 dark:text-white/40 leading-relaxed line-clamp-3 md:line-clamp-none">{r.desc}</p>
                        </motion.div>
                    ))}
                </div>
            </div>
        </section>
    );
};

const ServiceGuarantee = () => {
  return (
    <section className="py-28 px-6 relative overflow-hidden">
       <div className="absolute inset-0 bg-[#3b82f6]/5 blur-[120px] -z-10" />
       
       <motion.div 
        initial={{ opacity: 0, y: 30 }}
        whileInView={{ opacity: 1, y: 0 }}
        className="max-w-6xl mx-auto glass-card p-10 md:p-20 text-center border-slate-200/80 dark:border-blue-500/20 bg-white dark:bg-transparent relative overflow-hidden"
       >
         <div className="absolute top-0 left-1/2 -translate-x-1/2 w-48 h-48 bg-blue-500/10 blur-[80px] rounded-full pointer-events-none" />
         
         <motion.div 
            animate={{ scale: [1, 1.06, 1] }} 
            transition={{ repeat: Infinity, duration: 4 }}
            className="w-16 h-16 md:w-20 md:h-20 bg-[#3b82f6] rounded-full mx-auto flex items-center justify-center mb-8 shadow-[0_0_40px_rgba(59,130,246,0.4)]"
         >
            <ShieldCheck className="w-8 h-8 md:w-10 md:h-10 text-white" />
         </motion.div>
         
         <h2 className="text-2xl sm:text-3xl md:text-5xl font-bold mb-8 leading-[1.2] text-slate-900 dark:text-white tracking-tight">
           <span className="text-[#3b82f6] bg-[#3b82f6]/10 px-4 py-1.5 rounded-xl inline-block mb-3 border border-[#3b82f6]/20 shadow-[0_0_20px_rgba(59,130,246,0.1)] text-[10px] md:text-xs tracking-widest uppercase">SAME DAY SERVICE GUARANTEE</span> <br /> 
           or we replace your purifier with a <br className="hidden md:block" /> 
           <span className="text-gradient">brand new unit completely free</span> 
           <span className="text-[8px] opacity-40 align-top font-sans ml-1">T&C</span>
         </h2>
         <div className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-slate-100 border border-slate-205 mb-8 text-slate-700 dark:bg-white/5 dark:border-white/10 dark:text-white/85">
            <ShieldCheck className="w-5 h-5 text-blue-500 dark:text-blue-400" />
            <span className="text-xs md:text-sm font-bold">2-Year No-Questions-Asked Warranty Included</span>
          </div>
         <p className="text-xs md:text-base text-slate-500 dark:text-white/50 mb-10 max-w-xl mx-auto font-light leading-relaxed">
           Our gold-standard service commitment. If our technicians cannot resolve your issue within 24 hours, we replace the entire unit at zero cost.
         </p>
         
         <div className="flex flex-wrap items-center justify-center gap-4 md:gap-8">
            {['ISO Certified', '24/7 Support', 'NABL Tested'].map((item, i) => (
              <div key={i} className="bg-slate-50 border border-slate-200 px-4 md:px-6 py-3 rounded-xl flex items-center gap-2 text-slate-800 dark:bg-white/5 dark:border-white/10 dark:text-white/90">
                  <CheckCircle2 className="w-4 h-4 text-blue-500 dark:text-blue-400" />
                  <span className="text-[9px] md:text-xs font-bold uppercase tracking-widest">{item}</span>
              </div>
            ))}
         </div>
       </motion.div>
    </section>
  );
};

const Reviews = () => {
    const reviews = [
        { name: "Rahul S.", role: "Tech Lead", stars: 5, text: "The app control is a game changer. I never have to worry about if the water is pure—I can just check my phone. The 2-year warranty gives real confidence." },
        { name: "Priya M.", role: "Architect", stars: 5, text: "Sleekest purifier I've seen. Fits perfectly in my modular kitchen. The same-day service guarantee is very reassuring." },
        { name: "Amit K.", role: "Health Coach", stars: 5, text: "PH balance is perfect at 8.5. The water feels light and refreshing. Definitely noticed an improvement in digestion within a week." },
    ];

    return (
        <section id="reviews" className="py-24 px-6">
            <div className="max-w-7xl mx-auto">
                <div className="text-center mb-16 text-foreground">
                    <span className="inline-block px-4 py-1.5 rounded-full bg-blue-500/10 border border-blue-500/20 text-[#3b82f6] text-[10px] md:text-xs font-bold tracking-widest uppercase mb-6">Customer Stories</span>
                    <h2 className="text-3xl md:text-5xl font-bold mb-3 tracking-tight">Trusted by 10,000+ Families</h2>
                    <p className="text-muted-foreground text-sm md:text-base max-w-xl mx-auto">Real reviews from real customers who switched to smarter hydration.</p>
                </div>
                
                <div className="grid md:grid-cols-3 gap-6">
                    {reviews.map((rev, i) => (
                        <motion.div
                            key={i}
                            initial={{ opacity: 0, y: 15 }}
                            whileInView={{ opacity: 1, y: 0 }}
                            transition={{ delay: i * 0.05 }}
                            whileHover={{ y: -4 }}
                            className="glass-card p-8 flex flex-col justify-between text-slate-800 dark:text-white border-slate-200/60 dark:border-white/5 hover:border-blue-500/20 transition-colors"
                        >
                            <div>
                              <div className="flex gap-0.5 mb-4">
                                {[...Array(rev.stars)].map((_, s) => (
                                  <Star key={s} className="w-4 h-4 fill-amber-400 text-amber-400" />
                                ))}
                              </div>
                              <p className="text-sm md:text-md text-slate-700 dark:text-white/80 mb-6 leading-relaxed">"{rev.text}"</p>
                            </div>
                            <div className="flex items-center gap-4 border-t border-slate-100 dark:border-white/5 pt-5">
                                <div className="w-10 h-10 rounded-full bg-gradient-to-br from-blue-500/20 to-indigo-500/20 border border-blue-500/20 flex items-center justify-center font-bold text-[#3b82f6] text-sm">
                                    {rev.name[0]}
                                </div>
                                <div>
                                    <h5 className="font-bold text-xs text-slate-900 dark:text-white">{rev.name}</h5>
                                    <span className="text-[8px] uppercase text-slate-400 dark:text-white/30 tracking-widest font-bold font-mono">{rev.role}</span>
                                </div>
                            </div>
                        </motion.div>
                    ))}
                </div>
            </div>
        </section>
    );
};

const Footer = () => {
  return (
    <footer className="pt-24 pb-12 px-6 relative border-t border-slate-200 overflow-hidden w-full bg-slate-50 text-slate-800 dark:bg-[#050505] dark:text-white dark:border-white/5">
        <div className="absolute bottom-0 left-1/2 -translate-x-1/2 w-full h-80 bg-blue-500/5 blur-[120px] -z-10" />

        <div className="max-w-7xl mx-auto">
            <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-12 mb-16 text-slate-800 dark:text-white">
                <div>
                    <div className="flex items-center mb-6">
                        <img src="/logo.png" alt="Droppurity Logo" className="h-10 w-auto object-contain" />
                    </div>
                    <p className="text-xs text-slate-500 dark:text-white/40 leading-relaxed mb-6">Redefining modern hydration with smart technology and unmatched service quality.</p>
                    <div className="flex gap-3">
                        {[[Instagram, "Insta"], [Twitter, "Twitter"], [Linkedin, "Linkedin"]].map(([Icon, label], idx) => (
                          <motion.a key={idx} whileHover={{ y: -3 }} href="#" className="w-9 h-9 rounded-full bg-slate-100 border border-slate-200 dark:bg-white/5 dark:border-white/10 flex items-center justify-center opacity-70 hover:opacity-100 transition-opacity">
                              <Icon className="w-4 h-4 text-slate-650 dark:text-white" />
                          </motion.a>
                        ))}
                    </div>
                </div>

                <div>
                    <h6 className="font-bold text-xs uppercase tracking-widest mb-6 text-slate-400 dark:text-white/40">Contact Us</h6>
                    <ul className="space-y-3.5 text-xs text-slate-600 dark:text-white/60">
                        <li className="flex items-center gap-2 cursor-pointer group">
                           <Phone className="w-3.5 h-3.5 group-hover:text-[#3b82f6] transition-colors" />
                           <span>+91 7979784087</span>
                        </li>
                        <li className="flex items-center gap-2 cursor-pointer group">
                           <Mail className="w-3.5 h-3.5 group-hover:text-[#3b82f6] transition-colors" />
                           <span>official@droppurity.in</span>
                        </li>
                    </ul>
                </div>

                <div>
                    <h6 className="font-bold text-xs uppercase tracking-widest mb-6 text-slate-400 dark:text-white/40">Quick Links</h6>
                    <ul className="space-y-3.5 text-xs text-slate-600 dark:text-white/60">
                        {['Warranty Policy', 'Privacy Policy', 'Terms of Use'].map(link => (
                            <li key={link} className="hover:text-primary transition-colors cursor-pointer">{link}</li>
                        ))}
                    </ul>
                </div>

                <div className="p-6 bg-gradient-to-br from-blue-600 to-indigo-700 text-white rounded-2xl shadow-xl shadow-blue-100 dark:shadow-none">
                    <h6 className="font-bold mb-2 text-sm">Experience Droppurity</h6>
                    <p className="text-xs opacity-80 mb-5 leading-normal">Purchase your own smart water purifier today. Get a 1-year care warranty and free professional installation.</p>
                    <Link href="/buy" className="w-full bg-white text-blue-600 font-bold py-2.5 rounded-xl text-xs block text-center uppercase tracking-wider select-none shadow-lg">Order Now</Link>
                </div>
            </div>

            <div className="flex flex-col sm:flex-row justify-between items-center pt-8 border-t border-slate-200 dark:border-white/5 text-[9px] font-bold uppercase tracking-wider text-slate-400 dark:text-white/30 gap-4 text-center sm:text-left">
                <span>© 2026 Drop Technologies Private Limited. All rights reserved. Brand: Droppurity.</span>
                <div className="flex gap-6">
                    <span>Designed for Excellence</span>
                    <span>Made in India</span>
                </div>
            </div>
        </div>
    </footer>
  );
};

export default function BuyPage() {
  const [catalog, setCatalog] = useState<any>(null);

  useEffect(() => {
    const fetchCatalog = async () => {
      try {
        const apiBase = process.env.NEXT_PUBLIC_BUY_API_URL || '/api/buy';
        const res = await fetch(`${apiBase}/catalog`);
        const data = await res.json();
        if (data && !data.errorMsg) {
          setCatalog(data);
        }
      } catch (err) {
        console.error('Error fetching catalog in BuyPage:', err);
      }
    };
    fetchCatalog();
  }, []);

  return (
    <motion.div 
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 1 }}
      className="bg-background overflow-x-hidden text-foreground font-sans min-h-screen relative buy-page-container"
    >
      <Navbar />
      <Hero gallery={catalog?.gallery} promo={catalog?.promoBanner} />
      <Features />
      <SmartAppSection />
      <PlanConfigurator catalog={catalog} />
      <WhyChoose />
      <ServiceGuarantee />
      <Reviews />
      
      {/* Bottom CTA block */}
      <section id="cta" className="py-24 px-6 w-full">
        <div className="max-w-5xl mx-auto glass-card p-10 md:p-16 bg-gradient-to-br from-[#3b82f6] to-blue-700 text-center relative overflow-hidden text-white border-none shadow-[0_20px_50px_rgba(59,130,246,0.3)]">
           <div className="absolute top-0 right-0 w-64 h-64 bg-white/10 blur-[100px] rounded-full -mr-32 -mt-32 pointer-events-none" />
           <h2 className="text-3xl md:text-5xl font-bold mb-4 text-white leading-tight tracking-tight">Upgrade Your Water Today</h2>
           <p className="text-xs md:text-base text-white/80 mb-8 max-w-xl mx-auto leading-relaxed font-light">Smart controls, active mineral enrichment, and worry-free maintenance delivered straight to your doorstep.</p>
           
           <div className="flex flex-col sm:flex-row items-center justify-center gap-4 w-full max-w-md mx-auto">
              <Link href="/buy" className="w-full sm:w-auto px-10 py-3.5 bg-white text-[#3b82f6] font-bold rounded-full text-sm uppercase tracking-wider shadow-2xl hover:scale-103 active:scale-98 transition-all block text-center select-none">Order Now</Link>
              <a href="https://wa.me/917979784087?text=Hi%20Droppurity!%20I'd%20like%20to%20learn%20more%20about%20your%20Smart%20RO%20purifiers." target="_blank" rel="noopener noreferrer" className="w-full sm:w-auto px-10 py-3.5 border border-white/30 text-white font-bold rounded-full text-sm uppercase tracking-wider hover:bg-white/10 active:scale-98 transition-all block text-center select-none">WhatsApp Us</a>
           </div>
        </div>
      </section>
      
      <Footer />
    </motion.div>
  );
}
