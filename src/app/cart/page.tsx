'use client';

import { useState, useEffect, useMemo } from 'react';
import { useRouter } from 'next/navigation';
import Image from 'next/image';
import Link from 'next/link';
import { useCart } from '@/context/CartContext';
import { useToast } from '@/hooks/use-toast';
import { 
  Trash2, 
  Plus, 
  Minus, 
  ShoppingCart, 
  ShieldCheck, 
  MapPin, 
  Compass, 
  Loader2, 
  CreditCard, 
  Wallet,
  ArrowRight,
  Sparkles,
  Info,
  CheckCircle,
  AlertTriangle,
  ChevronLeft
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Card, CardContent } from '@/components/ui/card';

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

export default function CartPage() {
  const router = useRouter();
  const { toast } = useToast();
  const { cartItems, updateQuantity, removeFromCart, clearCart, cartTotal, cartCount, cartMRP } = useCart();

  // Session user
  const [user, setUser] = useState<any>(null);
  const [sessionLoading, setSessionLoading] = useState(true);

  // Form inputs
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [pinCode, setPinCode] = useState('');
  const [address, setAddress] = useState('');
  const [locationLink, setLocationLink] = useState('');

  // Operational states
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isFetchingLocation, setIsFetchingLocation] = useState(false);
  const [paymentMethod, setPaymentMethod] = useState<'cod' | 'razorpay' | 'cashfree'>('cod');

  // Load user session on mount
  useEffect(() => {
    const storedUser = localStorage.getItem('droppurity_user');
    if (storedUser) {
      try {
        const parsed = JSON.parse(storedUser);
        setUser(parsed);
        // Pre-populate fields
        setFullName(parsed.fullName || '');
        setPhone(parsed.phone || '');
        setEmail(parsed.email || '');
        setAddress(parsed.address || '');
        setLocationLink(parsed.locationLink || '');
      } catch (e) {
        console.error('Failed to parse user session in Cart:', e);
      }
    }
    setSessionLoading(false);
  }, []);

  // Compute pricing
  const pricing = useMemo(() => {
    const subtotal = cartTotal;
    const gst = subtotal * 0.18;
    const grandTotal = subtotal + gst;
    const savings = cartMRP - grandTotal;
    return {
      subtotal,
      gst,
      grandTotal,
      savings
    };
  }, [cartTotal, cartMRP]);

  // Geolocation fetching
  const handleAutoFetchLocation = () => {
    if (typeof window === "undefined" || !navigator.geolocation) {
      toast({
        variant: "destructive",
        title: "Unsupported Browser",
        description: "Your browser does not support Geolocation.",
      });
      return;
    }

    setIsFetchingLocation(true);
    navigator.geolocation.getCurrentPosition(
      async (position) => {
        try {
          const { latitude, longitude } = position.coords;
          const locationUrl = `https://www.google.com/maps/search/?api=1&query=${latitude},${longitude}`;
          setLocationLink(locationUrl);

          const response = await fetch(`https://nominatim.openstreetmap.org/reverse?format=json&lat=${latitude}&lon=${longitude}&zoom=18&addressdetails=1`, {
            headers: { 
              'Accept-Language': 'en',
              'User-Agent': 'Droppurity-Web/1.0 (official@droppurity.in)'
            }
          });
          if (response.ok) {
            const data = await response.json();
            if (data && data.address) {
              const fetchedPin = data.address.postcode || '';
              if (fetchedPin && fetchedPin.length >= 6) {
                setPinCode(fetchedPin.replace(/\D/g, '').slice(0, 6));
              }
              setAddress(data.display_name || 'Location fetched');
              toast({
                title: "Location Loaded",
                description: "GPS Coordinates fetched and address mapped successfully!"
              });
            }
          }
        } catch (error) {
          console.error('Reverse geocoding failed:', error);
          toast({
            variant: "destructive",
            title: "Address Resolution Failed",
            description: "GPS coords fetched, please enter address manually."
          });
        } finally {
          setIsFetchingLocation(false);
        }
      },
      (error) => {
        setIsFetchingLocation(false);
        toast({
          variant: "destructive",
          title: "Location Error",
          description: error.message || "Failed to retrieve coordinates. Please allow permission.",
        });
      },
      { enableHighAccuracy: true, timeout: 8000 }
    );
  };

  // Submit Order Checkout
  const handleCheckoutSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!user) {
      toast({
        variant: "destructive",
        title: "Login Required",
        description: "Please log in to complete your checkout.",
      });
      router.push(`/login?redirect=/cart`);
      return;
    }

    if (!fullName || !phone || !address || !pinCode) {
      toast({
        variant: "destructive",
        title: "Missing Information",
        description: "Please complete all mandatory checkout fields.",
      });
      return;
    }

    if (!/^[6-9]\d{9}$/.test(phone)) {
      toast({
        variant: "destructive",
        title: "Invalid Phone",
        description: "Please provide a valid 10-digit Indian WhatsApp number.",
      });
      return;
    }

    if (!/^\d{6}$/.test(pinCode)) {
      toast({
        variant: "destructive",
        title: "Invalid Pin Code",
        description: "Please enter a valid 6-digit PIN code.",
      });
      return;
    }

    setIsSubmitting(true);

    try {
      const orderBody = {
        name: fullName,
        email,
        phone,
        address: locationLink ? `${address} \n(Location Link: ${locationLink})` : address,
        city: 'Bengaluru', // Default city
        pincode: pinCode,
        totalAmount: pricing.grandTotal,
        paymentGateway: paymentMethod,
        items: cartItems.map(item => ({
          purifierId: item.purifier.id,
          purifierName: item.purifier.name,
          colorId: item.color.id,
          colorName: item.color.name,
          warrantyId: item.warranty.id,
          warrantyName: item.warranty.displayName,
          quantity: item.quantity,
          unitPrice: item.unitPrice
        }))
      };

      const orderRes = await fetch('/api/buy/order', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(orderBody),
      });

      if (!orderRes.ok) {
        throw new Error('Order placement API failed');
      }

      const orderResult = await orderRes.json();
      if (!orderResult.success) {
        throw new Error(orderResult.error || 'Failed to initialize payment order');
      }

      const dbOrderId = orderResult.orderId;

      if (paymentMethod === 'cod') {
        toast({
          title: "Order Placed!",
          description: "Your Cash on Delivery order has been successfully recorded."
        });
        clearCart();
        router.push(`/thank-you?order_id=${dbOrderId}`);
      } else if (paymentMethod === 'razorpay') {
        const scriptLoaded = await loadScript('https://checkout.razorpay.com/v1/checkout.js');
        if (!scriptLoaded) {
          throw new Error('Failed to load Razorpay payment SDK');
        }

        const options = {
          key: orderResult.keyId || 'rzp_test_SsUhFwyfN8SOLY',
          amount: Math.round(pricing.grandTotal * 100),
          currency: 'INR',
          name: 'Drop Purity',
          description: 'Purifier Retail Purchase',
          order_id: orderResult.gatewayOrderId,
          handler: async function (response: any) {
            setIsSubmitting(true);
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
                toast({
                  title: "Payment Successful!",
                  description: "Your payment was verified. Welcome to Droppurity!",
                });
                clearCart();
                router.push(`/thank-you?order_id=${dbOrderId}`);
              } else {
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
              setIsSubmitting(false);
            }
          },
          prefill: {
            name: fullName,
            email,
            contact: phone,
          },
          theme: {
            color: '#2563eb',
          },
          modal: {
            ondismiss: function () {
              setIsSubmitting(false);
            }
          }
        };

        const rzp = new (window as any).Razorpay(options);
        rzp.open();
      } else if (paymentMethod === 'cashfree') {
        const scriptLoaded = await loadScript('https://sdk.cashfree.com/js/v3/cashfree.js');
        if (!scriptLoaded) {
          throw new Error('Failed to load Cashfree payment SDK');
        }

        const cashfree = new (window as any).Cashfree({
          mode: 'sandbox', // Dev sandbox PG
        });

        cashfree.checkout({
          paymentSessionId: orderResult.paymentSessionId,
          redirectTarget: "_self",
        });
      }

    } catch (err: any) {
      console.error(err);
      toast({
        variant: "destructive",
        title: "Checkout Failed",
        description: err.message || "Something went wrong during checkout.",
      });
    } finally {
      if (paymentMethod === 'cod') {
        setIsSubmitting(false);
      }
    }
  };

  if (sessionLoading) {
    return (
      <div className="min-h-screen bg-slate-50 dark:bg-black/95 flex items-center justify-center text-slate-500">
        <Loader2 className="w-8 h-8 animate-spin text-blue-500" />
      </div>
    );
  }

  return (
    <div className="relative min-h-screen bg-slate-50 dark:bg-black/95 py-10 px-4 sm:px-6 lg:px-8 font-body text-slate-800 dark:text-white">
      {/* Background Decorative Blobs */}
      <div className="absolute top-[-10%] left-[-10%] w-[500px] h-[500px] bg-blue-500/5 blur-[120px] rounded-full pointer-events-none" />
      <div className="absolute bottom-[-10%] right-[-10%] w-[500px] h-[500px] bg-indigo-500/5 blur-[120px] rounded-full pointer-events-none" />

      <div className="max-w-7xl mx-auto mt-6">
        
        {/* Navigation Breadcrumb */}
        <div className="mb-6">
          <Link href="/buy" className="inline-flex items-center gap-1.5 text-xs text-muted-foreground hover:text-blue-500 font-bold uppercase transition-colors">
            <ChevronLeft className="w-4 h-4" />
            Back to Configurator
          </Link>
        </div>

        <h1 className="text-2xl sm:text-3xl font-extrabold mb-8 flex items-center gap-2">
          <ShoppingCart className="w-7 h-7 text-blue-500 animate-pulse shrink-0" />
          Shopping Cart Checkout
        </h1>

        {cartItems.length === 0 ? (
          /* Empty Cart State */
          <Card className="border-0 shadow-lg bg-white/70 dark:bg-white/[0.02] backdrop-blur-2xl py-16 text-center rounded-[32px]">
            <CardContent className="flex flex-col items-center justify-center">
              <div className="bg-blue-500/10 p-5 rounded-full mb-6">
                <ShoppingCart className="w-12 h-12 text-blue-500" />
              </div>
              <h2 className="text-xl font-bold mb-2">Your Cart is Empty</h2>
              <p className="text-xs text-muted-foreground max-w-sm mb-8 leading-relaxed">
                Add premium smart purifiers, finishes, and warranty contracts to get started with clean water ownership.
              </p>
              <Button asChild size="lg" className="bg-blue-600 hover:bg-blue-700 text-white font-bold uppercase tracking-wider rounded-xl">
                <Link href="/buy">Shop Purifiers</Link>
              </Button>
            </CardContent>
          </Card>
        ) : (
          /* Cart & Checkout Panel */
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            
            {/* Left Column: Cart List & Totals (7/12 cols) */}
            <div className="lg:col-span-7 flex flex-col gap-6">
              
              {/* Items Card */}
              <Card className="border-0 shadow-lg bg-white/70 dark:bg-white/[0.02] backdrop-blur-2xl rounded-[32px] overflow-hidden">
                <CardContent className="p-6 sm:p-8 space-y-6">
                  <div className="flex justify-between items-center pb-4 border-b border-slate-200/60 dark:border-white/5">
                    <h3 className="font-extrabold text-sm uppercase tracking-wider">Cart Items ({cartCount})</h3>
                    <button onClick={clearCart} className="text-xs text-red-500 hover:text-red-650 font-bold uppercase transition-colors">
                      Clear All
                    </button>
                  </div>

                  <div className="divide-y divide-slate-200/60 dark:divide-white/5 space-y-4">
                    {cartItems.map((item) => (
                      <div key={item.id} className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-4 first:pt-0">
                        <div className="flex items-center gap-4">
                          {/* Image Thumbnail */}
                          <div className="relative w-16 h-16 bg-slate-100 dark:bg-white/5 rounded-xl flex items-center justify-center shrink-0 border border-slate-200/40 dark:border-white/5">
                            <Image src={item.purifier.image} alt={item.purifier.name} fill className="object-contain p-1.5" sizes="64px" />
                          </div>
                          {/* Details */}
                          <div className="text-left">
                            <h4 className="font-black text-sm leading-tight text-slate-900 dark:text-white">{item.purifier.name}</h4>
                            <p className="text-[10px] text-muted-foreground mt-0.5 font-bold uppercase tracking-wider flex items-center gap-2 flex-wrap">
                              <span>🎨 {item.color.name}</span>
                              <span className="opacity-50">|</span>
                              <span>🛡️ {item.warranty.displayName}</span>
                            </p>
                            <span className="text-[10px] font-black text-blue-500 block mt-1.5">₹{item.unitPrice} / unit</span>
                          </div>
                        </div>

                        {/* Adjusters & Delete */}
                        <div className="flex items-center justify-between sm:justify-end gap-6 border-t sm:border-t-0 border-dashed border-slate-200/60 dark:border-white/5 pt-3 sm:pt-0">
                          {/* Counter */}
                          <div className="flex items-center gap-2 border border-slate-200 dark:border-white/10 rounded-xl p-1 bg-slate-50 dark:bg-white/5 select-none shrink-0">
                            <Button
                              type="button"
                              variant="ghost"
                              size="icon"
                              onClick={() => updateQuantity(item.id, item.quantity - 1)}
                              className="w-7 h-7 rounded-lg shrink-0"
                            >
                              <Minus className="w-3.5 h-3.5" />
                            </Button>
                            <span className="w-6 text-center text-xs font-black font-mono">{item.quantity}</span>
                            <Button
                              type="button"
                              variant="ghost"
                              size="icon"
                              onClick={() => updateQuantity(item.id, item.quantity + 1)}
                              className="w-7 h-7 rounded-lg shrink-0"
                            >
                              <Plus className="w-3.5 h-3.5" />
                            </Button>
                          </div>

                          {/* Delete Trigger */}
                          <button
                            onClick={() => removeFromCart(item.id)}
                            className="p-2 text-slate-400 hover:text-red-500 hover:bg-red-500/10 rounded-xl transition-colors shrink-0"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>

              {/* Pricing breakdown summary */}
              <Card className="border-0 shadow-lg bg-white/70 dark:bg-white/[0.02] backdrop-blur-2xl rounded-[32px]">
                <CardContent className="p-6 sm:p-8 space-y-4">
                  <h3 className="font-extrabold text-sm uppercase tracking-wider pb-2 border-b border-slate-200/60 dark:border-white/5">
                    Order Price Summary
                  </h3>
                  
                  <div className="space-y-2 text-xs">
                    <div className="flex justify-between items-center text-muted-foreground">
                      <span>Items Subtotal:</span>
                      <span className="font-bold text-slate-800 dark:text-slate-200">₹{pricing.subtotal}</span>
                    </div>
                    <div className="flex justify-between items-center text-muted-foreground">
                      <span>GST (18%):</span>
                      <span className="font-bold text-slate-800 dark:text-slate-200">₹{Math.round(pricing.gst)}</span>
                    </div>
                    <div className="flex justify-between items-center text-muted-foreground">
                      <span>Delivery & Professional Installation:</span>
                      <span className="font-bold text-emerald-500 flex items-center gap-1.5 uppercase text-[10px]">
                        <CheckCircle className="w-3.5 h-3.5 shrink-0" />
                        Free / Included
                      </span>
                    </div>
                    
                    {pricing.savings > 0 && (
                      <div className="bg-amber-500/10 border border-amber-500/20 text-amber-500 p-2.5 rounded-xl text-[10px] font-black uppercase text-center block">
                        🎫 Congratulations! Total MRP Retail Savings: ₹{Math.round(pricing.savings)}
                      </div>
                    )}

                    <div className="border-t border-slate-200/60 dark:border-white/5 pt-4 flex justify-between items-center mt-2">
                      <div>
                        <span className="text-sm font-extrabold text-slate-800 dark:text-slate-200 block leading-none">Net Total Amount</span>
                        <span className="text-[10px] text-muted-foreground mt-1 block">Taxes and fees included</span>
                      </div>
                      <span className="text-2xl font-black text-blue-500 font-headline">₹{Math.round(pricing.grandTotal)}</span>
                    </div>
                  </div>
                </CardContent>
              </Card>

            </div>

            {/* Right Column: Checkout Delivery Form (5/12 cols) */}
            <div className="lg:col-span-5">
              
              {!user ? (
                /* Non-Authenticated State Warnings */
                <Card className="border border-amber-500/20 bg-amber-500/5 backdrop-blur-2xl rounded-[32px]">
                  <CardContent className="p-8 text-center flex flex-col items-center">
                    <AlertTriangle className="w-10 h-10 text-amber-500 mb-4" />
                    <h3 className="font-extrabold text-md uppercase tracking-wider text-amber-500">Authorization Required</h3>
                    <p className="text-xs text-muted-foreground mt-2 leading-relaxed max-w-xs mb-6">
                      Please log in or register via OTP to fill in address details, apply local mapping, and checkout securely.
                    </p>
                    <Button asChild size="lg" className="w-full bg-blue-600 hover:bg-blue-700 text-white font-bold uppercase tracking-wider rounded-xl">
                      <Link href="/login?redirect=/cart">Log In to Account</Link>
                    </Button>
                  </CardContent>
                </Card>
              ) : (
                /* Authenticated Checkout Form */
                <Card className="border-0 shadow-lg bg-white/70 dark:bg-white/[0.02] backdrop-blur-2xl rounded-[32px] overflow-hidden">
                  <CardContent className="p-6 sm:p-8">
                    <div className="flex items-center gap-2 mb-5 pb-3 border-b border-slate-200/60 dark:border-white/5">
                      <div className="w-2 h-2 rounded-full bg-green-500 animate-pulse shrink-0" />
                      <span className="text-xs font-bold text-slate-400 dark:text-slate-500 uppercase tracking-widest leading-none">
                        Active Checkout Session
                      </span>
                    </div>

                    <form onSubmit={handleCheckoutSubmit} className="space-y-4 text-left">
                      
                      {/* Name */}
                      <div>
                        <Label htmlFor="checkout-name" className="text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider">Full Name</Label>
                        <Input
                          id="checkout-name"
                          required
                          value={fullName}
                          onChange={(e) => setFullName(e.target.value)}
                          placeholder="e.g. Rahul Sharma"
                          className="mt-1 h-10 text-xs"
                          disabled={isSubmitting}
                        />
                      </div>

                      {/* Phone */}
                      <div>
                        <Label htmlFor="checkout-phone" className="text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider">WhatsApp Number</Label>
                        <Input
                          id="checkout-phone"
                          type="tel"
                          required
                          value={phone}
                          onChange={(e) => setPhone(e.target.value.replace(/\D/g, '').slice(0, 10))}
                          placeholder="9876543210"
                          className="mt-1 h-10 text-xs font-semibold"
                          disabled={isSubmitting}
                        />
                      </div>

                      {/* Email */}
                      <div>
                        <Label htmlFor="checkout-email" className="text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider">Email Address</Label>
                        <Input
                          id="checkout-email"
                          type="email"
                          value={email}
                          onChange={(e) => setEmail(e.target.value)}
                          placeholder="name@example.com"
                          className="mt-1 h-10 text-xs"
                          disabled={isSubmitting}
                        />
                      </div>

                      {/* Pin Code & Location Fetch */}
                      <div>
                        <Label htmlFor="checkout-pincode" className="text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider">Pin Code</Label>
                        <div className="flex gap-2 items-center mt-1">
                          <Input
                            id="checkout-pincode"
                            required
                            type="text"
                            inputMode="numeric"
                            maxLength={6}
                            value={pinCode}
                            onChange={(e) => setPinCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                            placeholder="560100"
                            className="flex-1 h-10 text-xs font-mono"
                            disabled={isSubmitting}
                          />
                          <Button
                            type="button"
                            variant="outline"
                            onClick={handleAutoFetchLocation}
                            disabled={isFetchingLocation || isSubmitting}
                            className="shrink-0 h-10 bg-blue-500/5 hover:bg-blue-500/10 border-blue-500/20 text-blue-500 text-xs font-semibold rounded-xl px-4"
                          >
                            {isFetchingLocation ? (
                              <Loader2 className="w-3.5 h-3.5 animate-spin mr-1.5" />
                            ) : (
                              <Compass className="w-3.5 h-3.5 mr-1.5" />
                            )}
                            GPS
                          </Button>
                        </div>
                      </div>

                      {/* Address Text Area */}
                      <div>
                        <Label htmlFor="checkout-address" className="text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider">Installation Address</Label>
                        <Textarea
                          id="checkout-address"
                          required
                          value={address}
                          onChange={(e) => setAddress(e.target.value)}
                          placeholder="Flat/House No, Building, Road and Locality..."
                          rows={3}
                          className="mt-1 text-xs resize-none leading-relaxed"
                          disabled={isSubmitting}
                        />
                      </div>

                      {locationLink && (
                        <div className="p-2 bg-emerald-500/10 border border-emerald-500/20 rounded-xl flex items-center justify-between text-[9px] text-emerald-600 dark:text-emerald-400 font-bold uppercase">
                          <span className="flex items-center gap-1">
                            <CheckCircle className="w-3.5 h-3.5" />
                            GPS pinning attached
                          </span>
                          <a href={locationLink} target="_blank" rel="noopener noreferrer" className="underline">View Link</a>
                        </div>
                      )}

                      {/* Step 5: Payment Selection */}
                      <div className="pt-3">
                        <Label className="text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider">Select Payment Method</Label>
                        <div className="grid grid-cols-3 gap-2 mt-1.5">
                          
                          {/* COD */}
                          <div
                            onClick={() => !isSubmitting && setPaymentMethod('cod')}
                            className={cn(
                              "p-3 rounded-xl border text-center transition-all cursor-pointer flex flex-col items-center justify-center select-none gap-1",
                              paymentMethod === 'cod'
                                ? "border-blue-500 bg-blue-500/5"
                                : "border-slate-200 dark:border-white/5 hover:border-slate-350"
                            )}
                          >
                            <Wallet className="w-4 h-4 text-blue-500" />
                            <span className="text-[9px] font-black uppercase">COD</span>
                          </div>

                          {/* Razorpay */}
                          <div
                            onClick={() => !isSubmitting && setPaymentMethod('razorpay')}
                            className={cn(
                              "p-3 rounded-xl border text-center transition-all cursor-pointer flex flex-col items-center justify-center select-none gap-1",
                              paymentMethod === 'razorpay'
                                ? "border-blue-500 bg-blue-500/5"
                                : "border-slate-200 dark:border-white/5 hover:border-slate-350"
                            )}
                          >
                            <CreditCard className="w-4 h-4 text-blue-500" />
                            <span className="text-[9px] font-black uppercase">Razorpay</span>
                          </div>

                          {/* Cashfree */}
                          <div
                            onClick={() => !isSubmitting && setPaymentMethod('cashfree')}
                            className={cn(
                              "p-3 rounded-xl border text-center transition-all cursor-pointer flex flex-col items-center justify-center select-none gap-1",
                              paymentMethod === 'cashfree'
                                ? "border-blue-500 bg-blue-500/5"
                                : "border-slate-200 dark:border-white/5 hover:border-slate-350"
                            )}
                          >
                            <CreditCard className="w-4 h-4 text-blue-500" />
                            <span className="text-[9px] font-black uppercase">Cashfree</span>
                          </div>

                        </div>
                      </div>

                      {/* Notice Info on COD / PG */}
                      <div className="bg-slate-50 dark:bg-white/[0.02] border border-slate-200/50 dark:border-white/5 p-3.5 rounded-2xl text-[10px] text-muted-foreground leading-normal flex items-start gap-2.5 my-2">
                        <Info className="w-4 h-4 text-blue-500 shrink-0 mt-0.5" />
                        <span>
                          {paymentMethod === 'cod' 
                            ? 'Pay full amount via Cash / UPI at the time of installation. No pre-payment required.'
                            : 'Complete secure authorization online. Razorpay/Cashfree processes inputs instantly.'}
                        </span>
                      </div>

                      {/* Submit checkout CTA */}
                      <Button
                        type="submit"
                        disabled={isSubmitting}
                        className="w-full h-12 rounded-xl text-xs font-bold uppercase tracking-widest bg-blue-600 hover:bg-blue-700 text-white shadow-lg shadow-blue-600/20 active:scale-98 transition-transform mt-4 flex items-center justify-center"
                      >
                        {isSubmitting ? (
                          <>
                            <Loader2 className="w-4 h-4 animate-spin mr-2 shrink-0" />
                            Processing checkout...
                          </>
                        ) : (
                          <>
                            {paymentMethod === 'cod' ? 'Place COD Order' : 'Authorize & Pay Now'}
                            <ArrowRight className="w-4.5 h-4.5 ml-2 shrink-0" />
                          </>
                        )}
                      </Button>

                    </form>
                  </CardContent>
                </Card>
              )}

            </div>

          </div>
        )}

      </div>
    </div>
  );
}
