
"use client";

import React, { useState, useMemo, useEffect, forwardRef, useRef } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { purifiers as staticPurifiers, tenureOptions, defaultPurifierId, defaultTenureId } from '@/config/siteData';
import type { Purifier as PurifierType, Plan as PlanType, TenureOption as TenureType } from '@/lib/types';

import PurifierSelector from '@/components/droppurity/PurifierSelector';
import TenureSelector from '@/components/droppurity/TenureSelector';
import PlanCard from '@/components/droppurity/PlanCard';
import PlanTypeSelector from '@/components/droppurity/PlanTypeSelector';
import KeyFeaturesDisplay from '@/components/droppurity/KeyFeaturesDisplay';
import PurifierImageCarousel from '@/components/droppurity/PurifierImageCarousel';
import { Button } from '@/components/ui/button';
import { Droplet, HelpCircle, ChevronLeft, ChevronRight, ArrowBigRightDash, CheckCircle } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { cn } from '@/lib/utils';
import { Dialog, DialogTrigger } from "@/components/ui/dialog";
import HelpMeChooseDialog from "./HelpMeChooseDialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { cityData } from "@/config/cityData";

const getFilenameFromUrl = (url: string): string => url.substring(url.lastIndexOf('/') + 1);

interface PlanSelectionSectionProps {
  isHeaderDominant?: boolean;
  cityName?: string;
}

function PurifierImageDisplay({ purifier, isInView }: { purifier: PurifierType, isInView: boolean }) {
  const allImages = useMemo(() => (purifier.thumbnailImages && purifier.thumbnailImages.length > 0
    ? [purifier.image, ...purifier.thumbnailImages]
    : [purifier.image]), [purifier]);

  const [currentImageIndex, setCurrentImageIndex] = useState(0);
  const autoScrollTimerRef = useRef<number | null>(null);
  const initialDelayTimerRef = useRef<number | null>(null);
  const resumeTimerRef = useRef<number | null>(null);
  
  const [touchStart, setTouchStart] = useState<number | null>(null);
  const [touchEnd, setTouchEnd] = useState<number | null>(null);
  const minSwipeDistance = 50;


  const clearTimers = () => {
    if (autoScrollTimerRef.current) {
      clearInterval(autoScrollTimerRef.current);
      autoScrollTimerRef.current = null;
    }
    if(initialDelayTimerRef.current) {
      clearTimeout(initialDelayTimerRef.current);
      initialDelayTimerRef.current = null;
    }
     if (resumeTimerRef.current) {
      clearTimeout(resumeTimerRef.current);
      resumeTimerRef.current = null;
    }
  };

  const startAutoScroll = (delay: number = 4000) => {
    clearTimers();
    if (allImages.length > 1) {
      autoScrollTimerRef.current = window.setInterval(() => {
        setCurrentImageIndex((prev) => (prev + 1) % allImages.length);
      }, delay);
    }
  };
  
  // Effect for initial load, purifier change, and visibility change
  useEffect(() => {
    setCurrentImageIndex(0);
    clearTimers();

    if (isInView && allImages.length > 1) {
       initialDelayTimerRef.current = window.setTimeout(() => {
            startAutoScroll();
       }, 6000);
    }

    return () => clearTimers();
  }, [allImages, isInView]);

  const pauseAndResumeScrolling = () => {
    clearTimers();
    if (isInView) { // Only resume if the component is visible
        resumeTimerRef.current = window.setTimeout(() => {
            startAutoScroll();
        }, 10000); // 10-second pause
    }
  };


  const handleThumbnailClick = (index: number) => {
    setCurrentImageIndex(index);
    pauseAndResumeScrolling();
  };

  const nextImage = () => {
    setCurrentImageIndex((prev) => (prev + 1) % allImages.length);
    pauseAndResumeScrolling();
  };

  const prevImage = () => {
    setCurrentImageIndex((prev) => (prev - 1 + allImages.length) % allImages.length);
    pauseAndResumeScrolling();
  };
  
  const handleTouchStart = (e: React.TouchEvent) => {
    setTouchEnd(null); // a new touch has started
    setTouchStart(e.targetTouches[0].clientX);
    clearTimers();
  };

  const handleTouchMove = (e: React.TouchEvent) => {
    setTouchEnd(e.targetTouches[0].clientX);
  };
  
  const handleTouchEnd = () => {
    if (!touchStart || !touchEnd) {
        pauseAndResumeScrolling(); // Resume if it was just a tap
        return;
    }
    const distance = touchStart - touchEnd;
    const isLeftSwipe = distance > minSwipeDistance;
    const isRightSwipe = distance < -minSwipeDistance;

    if (isLeftSwipe) {
      nextImage();
    } else if (isRightSwipe) {
      prevImage();
    } else {
        // Not a long enough swipe, still resume scrolling
        pauseAndResumeScrolling();
    }
    
    setTouchStart(null);
    setTouchEnd(null);
  };

  const handleThumbnailTouchStart = () => {
    clearTimers();
  };

  const handleThumbnailTouchEnd = () => {
    pauseAndResumeScrolling();
  };


  const mainDisplayImage = allImages[currentImageIndex] || purifier.image;
  const imageDisplayThemeClass = purifier.accentColor === 'copper' ? 'theme-copper'
                             : purifier.accentColor === 'teal' ? 'theme-teal'
                             : 'theme-blue';


  return (
    <Card className={`shadow-xl overflow-hidden border-0 ${imageDisplayThemeClass}`}>
      <CardContent className="p-1.5 sm:p-2">
        <div
          className="relative aspect-square mb-1"
          onTouchStart={handleTouchStart}
          onTouchMove={handleTouchMove}
          onTouchEnd={handleTouchEnd}
        >
          <Image
            src={mainDisplayImage}
            alt={getFilenameFromUrl(mainDisplayImage)}
            fill
            className="object-contain rounded-md"
            sizes="(max-width: 768px) 100vw, (max-width: 1024px) 30vw, 300px"
            priority 
            data-ai-hint={purifier.dataAiHint || "water purifier"}
          />
          {purifier.storageCapacity && (
            <div className="absolute top-1 left-1 bg-black/50 text-white text-[9px] px-1 py-0.5 rounded">
              {purifier.storageCapacity}
            </div>
          )}
        </div>
        {allImages.length > 1 && (
           <div className="mt-0.5">
            <div className="flex items-center justify-between">
              <Button
                onClick={prevImage}
                variant="ghost"
                size="icon"
                className="text-muted-foreground hover:text-foreground disabled:opacity-30 p-0.5 h-auto w-auto"
                aria-label="Previous image"
              >
                <ChevronLeft className="w-3 h-3 sm:w-3.5 sm:h-3.5" />
              </Button>

              <div className="flex-grow overflow-hidden px-0.5 mx-0.5">
                <div 
                    className="flex items-center justify-center space-x-1 overflow-x-auto pb-0.5 no-scrollbar"
                    onTouchStart={handleThumbnailTouchStart}
                    onTouchEnd={handleThumbnailTouchEnd}
                    onWheel={handleThumbnailTouchStart} 
                >
                  {allImages.map((img, index) => (
                    <button
                      key={index}
                      onClick={() => handleThumbnailClick(index)}
                      className={cn(
                        "w-8 h-8 sm:w-9 sm:h-9 rounded border-2 transition-[border-color,box-shadow,transform] shrink-0 focus:outline-none focus:ring-1 focus:ring-offset-1",
                        index === currentImageIndex
                          ? 'border-dynamic-accent ring-dynamic-accent scale-105'
                          : 'border-border hover:border-muted-foreground focus:ring-ring'
                      )}
                      aria-label={`View image ${index + 1} of ${purifier.name}`}
                    >
                      <Image src={img} alt={getFilenameFromUrl(img)} width={36} height={36} className="object-contain w-full h-full" sizes="40px" />
                    </button>
                  ))}
                </div>
              </div>

              <Button
                onClick={nextImage}
                variant="ghost"
                size="icon"
                className="text-muted-foreground hover:text-foreground disabled:opacity-30 p-0.5 h-auto w-auto"
                aria-label="Next image"
              >
                <ChevronRight className="w-3 h-3 sm:w-3.5 sm:h-3.5" />
              </Button>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}


const PlanSelectionSection = forwardRef<HTMLDivElement, PlanSelectionSectionProps>(
  ({ isHeaderDominant, cityName }, ref) => {
  const [purifiersList, setPurifiersList] = useState<PurifierType[]>(staticPurifiers);
  const [selectedPurifierId, setSelectedPurifierId] = useState<string | null>(null);
  const [internalCityName, setInternalCityName] = useState<string | undefined>(undefined);
  
  const activeCityName = cityName || internalCityName;

  const [regionEnabled, setRegionEnabled] = useState<boolean>(true);
  const [paymentGateways, setPaymentGateways] = useState<any>({ razorpay: true, cashfree: false });
  const [partialPayment, setPartialPayment] = useState<any>({ enabled: false, amount: 0 });

  useEffect(() => {
    const fetchDynamicCatalog = async () => {
      try {
        const apiBase = process.env.NEXT_PUBLIC_BUY_API_URL || '/api/buy';
        const targetUrl = activeCityName
          ? `${apiBase}/catalog?city=${encodeURIComponent(activeCityName)}`
          : `${apiBase}/catalog`;
        
        console.log(`[PlanSelectionSection] Fetching dynamic catalog from: ${targetUrl}`);
        const res = await fetch(targetUrl);
        if (res.ok) {
          const data = await res.json();
          if (data && data.purifiers && data.purifiers.length > 0) {
            console.log('Successfully fetched dynamic offers/price catalog from DynamoDB inside PlanSelectionSection!');
            
            // Merge static fallback plans, capacities, features, and other details if they are missing dynamically
            const mergedPurifiers = data.purifiers.map((purifier: PurifierType) => {
              const staticMatch = staticPurifiers.find(p => p.id === purifier.id);
              return {
                ...staticMatch,
                ...purifier,
                plans: purifier.plans || staticMatch?.plans || [],
                keyFeatures: purifier.keyFeatures || staticMatch?.keyFeatures || []
              };
            });
            
            setPurifiersList(mergedPurifiers);

            // Capture dynamic regional flags
            if (data.regionEnabled !== undefined) {
              setRegionEnabled(data.regionEnabled);
            } else {
              setRegionEnabled(true);
            }
            if (data.paymentGateways) {
              setPaymentGateways(data.paymentGateways);
            }
            if (data.partialPayment) {
              setPartialPayment(data.partialPayment);
            }
          }
        }
      } catch (err) {
        console.error('Failed to load dynamic catalog in PlanSelectionSection:', err);
      }
    };
    fetchDynamicCatalog();
  }, [activeCityName]);
  
  useEffect(() => {
    if (activeCityName) return;

    if (typeof window !== 'undefined') {
       try {
         const savedCity = sessionStorage.getItem('userCityName');
         if (savedCity && cityData.find(c => c.name === savedCity)) {
             setInternalCityName(savedCity);
             return;
         }
       } catch (e) {}
    }

    const autoDetectCity = async () => {
      try {
        const res = await fetch('https://ipapi.co/json/');
        if (!res.ok) return;
        
        const data = await res.json();
        const userCity = data.city;
        
        if (userCity) {
          const match = cityData.find(c => 
            c.name.toLowerCase() === userCity.toLowerCase() || 
            c.slug.toLowerCase() === userCity.toLowerCase().replace(/ /g, '-')
          );

          if (match) {
            setInternalCityName(match.name);
            try {
              sessionStorage.setItem('userCityName', match.name);
            } catch (e) {}
          }
        }
      } catch (error) {
        console.error('Failed to detect user location for plans', error);
      }
    };

    autoDetectCity();
  }, [activeCityName]);

  const handleCityChange = (newCity: string) => {
    setInternalCityName(newCity);
    if (typeof window !== 'undefined') {
        try {
          sessionStorage.setItem('userCityName', newCity);
        } catch (e) {}
    }
  };
  
  const [selectedTenureId, setSelectedTenureId] = useState<string>(defaultTenureId);

  // Scroll to expanded card
  useEffect(() => {
    if (selectedPurifierId) {
      // Force hide the header during expansion
      window.dispatchEvent(new Event('hide-header'));

      // Small delay to allow expansion animation to start
      const timer = setTimeout(() => {
        requestAnimationFrame(() => {
          const element = document.getElementById(`purifier-card-${selectedPurifierId}`);
          if (element) {
            const isMobile = window.innerWidth < 768;
            const yOffset = isMobile ? -10 : -80;
            const y = element.getBoundingClientRect().top + window.pageYOffset + yOffset;
            window.scrollTo({ top: y, behavior: 'smooth' });
          }
        });
      }, 150);
      return () => clearTimeout(timer);
    }
  }, [selectedPurifierId]);

  // Validity verification effect moved below selectedPlan definition

  const [isInView, setIsInView] = useState(false);
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  
  const observerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const observer = new IntersectionObserver(
      ([entry]) => {
        setIsInView(entry.isIntersecting);
      },
      {
        root: null,
        rootMargin: '0px',
        threshold: 0.1, // Trigger when 10% of the element is visible
      }
    );

    const currentRef = observerRef.current;
    if (currentRef) {
      observer.observe(currentRef);
    }

    return () => {
      if (currentRef) {
        observer.unobserve(currentRef);
      }
    };
  }, []);

  // Combine the forwarded ref with the internal observerRef
  const combinedRef = (node: HTMLDivElement | null) => {
    (observerRef as React.MutableRefObject<HTMLDivElement | null>).current = node;
    if (typeof ref === 'function') {
      ref(node);
    } else if (ref) {
      ref.current = node;
    }
  };


  const selectedPurifier = useMemo(
    () => purifiersList.find(p => p.id === selectedPurifierId) || purifiersList[0],
    [selectedPurifierId, purifiersList]
  );

  const activePurifierPlans = useMemo(() => {
    if (!selectedPurifier || !selectedPurifier.plans) return [];
    return selectedPurifier.plans.filter(plan => {
      if (plan.name === 'Mini') return activeCityName === 'Bengaluru';
      return true;
    });
  }, [selectedPurifier, activeCityName]);

  const [selectedPlanId, setSelectedPlanId] = useState<string>(() => {
    const initialPurifier = staticPurifiers.find(p => p.id === defaultPurifierId) || staticPurifiers[0];
    const basicPlan = initialPurifier.plans.find(p => p.name.toLowerCase() === 'basic');
    if (basicPlan) return basicPlan.id;

    const recommendedPlan = initialPurifier.plans.find(p => p.recommended);
    if (recommendedPlan) return recommendedPlan.id;

    return initialPurifier.plans[0]?.id || '';
  });

  useEffect(() => {
    const currentPurifierPlans = activePurifierPlans;
    if (!currentPurifierPlans || currentPurifierPlans.length === 0) {
      setSelectedPlanId('');
      return;
    }

    let newSelectedPlanId = '';
    const basicPlan = currentPurifierPlans.find(p => p.name.toLowerCase() === 'basic');
    if (basicPlan) {
      newSelectedPlanId = basicPlan.id;
    } else {
      const recommendedPlan = currentPurifierPlans.find(p => p.recommended);
      if (recommendedPlan) {
        newSelectedPlanId = recommendedPlan.id;
      } else if (currentPurifierPlans.length > 0) {
        newSelectedPlanId = currentPurifierPlans[0].id;
      }
    }
    // Only update if the current selectedPlanId is no longer valid
    if (!currentPurifierPlans.find(p => p.id === selectedPlanId)) {
        setSelectedPlanId(newSelectedPlanId);
    }
  }, [activePurifierPlans, selectedPlanId]); 


  const selectedPlan = useMemo(
    () => activePurifierPlans.find(p => p.id === selectedPlanId) || activePurifierPlans[0],
    [activePurifierPlans, selectedPlanId]
  );

  const filteredTenuresForPlan = useMemo(() => {
    if (!selectedPlan || !selectedPlan.tenurePricing) return [];
    return tenureOptions
      .filter(tenure => tenure.id in selectedPlan.tenurePricing)
      .map(tenure => {
        const pricingDetail = selectedPlan.tenurePricing[tenure.id];
        return {
          ...tenure,
          displayName: (pricingDetail as any).displayName || tenure.displayName,
          lockInNote: (pricingDetail as any).lockInNote !== undefined ? (pricingDetail as any).lockInNote : tenure.lockInNote,
          offerPillText: (pricingDetail as any).offerPillText || tenure.offerPillText,
        };
      });
  }, [selectedPlan]);

  const selectedTenure = useMemo(
    () => filteredTenuresForPlan.find(t => t.id === selectedTenureId) || tenureOptions.find(t => t.id === selectedTenureId) || tenureOptions[0],
    [selectedTenureId, filteredTenuresForPlan]
  );

  // Keep selectedTenureId valid for active plan configurations
  useEffect(() => {
    if (filteredTenuresForPlan.length > 0) {
      const isCurrentSelectedValid = filteredTenuresForPlan.some(t => t.id === selectedTenureId);
      if (!isCurrentSelectedValid) {
        const preferred = filteredTenuresForPlan.find(t => t.id === defaultTenureId) || filteredTenuresForPlan[0];
        if (preferred) {
          setSelectedTenureId(preferred.id);
        }
      }
    }
  }, [filteredTenuresForPlan, selectedTenureId]);

  const getThemeVars = (accentColor: string) => {
    switch(accentColor) {
      case 'copper': return { 
          bgHeader: 'from-orange-200 to-amber-300/80', 
          ring: 'ring-orange-500', 
          btn: 'bg-gradient-to-r from-orange-400 to-orange-600', 
          textAccent: 'text-orange-500', 
          textGradient: 'bg-gradient-to-br from-orange-600 to-orange-800 bg-clip-text text-transparent',
          bgCard: 'bg-orange-50',
          bgTag: 'bg-gradient-to-r from-indigo-600 to-violet-600 text-white shadow-lg',
          topStrip: 'bg-gradient-to-r from-amber-500 to-orange-600',
          topStripLabel: 'Copper Mineral',
          topStripTextColor: 'text-amber-900',
      };
      case 'teal': return { 
          bgHeader: 'from-teal-200 to-emerald-300/80', 
          ring: 'ring-teal-500', 
          btn: 'bg-gradient-to-r from-teal-400 to-teal-600', 
          textAccent: 'text-teal-600', 
          textGradient: 'bg-gradient-to-br from-teal-600 to-teal-800 bg-clip-text text-transparent',
          bgCard: 'bg-teal-50',
          bgTag: 'bg-gradient-to-r from-indigo-600 to-violet-600 text-white shadow-lg',
          topStrip: 'bg-gradient-to-r from-teal-500 to-emerald-600',
          topStripLabel: 'Alkaline pH Boost',
          topStripTextColor: 'text-teal-900',
      };
      default: return { 
          bgHeader: 'from-blue-200 to-sky-300/80', 
          ring: 'ring-blue-600', 
          btn: 'bg-gradient-to-r from-blue-500 to-blue-700', 
          textAccent: 'text-blue-600', 
          textGradient: 'bg-gradient-to-br from-blue-600 to-blue-900 bg-clip-text text-transparent',
          bgCard: 'bg-blue-50',
          bgTag: 'bg-gradient-to-r from-indigo-600 to-violet-600 text-white shadow-lg',
          topStrip: 'bg-gradient-to-r from-blue-600 to-sky-500',
          topStripLabel: 'Standard RO+',
          topStripTextColor: 'text-blue-900',
      };
    }
  };

  return (
    <div ref={combinedRef} className={`py-8 sm:py-12 bg-transparent`}>
      <div className={cn("container mx-auto px-4 transition-all duration-500 ease-[cubic-bezier(0.16,1,0.3,1)]", selectedPurifierId ? "max-w-3xl" : "max-w-7xl")}>
        <header className="text-center mb-8 sm:mb-10 animate-fade-up">
            <h2 className="text-2xl sm:text-3xl md:text-4xl font-extrabold font-headline text-foreground tracking-tight mb-3">
              {activeCityName ? `Select Your Plan in ${activeCityName}` : 'Select Your City First'}
            </h2>
            <p className="text-sm md:text-base text-muted-foreground max-w-2xl mx-auto">
              {activeCityName 
                ? 'Pure hydration tailored to your lifestyle. Choose a model and customize your consumption needs.'
                : 'Please select your city to view the available RO rental plans and pricing tailored for your location.'}
            </p>
            {!cityName && (
              <div className="mt-6 flex justify-center w-full">
                <Select value={internalCityName} onValueChange={handleCityChange}>
                  <SelectTrigger className="w-full max-w-[280px] sm:max-w-[320px] text-base sm:text-lg py-5 sm:py-6 ring-2 ring-primary/20 focus:ring-primary shadow-sm rounded-xl bg-white border-2 border-primary/10">
                     <SelectValue placeholder="Select your city" />
                  </SelectTrigger>
                  <SelectContent className="rounded-xl shadow-xl max-h-[300px]">
                    {cityData.map(city => (
                      <SelectItem key={city.slug} value={city.name} className="py-2.5 sm:py-3 text-sm sm:text-base cursor-pointer">
                        {city.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}
        </header>

         {activeCityName && (
        <div className={cn("grid gap-6", selectedPurifierId ? "grid-cols-1 md:grid-cols-2 items-start" : "grid-cols-1 md:grid-cols-3 items-stretch")}>
           {purifiersList.map((purifier, index) => {
             const displayedPlans = purifier.plans.filter(plan => {
                 if (plan.name === 'Mini') return activeCityName === 'Bengaluru';
                 return true;
             });

             const isExpanded = purifier.id === selectedPurifierId;
             const themeVars = getThemeVars(purifier.accentColor);
             const basePlan = displayedPlans.find(p => p.name.toLowerCase() === 'mini') || displayedPlans.find(p => p.name.toLowerCase() === 'basic');
             const startingPrice = basePlan?.tenurePricing['12m']?.pricePerMonth || basePlan?.tenurePricing['7m']?.pricePerMonth || basePlan?.tenurePricing['28d']?.pricePerMonth || 299;
             const mobileOrderClass = purifier.id === 'droppurity-copper' ? 'order-1' :
               purifier.id === 'droppurity-alkaline' ? 'order-2' :
               'order-3';

             return (
               <div 
                 key={purifier.id} 
                 id={`purifier-card-${purifier.id}`}
                 className={cn(
                   "group relative rounded-[2rem] transition-all duration-500 ease-[cubic-bezier(0.34,1.56,0.64,1)] flex",
                   isExpanded ? "flex-col md:flex-row md:col-span-2 ring-2 shadow-2xl z-20 overflow-visible md:order-first" : "flex-col md:col-span-1 border shadow-sm border-border/50 overflow-visible",
                   !isExpanded && "hover:-translate-y-2.5 hover:scale-[1.028] hover:shadow-2xl hover:border-primary/20 cursor-pointer",
                    // Desktop ordering: non-expanded cards go after expanded
                    !isExpanded && selectedPurifierId && 'md:order-2',
                    // Default desktop ordering when nothing is expanded
                    !selectedPurifierId && 'md:order-none',
                   mobileOrderClass,
                   themeVars.bgCard,
                   isExpanded && `${themeVars.ring}`,
                   purifier.tagline && !isExpanded ? 'mt-4' : ''
                 )}
                style={{ animationDelay: `${index * 100}ms` }}
               >
                   {purifier.tagline && (
                     <div className={`absolute -top-6 left-4 z-30 px-3 py-1.5 rounded-full text-[10px] font-bold uppercase tracking-widest ${themeVars.bgTag}`}>
                       {purifier.tagline}
                     </div>
                   )}
                   <div 
                     onClick={() => !isExpanded && setSelectedPurifierId(purifier.id)}
                     className={cn(
                       "relative flex items-center justify-center bg-gradient-to-br transition-all duration-500 ease-[cubic-bezier(0.34,1.56,0.64,1)] overflow-hidden shrink-0 rounded-t-[2rem]", 
                       !isExpanded && "cursor-pointer",
                       isExpanded && 'lg:rounded-l-[2rem] lg:rounded-tr-none',
                       !isExpanded && 'rounded-t-[2rem]',
                       themeVars.bgHeader, 
                       isExpanded ? 'p-3 aspect-[4/3] lg:aspect-auto lg:w-[38%]' : 'pt-14 px-4 pb-3 aspect-square w-full'
                   )}>
                    {/* Colored top identity strip */}
                    {!isExpanded && (
                      <div className={`absolute top-0 left-0 right-0 h-10 ${themeVars.topStrip} flex items-center justify-center gap-1.5 z-10 pb-1`}>
                        <span className="text-white text-[14px] font-bold uppercase tracking-[0.15em] drop-shadow-md">
                          {themeVars.topStripLabel}
                        </span>
                      </div>
                    )}
                    <div className={`w-full h-full transition-transform duration-500 ease-[cubic-bezier(0.34,1.56,0.64,1)] will-change-transform ${!isExpanded ? 'group-hover:scale-[1.08] group-hover:rotate-[0.5deg]' : ''}`}>
                      <PurifierImageCarousel 
                         images={[purifier.image, ...(purifier.thumbnailImages || [])]}
                         altPrefix={purifier.name}
                         interval={3000 + (index * 1500)}
                         startIndex={index}
                         isExpanded={isExpanded}
                         storageCapacity={purifier.storageCapacity}
                         keyFeatures={purifier.keyFeatures}
                      />
                    </div>
                    <div className={`absolute inset-0 bg-gradient-to-t ${themeVars.bgHeader.split(' ')[0].replace('to-', 'from-')} to-transparent opacity-60 mix-blend-overlay pointer-events-none`} />
                  </div>
                  <div className={cn(
                      "p-0 flex flex-col flex-grow w-full",
                      isExpanded ? "lg:w-[62%] lg:border-l border-border/40" : ""
                  )}>
                    <div className="flex justify-between items-start mb-0.5 mt-1.5 px-4 md:px-5">
                      <h3 className={cn("font-headline text-xl md:text-2xl font-extrabold leading-tight", themeVars.textGradient)}>{purifier.name}</h3>
                      {isExpanded && <CheckCircle className={`w-3.5 h-3.5 md:w-4 md:h-4 ${themeVars.textAccent} shrink-0 ml-1.5 mt-1`} />}
                    </div>
                    <p className="text-slate-700 font-semibold text-[11px] md:text-xs mb-3 min-h-[32px] px-4 md:px-5 leading-relaxed">
                       {purifier.shortDescription || purifier.keyFeatures.slice(0, 2).map(f => f.name).join(' & ')}
                    </p>

                     {!isExpanded ? (
                        <div className="px-4 md:px-5 pb-4 md:pb-5 flex-grow flex flex-col justify-end">
                          <div className="flex items-center justify-between mb-3">
                             <span className="text-slate-700 font-bold text-[10px]">Starting at</span>
                            <span className="text-lg font-black text-foreground">₹{startingPrice}<span className="text-[9px] font-normal text-muted-foreground">/mo</span></span>
                         </div>
                         <Button 
                            onClick={() => setSelectedPurifierId(purifier.id)}
                            className={`btn-show-plans w-full py-4 rounded-xl ${themeVars.btn} text-white font-bold text-sm shadow-md hover:shadow-lg hover:scale-[1.01] active:scale-[0.98] transition-all duration-300 border-0`}
                         >
                            Show Plans & Validity
                         </Button>
                        </div>
                    ) : (
                       <div className="space-y-3 px-4 md:px-5 pb-3 md:pb-3.5 pt-1.5 border-t border-border/40 overflow-visible">
                          {/* Step 1 */}
                          <div>
                            <div className="flex items-center justify-between mb-3">
                               <p className="font-headline text-[10px] font-extrabold uppercase tracking-widest text-slate-800">1. Choose Plan</p>
                               <Dialog onOpenChange={setIsDialogOpen}>
                                  <DialogTrigger asChild>
                                      <button className={`text-[10px] font-bold uppercase tracking-widest ${themeVars.textAccent} hover:underline decoration-2 underline-offset-4 flex items-center transition-all duration-300 ease-in-out hover:scale-105 active:scale-95`}>
                                          <HelpCircle className="w-3 h-3 mr-1" /> Help Guide
                                      </button>
                                  </DialogTrigger>
                                  <HelpMeChooseDialog />
                               </Dialog>
                            </div>
                            <PlanTypeSelector
                                plans={activePurifierPlans}
                                selectedPlanId={selectedPlanId}
                                onSelectPlan={setSelectedPlanId}
                            />
                          </div>

                          {/* Step 2 */}
                          <div>
                            <p className="font-headline text-[10px] font-extrabold uppercase tracking-widest text-slate-800 mb-3">2. Choose Tenure</p>
                            <TenureSelector
                                tenureOptions={filteredTenuresForPlan}
                                selectedTenureId={selectedTenureId}
                                onSelectTenure={setSelectedTenureId}
                            />
                          </div>

                          <div className="pt-2">
                            {selectedPlan && selectedTenure ? (
                              <PlanCard
                                  plan={selectedPlan}
                                  tenure={selectedTenure}
                                  purifierContextName={selectedPurifier.name}
                                  cityName={activeCityName}
                                  onDialogOpenChange={setIsDialogOpen}
                                  regionEnabled={regionEnabled}
                                  paymentGateways={paymentGateways}
                                  partialPayment={partialPayment}
                              />
                            ) : null}
                          </div>
                       </div>
                    )}
                  </div>
               </div>
             );
           })}
        </div>
        )}

        {/* Commercial call to action */}
        {activeCityName && (
        <div className="mt-12 text-center bg-card rounded-[2rem] p-6 sm:p-8 shadow-sm border border-border/50 max-w-2xl mx-auto flex flex-col items-center justify-center">
            <h3 className="font-headline text-xl sm:text-2xl font-bold mb-2">Need a Commercial Purifier?</h3>
            <p className="text-muted-foreground text-sm sm:text-base mb-6 max-w-lg">We provide customized high-capacity RO plants for offices, restaurants, and commercial spaces. Leave your details and our experts will reach out.</p>
            <Button asChild size="lg" className="w-full sm:w-auto font-bold rounded-xl px-10 h-12 text-sm sm:text-base bg-blue-600 hover:bg-blue-700 text-white">
               <Link href="/commercial-contact">Contact for Commercial Plans</Link>
            </Button>
         </div>
         )}
      </div>
    </div>
  );
});

PlanSelectionSection.displayName = 'PlanSelectionSection';
export default PlanSelectionSection;
