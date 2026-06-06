'use client';

import { useState, useEffect, useMemo } from 'react';
import { useRouter } from 'next/navigation';
import Image from 'next/image';
import { 
  Check, 
  ShoppingCart, 
  ShieldCheck, 
  Sparkles, 
  Waves, 
  ArrowRight,
  Loader2,
  Package,
  Wrench,
  RotateCcw,
  HelpCircle,
  ChevronRight,
  Info
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Dialog, DialogTrigger, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter, DialogClose } from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { useToast } from '@/hooks/use-toast';
import { staticPurchaseCatalog } from '@/config/siteData';
import { PurchaseCatalog, PurchaseVariant, PurchaseModel } from '@/lib/types';
import HelpMeChooseDialog from '@/components/droppurity/HelpMeChooseDialog';
import ComparisonTable from '@/components/droppurity/ComparisonTable';

const IMAGEKIT_ENDPOINT = process.env.NEXT_PUBLIC_IMAGEKIT_URL_ENDPOINT || 'https://ik.imagekit.io/gdal96mht';

const loadScript = (src: string): Promise<boolean> => {
  return new Promise((resolve) => {
    if (typeof window === 'undefined') {
      resolve(false);
      return;
    }
    const existing = document.querySelector(`script[src="${src}"]`);
    if (existing) {
      resolve(true);
      return;
    }
    const script = document.createElement('script');
    script.src = src;
    script.onload = () => resolve(true);
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });
};

export default function BuyPage() {
  const router = useRouter();
  const { toast } = useToast();

  // Dynamic Catalog State
  const [catalog, setCatalog] = useState<PurchaseCatalog>(staticPurchaseCatalog);
  const [loading, setLoading] = useState(true);
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [checkoutToken, setCheckoutToken] = useState<string>('');

  // Selections
  const [selectedModelId, setSelectedModelId] = useState<string>('g1');
  const [selectedVersionId, setSelectedVersionId] = useState<'basic' | 'pro'>('basic');
  const [selectedColorId, setSelectedColorId] = useState<string>('midnight-black');
  const [selectedWarrantyId, setSelectedWarrantyId] = useState<string>('2y');
  const [selectedPaymentPlan, setSelectedPaymentPlan] = useState<string>('full');
  
  // Billing details
  const [billingName, setBillingName] = useState('');
  const [billingEmail, setBillingEmail] = useState('');
  const [billingPhone, setBillingPhone] = useState('');
  const [billingAddress, setBillingAddress] = useState('');
  const [billingCity, setBillingCity] = useState('');
  const [billingPincode, setBillingPincode] = useState('');
  const [paymentGateway, setPaymentGateway] = useState<'razorpay' | 'cashfree' | 'cod'>('razorpay');
  const [submittingOrder, setSubmittingOrder] = useState(false);

  // Load catalog
  useEffect(() => {
    async function loadCatalog() {
      try {
        const response = await fetch('/api/buy/catalog');
        if (response.ok) {
          const data = await response.json();
          if (data && data.variants && data.variants.length > 0) {
            setCatalog(data);
            
            // Set initial selection defaults from dynamic catalog if available
            const firstModel = data.models?.[0]?.id || 'g1';
            setSelectedModelId(firstModel);
            setSelectedVersionId('basic');
            setSelectedColorId(data.colors?.[0]?.id || 'midnight-black');
            setSelectedWarrantyId(data.warranties?.[0]?.id || '2y');
            setSelectedPaymentPlan(data.paymentPlans?.[0]?.id || 'full');
          }
        }
      } catch (e) {
        console.error('Failed to load dynamic catalog, using offline fallback:', e);
      } finally {
        setLoading(false);
      }
    }
    loadCatalog();
  }, []);

  // Configuration rule: G1 model cannot use Champagne Gold color
  useEffect(() => {
    if (selectedModelId === 'g1' && selectedColorId === 'champagne-gold') {
      setSelectedColorId('midnight-black');
    }
  }, [selectedModelId, selectedColorId]);

  // Generate unique checkout token when starting checkout
  const initiateCheckout = () => {
    setCheckoutToken(`token_${crypto.randomUUID()}`);
    setCheckoutOpen(true);
  };

  // Derive active model, version, color, warranty and variant objects
  const activeModel = useMemo(() => {
    return catalog.models.find(m => m.id === selectedModelId) || catalog.models[0];
  }, [selectedModelId, catalog]);

  const activeVersion = useMemo(() => {
    return catalog.versions.find(v => v.id === selectedVersionId) || catalog.versions[0];
  }, [selectedVersionId, catalog]);

  const activeColor = useMemo(() => {
    return catalog.colors.find(c => c.id === selectedColorId) || catalog.colors[0];
  }, [selectedColorId, catalog]);

  const activeWarranty = useMemo(() => {
    return catalog.warranties.find(w => w.id === selectedWarrantyId) || catalog.warranties[0];
  }, [selectedWarrantyId, catalog]);

  const activeVariant = useMemo<PurchaseVariant>(() => {
    const variant = catalog.variants.find(
      v => v.modelId === selectedModelId && 
           v.versionId === selectedVersionId && 
           v.colorId === selectedColorId && 
           v.warrantyId === selectedWarrantyId
    );
    // Dynamic fallback if combination rule triggers
    return variant || catalog.variants.find(v => v.modelId === selectedModelId) || catalog.variants[0];
  }, [selectedModelId, selectedVersionId, selectedColorId, selectedWarrantyId, catalog]);

  // Pricing calculations
  const priceDisplay = useMemo(() => {
    const prices = activeVariant.prices;
    const plan = selectedPaymentPlan;

    if (plan === '7m') {
      const perMonth = prices['7m'].pricePerMonth;
      return {
        amount: perMonth,
        suffix: '/month',
        label: '7-Month term',
        totalPayable: perMonth,
        isEmi: true
      };
    } else if (plan === '12m') {
      const perMonth = prices['12m'].pricePerMonth;
      return {
        amount: perMonth,
        suffix: '/month',
        label: '12-Month term',
        totalPayable: perMonth,
        isEmi: true
      };
    } else {
      const fullPrice = prices.full.price;
      const mrp = prices.full.mrp;
      const savings = mrp - fullPrice;
      return {
        amount: fullPrice,
        suffix: '',
        mrp,
        savings,
        label: 'One-time Payment',
        totalPayable: fullPrice,
        isEmi: false
      };
    }
  }, [activeVariant, selectedPaymentPlan]);

  // Track configurator change event (telemetry analytics)
  const trackEvent = async (event: string) => {
    try {
      await fetch('/api/buy/analytics', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          event,
          variantId: activeVariant.variantId,
          paymentPlan: selectedPaymentPlan,
          timestamp: new Date().toISOString()
        })
      });
    } catch (e) {
      console.warn('Analytics push failed:', e);
    }
  };

  // Submit checkout order
  const handleCheckoutSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!billingName || !billingPhone || !billingAddress || !billingCity || !billingPincode) {
      toast({
        variant: "destructive",
        title: "Validation Error",
        description: "Please complete all mandatory installation details."
      });
      return;
    }

    setSubmittingOrder(true);
    trackEvent('checkout_started');

    try {
      const res = await fetch('/api/buy/order', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-api-key': 'droppurity_secure_api_key_2026'
        },
        body: JSON.stringify({
          name: billingName,
          email: billingEmail || `${billingPhone}@droppurity.in`,
          phone: billingPhone,
          address: billingAddress,
          city: billingCity,
          pincode: billingPincode,
          purifierId: activeModel.id,
          purifierName: activeModel.name,
          colorId: activeColor.id,
          colorName: activeColor.name,
          warrantyId: activeWarranty.id,
          warrantyName: activeWarranty.displayName || activeWarranty.name,
          variantId: activeVariant.variantId,
          paymentPlan: selectedPaymentPlan,
          totalAmount: priceDisplay.totalPayable,
          regionId: billingCity.toLowerCase(),
          paymentGateway,
          checkoutToken
        })
      });

      const data = await res.json();
      if (!data.success) {
        trackEvent('payment_failed');
        toast({
          variant: "destructive",
          title: "Order Failed",
          description: data.error || "Failed to create order transaction."
        });
        setSubmittingOrder(false);
        return;
      }

      const dbOrderId = data.orderId;

      // COD: directly confirm
      if (paymentGateway === 'cod') {
        trackEvent('payment_success');
        setCheckoutOpen(false);
        toast({
          title: "Order Placed!",
          description: "Your Cash on Delivery order has been successfully recorded."
        });
        router.push(`/thank-you?order_id=${dbOrderId}`);
        setSubmittingOrder(false);
        return;
      }

      // Razorpay: open checkout modal
      if (paymentGateway === 'razorpay') {
        const scriptLoaded = await loadScript('https://checkout.razorpay.com/v1/checkout.js');
        if (!scriptLoaded) {
          throw new Error('Failed to load Razorpay payment SDK');
        }

        const options = {
          key: data.keyId || process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID || 'rzp_test_SsUhFwyfN8SOLY',
          amount: Math.round(priceDisplay.totalPayable * 100),
          currency: 'INR',
          name: 'Drop Purity',
          description: `${activeModel.name} — ${activeColor.name}`,
          order_id: data.gatewayOrderId,
          handler: async function (response: any) {
            setSubmittingOrder(true);
            try {
              const verifyRes = await fetch('/api/buy/verify', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                  orderId: dbOrderId,
                  paymentGateway: 'razorpay',
                  razorpay_order_id: response.razorpay_order_id,
                  razorpay_payment_id: response.razorpay_payment_id,
                  razorpay_signature: response.razorpay_signature,
                }),
              });
              const verifyResult = await verifyRes.json();
              if (verifyResult.success) {
                trackEvent('payment_success');
                toast({
                  title: "Payment Successful!",
                  description: "Your payment was verified. Welcome to Droppurity!",
                });
                setCheckoutOpen(false);
                router.push(`/thank-you?order_id=${dbOrderId}`);
              } else {
                trackEvent('payment_failed');
                toast({
                  variant: "destructive",
                  title: "Payment Verification Failed",
                  description: verifyResult.error || "An error occurred verifying payment.",
                });
              }
            } catch (e: any) {
              console.error(e);
              toast({
                variant: "destructive",
                title: "Verification Error",
                description: e.message || "An exception occurred during verification.",
              });
            } finally {
              setSubmittingOrder(false);
            }
          },
          prefill: {
            name: billingName,
            email: billingEmail,
            contact: billingPhone,
          },
          theme: {
            color: '#2563eb',
          },
          modal: {
            ondismiss: function () {
              setSubmittingOrder(false);
            }
          }
        };

        const rzp = new (window as any).Razorpay(options);
        rzp.open();
        return;
      }

      // Cashfree: open checkout
      if (paymentGateway === 'cashfree') {
        const scriptLoaded = await loadScript('https://sdk.cashfree.com/js/v3/cashfree.js');
        if (!scriptLoaded) {
          throw new Error('Failed to load Cashfree payment SDK');
        }

        const cashfree = new (window as any).Cashfree({
          mode: 'sandbox',
        });

        cashfree.checkout({
          paymentSessionId: data.paymentSessionId,
          redirectTarget: '_self',
        });
        return;
      }

    } catch (err: any) {
      trackEvent('payment_failed');
      toast({
        variant: "destructive",
        title: "Connection Error",
        description: err.message || "Failed to process payment request."
      });
      setSubmittingOrder(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-[#F5F5F7] dark:bg-black/95 flex flex-col items-center justify-center text-slate-500">
        <Loader2 className="w-10 h-10 animate-spin text-blue-600 mb-4" />
        <p className="font-extrabold text-[10px] uppercase tracking-widest text-slate-400">Loading Configurator...</p>
      </div>
    );
  }

  // Build high-res ImageKit query URL for the active Variant
  const activeImagePath = activeVariant.images?.hero || activeModel.images?.hero || 'droppurity-catalog/5_GEH58H3Zz.png';
  const rawImageSrc = `${IMAGEKIT_ENDPOINT}/${activeImagePath}`;
  const desktopImageSrc = `${rawImageSrc}?tr=w-900,q-85,f-auto`;

  return (
    <div className="relative min-h-screen bg-[#F5F5F7] dark:bg-neutral-950 py-10 px-4 sm:px-6 lg:px-8 font-sans text-[#1D1D1F] dark:text-[#F5F5F7] overflow-hidden">
      
      {/* Decorative Orbs */}
      <div className="absolute top-0 left-0 w-[500px] h-[500px] bg-blue-500/[0.02] blur-[120px] rounded-full pointer-events-none" />
      <div className="absolute bottom-0 right-0 w-[500px] h-[500px] bg-teal-500/[0.02] blur-[120px] rounded-full pointer-events-none" />

      <div className="max-w-6xl mx-auto mt-6">
        
        {/* Header Block */}
        <header className="mb-12 text-center md:text-left">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-blue-500/10 text-blue-600 dark:text-blue-400 text-[10px] font-black uppercase tracking-wider mb-4">
            Own it Outright
          </div>
          <h1 className="text-3xl sm:text-4xl md:text-5xl font-black tracking-tight leading-none text-[#1D1D1F] dark:text-[#F5F5F7]">
            Configure Your Droppurity
          </h1>
          <p className="mt-3 text-sm text-[#86868B] max-w-2xl">
            Choose your signature design and select the configuration that fits your life. No-questions-asked warranties and free setup are included.
          </p>
        </header>

        {/* Configurator Core Layout */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
          
          {/* Left Column: Visual Showcase (Lg: 5 Cols) */}
          <div className="lg:col-span-5 flex flex-col gap-6 lg:sticky lg:top-24">
            <Card className="border border-slate-200/60 dark:border-white/5 overflow-hidden bg-white/70 dark:bg-neutral-900/40 backdrop-blur-2xl rounded-3xl shadow-sm transition-all">
              <CardContent className="p-8 flex flex-col items-center justify-center relative aspect-square">
                {/* Background glow base */}
                <div className={cn(
                  "absolute w-52 h-52 rounded-full blur-[80px] opacity-10 pointer-events-none transition-all",
                  selectedModelId === 'g2' ? 'bg-orange-500' : selectedModelId === 'g3' ? 'bg-teal-500' : 'bg-blue-500'
                )} />
                
                <div className="relative w-full h-full max-h-[340px] transition-transform duration-500 ease-out hover:scale-105">
                  <Image
                    src={desktopImageSrc}
                    alt={activeModel.name}
                    fill
                    className="object-contain"
                    sizes="(max-width: 768px) 100vw, 400px"
                    priority
                  />
                </div>
                
                {/* Assurance indicators */}
                <div className="absolute bottom-4 left-4 right-4 flex items-center justify-between text-[9px] font-black tracking-wider uppercase text-slate-400">
                  <span className="flex items-center gap-1">
                    <Waves className="w-3.5 h-3.5 text-blue-500" />
                    7-Stage Purification
                  </span>
                  <span className="flex items-center gap-1">
                    <ShieldCheck className="w-3.5 h-3.5 text-green-500" />
                    2-Yr Warranty Care
                  </span>
                </div>
              </CardContent>
            </Card>

            {/* Standard micro-promos */}
            <div className="grid grid-cols-3 gap-3">
              <div className="bg-white/50 dark:bg-neutral-900/20 border border-slate-200/50 dark:border-white/5 p-3 rounded-2xl flex flex-col items-center text-center">
                <Package className="w-5 h-5 text-blue-500 mb-1" />
                <span className="text-[10px] font-black uppercase tracking-wider">Free Delivery</span>
                <span className="text-[9px] text-[#86868B] mt-0.5">Direct to Door</span>
              </div>
              <div className="bg-white/50 dark:bg-neutral-900/20 border border-slate-200/50 dark:border-white/5 p-3 rounded-2xl flex flex-col items-center text-center">
                <Wrench className="w-5 h-5 text-emerald-500 mb-1" />
                <span className="text-[10px] font-black uppercase tracking-wider">Free Install</span>
                <span className="text-[9px] text-[#86868B] mt-0.5">24 Hr Setup</span>
              </div>
              <div className="bg-white/50 dark:bg-neutral-900/20 border border-slate-200/50 dark:border-white/5 p-3 rounded-2xl flex flex-col items-center text-center">
                <RotateCcw className="w-5 h-5 text-purple-500 mb-1" />
                <span className="text-[10px] font-black uppercase tracking-wider">Exchange</span>
                <span className="text-[9px] text-[#86868B] mt-0.5">Save ₹5,000</span>
              </div>
            </div>
          </div>

          {/* Right Column: Customizer Selector Columns (Lg: 7 Cols) */}
          <div className="lg:col-span-7 flex flex-col gap-6">
            
            {/* Choose Design */}
            <div className="bg-white/60 dark:bg-neutral-900/30 border border-slate-200/60 dark:border-white/5 p-6 rounded-3xl shadow-sm">
              <div className="flex justify-between items-baseline mb-4">
                <h3 className="text-xs font-black text-[#86868B] uppercase tracking-widest">Choose Design</h3>
                <span className="text-[10px] text-muted-foreground">Appearance varies by finish</span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {catalog.models.map((m) => {
                  const isSelected = m.id === selectedModelId;
                  // Derive starting price for that model from variant list
                  const matchingVariants = catalog.variants.filter(v => v.modelId === m.id);
                  const startingPrice = matchingVariants.length > 0 
                    ? Math.min(...matchingVariants.map(v => v.prices['12m'].pricePerMonth)) 
                    : 599;

                  return (
                    <div
                      key={m.id}
                      onClick={() => {
                        setSelectedModelId(m.id);
                        trackEvent('model_selected');
                      }}
                      className={cn(
                        "p-4 rounded-2xl border transition-all duration-300 cursor-pointer flex flex-col justify-between select-none min-h-[105px]",
                        isSelected 
                          ? "border-blue-500 bg-blue-500/[0.02]" 
                          : "border-slate-200 dark:border-white/5 hover:border-slate-300 dark:hover:border-white/10"
                      )}
                      style={{ minHeight: '52px' }}
                    >
                      <div>
                        <h4 className="font-extrabold text-xs tracking-tight">{m.name}</h4>
                        <p className="text-[10px] text-[#86868B] mt-0.5 leading-normal">{m.designDescriptor}</p>
                      </div>
                      <div className="mt-3 pt-2.5 border-t border-slate-100 dark:border-white/5 flex justify-between items-baseline">
                        <span className="text-[9px] text-[#86868B]">Starting from</span>
                        <span className="text-xs font-black text-blue-600 dark:text-blue-400">₹{startingPrice}/mo</span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Choose Version */}
            <div className="bg-white/60 dark:bg-neutral-900/30 border border-slate-200/60 dark:border-white/5 p-6 rounded-3xl shadow-sm">
              <div className="flex justify-between items-center mb-4">
                <h3 className="text-xs font-black text-[#86868B] uppercase tracking-widest">Choose Version</h3>
                
                {/* Dynamic Selection Dialog */}
                <Dialog>
                  <DialogTrigger asChild>
                    <button className="text-[10px] font-bold uppercase tracking-wider text-blue-600 hover:underline flex items-center gap-1">
                      <HelpCircle className="w-3.5 h-3.5" /> Help Choose
                    </button>
                  </DialogTrigger>
                  <HelpMeChooseDialog 
                    onSelectVersion={(vId) => setSelectedVersionId(vId)} 
                    recommendationRules={catalog.recommendationRules}
                  />
                </Dialog>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {catalog.versions.map((v) => {
                  const isSelected = v.id === selectedVersionId;
                  const isRecommended = v.id === 'pro';

                  return (
                    <div
                      key={v.id}
                      onClick={() => {
                        setSelectedVersionId(v.id as any);
                        trackEvent('version_selected');
                      }}
                      className={cn(
                        "p-4 rounded-2xl border transition-all duration-300 cursor-pointer flex flex-col justify-between gap-2.5 select-none relative overflow-hidden",
                        isSelected 
                          ? "border-blue-500 bg-blue-500/[0.02]" 
                          : "border-slate-200 dark:border-white/5 hover:border-slate-300 dark:hover:border-white/10"
                      )}
                      style={{ minHeight: '52px' }}
                    >
                      {isRecommended && (
                        <div className="absolute top-0 right-0 bg-blue-600 text-white text-[8px] font-black uppercase tracking-wider px-2 py-0.5 rounded-bl-lg">
                          Recommended
                        </div>
                      )}
                      <div className="flex justify-between items-center">
                        <h4 className="font-extrabold text-xs leading-none">{v.name}</h4>
                        {isSelected && <Check className="w-3.5 h-3.5 text-blue-500" />}
                      </div>
                      <p className="text-[10px] text-[#86868B] leading-normal">{v.description}</p>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Choose Color */}
            <div className="bg-white/60 dark:bg-neutral-900/30 border border-slate-200/60 dark:border-white/5 p-6 rounded-3xl shadow-sm">
              <h3 className="text-xs font-black text-[#86868B] uppercase tracking-widest mb-4">Choose Color</h3>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {catalog.colors.map((c) => {
                  const isSelected = c.id === selectedColorId;
                  const isGoldDisabled = selectedModelId === 'g1' && c.id === 'champagne-gold';

                  if (isGoldDisabled) return null;

                  return (
                    <div
                      key={c.id}
                      onClick={() => setSelectedColorId(c.id)}
                      className={cn(
                        "p-4 rounded-2xl border transition-all duration-300 cursor-pointer flex items-center justify-between select-none",
                        isSelected 
                          ? "border-blue-500 bg-blue-500/[0.02]" 
                          : "border-slate-200 dark:border-white/5 hover:border-slate-300 dark:hover:border-white/10"
                      )}
                      style={{ minHeight: '52px' }}
                    >
                      <div className="flex items-center gap-3">
                        <div 
                          className="w-5 h-5 rounded-full border border-slate-200 dark:border-white/10 shadow-inner shrink-0" 
                          style={{ backgroundColor: c.colorHex }}
                        />
                        <div className="text-left">
                          <h4 className="font-bold text-xs leading-none">{c.name}</h4>
                          <span className="text-[9px] text-[#86868B] block mt-1">
                            {c.premium > 0 ? `+₹${c.premium}` : 'Standard Color'}
                          </span>
                        </div>
                      </div>
                      {isSelected && <Check className="w-3.5 h-3.5 text-blue-500" />}
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Choose Warranty */}
            <div className="bg-white/60 dark:bg-neutral-900/30 border border-slate-200/60 dark:border-white/5 p-6 rounded-3xl shadow-sm">
              <h3 className="text-xs font-black text-[#86868B] uppercase tracking-widest mb-4">Choose Warranty</h3>
              <div className="flex flex-col gap-2.5">
                {catalog.warranties.map((w) => {
                  const isSelected = w.id === selectedWarrantyId;

                  return (
                    <div
                      key={w.id}
                      onClick={() => setSelectedWarrantyId(w.id)}
                      className={cn(
                        "p-4 rounded-2xl border transition-all duration-300 cursor-pointer flex items-center justify-between select-none",
                        isSelected 
                          ? "border-blue-500 bg-blue-500/[0.02]" 
                          : "border-slate-200 dark:border-white/5 hover:border-slate-300 dark:hover:border-white/10"
                      )}
                      style={{ minHeight: '52px' }}
                    >
                      <div className="flex items-center gap-3.5">
                        <div className={cn(
                          "w-4 h-4 rounded-full border flex items-center justify-center transition-colors",
                          isSelected ? "border-blue-500 bg-blue-500" : "border-slate-300 dark:border-white/10"
                        )}>
                          {isSelected && <div className="w-1.5 h-1.5 rounded-full bg-white" />}
                        </div>
                        <div className="text-left">
                          <h4 className="font-bold text-xs leading-none flex items-center gap-1.5">
                            {w.displayName}
                            {w.price === 0 && (
                              <span className="bg-green-500/10 text-green-500 border border-green-500/15 text-[8px] font-black uppercase px-1.5 py-0.5 rounded leading-none">
                                Free
                              </span>
                            )}
                          </h4>
                          <p className="text-[10px] text-[#86868B] mt-1">{w.description}</p>
                        </div>
                      </div>
                      <span className="text-xs font-black text-slate-700 dark:text-slate-300">
                        {w.price > 0 ? `+₹${w.price}` : 'Included'}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Choose Payment */}
            <div className="bg-white/60 dark:bg-neutral-900/30 border border-slate-200/60 dark:border-white/5 p-6 rounded-3xl shadow-sm">
              <h3 className="text-xs font-black text-[#86868B] uppercase tracking-widest mb-4">Choose Payment</h3>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {catalog.paymentPlans.map((p) => {
                  const isSelected = p.id === selectedPaymentPlan;
                  let planCost = 0;
                  let suffix = '';

                  if (p.id === '7m') {
                    planCost = activeVariant.prices['7m'].pricePerMonth;
                    suffix = '/mo';
                  } else if (p.id === '12m') {
                    planCost = activeVariant.prices['12m'].pricePerMonth;
                    suffix = '/mo';
                  } else {
                    planCost = activeVariant.prices.full.price;
                  }

                  return (
                    <div
                      key={p.id}
                      onClick={() => {
                        setSelectedPaymentPlan(p.id);
                        trackEvent('payment_selected');
                      }}
                      className={cn(
                        "p-4 rounded-2xl border transition-all duration-300 cursor-pointer flex flex-col justify-between select-none min-h-[90px]",
                        isSelected 
                          ? "border-blue-500 bg-blue-500/[0.02]" 
                          : "border-slate-200 dark:border-white/5 hover:border-slate-300 dark:hover:border-white/10"
                      )}
                      style={{ minHeight: '52px' }}
                    >
                      <h4 className="font-extrabold text-xs leading-none">{p.name}</h4>
                      <div className="mt-4 text-left">
                        <span className="text-sm font-black text-blue-600 dark:text-blue-400">
                          ₹{planCost}{suffix}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Pricing Summary */}
            <Card className="border border-blue-500/20 bg-blue-500/[0.01] dark:bg-blue-500/[0.02] p-6 rounded-3xl relative overflow-hidden">
              <div className="absolute top-0 right-0 w-24 h-24 bg-blue-500/[0.02] blur-xl pointer-events-none rounded-full" />
              
              <div className="space-y-3.5">
                <div className="flex justify-between items-center text-xs text-[#86868B]">
                  <span>Item Base Configuration:</span>
                  <span className="font-bold text-[#1D1D1F] dark:text-[#F5F5F7]">₹{priceDisplay.amount}{priceDisplay.suffix}</span>
                </div>
                <div className="flex justify-between items-center text-xs text-[#86868B]">
                  <span>Delivery & Setup:</span>
                  <span className="font-bold text-green-500 uppercase text-[9px]">Free</span>
                </div>
                <hr className="border-slate-200/60 dark:border-white/5" />
                
                {priceDisplay.savings && priceDisplay.savings > 0 ? (
                  <div className="flex justify-between items-center text-[10px] font-black text-amber-500 uppercase">
                    <span>Bundle Discount Savings:</span>
                    <span>Save ₹{priceDisplay.savings}</span>
                  </div>
                ) : null}

                <div className="flex justify-between items-center pt-2">
                  <div>
                    <span className="text-sm font-extrabold text-[#1D1D1F] dark:text-[#F5F5F7] block leading-none">Total Upfront</span>
                    <span className="text-[10px] text-[#86868B] mt-1 block">Includes installation & tax</span>
                  </div>
                  <span className="text-2xl font-black text-blue-600 dark:text-blue-400 font-headline">₹{priceDisplay.totalPayable}</span>
                </div>

                {/* Continue CTA */}
                <div className="pt-2">
                  <Button
                    onClick={initiateCheckout}
                    className="w-full h-12 rounded-xl text-xs font-bold uppercase tracking-wider bg-blue-600 hover:bg-blue-700 text-white shadow-sm transition-transform active:scale-98"
                    style={{ minHeight: '52px' }}
                  >
                    Continue to Delivery Setup
                    <ChevronRight className="w-4 h-4 ml-1" />
                  </Button>
                </div>
              </div>
            </Card>

          </div>

        </div>

        {/* Detailed tech specs */}
        <div className="mt-8">
          <ComparisonTable />
        </div>

      </div>

      {/* Sticky Bottom Mobile Checkout Bar */}
      <div className="fixed bottom-0 left-0 right-0 z-50 bg-white/70 dark:bg-black/70 backdrop-blur-2xl border-t border-slate-200/50 dark:border-white/5 p-4 flex sm:hidden items-center justify-between shadow-2xl">
        <div className="text-left max-w-[60%]">
          <span className="text-[9px] font-bold text-[#86868B] uppercase tracking-wider block">Your Configuration</span>
          <span className="text-xs font-black truncate block text-[#1D1D1F] dark:text-[#F5F5F7]">
            {activeModel.name} • {activeVersion.name} • {activeColor.name}
          </span>
          <span className="text-sm font-black text-blue-600 dark:text-blue-400 font-mono mt-0.5 block">
            ₹{priceDisplay.totalPayable}{priceDisplay.suffix}
          </span>
        </div>
        <Button
          onClick={initiateCheckout}
          className="bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs uppercase px-5 rounded-xl h-12"
          style={{ minHeight: '52px' }}
        >
          Continue
          <ChevronRight className="w-4.5 h-4.5 ml-1" />
        </Button>
      </div>

      {/* Checkout Setup Dialog Drawer */}
      <Dialog open={checkoutOpen} onOpenChange={setCheckoutOpen}>
        <DialogContent className="sm:max-w-[480px] rounded-3xl" onCloseAutoFocus={() => setCheckoutToken('')}>
          <form onSubmit={handleCheckoutSubmit}>
            <DialogHeader>
              <DialogTitle className="text-lg font-bold text-foreground">Delivery & Installation Setup</DialogTitle>
              <DialogDescription className="text-xs text-muted-foreground">
                Configure shipping details for your new Droppurity water purifier.
              </DialogDescription>
            </DialogHeader>

            <div className="space-y-4 py-4 max-h-[380px] overflow-y-auto pr-1">
              <div>
                <Label htmlFor="checkout-name" className="text-xs font-bold text-slate-700 dark:text-slate-300">Full Name</Label>
                <Input
                  id="checkout-name"
                  value={billingName}
                  onChange={(e) => setBillingName(e.target.value)}
                  placeholder="Jeff Bezos"
                  className="mt-1 rounded-xl"
                  required
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label htmlFor="checkout-phone" className="text-xs font-bold text-slate-700 dark:text-slate-300">Mobile Phone</Label>
                  <Input
                    id="checkout-phone"
                    value={billingPhone}
                    onChange={(e) => setBillingPhone(e.target.value)}
                    placeholder="9876543210"
                    type="tel"
                    className="mt-1 rounded-xl"
                    required
                  />
                </div>
                <div>
                  <Label htmlFor="checkout-email" className="text-xs font-bold text-slate-700 dark:text-slate-300">Email (Optional)</Label>
                  <Input
                    id="checkout-email"
                    value={billingEmail}
                    onChange={(e) => setBillingEmail(e.target.value)}
                    placeholder="jeff@amazon.com"
                    type="email"
                    className="mt-1 rounded-xl"
                  />
                </div>
              </div>

              <div>
                <Label htmlFor="checkout-address" className="text-xs font-bold text-slate-700 dark:text-slate-300">Street Address</Label>
                <Textarea
                  id="checkout-address"
                  value={billingAddress}
                  onChange={(e) => setBillingAddress(e.target.value)}
                  placeholder="Flat No, Building name, Street address..."
                  rows={2}
                  className="mt-1 rounded-xl"
                  required
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label htmlFor="checkout-city" className="text-xs font-bold text-slate-700 dark:text-slate-300">City / District</Label>
                  <Input
                    id="checkout-city"
                    value={billingCity}
                    onChange={(e) => setBillingCity(e.target.value)}
                    placeholder="Ranchi"
                    className="mt-1 rounded-xl"
                    required
                  />
                </div>
                <div>
                  <Label htmlFor="checkout-pincode" className="text-xs font-bold text-slate-700 dark:text-slate-300">Pincode</Label>
                  <Input
                    id="checkout-pincode"
                    value={billingPincode}
                    onChange={(e) => setBillingPincode(e.target.value)}
                    placeholder="834001"
                    maxLength={6}
                    className="mt-1 rounded-xl"
                    required
                  />
                </div>
              </div>

              <div>
                <Label className="text-xs font-bold text-slate-700 dark:text-slate-300">Payment Method</Label>
                <div className="grid grid-cols-3 gap-3 mt-1.5">
                  {([
                    { id: 'razorpay', label: 'Razorpay', desc: 'UPI / Cards / Net Banking' },
                    { id: 'cashfree', label: 'Cashfree', desc: 'UPI / Cards / EMI' },
                    { id: 'cod', label: 'Cash on Delivery', desc: 'Pay at doorstep' },
                  ] as const).map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setPaymentGateway(opt.id)}
                      className={cn(
                        "flex flex-col items-center justify-center py-3 px-2 rounded-xl border text-xs font-bold cursor-pointer transition-all",
                        paymentGateway === opt.id
                          ? "border-blue-500 bg-blue-500/[0.05] text-blue-600 ring-1 ring-blue-500/30"
                          : "border-slate-200 dark:border-white/10 text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-white/[0.02]"
                      )}
                    >
                      <span>{opt.label}</span>
                      <span className="text-[10px] font-medium text-slate-400 dark:text-slate-500 mt-0.5">{opt.desc}</span>
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <DialogFooter className="gap-2 sm:gap-0 mt-4">
              <DialogClose asChild>
                <Button variant="outline" type="button" className="rounded-xl text-xs font-bold">
                  Cancel
                </Button>
              </DialogClose>
              <Button
                type="submit"
                disabled={submittingOrder}
                className="bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-bold px-6"
                style={{ minHeight: '52px' }}
              >
                {submittingOrder ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin mr-2" />
                    Processing Setup...
                  </>
                ) : (
                  <>
                    Complete Order Setup
                    <ArrowRight className="w-4 h-4 ml-1" />
                  </>
                )}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

    </div>
  );
}
