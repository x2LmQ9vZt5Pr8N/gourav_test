
"use client";

import { useState, useEffect } from 'react';
import { useForm, type SubmitHandler } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useRouter } from 'next/navigation';
import {
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
  DialogClose,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Checkbox } from "@/components/ui/checkbox";
import { useToast } from '@/hooks/use-toast';
import { saveSubscription } from '@/app/actions/subscribe';
import { saveFreeTrial } from '@/app/actions/freeTrial';
import type { TenureOption } from '@/lib/types';
import { Loader2, MapPin, ExternalLink, Tag, Ticket } from 'lucide-react';
import { cn } from '@/lib/utils';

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

const subscriptionFormSchema = z.object({
  name: z.string().min(2, { message: "Name must be at least 2 characters." }),
  email: z.string().email({ message: "Please enter a valid email address." }),
  phone: z.string().regex(/^[6-9]\d{9}$/, { message: "Please enter a valid 10-digit Indian mobile number." }),
  location: z.string().url({ message: "Please auto-fetch a valid location link." }).optional().or(z.literal('')),
  pinCode: z.string().regex(/^\d{6}$/, "Please enter a valid 6-digit pin code."),
  address: z.string().min(10, { message: "Please enter a full installation address." }),
  purifierName: z.string(),
  planName: z.string(),
  tenure: z.string(),
});

type SubscriptionFormValues = z.infer<typeof subscriptionFormSchema>;

interface SubscriptionDialogProps {
  purifierContextName?: string;
  planName: string;
  tenure: TenureOption;
  totalPrice: number;
  cityName?: string;
  onSubscriptionSuccess: () => void;
  regionEnabled?: boolean;
  paymentGateways?: any;
  partialPayment?: any;
}

const cityPlaceholders: Record<string, { name: string; email: string; phone: string; address: string }> = {
  'delhi': { name: 'Vikas Gupta', email: 'vikas@gmail.com', phone: '7979784087', address: 'B-12, Lajpat Nagar, New Delhi' },
  'bengaluru': { name: 'Rajesh Nair', email: 'rajesh@gmail.com', phone: '7979784087', address: '3rd Cross, Koramangala, Bengaluru' },
  'mumbai': { name: 'Priya Deshmukh', email: 'priya@gmail.com', phone: '7979784087', address: 'A-404, Andheri West, Mumbai' },
  'hyderabad': { name: 'Srinivas Reddy', email: 'srinivas@gmail.com', phone: '7979784087', address: 'Plot 5, Jubilee Hills, Hyderabad' },
  'chennai': { name: 'Karthik Subramanian', email: 'karthik@gmail.com', phone: '7979784087', address: '12, T Nagar, Chennai' },
  'pune': { name: 'Amit Kulkarni', email: 'amit@gmail.com', phone: '7979784087', address: 'Flat 8, Kothrud, Pune' },
  'kolkata': { name: 'Sourav Banerjee', email: 'sourav@gmail.com', phone: '7979784087', address: '14/2, Salt Lake, Kolkata' },
  'jaipur': { name: 'Mahesh Sharma', email: 'mahesh@gmail.com', phone: '7979784087', address: 'C-Scheme, Jaipur' },
  'lucknow': { name: 'Anurag Mishra', email: 'anurag@gmail.com', phone: '7979784087', address: 'Gomti Nagar, Lucknow' },
  'ahmedabad': { name: 'Darshan Patel', email: 'darshan@gmail.com', phone: '7979784087', address: 'Satellite Road, Ahmedabad' },
  'chandigarh': { name: 'Harpreet Singh', email: 'harpreet@gmail.com', phone: '7979784087', address: 'Sector 17, Chandigarh' },
  'patna': { name: 'Ravi Kumar', email: 'ravi@gmail.com', phone: '7979784087', address: 'Boring Road, Patna' },
  'ranchi': { name: 'Deepak Oraon', email: 'deepak@gmail.com', phone: '7979784087', address: 'Main Road, Ranchi' },
  'bokaro': { name: 'Sunil Tiwari', email: 'sunil@gmail.com', phone: '7979784087', address: 'Sector 4, Bokaro Steel City' },
  'bokaro steel city': { name: 'Sunil Tiwari', email: 'sunil@gmail.com', phone: '7979784087', address: 'Sector 4, Bokaro Steel City' },
  'noida': { name: 'Ankit Verma', email: 'ankit@gmail.com', phone: '7979784087', address: 'Sector 62, Noida' },
  'gurgaon': { name: 'Rohit Taneja', email: 'rohit@gmail.com', phone: '7979784087', address: 'DLF Phase 3, Gurgaon' },
};

const defaultPlaceholder = { name: 'Sonu Sharma', email: 'official@droppurity.in', phone: '7979784087', address: 'Flat No, Building, Street...' };

export default function SubscriptionDialog({ 
  purifierContextName, 
  planName, 
  tenure, 
  totalPrice, 
  cityName, 
  onSubscriptionSuccess,
  regionEnabled = true,
  paymentGateways = { razorpay: true, cashfree: false },
  partialPayment = { enabled: false, amount: 0 }
}: SubscriptionDialogProps) {
  const { toast } = useToast();
  const router = useRouter();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isFetchingLocation, setIsFetchingLocation] = useState(false);
  const [isPartialSelect, setIsPartialSelect] = useState<boolean>(!!(partialPayment && partialPayment.enabled));

  const ph = (cityName ? cityPlaceholders[cityName.toLowerCase()] : null) || defaultPlaceholder;

  const { register, handleSubmit, formState: { errors }, reset, setValue, watch } = useForm<SubscriptionFormValues>({
    resolver: zodResolver(subscriptionFormSchema),
    defaultValues: {
      purifierName: purifierContextName || 'N/A',
      planName: planName,
      tenure: tenure.displayName,
      name: '',
      email: '',
      phone: '',
      location: '',
      pinCode: '',
      address: '',
    }
  });
  
  const addressValue = watch('address');

  const handleFetchLocation = () => {
    setIsFetchingLocation(true);
    if (typeof window !== "undefined" && navigator.geolocation) {
        navigator.geolocation.getCurrentPosition(
        async (position) => {
            try {
              const { latitude, longitude } = position.coords;
              const locationUrl = `https://www.google.com/maps/search/?api=1&query=${latitude},${longitude}`;
              setValue('location', locationUrl, { shouldValidate: true });

              const response = await fetch(`https://nominatim.openstreetmap.org/reverse?format=json&lat=${latitude}&lon=${longitude}&zoom=18&addressdetails=1`, {
                headers: { 
                    'Accept-Language': 'en',
                    'User-Agent': 'Droppurity-Web/1.0 (official@droppurity.in)'
                }
              });
              if (!response.ok) throw new Error(`HTTP error! status: ${response.status}`);
              const data = await response.json();
              if (data && data.address) {
                const fetchedPin = data.address.postcode || '';
                if (fetchedPin && fetchedPin.length >= 6) {
                    setValue('pinCode', fetchedPin.replace(/\D/g, '').slice(0, 6), { shouldValidate: true });
                }
                setValue('address', data.display_name || 'Location fetched');
              }
            } catch (error) {
              console.error('Reverse geocoding failed:', error);
            } finally {
              setIsFetchingLocation(false);
            }
        },
        (error) => {
            setIsFetchingLocation(false);
            toast({
              variant: "destructive",
              title: "Location Error",
              description: "Could not fetch location. Please grant permission.",
            });
        }
        );
    } else {
        setIsFetchingLocation(false);
        toast({
            variant: "destructive",
            title: "Unsupported Browser",
            description: "Your browser does not support Geolocation.",
        });
    }
  };


  const onSubmit: SubmitHandler<SubscriptionFormValues> = async (data) => {
    setIsSubmitting(true);
    
    // Case 1: Non-Operational Region (Zero-Cost Pre-Booking Fallback)
    if (!regionEnabled) {
      try {
        const payload = {
          name: data.name,
          phone: data.phone,
          email: data.email,
          location: data.location || '',
          pinCode: data.pinCode,
          address: data.address ? `${data.address} - Pin: ${data.pinCode}` : data.pinCode,
          purifierName: data.purifierName,
          planName: data.planName,
          tenure: data.tenure,
          city: cityName || 'Delhi',
        };
        const result = await saveFreeTrial(payload);
        if (result.success) {
          toast({
            title: "Pre-Booking Successful!",
            description: "No payment required. We will reach out once operations launch!",
          });
          const queryParams = new URLSearchParams({
            purifierName: data.purifierName,
            planName: data.planName,
            tenure: '7-Day Trial', // sets visual trial modes
          }).toString();
          router.push(`/thank-you?${queryParams}`);
        } else {
          toast({
            variant: "destructive",
            title: "Pre-Booking Failed",
            description: result.message || "An unexpected error occurred.",
          });
          setIsSubmitting(false);
        }
      } catch (err: any) {
        toast({
          variant: "destructive",
          title: "Pre-Booking Failed",
          description: err.message || "Server connection lost.",
        });
        setIsSubmitting(false);
      }
      return;
    }

    // Case 2: Operational Region (Razorpay / Cashfree Partial Payment)
    try {
      const planTotal = totalPrice;
      const gstAmount = planTotal * 0.18;
      const securityDeposit = 1500;
      const finalTotalAmount = planTotal + gstAmount + securityDeposit;
      
      const isPartial = !!(partialPayment && partialPayment.enabled && isPartialSelect);
      const onlineAmount = isPartial ? (partialPayment.amount || 100) : finalTotalAmount;
      const activeGateway = paymentGateways.cashfree ? 'cashfree' : 'razorpay';

      const orderBody = {
        name: data.name,
        email: data.email,
        phone: data.phone,
        address: data.address ? `${data.address} - Pin: ${data.pinCode}` : data.pinCode,
        city: cityName || 'Bengaluru',
        pincode: data.pinCode,
        purifierId: purifierContextName ? purifierContextName.toLowerCase().replace(/ /g, '-') : 'droppurity-ro-plus',
        purifierName: data.purifierName,
        planName: data.planName,
        tenure: data.tenure,
        colorId: 'default',
        colorName: 'Standard',
        warrantyId: '1year',
        warrantyName: '1 Year Warranty',
        totalAmount: onlineAmount,
        paymentGateway: activeGateway,
        isPartial: isPartial,
        originalPlanPrice: finalTotalAmount,
      };

      const orderRes = await fetch('/api/buy/order', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(orderBody),
      });

      if (!orderRes.ok) {
        const errText = await orderRes.text();
        throw new Error(`Order endpoint failed with status ${orderRes.status}: ${errText}`);
      }

      const orderResult = await orderRes.json();
      if (!orderResult.success) {
        throw new Error(orderResult.error || 'Failed to initialize payment order');
      }

      const dbOrderId = orderResult.orderId;

      if (activeGateway === 'razorpay') {
        const scriptLoaded = await loadScript('https://checkout.razorpay.com/v1/checkout.js');
        if (!scriptLoaded) {
          throw new Error('Failed to load Razorpay payment SDK');
        }

        const options = {
          key: orderResult.keyId || process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID || 'rzp_test_SsUhFwyfN8SOLY',
          amount: onlineAmount * 100,
          currency: 'INR',
          name: 'Drop Purity',
          description: `${data.purifierName} Deposit`,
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
                  description: "Order confirmed. Welcome to Drop Purity!",
                });
                const queryParams = new URLSearchParams({
                  purifierName: data.purifierName,
                  planName: data.planName,
                  tenure: data.tenure,
                  order_id: dbOrderId,
                }).toString();
                router.push(`/thank-you?${queryParams}`);
              } else {
                toast({
                  variant: "destructive",
                  title: "Payment Verification Failed",
                  description: verifyResult.error || "An error occurred verifying payment.",
                });
                setIsSubmitting(false);
              }
            } catch (e: any) {
              console.error(e);
              toast({
                variant: "destructive",
                title: "Verification Error",
                description: e.message || "An exception occurred during verification.",
              });
              setIsSubmitting(false);
            }
          },
          prefill: {
            name: data.name,
            email: data.email,
            contact: data.phone,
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
      } else if (activeGateway === 'cashfree') {
        const scriptLoaded = await loadScript('https://sdk.cashfree.com/js/v3/cashfree.js');
        if (!scriptLoaded) {
          throw new Error('Failed to load Cashfree payment SDK');
        }

        const cashfree = new (window as any).Cashfree({
          mode: process.env.NEXT_PUBLIC_CASHFREE_ENV === 'production' || process.env.CASHFREE_ENV === 'production' ? 'production' : 'sandbox',
        });

        cashfree.checkout({
          paymentSessionId: orderResult.paymentSessionId,
          redirectTarget: "_self",
        });
      } else {
        throw new Error('Unsupported active payment gateway configured');
      }

    } catch (error: any) {
      console.error('Payment checkout failed:', error);
      toast({
        variant: "destructive",
        title: "Checkout Failed",
        description: error.message || "Could not complete transaction checkout.",
      });
      setIsSubmitting(false);
    }
  };

  return (
    <DialogContent className="sm:max-w-[480px] md:max-w-[750px] lg:max-w-[850px] p-0 overflow-hidden max-h-[90vh] flex flex-col justify-center" onInteractOutside={(e) => {
        if (isSubmitting) {
            e.preventDefault();
        }
    }}>
      <div className="grid grid-cols-1 md:grid-cols-2 max-h-[75vh] md:max-h-[82vh] overflow-y-auto w-full scrollbar-thin">
        
        {/* Left Column: Context & Summary */}
        <div className="p-4 md:p-5 bg-muted/40 border-b md:border-b-0 md:border-r border-border/60 flex flex-col justify-start">
      <DialogHeader className="text-left">
        <DialogTitle className="text-lg md:text-xl font-bold tracking-tight">
          {regionEnabled ? `Subscribe to ${purifierContextName}` : `Request a Callback in ${cityName || 'Your City'}`}
        </DialogTitle>
        <DialogDescription className="mt-1 leading-normal text-xs md:text-sm">
          {regionEnabled 
            ? <>You're choosing the <strong className="text-foreground font-semibold">{planName}</strong> plan for <strong className="text-foreground font-semibold">{tenure.displayName}</strong>.</>
            : `We are launching Droppurity water services in your area soon! Leave a callback request below.`}
        </DialogDescription>
      </DialogHeader>
      
      {(() => {
        if (!regionEnabled) {
          return (
            <div className="bg-background p-4 rounded-xl mt-4 border border-[#bfdbfe] bg-[#f0f7ff] shadow-sm animate-fade-in">
              <h3 className="font-semibold text-blue-800 text-sm mb-2.5 flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-blue-500 animate-pulse"></span>
                Quick Callback Registration
              </h3>
              <p className="text-xs text-blue-900 mb-3.5 leading-relaxed font-medium">
                Our support team is active and ready! Leave your contact details on the right and we will call you back to activate your free trial request in <strong className="text-blue-950">{cityName || 'your city'}</strong>.
              </p>
              <div className="space-y-2 text-xs text-blue-800/80 pt-2 border-t border-[#bfdbfe]/50">
                 <div className="flex items-center gap-2">
                   <span className="w-1 h-1 rounded-full bg-blue-500"></span>
                   <span><strong>No payment required</strong> today.</span>
                 </div>
                 <div className="flex items-center gap-2">
                   <span className="w-1 h-1 rounded-full bg-blue-500"></span>
                   <span>Our representative will contact you within 2 hours.</span>
                 </div>
                 <div className="flex items-center gap-2">
                   <span className="w-1 h-1 rounded-full bg-blue-500"></span>
                   <span>Customized planning & queries answered live.</span>
                 </div>
              </div>
            </div>
          );
        }

        const planTotal = totalPrice;
        const gstAmount = planTotal * 0.18;
        const securityDeposit = 1500;
        const finalTotalAmount = planTotal + gstAmount + securityDeposit;
        
        const isPartial = !!(partialPayment && partialPayment.enabled && isPartialSelect);
        const onlineAmount = isPartial ? (partialPayment.amount || 100) : finalTotalAmount;
        const codBalance = isPartial ? (finalTotalAmount - onlineAmount) : 0;

        return (
          <div className="bg-background p-4 rounded-xl mt-4 border border-border/80 shadow-sm animate-fade-in">
            <h3 className="font-semibold text-foreground text-sm mb-3">Order Summary</h3>
            <div className="space-y-2.5 text-xs md:text-sm">
               <div className="flex justify-between items-center text-muted-foreground">
                 <span>Plan ({tenure.displayName})</span>
                 <span className="font-medium text-foreground">₹{Math.round(planTotal)}</span>
               </div>
               <div className="flex justify-between items-center text-muted-foreground">
                 <span>GST (18%)</span>
                 <span className="font-medium text-foreground">₹{Math.round(gstAmount)}</span>
               </div>
               <div className="flex justify-between items-center text-muted-foreground">
                 <span>Security Deposit <span className="text-[10px] text-dynamic-accent/80 ml-1 font-normal opacity-85">(100% Refundable)</span></span>
                 <span className="font-medium text-foreground">₹{securityDeposit}</span>
               </div>
               
               {isPartial ? (
                 <div className="border-t border-border pt-2.5 mt-3 space-y-2">
                   <div className="flex justify-between items-center text-muted-foreground text-xs">
                     <span>Total Price Bundle:</span>
                     <span className="font-medium text-foreground">₹{Math.round(finalTotalAmount)}</span>
                   </div>
                   <div className="flex justify-between items-center font-bold text-foreground">
                     <span className="text-xs">Payable Deposit Now:</span>
                     <span className="text-base text-dynamic-accent">₹{onlineAmount}</span>
                   </div>
                   <div className="flex justify-between items-center text-xs font-semibold text-green-700 bg-green-50 p-2 rounded border border-green-100/80">
                     <span>Balance Due on Installation (COD):</span>
                     <span>₹{Math.round(codBalance)}</span>
                   </div>
                 </div>
               ) : (
                 <div className="border-t border-border pt-2.5 mt-3 flex justify-between items-center font-bold text-foreground">
                   <span className="text-sm md:text-base">Total Payable</span>
                   <span className="text-xl md:text-2xl text-dynamic-accent">₹{Math.round(finalTotalAmount)}</span>
                 </div>
               )}
            </div>
          </div>
        );
      })()}
      </div>

      {/* Right Column: Form Inputs */}
      <div className="p-4 md:p-5 flex flex-col justify-between">
          <form onSubmit={handleSubmit(onSubmit)} className="space-y-3 flex-grow flex flex-col justify-between">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <div>
            <Label htmlFor="sd-name">Full Name</Label>
            <Input id="sd-name" {...register("name")} placeholder={ph.name} className="mt-1 h-9 text-xs" disabled={isSubmitting} />
            {errors.name && <p className="text-[10px] text-destructive mt-0.5">{errors.name.message}</p>}
          </div>
          <div>
            <Label htmlFor="sd-phone">Phone Number</Label>
            <Input id="sd-phone" type="tel" {...register("phone")} placeholder={ph.phone} className="mt-1 h-9 text-xs" disabled={isSubmitting} />
            {errors.phone && <p className="text-[10px] text-destructive mt-0.5">{errors.phone.message}</p>}
          </div>
        </div>
        <div>
          <Label htmlFor="sd-email">Email Address</Label>
          <Input id="sd-email" type="email" {...register("email")} placeholder={ph.email} className="mt-1 h-9 text-xs" disabled={isSubmitting} />
          {errors.email && <p className="text-[10px] text-destructive mt-0.5">{errors.email.message}</p>}
        </div>
        
        <div>
            <Label htmlFor="sd-pincode">Pin Code</Label>
            <div className="flex gap-2 items-center mt-1">
                <Input id="sd-pincode" type="text" inputMode="numeric" maxLength={6} {...register("pinCode")} placeholder="110001" className="flex-1 h-9 text-xs" disabled={isSubmitting} />
                <Button
                type="button"
                variant="outline"
                onClick={handleFetchLocation}
                disabled={isFetchingLocation || isSubmitting}
                className="shrink-0 h-9 bg-[#f4f8ff] hover:bg-[#e6f0ff] text-[#2563eb] border-[#bfdbfe] shadow-sm px-3.5 text-xs font-semibold"
                >
                {isFetchingLocation ? <Loader2 className="mr-2 h-3.5 w-3.5 animate-spin" /> : <MapPin className="mr-2 h-3.5 w-3.5" />}
                Auto-fetch Address
                </Button>
            </div>
            {errors.pinCode && <p className="text-[10px] text-destructive mt-0.5">{errors.pinCode.message}</p>}
        </div>
        
        <div>
            <Label htmlFor="sd-address">Installation Address</Label>
            <Textarea
              id="sd-address"
              {...register("address")}
              placeholder={`Your full address in ${cityName || 'your city'} (e.g., ${ph.address})`}
              rows={2}
              className="mt-1 resize-none text-xs"
              disabled={isSubmitting}
            />
            {errors.address && <p className="text-[10px] text-destructive mt-0.5">{errors.address.message}</p>}
            {addressValue && (
                <p className="text-[10px] text-green-600 font-medium mt-0.5">
                    Area: {addressValue} ✅
                </p>
            )}
            <input type="hidden" {...register("location")} />
        </div>

        {regionEnabled && partialPayment && partialPayment.enabled && (
          <div 
            onClick={() => {
              if (isSubmitting) return;
              const nextState = !isPartialSelect;
              setIsPartialSelect(nextState);
              if (nextState) {
                toast({
                  title: "🎫 Partial Payment Applied!",
                  description: `Pay only ₹${partialPayment.amount || 100} now, rest on installation (COD).`,
                });
              } else {
                toast({
                  title: "Full Payment Selected",
                  description: `You will pay the full amount online.`,
                });
              }
            }}
            className={cn(
              "relative flex items-center justify-between p-3 rounded-xl border border-dashed transition-all duration-300 select-none cursor-pointer my-1.5 overflow-hidden",
              isPartialSelect 
                ? "border-blue-500 bg-[#f0f7ff] shadow-sm hover:bg-[#e6f0ff]/80" 
                : "border-blue-200 hover:border-blue-300 bg-[#f0f7ff]/20 hover:bg-[#f0f7ff]/40"
            )}
          >
            {/* Left Notch */}
            <div className={cn(
              "absolute -left-1.5 top-1/2 -translate-y-1/2 w-3 h-4 bg-background border rounded-r-full z-10 transition-colors duration-300",
              isPartialSelect ? "border-blue-500" : "border-blue-200"
            )} />
            
            {/* Right Notch */}
            <div className={cn(
              "absolute -right-1.5 top-1/2 -translate-y-1/2 w-3 h-4 bg-background border rounded-l-full z-10 transition-colors duration-300",
              isPartialSelect ? "border-blue-500" : "border-blue-200"
            )} />

            <div className="flex items-center space-x-3 pr-2 pl-1.5">
              {/* Radio Circle */}
              <div className="shrink-0 flex items-center justify-center">
                <div className={cn(
                  "w-4 h-4 rounded-full border flex items-center justify-center transition-all duration-300",
                  isPartialSelect 
                    ? "border-blue-600 bg-blue-600 text-white" 
                    : "border-blue-300 bg-background"
                )}>
                  {isPartialSelect && (
                    <div className="w-1.5 h-1.5 rounded-full bg-white" />
                  )}
                </div>
              </div>

              <div className="text-left pr-2 border-r border-dashed border-blue-200/80">
                <div className="flex items-center gap-1.5">
                  <Ticket className={cn("w-3.5 h-3.5 shrink-0", isPartialSelect ? "text-blue-600" : "text-blue-400")} />
                  <span className={cn("text-[9px] font-bold tracking-wide uppercase", isPartialSelect ? "text-blue-700" : "text-blue-500")}>
                    PARTIAL100 COUPON
                  </span>
                </div>
                <p className={cn("text-xs font-semibold mt-0.5 leading-tight", isPartialSelect ? "text-blue-900" : "text-foreground/90")}>
                  Pay Partial Booking Deposit (₹{partialPayment.amount || 100}) now. Rest on installation (COD).
                </p>
              </div>
            </div>
            
            <div className="shrink-0 pl-2">
              <div className={cn(
                "px-2.5 py-1 text-[9px] font-bold uppercase tracking-wider rounded-md border transition-all duration-300 select-none",
                isPartialSelect 
                  ? "bg-blue-600 text-white border-blue-600 shadow-sm" 
                  : "bg-background text-blue-500 border-blue-200 hover:bg-blue-50"
              )}>
                {isPartialSelect ? "Applied" : "Apply"}
              </div>
            </div>
          </div>
        )}

        <div className="mt-auto pt-3">
            <DialogFooter className="gap-2 sm:gap-0">
              <DialogClose asChild>
                <Button type="button" variant="outline" className="h-10 text-xs" disabled={isSubmitting}>Cancel</Button>
              </DialogClose>
              <Button type="submit" className="bg-dynamic-accent hover:bg-dynamic-accent/90 h-10 text-xs w-full sm:w-auto" disabled={isSubmitting}>
                 {isSubmitting && <Loader2 className="mr-2 h-3.5 w-3.5 animate-spin" />}
                 {regionEnabled ? "Confirm Subscription" : "Request Callback"}
              </Button>
            </DialogFooter>
        </div>
      </form>
      </div>
     </div>
    </DialogContent>
  );
}
