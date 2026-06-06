'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { 
  User as UserIcon, 
  Mail, 
  MapPin, 
  Compass, 
  Loader2, 
  Package, 
  Clock, 
  Truck, 
  CheckCircle2, 
  Calendar, 
  ChevronDown, 
  ChevronUp, 
  LogOut,
  Sparkles,
  Map,
  BadgeAlert,
  ArrowLeft
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { useToast } from '@/hooks/use-toast';
import { getUserProfile, updateUserProfile, getUserOrders } from '@/app/actions/profile';

export default function ProfilePage() {
  const router = useRouter();
  const { toast } = useToast();

  // Session & User Info
  const [user, setUser] = useState<any>(null);
  const [sessionLoading, setSessionLoading] = useState(true);

  // Edit fields
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [address, setAddress] = useState('');
  const [locationLink, setLocationLink] = useState('');

  // Operations
  const [isUpdating, setIsUpdating] = useState(false);
  const [isFetchingLocation, setIsFetchingLocation] = useState(false);
  const [orders, setOrders] = useState<any[]>([]);
  const [ordersLoading, setOrdersLoading] = useState(true);
  const [expandedOrderId, setExpandedOrderId] = useState<string | null>(null);

  // Verify auth on mount
  useEffect(() => {
    const storedUser = localStorage.getItem('droppurity_user');
    if (!storedUser) {
      toast({
        variant: "destructive",
        title: "Session Expired",
        description: "Please log in to access your profile settings.",
      });
      router.push('/login?redirect=/profile');
      return;
    }
    
    try {
      const parsed = JSON.parse(storedUser);
      setUser(parsed);
      setFullName(parsed.fullName || '');
      setEmail(parsed.email || '');
      setAddress(parsed.address || '');
      setLocationLink(parsed.locationLink || '');
      
      // Fetch orders
      fetchUserOrders(parsed.phone);
    } catch (e) {
      console.error(e);
      router.push('/login?redirect=/profile');
    } finally {
      setSessionLoading(false);
    }
  }, [router, toast]);

  // Fetch orders from database action
  const fetchUserOrders = async (phone: string) => {
    setOrdersLoading(true);
    try {
      const res = await getUserOrders(phone);
      if (res.success && res.orders) {
        setOrders(res.orders);
        // Expand the first active order by default if it exists
        if (res.orders.length > 0) {
          setExpandedOrderId(res.orders[0].orderId);
        }
      }
    } catch (e) {
      console.error('Failed to load orders:', e);
    } finally {
      setOrdersLoading(false);
    }
  };

  // Location GPS fetching
  const handleAutoFetchLocation = () => {
    if (typeof window === "undefined" || !navigator.geolocation) {
      toast({
        variant: "destructive",
        title: "Not Supported",
        description: "GPS is not supported by your browser.",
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
            if (data && data.display_name) {
              setAddress(data.display_name);
              toast({
                title: "Location Updated",
                description: "GPS address coordinates resolved successfully!",
              });
            }
          }
        } catch (e) {
          console.error(e);
          toast({
            title: "GPS Fetched",
            description: "Location coordinates saved. You can edit the address box manually.",
          });
        } finally {
          setIsFetchingLocation(false);
        }
      },
      (error) => {
        setIsFetchingLocation(false);
        toast({
          variant: "destructive",
          title: "GPS Error",
          description: error.message || "Failed to retrieve coordinates. Allow permissions.",
        });
      },
      { enableHighAccuracy: true, timeout: 8000 }
    );
  };

  // Save Settings Updates
  const handleUpdateProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!fullName || !address) {
      toast({
        variant: "destructive",
        title: "Validation Error",
        description: "Full name and delivery address are mandatory.",
      });
      return;
    }

    setIsUpdating(true);
    try {
      const res = await updateUserProfile({
        phone: user.phone,
        fullName,
        email: email || undefined,
        address,
        locationLink: locationLink || undefined
      });

      if (res.success && res.user) {
        // Sync local storage
        localStorage.setItem('droppurity_user', JSON.stringify({
          ...user,
          fullName: res.user.fullName,
          email: res.user.email,
          address: res.user.address,
          locationLink: res.user.locationLink
        }));
        setUser(JSON.parse(localStorage.getItem('droppurity_user')!));
        toast({
          title: "Profile Saved",
          description: "Your settings and delivery information have been updated.",
        });
      } else {
        throw new Error(res.message || 'Profile save failed');
      }
    } catch (err: any) {
      toast({
        variant: "destructive",
        title: "Update Failed",
        description: err.message || "Something went wrong saving settings.",
      });
    } finally {
      setIsUpdating(false);
    }
  };

  // Logout session
  const handleLogout = () => {
    localStorage.removeItem('droppurity_user');
    toast({
      title: "Logged Out",
      description: "You have been logged out of your session.",
    });
    router.push('/rent');
    // reload header states
    setTimeout(() => {
      window.location.reload();
    }, 100);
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
      {/* Decorative Orbs */}
      <div className="absolute top-[-10%] left-[-15%] w-[500px] h-[500px] bg-blue-500/5 blur-[120px] rounded-full pointer-events-none" />
      <div className="absolute bottom-[-10%] right-[-15%] w-[500px] h-[500px] bg-indigo-500/5 blur-[120px] rounded-full pointer-events-none" />

      <div className="max-w-6xl mx-auto mt-6">
        
        {/* Header Dashboard */}
        <header className="mb-10 flex flex-col sm:flex-row justify-between items-center gap-4 text-center sm:text-left">
          <div>
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-blue-500/10 text-blue-500 text-[10px] font-bold uppercase tracking-wider mb-2">
              <Sparkles className="w-3.5 h-3.5" />
              Customer Dashboard
            </div>
            <h1 className="text-3xl font-extrabold tracking-tight">Welcome, {user.fullName.split(' ')[0]}</h1>
            <p className="text-xs text-muted-foreground mt-1">Manage your installation settings, review orders, and track deliveries.</p>
          </div>
          <Button onClick={handleLogout} variant="outline" className="border-red-500/20 text-red-500 hover:bg-red-500/5 text-xs font-bold uppercase tracking-wider shrink-0 h-10 px-4 rounded-xl">
            <LogOut className="w-4 h-4 mr-2" />
            Log Out
          </Button>
        </header>

        {/* Dashboard Grid split (Lg: 5/12 settings, 7/12 orders) */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          
          {/* Left Column: Personal settings (5/12) */}
          <div className="lg:col-span-5 flex flex-col gap-6">
            <Card className="border-0 shadow-lg bg-white/70 dark:bg-white/[0.02] backdrop-blur-2xl rounded-[32px]">
              <CardHeader className="p-6 pb-2">
                <CardTitle className="text-sm font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500 flex items-center gap-2">
                  <UserIcon className="w-4.5 h-4.5 text-blue-500" />
                  Delivery & Contact Settings
                </CardTitle>
              </CardHeader>
              <CardContent className="p-6 pt-0">
                <form onSubmit={handleUpdateProfile} className="space-y-4 text-left">
                  
                  {/* Name */}
                  <div>
                    <Label htmlFor="profile-name" className="text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider">Full Name</Label>
                    <Input
                      id="profile-name"
                      required
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      className="mt-1 h-10 text-xs"
                      disabled={isUpdating}
                    />
                  </div>

                  {/* Phone (Immutable) */}
                  <div>
                    <Label className="text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider">Registered WhatsApp Number</Label>
                    <Input
                      value={`+91 ${user.phone}`}
                      className="mt-1 h-10 text-xs font-semibold bg-slate-100 dark:bg-white/5 border-slate-200/50"
                      disabled
                    />
                    <p className="text-[9px] text-muted-foreground mt-1">Phone number is verified and cannot be edited.</p>
                  </div>

                  {/* Email */}
                  <div>
                    <Label htmlFor="profile-email" className="text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider">Email Address</Label>
                    <Input
                      id="profile-email"
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="e.g. name@example.com"
                      className="mt-1 h-10 text-xs"
                      disabled={isUpdating}
                    />
                  </div>

                  {/* Address & GPS */}
                  <div>
                    <div className="flex justify-between items-center mb-1">
                      <Label htmlFor="profile-address" className="text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider">Default Delivery Address</Label>
                      <button
                        type="button"
                        onClick={handleAutoFetchLocation}
                        disabled={isFetchingLocation || isUpdating}
                        className="inline-flex items-center gap-1 text-[9px] font-black uppercase text-blue-500 hover:underline leading-none shrink-0"
                      >
                        {isFetchingLocation ? (
                          <Loader2 className="w-3 h-3 animate-spin" />
                        ) : (
                          <Compass className="w-3 h-3" />
                        )}
                        Auto-Fetch GPS
                      </button>
                    </div>
                    <Textarea
                      id="profile-address"
                      required
                      value={address}
                      onChange={(e) => setAddress(e.target.value)}
                      placeholder="Enter full address details..."
                      rows={3}
                      className="text-xs resize-none leading-relaxed mt-1"
                      disabled={isUpdating}
                    />
                  </div>

                  {locationLink && (
                    <div className="p-2.5 bg-emerald-500/10 border border-emerald-500/20 rounded-xl flex items-center justify-between text-[9px] text-emerald-600 dark:text-emerald-400 font-bold uppercase">
                      <span className="flex items-center gap-1">
                        <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                        GPS Lock Pin Enabled
                      </span>
                      <a href={locationLink} target="_blank" rel="noopener noreferrer" className="underline hover:text-emerald-500">View Map</a>
                    </div>
                  )}

                  <Button
                    type="submit"
                    disabled={isUpdating}
                    className="w-full h-11 bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs uppercase tracking-widest rounded-xl transition-all shadow-md shadow-blue-600/10 mt-2"
                  >
                    {isUpdating ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin mr-2 shrink-0" />
                        Saving changes...
                      </>
                    ) : (
                      'Save Changes'
                    )}
                  </Button>

                </form>
              </CardContent>
            </Card>
          </div>

          {/* Right Column: Order History & Tracking (7/12) */}
          <div className="lg:col-span-7 flex flex-col gap-6">
            
            {ordersLoading ? (
              <Card className="border-0 shadow-lg bg-white/70 dark:bg-white/[0.02] backdrop-blur-2xl rounded-[32px] py-16 text-center">
                <CardContent className="flex flex-col items-center">
                  <Loader2 className="w-10 h-10 animate-spin text-blue-500 mb-4" />
                  <p className="text-xs font-bold text-muted-foreground uppercase tracking-widest">Loading order history...</p>
                </CardContent>
              </Card>
            ) : orders.length === 0 ? (
              <Card className="border-0 shadow-lg bg-white/70 dark:bg-white/[0.02] backdrop-blur-2xl rounded-[32px] py-16 text-center">
                <CardContent className="flex flex-col items-center">
                  <div className="p-4 bg-slate-100 dark:bg-white/5 rounded-full mb-4">
                    <Package className="w-10 h-10 text-slate-400" />
                  </div>
                  <h3 className="font-bold text-base mb-1">No Orders Found</h3>
                  <p className="text-xs text-muted-foreground max-w-xs mb-6 leading-relaxed">
                    You haven't placed any purifiers orders or subscriptions yet. Explore our store models to get started!
                  </p>
                  <Button asChild className="bg-blue-600 hover:bg-blue-700 text-white font-bold uppercase text-xs tracking-wider rounded-xl">
                    <Link href="/buy">Explore Catalog</Link>
                  </Button>
                </CardContent>
              </Card>
            ) : (
              /* Orders History List */
              <div className="space-y-4">
                <h3 className="text-xs font-bold text-slate-400 dark:text-slate-500 uppercase tracking-widest block text-left pl-2">
                  Order History & Live Shipment Tracking
                </h3>

                {orders.map((order) => {
                  const isExpanded = order.orderId === expandedOrderId;
                  const formattedDate = new Date(order.createdAt).toLocaleDateString('en-IN', {
                    day: 'numeric',
                    month: 'short',
                    year: 'numeric'
                  });

                  // Detect order type (cart vs legacy)
                  const hasItems = order.items && order.items.length > 0;

                  return (
                    <Card 
                      key={order.orderId}
                      className={cn(
                        "border-0 shadow-sm transition-all duration-300 overflow-hidden bg-white/70 dark:bg-white/[0.02] backdrop-blur-2xl rounded-3xl",
                        isExpanded ? "ring-1 ring-blue-500/30 shadow-md" : "hover:bg-white/90 dark:hover:bg-white/[0.04]"
                      )}
                    >
                      {/* Order Summary Header Trigger */}
                      <div 
                        onClick={() => setExpandedOrderId(isExpanded ? null : order.orderId)}
                        className="p-5 flex items-center justify-between cursor-pointer select-none"
                      >
                        <div className="flex items-start gap-4 text-left">
                          <div className={cn(
                            "p-2.5 rounded-2xl shrink-0 mt-0.5",
                            order.paymentStatus === 'PAID' ? "bg-emerald-500/10 text-emerald-500" : "bg-blue-500/10 text-blue-500"
                          )}>
                            <Package className="w-5 h-5" />
                          </div>
                          <div>
                            <span className="text-[10px] font-black text-blue-500 font-mono block">
                              #{order.orderId}
                            </span>
                            <h4 className="font-extrabold text-sm text-slate-900 dark:text-white mt-0.5 leading-tight">
                              {hasItems 
                                ? `${order.items.length} Purifier System${order.items.length > 1 ? 's' : ''}`
                                : order.purifierName}
                            </h4>
                            <div className="flex items-center gap-2 mt-1.5 flex-wrap">
                              <span className="text-[10px] text-muted-foreground font-semibold flex items-center gap-1 leading-none">
                                <Calendar className="w-3 h-3" />
                                {formattedDate}
                              </span>
                              <span className="text-[9px] font-extrabold uppercase tracking-wider px-2 py-0.5 rounded border border-blue-500/20 bg-blue-500/5 text-blue-500 leading-none">
                                {order.paymentGateway === 'cod' ? 'COD' : 'Online'}
                              </span>
                              <span className={cn(
                                "text-[9px] font-extrabold uppercase tracking-wider px-2 py-0.5 rounded border leading-none",
                                order.paymentStatus === 'PAID' 
                                  ? "border-emerald-500/20 bg-emerald-500/5 text-emerald-500" 
                                  : "border-amber-500/20 bg-amber-500/5 text-amber-500"
                              )}>
                                {order.paymentStatus || 'PENDING'}
                              </span>
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center gap-4 shrink-0">
                          <span className="text-base font-black font-mono text-slate-800 dark:text-slate-200">
                            ₹{order.totalAmount}
                          </span>
                          {isExpanded ? <ChevronUp className="w-4 h-4 text-muted-foreground" /> : <ChevronDown className="w-4 h-4 text-muted-foreground" />}
                        </div>
                      </div>

                      {/* Expanded Order Tracking Details */}
                      {isExpanded && (
                        <div className="p-6 pt-0 border-t border-slate-200/60 dark:border-white/5 bg-slate-50/50 dark:bg-white/[0.005] animate-fade-in text-left">
                          
                          {/* Item Specifications */}
                          <div className="py-4">
                            <h5 className="text-[10px] font-black text-slate-400 dark:text-slate-500 uppercase tracking-widest mb-3">Item Specifications</h5>
                            
                            {hasItems ? (
                              <div className="space-y-3">
                                {order.items.map((item: any, idx: number) => (
                                  <div key={idx} className="flex justify-between items-start text-xs border-b border-slate-100 dark:border-white/[0.02] pb-3 last:border-b-0 last:pb-0">
                                    <div>
                                      <span className="font-extrabold text-slate-900 dark:text-white block">{item.purifierName}</span>
                                      <p className="text-[10px] text-muted-foreground mt-0.5 font-bold uppercase tracking-wider">
                                        🎨 {item.colorName} | 🛡️ {item.warrantyName}
                                      </p>
                                    </div>
                                    <div className="text-right">
                                      <span className="font-bold text-slate-800 dark:text-slate-200 block">₹{item.unitPrice} x {item.quantity}</span>
                                      <span className="text-[10px] text-muted-foreground block mt-0.5">Total: ₹{item.unitPrice * item.quantity}</span>
                                    </div>
                                  </div>
                                ))}
                              </div>
                            ) : (
                              /* For legacy single items */
                              <div className="flex justify-between items-start text-xs">
                                <div>
                                  <span className="font-extrabold text-slate-900 dark:text-white block">{order.purifierName}</span>
                                  <p className="text-[10px] text-muted-foreground mt-0.5 font-bold uppercase tracking-wider">
                                    🎨 {order.colorName || 'Standard'} | 🛡️ {order.warrantyName || '1 Year Care'}
                                  </p>
                                </div>
                                <span className="font-bold text-slate-800 dark:text-slate-200">₹{order.totalAmount}</span>
                              </div>
                            )}
                          </div>

                          {/* Address Delivery Block */}
                          <div className="py-4 border-t border-slate-200/60 dark:border-white/5 flex gap-2">
                            <MapPin className="w-4.5 h-4.5 text-slate-400 shrink-0 mt-0.5" />
                            <div>
                              <h5 className="text-[10px] font-black text-slate-400 dark:text-slate-500 uppercase tracking-widest">Delivery Address</h5>
                              <p className="text-xs mt-1 text-slate-600 dark:text-slate-300 leading-relaxed font-medium">
                                {order.name} | Pin: {order.pincode}
                                <br />
                                {order.address}
                              </p>
                            </div>
                          </div>

                          {/* Vertical Live Telemetry Shipment Tracker */}
                          <div className="py-4 border-t border-slate-200/60 dark:border-white/5">
                            <h5 className="text-[10px] font-black text-slate-400 dark:text-slate-500 uppercase tracking-widest mb-4">
                              Delivery & Installation Tracking
                            </h5>

                            <div className="relative pl-6 space-y-6">
                              {/* Central connector bar */}
                              <div className="absolute left-2.5 top-2 bottom-2 w-0.5 bg-slate-200 dark:bg-white/10" />

                              {order.trackingMilestones.map((m: any, idx: number) => {
                                const isDone = m.done;
                                // Detect if this is the active/current state
                                const isCurrent = isDone && (!order.trackingMilestones[idx + 1] || !order.trackingMilestones[idx + 1].done);

                                return (
                                  <div key={idx} className="relative flex justify-between items-start gap-4">
                                    
                                    {/* Circle Indicator */}
                                    <div className={cn(
                                      "absolute -left-6 top-1 w-5.5 h-5.5 rounded-full border-2 flex items-center justify-center -translate-x-[0.5px] transition-all duration-300",
                                      isCurrent 
                                        ? "border-blue-500 bg-blue-500 text-white shadow-[0_0_12px_rgba(59,130,246,0.5)] animate-pulse" 
                                        : isDone 
                                          ? "border-emerald-500 bg-emerald-500 text-white" 
                                          : "border-slate-300 dark:border-white/10 bg-slate-50 dark:bg-black/95 text-slate-400"
                                    )}>
                                      {isDone && <CheckCircle2 className="w-3.5 h-3.5" />}
                                    </div>

                                    {/* Text Info */}
                                    <div className="text-left">
                                      <h6 className={cn(
                                        "text-xs font-extrabold leading-none",
                                        isCurrent 
                                          ? "text-blue-500" 
                                          : isDone 
                                            ? "text-slate-900 dark:text-white" 
                                            : "text-slate-400"
                                      )}>
                                        {m.label}
                                      </h6>
                                      {m.time ? (
                                        <span className="text-[9px] text-muted-foreground mt-1 block">
                                          {new Date(m.time).toLocaleString('en-IN', {
                                            day: 'numeric',
                                            month: 'short',
                                            hour: 'numeric',
                                            minute: '2-digit',
                                            hour12: true
                                          })}
                                        </span>
                                      ) : (
                                        <span className="text-[9px] text-slate-400/70 mt-1 block font-medium">Pending status</span>
                                      )}
                                    </div>
                                    
                                    {/* Action support link on active dispatch/installation */}
                                    {isCurrent && m.label === 'Dispatched' && (
                                      <span className="text-[9px] bg-blue-500/10 border border-blue-500/20 text-blue-500 font-bold px-2 py-0.5 rounded leading-none shrink-0">
                                        On Truck
                                      </span>
                                    )}
                                    {isCurrent && m.label === 'Out for Installation' && (
                                      <span className="text-[9px] bg-emerald-500/10 border border-emerald-500/20 text-emerald-500 font-bold px-2 py-0.5 rounded leading-none shrink-0 animate-bounce">
                                        Technician Assigned
                                      </span>
                                    )}
                                  </div>
                                );
                              })}
                            </div>
                          </div>

                        </div>
                      )}
                    </Card>
                  );
                })}
              </div>
            )}
            
          </div>

        </div>

      </div>
    </div>
  );
}
