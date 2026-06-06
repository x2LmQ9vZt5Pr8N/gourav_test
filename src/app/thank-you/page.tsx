'use client';

import { useSearchParams, useRouter } from 'next/navigation';
import { Suspense, useEffect, useMemo, useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { PartyPopper, Loader2, MapPin } from 'lucide-react';
import Link from 'next/link';
import { purifiers, tenureOptions } from '@/config/siteData';
import { getOrderDetails } from '@/app/actions/profile';

function ThankYouContent() {
  const searchParams = useSearchParams();
  const router = useRouter();

  const purifierName = searchParams.get('purifierName');
  const planName = searchParams.get('planName');
  const tenure = searchParams.get('tenure');
  const orderId = searchParams.get('order_id');

  // Retail order state
  const [orderData, setOrderData] = useState<any>(null);
  const [loadingOrder, setLoadingOrder] = useState(false);

  const isTrial = tenure === '7-Day Trial';
  const titleText = orderId 
    ? "Purchase Order Confirmed!" 
    : (isTrial ? "Thank You for Booking a Trial!" : "Thank You for Subscribing!");
  
  const securityDeposit = 1500;

  // Retrieve retail order details if orderId exists
  useEffect(() => {
    if (orderId) {
      setLoadingOrder(true);
      getOrderDetails(orderId).then((res) => {
        if (res.success && res.order) {
          setOrderData(res.order);
        }
        setLoadingOrder(false);
      }).catch(err => {
        console.error(err);
        setLoadingOrder(false);
      });
    }
  }, [orderId]);

  // Validation redirect
  useEffect(() => {
    // If no orderId AND no essential params, redirect to home
    if (!orderId && (!purifierName || !planName || !tenure)) {
      router.replace('/');
    }
  }, [orderId, purifierName, planName, tenure, router]);

  // Pricing calculations for subscription plans
  const subscriptionPricing = useMemo(() => {
    if (orderId || isTrial) {
      return { planPrice: 0, totalAmount: securityDeposit, basePlanPrice: 0, gstAmount: 0 };
    }
    
    if (!purifierName || !planName || !tenure) {
      return { planPrice: 0, totalAmount: securityDeposit, basePlanPrice: 0, gstAmount: 0 };
    }

    const selectedPurifier = purifiers.find(p => p.name === purifierName);
    const selectedTenure = tenureOptions.find(t => t.displayName === tenure);
    
    if (!selectedPurifier || !selectedTenure) {
      return { planPrice: 0, totalAmount: securityDeposit, basePlanPrice: 0, gstAmount: 0 };
    }

    const selectedPlan = selectedPurifier.plans.find(p => p.name === planName);
    const priceDetail = selectedPlan?.tenurePricing[selectedTenure.id];
    
    if (!priceDetail) {
      return { planPrice: 0, totalAmount: securityDeposit, basePlanPrice: 0, gstAmount: 0 };
    }
    
    const calculatedBasePlanPrice = Math.round(priceDetail.pricePerMonth * (priceDetail.payingMonths || selectedTenure.durationMonths));
    const calculatedGstAmount = Math.round(calculatedBasePlanPrice * 0.18);
    const calculatedPlanPrice = calculatedBasePlanPrice + calculatedGstAmount;

    return {
      basePlanPrice: calculatedBasePlanPrice,
      gstAmount: calculatedGstAmount,
      planPrice: calculatedPlanPrice,
      totalAmount: calculatedPlanPrice + securityDeposit
    };
  }, [purifierName, planName, tenure, isTrial, orderId]);

  if (loadingOrder) {
    return (
      <div className="min-h-screen bg-background flex flex-col items-center justify-center text-slate-500">
        <Loader2 className="w-8 h-8 animate-spin text-blue-500 mb-2" />
        <p className="text-xs font-bold uppercase tracking-wider text-slate-400">Loading receipt details...</p>
      </div>
    );
  }

  // If no params match (either retail or subscription), render loading/nothing during redirect
  if (!orderId && (!purifierName || !planName || !tenure)) {
    return null;
  }

  // Compute retail values if loaded
  const isRetail = !!orderData;
  const retailSubtotal = isRetail ? Math.round(orderData.totalAmount / 1.18) : 0;
  const retailGst = isRetail ? Math.round(orderData.totalAmount - retailSubtotal) : 0;

  return (
    <div className="py-8 sm:py-12 bg-background font-body">
      <div className="container mx-auto px-4 sm:px-6 lg:px-8 flex items-center justify-center min-h-[60vh]">
        <Card className="shadow-xl max-w-lg w-full text-center border-slate-200/60 dark:border-white/5 bg-white/70 dark:bg-white/[0.02] backdrop-blur-2xl rounded-[32px] overflow-hidden">
          <CardHeader className="p-6">
            <div className="mx-auto bg-green-100 dark:bg-green-500/10 p-3.5 rounded-full w-fit mb-4">
              <PartyPopper className="w-10 h-10 text-green-600 dark:text-green-500" />
            </div>
            <CardTitle className="font-headline text-2xl text-foreground font-black">{titleText}</CardTitle>
            <CardDescription className="text-sm text-muted-foreground pt-2">
              {isRetail 
                ? "Your retail order has been created. A technician will visit your location to complete installation."
                : "Your request has been received. Our representative will contact and visit you soon."}
            </CardDescription>
          </CardHeader>

          <CardContent className="p-6 pt-0 text-left space-y-4">
            
            {isRetail ? (
              <div className="space-y-4">
                <div className="bg-muted/40 rounded-2xl p-4 border border-slate-200/40 dark:border-white/5 space-y-3">
                  <div className="flex justify-between items-center text-xs font-bold font-mono">
                    <span className="text-slate-400">ORDER REF:</span>
                    <span className="text-blue-500 font-black">#{orderData.orderId}</span>
                  </div>
                  <div className="flex justify-between items-center text-xs font-bold">
                    <span className="text-slate-400">PAYMENT TYPE:</span>
                    <span className="text-foreground uppercase">{orderData.paymentGateway === 'cod' ? 'Cash on Delivery (COD)' : 'Online Payment'}</span>
                  </div>
                  <div className="flex justify-between items-center text-xs font-bold">
                    <span className="text-slate-400">STATUS:</span>
                    <span className="text-emerald-500 uppercase">{orderData.paymentStatus || 'PENDING'}</span>
                  </div>
                </div>

                <div className="bg-muted/40 rounded-2xl p-4 border border-slate-200/40 dark:border-white/5 space-y-3">
                  <h4 className="font-extrabold text-[10px] text-slate-400 dark:text-slate-500 uppercase tracking-widest text-center mb-2">Purchased Products</h4>
                  
                  {orderData.items && orderData.items.length > 0 ? (
                    orderData.items.map((item: any, idx: number) => (
                      <div key={idx} className="flex justify-between items-center text-xs border-b border-slate-200/30 dark:border-white/5 pb-2.5 last:border-b-0 last:pb-0">
                        <div>
                          <span className="font-black text-slate-800 dark:text-slate-200">{item.purifierName}</span>
                          <span className="text-[9px] text-slate-500 block uppercase font-bold mt-0.5">🎨 {item.colorName} | 🛡️ {item.warrantyName}</span>
                        </div>
                        <span className="font-black font-mono">₹{item.unitPrice} x {item.quantity}</span>
                      </div>
                    ))
                  ) : (
                    <div className="flex justify-between items-center text-xs">
                      <div>
                        <span className="font-black text-slate-800 dark:text-slate-200">{orderData.purifierName}</span>
                        <span className="text-[9px] text-slate-500 block uppercase font-bold mt-0.5">🎨 {orderData.colorName} | 🛡️ {orderData.warrantyName}</span>
                      </div>
                      <span className="font-black font-mono">₹{orderData.totalAmount}</span>
                    </div>
                  )}
                </div>

                <div className="bg-primary/5 rounded-2xl p-5 border border-primary/10 space-y-3">
                  <h4 className="font-extrabold text-[10px] text-blue-500 uppercase tracking-widest text-center mb-2">Payment Receipt Summary</h4>
                  <div className="flex justify-between items-center text-xs text-muted-foreground">
                    <span>Items Subtotal:</span>
                    <span className="font-medium text-foreground font-mono">₹{retailSubtotal}</span>
                  </div>
                  <div className="flex justify-between items-center text-xs text-muted-foreground">
                    <span>GST (18%):</span>
                    <span className="font-medium text-foreground font-mono">₹{retailGst}</span>
                  </div>
                  <div className="flex justify-between items-center text-xs text-muted-foreground">
                    <span>Delivery & Installation Charge:</span>
                    <span className="font-bold text-emerald-500 uppercase text-[9px]">Free</span>
                  </div>
                  <hr className="border-border my-2" />
                  <div className="flex justify-between items-center text-sm font-black">
                    <span className="text-foreground">Total Price Amount:</span>
                    <span className="text-blue-500 text-base font-mono">₹{orderData.totalAmount}</span>
                  </div>
                </div>

                <div className="bg-muted/40 rounded-2xl p-4 border border-slate-200/40 dark:border-white/5 flex gap-2.5">
                  <MapPin className="w-4 h-4 text-slate-400 mt-0.5 shrink-0" />
                  <div className="text-xs font-medium">
                    <span className="font-extrabold text-slate-400 block text-[9px] uppercase tracking-wider mb-0.5">Installation Address</span>
                    {orderData.name} | Pin: {orderData.pincode}
                    <p className="text-slate-500 mt-1 leading-relaxed">{orderData.address}</p>
                  </div>
                </div>

                <div className="flex flex-col sm:flex-row gap-3 pt-3">
                  <Button asChild variant="outline" className="w-full sm:w-1/2 rounded-xl text-xs font-bold uppercase tracking-wider h-11">
                    <Link href="/">Back to Home</Link>
                  </Button>
                  <Button asChild className="w-full sm:w-1/2 rounded-xl text-xs font-bold uppercase tracking-wider bg-blue-600 hover:bg-blue-700 text-white h-11">
                    <Link href="/profile">Track Deliveries</Link>
                  </Button>
                </div>

              </div>
            ) : (
              <div className="space-y-4">
                <div className="bg-muted/50 rounded-2xl p-4 border border-slate-200/40 dark:border-white/5 space-y-3">
                  <h3 className="font-semibold text-center text-foreground mb-3 text-sm">Your Selection</h3>
                  <div className="flex justify-between items-center text-xs font-bold">
                    <span className="text-muted-foreground">Purifier:</span>
                    <span className="text-foreground">{purifierName}</span>
                  </div>
                  <div className="flex justify-between items-center text-xs font-bold">
                    <span className="text-muted-foreground">Plan:</span>
                    <span className="text-foreground">{planName}</span>
                  </div>
                  <div className="flex justify-between items-center text-xs font-bold">
                    <span className="text-muted-foreground">Selection:</span>
                    <span className="text-foreground">{tenure}</span>
                  </div>
                </div>
                
                <div className="bg-primary/5 rounded-2xl p-5 border border-primary/10 space-y-3">
                  <h3 className="font-semibold text-center text-primary mb-3 text-sm">Payment Details</h3>
                  <div className="flex justify-between items-center text-xs text-muted-foreground">
                    <span>Plan Base Amount:</span>
                    <span className="font-medium text-foreground font-mono">₹{subscriptionPricing.basePlanPrice.toLocaleString()}</span>
                  </div>
                  <div className="flex justify-between items-center text-xs text-muted-foreground">
                    <span>GST (18%):</span>
                    <span className="font-medium text-foreground font-mono">₹{subscriptionPricing.gstAmount.toLocaleString()}</span>
                  </div>
                  <div className="flex justify-between items-center text-xs font-bold">
                    <span className="text-muted-foreground">Plan Total Amount:</span>
                    <span className="text-foreground font-mono">₹{subscriptionPricing.planPrice.toLocaleString()}</span>
                  </div>
                  <div className="flex justify-between items-center text-xs text-muted-foreground">
                    <span>Security Deposit (100% Refundable):</span>
                    <span className="font-medium text-foreground font-mono">₹{securityDeposit.toLocaleString()}</span>
                  </div>
                  <hr className="border-border my-2" />
                  <div className="flex justify-between items-center text-sm font-black">
                    <span className="text-foreground">Total to pay on installation:</span>
                    <span className="text-primary text-base font-mono">₹{subscriptionPricing.totalAmount.toLocaleString()}</span>
                  </div>
                </div>

                <div className="flex flex-col sm:flex-row gap-3 pt-3">
                  <Button asChild variant="outline" className="w-full sm:w-1/2 rounded-xl text-xs font-bold uppercase tracking-wider h-11">
                    <Link href="/">Back to Home</Link>
                  </Button>
                  <Button asChild className="w-full sm:w-1/2 rounded-xl text-xs font-bold uppercase tracking-wider bg-blue-600 hover:bg-blue-700 text-white h-11">
                    <Link href="/profile">Track Installation</Link>
                  </Button>
                </div>
              </div>
            )}

          </CardContent>
        </Card>
      </div>
    </div>
  );
}

export default function ThankYouPage() {
  return (
    <Suspense fallback={<div>Loading...</div>}>
      <ThankYouContent />
    </Suspense>
  )
}
