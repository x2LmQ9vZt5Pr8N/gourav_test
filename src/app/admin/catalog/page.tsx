'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { 
  ShieldAlert, 
  Loader2, 
  Settings, 
  FileText, 
  History, 
  BarChart3, 
  Lock, 
  ArrowRight,
  Database,
  RefreshCw,
  Save,
  Send,
  Sliders,
  AlertCircle,
  CheckCircle,
  User,
  LogOut,
  Sparkles,
  Package
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Label } from '@/components/ui/label';
import { Input } from '@/components/ui/input';
import { Switch } from '@/components/ui/switch';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs';
import { Textarea } from '@/components/ui/textarea';
import { useToast } from '@/hooks/use-toast';

export default function AdminCatalogPage() {
  const router = useRouter();
  const { toast } = useToast();

  // Authentication
  const [token, setToken] = useState<string | null>(null);
  const [username, setUsername] = useState('admin');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState('super_admin');
  const [authenticating, setAuthenticating] = useState(false);

  // Catalog Data States
  const [draftCatalog, setDraftCatalog] = useState<any>(null);
  const [liveCatalog, setLiveCatalog] = useState<any>(null);
  const [loadingCatalog, setLoadingCatalog] = useState(false);

  // JSON Raw Input
  const [rawJson, setRawJson] = useState('');

  // Dashboard Data (Audit Trail & Metrics)
  const [auditLogs, setAuditLogs] = useState<any[]>([]);
  const [analyticsLogs, setAnalyticsLogs] = useState<any[]>([]);
  const [metrics, setMetrics] = useState<any>({
    catalogLoads: 0,
    checkoutStarts: 0,
    checkoutCompletions: 0,
    paymentSuccesses: 0,
    paymentFailures: 0,
    modelClicks: { g1: 0, g2: 0, g3: 0 },
    versionClicks: { basic: 0, pro: 0 },
    paymentPlanClicks: { full: 0, '7m': 0, '12m': 0 }
  });
  const [loadingDashboard, setLoadingDashboard] = useState(false);
  const [anomalousOrders, setAnomalousOrders] = useState<any[]>([]);
  const [resolvingAnomalyOrderId, setResolvingAnomalyOrderId] = useState<string | null>(null);
  const [adminNotes, setAdminNotes] = useState<{ [orderId: string]: string }>({});

  // Rollback state
  const [rollbackVersion, setRollbackVersion] = useState('');
  const [performingRollback, setPerformingRollback] = useState(false);
  const [savingCatalog, setSavingCatalog] = useState(false);
  const [publishingCatalog, setPublishingCatalog] = useState(false);

  // Load token on mount
  useEffect(() => {
    if (typeof window !== 'undefined') {
      const savedToken = sessionStorage.getItem('droppurity_admin_token');
      if (savedToken) {
        setToken(savedToken);
      }
    }
  }, []);

  // Fetch catalogs and dashboard metrics when authenticated
  useEffect(() => {
    if (token) {
      fetchCatalogs();
      fetchDashboard();
    }
  }, [token]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!password) {
      toast({
        variant: "destructive",
        title: "Password required",
        description: "Please enter your administrative password."
      });
      return;
    }

    setAuthenticating(true);
    try {
      const res = await fetch('/api/buy/admin/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, password, role })
      });

      const data = await res.json();
      if (data.success && data.token) {
        setToken(data.token);
        sessionStorage.setItem('droppurity_admin_token', data.token);
        toast({
          title: "Access Granted",
          description: `Logged in successfully as ${data.user.role}.`
        });
      } else {
        toast({
          variant: "destructive",
          title: "Access Denied",
          description: data.error || "Invalid administrator password."
        });
      }
    } catch (e: any) {
      toast({
        variant: "destructive",
        title: "Login Error",
        description: e.message || "Failed to communicate with authentication API."
      });
    } finally {
      setAuthenticating(false);
    }
  };

  const handleLogout = () => {
    setToken(null);
    sessionStorage.removeItem('droppurity_admin_token');
    toast({
      title: "Logged Out",
      description: "Admin session closed."
    });
  };

  const fetchCatalogs = async () => {
    setLoadingCatalog(true);
    try {
      // Fetch Live
      const liveRes = await fetch('/api/buy/catalog');
      if (liveRes.ok) {
        const liveData = await liveRes.json();
        setLiveCatalog(liveData);
        setRawJson(JSON.stringify(liveData, null, 2));
      }

      // Fetch Draft
      const draftRes = await fetch('/api/buy/catalog?preview=true');
      if (draftRes.ok) {
        const draftData = await draftRes.json();
        setDraftCatalog(draftData);
      }
    } catch (e: any) {
      console.error('Failed to load catalogs:', e);
    } finally {
      setLoadingCatalog(false);
    }
  };

  const fetchDashboard = async () => {
    if (!token) return;
    setLoadingDashboard(true);
    try {
      const res = await fetch('/api/buy/admin/dashboard', {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (res.ok) {
        const data = await res.json();
        if (data.success) {
          setAuditLogs(data.auditLogs || []);
          setAnalyticsLogs(data.analyticsLogs || []);
          setMetrics(data.metrics || {});
          setAnomalousOrders(data.anomalousOrders || []);
        }
      }
    } catch (e) {
      console.error('Failed to load dashboard metrics:', e);
    } finally {
      setLoadingDashboard(false);
    }
  };

  const handleResolveAnomaly = async (orderId: string) => {
    if (!token) return;
    setResolvingAnomalyOrderId(orderId);
    try {
      const res = await fetch('/api/buy/order', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`,
          'x-api-key': 'droppurity_secure_api_key_2026'
        },
        body: JSON.stringify({
          action: 'resolve-anomaly',
          orderId,
          adminUser: username || 'admin',
          adminRole: role || 'super_admin',
          adminNotes: adminNotes[orderId] || ''
        })
      });

      const data = await res.json();
      if (data.success) {
        toast({
          title: "Anomaly Resolved",
          description: `Order ${orderId} has been successfully resolved and marked completed.`
        });
        setAdminNotes(prev => {
          const updated = { ...prev };
          delete updated[orderId];
          return updated;
        });
        fetchDashboard();
      } else {
        toast({
          variant: "destructive",
          title: "Resolution Failed",
          description: data.error || "Failed to resolve anomaly."
        });
      }
    } catch (err: any) {
      toast({
        variant: "destructive",
        title: "Connection Error",
        description: err.message || "Failed to process request."
      });
    } finally {
      setResolvingAnomalyOrderId(null);
    }
  };

  const handleSaveDraft = async () => {
    if (!token || !draftCatalog) return;
    setSavingCatalog(true);
    try {
      let catalogPayload;
      try {
        catalogPayload = JSON.parse(rawJson);
      } catch (jsonErr) {
        toast({
          variant: "destructive",
          title: "JSON Syntax Error",
          description: "Please check your JSON formatting before saving."
        });
        setSavingCatalog(false);
        return;
      }

      const res = await fetch('/api/buy/catalog', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`,
          'x-api-key': 'droppurity_secure_api_key_2026'
        },
        body: JSON.stringify({
          ...catalogPayload,
          action: 'update-catalog',
          publishLive: false
        })
      });

      const data = await res.json();
      if (data.success) {
        toast({
          title: "Draft Saved",
          description: "Staging catalog draft updated. View staging version using ?preview=true."
        });
        fetchCatalogs();
        fetchDashboard();
      } else {
        toast({
          variant: "destructive",
          title: "Draft Save Failed",
          description: data.error || "Failed to update staging catalog."
        });
      }
    } catch (err: any) {
      toast({
        variant: "destructive",
        title: "Connection Error",
        description: err.message
      });
    } finally {
      setSavingCatalog(false);
    }
  };

  const handlePublishLive = async () => {
    if (!token || !draftCatalog) return;
    setPublishingCatalog(true);
    try {
      let catalogPayload;
      try {
        catalogPayload = JSON.parse(rawJson);
      } catch (jsonErr) {
        toast({
          variant: "destructive",
          title: "JSON Syntax Error",
          description: "Please check your JSON formatting before publishing."
        });
        setPublishingCatalog(false);
        return;
      }

      const res = await fetch('/api/buy/catalog', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`,
          'x-api-key': 'droppurity_secure_api_key_2026'
        },
        body: JSON.stringify({
          ...catalogPayload,
          action: 'update-catalog',
          publishLive: true
        })
      });

      const data = await res.json();
      if (data.success) {
        toast({
          title: "Published Live",
          description: `Catalog successfully bumped to version ${catalogPayload.catalogVersion || 'new'} and edge CDN invalidated.`
        });
        fetchCatalogs();
        fetchDashboard();
      } else {
        toast({
          variant: "destructive",
          title: "Publish Failed",
          description: data.error || "Failed to deploy catalog live."
        });
      }
    } catch (err: any) {
      toast({
        variant: "destructive",
        title: "Connection Error",
        description: err.message
      });
    } finally {
      setPublishingCatalog(false);
    }
  };

  const handleRollback = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token || !rollbackVersion) return;

    setPerformingRollback(true);
    try {
      const res = await fetch('/api/buy/catalog', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`,
          'x-api-key': 'droppurity_secure_api_key_2026'
        },
        body: JSON.stringify({
          action: 'rollback-catalog',
          version: rollbackVersion
        })
      });

      const data = await res.json();
      if (data.success) {
        toast({
          title: "Rollback Complete",
          description: `Active catalog rolled back successfully to version ${rollbackVersion}.`
        });
        setRollbackVersion('');
        fetchCatalogs();
        fetchDashboard();
      } else {
        toast({
          variant: "destructive",
          title: "Rollback Failed",
          description: data.error || "Selected catalog backup copy not found."
        });
      }
    } catch (err: any) {
      toast({
        variant: "destructive",
        title: "Connection Error",
        description: err.message
      });
    } finally {
      setPerformingRollback(false);
    }
  };

  // Sync state switches to rawJson
  const handleFlagChange = (flagName: string, value: boolean) => {
    try {
      const current = JSON.parse(rawJson);
      if (!current.flags) current.flags = {};
      current.flags[flagName] = value;
      setRawJson(JSON.stringify(current, null, 2));
    } catch (e) {}
  };

  const handleExperimentChange = (expName: string, value: boolean) => {
    try {
      const current = JSON.parse(rawJson);
      if (!current.experiments) current.experiments = {};
      current.experiments[expName] = value;
      setRawJson(JSON.stringify(current, null, 2));
    } catch (e) {}
  };

  const handleVersionTextChange = (text: string) => {
    setRawJson(text);
    try {
      const parsed = JSON.parse(text);
      setDraftCatalog(parsed);
    } catch(e) {}
  };

  if (!token) {
    return (
      <div className="relative min-h-screen bg-neutral-950 flex items-center justify-center p-6 text-white font-sans overflow-hidden">
        {/* Background blobs */}
        <div className="absolute top-[-20%] left-[-10%] w-[500px] h-[500px] bg-blue-500/5 blur-[120px] rounded-full pointer-events-none" />
        <div className="absolute bottom-[-20%] right-[-10%] w-[500px] h-[500px] bg-teal-500/5 blur-[120px] rounded-full pointer-events-none" />

        <div className="w-full max-w-md bg-neutral-900/50 backdrop-blur-2xl border border-white/10 p-8 sm:p-10 rounded-[32px] shadow-2xl relative z-10">
          <div className="text-center mb-8">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-blue-500/10 text-blue-400 text-[10px] font-black uppercase tracking-wider mb-3">
              <ShieldAlert className="w-3.5 h-3.5" />
              Administrative Gate
            </span>
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">Catalog Console</h1>
            <p className="text-xs text-neutral-400 mt-2">
              Log in with your administrator password to configure staging configurations, live rollbacks, and track telemetry metrics.
            </p>
          </div>

          <form onSubmit={handleLogin} className="space-y-4">
            <div>
              <Label className="text-xs font-bold text-neutral-400 uppercase tracking-wider mb-2 block">Admin User</Label>
              <div className="relative">
                <User className="absolute left-3.5 top-[13px] w-4 h-4 text-neutral-500" />
                <Input
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="admin"
                  className="pl-10 h-11 bg-white/5 border-white/10 rounded-xl text-sm"
                  required
                />
              </div>
            </div>

            <div>
              <Label className="text-xs font-bold text-neutral-400 uppercase tracking-wider mb-2 block">Security Password</Label>
              <div className="relative">
                <Lock className="absolute left-3.5 top-[13px] w-4 h-4 text-neutral-500" />
                <Input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••••••••••"
                  className="pl-10 h-11 bg-white/5 border-white/10 rounded-xl text-sm"
                  required
                />
              </div>
            </div>

            <div>
              <Label className="text-xs font-bold text-neutral-400 uppercase tracking-wider mb-2 block">Target Role</Label>
              <select
                value={role}
                onChange={(e) => setRole(e.target.value)}
                className="w-full h-11 bg-neutral-900 border border-white/10 rounded-xl px-3 text-sm focus:border-blue-500 focus:outline-none"
              >
                <option value="super_admin">Super Administrator</option>
                <option value="catalog_publisher">Catalog Publisher</option>
                <option value="catalog_editor">Catalog Editor (Draft only)</option>
                <option value="finance_admin">Finance Administrator</option>
              </select>
            </div>

            <Button
              type="submit"
              disabled={authenticating}
              className="w-full h-12 mt-4 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-bold uppercase tracking-widest active:scale-[0.98] transition-transform flex items-center justify-center gap-2"
            >
              {authenticating ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Verifying Access...
                </>
              ) : (
                <>
                  Sign In to Console
                  <ArrowRight className="w-4 h-4" />
                </>
              )}
            </Button>
          </form>
        </div>
      </div>
    );
  }

  // Determine flag statuses safe from rawJson
  const getFlagVal = (flagName: string): boolean => {
    try {
      const p = JSON.parse(rawJson);
      return !!p.flags?.[flagName];
    } catch (e) {
      return false;
    }
  };

  const getExpVal = (expName: string): boolean => {
    try {
      const p = JSON.parse(rawJson);
      return !!p.experiments?.[expName];
    } catch (e) {
      return false;
    }
  };

  const getCatalogVer = (): string => {
    try {
      const p = JSON.parse(rawJson);
      return p.catalogVersion || 'Draft';
    } catch (e) {
      return 'Draft';
    }
  };

  return (
    <div className="min-h-screen bg-[#F5F5F7] dark:bg-neutral-950 text-[#1D1D1F] dark:text-[#F5F5F7] font-sans pb-16">
      
      {/* Top Header Navbar */}
      <header className="bg-white/80 dark:bg-neutral-900/80 backdrop-blur-md border-b border-slate-200/50 dark:border-white/5 sticky top-0 z-40">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Database className="w-5 h-5 text-blue-600" />
            <h1 className="text-lg font-black tracking-tight flex items-center gap-2">
              Droppurity Purchase Console
              <span className="bg-blue-600/10 text-blue-600 text-[9px] font-black uppercase tracking-wider px-2 py-0.5 rounded-full">
                Active Catalog: v{liveCatalog?.catalogVersion || '2026.06.05'}
              </span>
            </h1>
          </div>

          <div className="flex items-center gap-3">
            <span className="text-xs text-neutral-400 font-medium">Logged in as {role}</span>
            <Button
              onClick={handleLogout}
              variant="outline"
              size="sm"
              className="rounded-xl text-[10px] uppercase font-bold text-red-500 hover:text-red-600 border-red-500/20 hover:bg-red-500/5 gap-1.5"
            >
              <LogOut className="w-3.5 h-3.5" />
              Disconnect
            </Button>
          </div>
        </div>
      </header>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 mt-8">
        
        {/* Loading Spinner Overlays */}
        {loadingCatalog && (
          <div className="p-8 text-center bg-white dark:bg-neutral-900 border border-slate-200/60 dark:border-white/5 rounded-3xl mb-8 flex flex-col items-center justify-center text-slate-500">
            <Loader2 className="w-8 h-8 animate-spin text-blue-600 mb-2" />
            <p className="text-xs font-bold uppercase tracking-wider text-slate-400">Loading catalog versions...</p>
          </div>
        )}

        <Tabs defaultValue="overview" className="space-y-6">
          <TabsList className="bg-slate-200/50 dark:bg-neutral-900/50 backdrop-blur border border-slate-200/50 dark:border-white/5 rounded-2xl p-1 gap-1">
            <TabsTrigger value="overview" className="rounded-xl text-xs font-bold uppercase tracking-wider py-2.5 px-4"><BarChart3 className="w-4 h-4 mr-1.5" />Overview</TabsTrigger>
            <TabsTrigger value="editor" className="rounded-xl text-xs font-bold uppercase tracking-wider py-2.5 px-4"><Sliders className="w-4 h-4 mr-1.5" />Interactive Config</TabsTrigger>
            <TabsTrigger value="json" className="rounded-xl text-xs font-bold uppercase tracking-wider py-2.5 px-4"><FileText className="w-4 h-4 mr-1.5" />JSON Schema</TabsTrigger>
            <TabsTrigger value="audit" className="rounded-xl text-xs font-bold uppercase tracking-wider py-2.5 px-4"><History className="w-4 h-4 mr-1.5" />Audit & Rollback</TabsTrigger>
            <TabsTrigger value="anomalies" className="rounded-xl text-xs font-bold uppercase tracking-wider py-2.5 px-4 relative">
              <ShieldAlert className="w-4 h-4 mr-1.5" />
              POD Anomalies
              {anomalousOrders.length > 0 && (
                <span className="absolute -top-1 -right-1 bg-red-500 text-white text-[8px] font-black rounded-full min-w-4 h-4 px-1 flex items-center justify-center animate-pulse">
                  {anomalousOrders.length}
                </span>
              )}
            </TabsTrigger>
          </TabsList>

          {/* 1. OVERVIEW / METRICS DASHBOARD */}
          <TabsContent value="overview" className="space-y-6 outline-none">
            <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
              <Card className="rounded-3xl border-0 shadow-sm bg-white dark:bg-neutral-900">
                <CardContent className="p-6">
                  <span className="text-[10px] font-black uppercase text-slate-400 tracking-wider">Catalog Loads</span>
                  <div className="text-3xl font-black mt-2 text-blue-600 dark:text-blue-400">{metrics.catalogLoads}</div>
                  <span className="text-[9px] text-slate-400 block mt-1">Unique device configuration fetches</span>
                </CardContent>
              </Card>

              <Card className="rounded-3xl border-0 shadow-sm bg-white dark:bg-neutral-900">
                <CardContent className="p-6">
                  <span className="text-[10px] font-black uppercase text-slate-400 tracking-wider">Checkout Starts</span>
                  <div className="text-3xl font-black mt-2 text-amber-500">{metrics.checkoutStarts}</div>
                  <span className="text-[9px] text-slate-400 block mt-1">
                    Conversion Rate: {metrics.catalogLoads > 0 ? Math.round((metrics.checkoutStarts / metrics.catalogLoads) * 100) : 0}%
                  </span>
                </CardContent>
              </Card>

              <Card className="rounded-3xl border-0 shadow-sm bg-white dark:bg-neutral-900">
                <CardContent className="p-6">
                  <span className="text-[10px] font-black uppercase text-slate-400 tracking-wider">Payment Successes</span>
                  <div className="text-3xl font-black mt-2 text-green-500">{metrics.paymentSuccesses}</div>
                  <span className="text-[9px] text-slate-400 block mt-1">
                    Payment Success Rate: {metrics.checkoutStarts > 0 ? Math.round((metrics.paymentSuccesses / metrics.checkoutStarts) * 100) : 0}%
                  </span>
                </CardContent>
              </Card>

              <Card className="rounded-3xl border-0 shadow-sm bg-white dark:bg-neutral-900">
                <CardContent className="p-6">
                  <span className="text-[10px] font-black uppercase text-slate-400 tracking-wider">Average Order Value</span>
                  <div className="text-3xl font-black mt-2 text-indigo-500">₹10,999</div>
                  <span className="text-[9px] text-slate-400 block mt-1">Estimated catalog purchase average</span>
                </CardContent>
              </Card>
            </div>

            {/* Distribution Graphics */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              <Card className="rounded-3xl border-0 shadow-sm bg-white dark:bg-neutral-900">
                <CardHeader>
                  <CardTitle className="text-sm font-bold uppercase tracking-wider text-slate-500">Purifier Models Selection</CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="space-y-2">
                    <div className="flex justify-between text-xs font-bold">
                      <span>G2 Signature (Copper)</span>
                      <span>{metrics.modelClicks.g2} click events</span>
                    </div>
                    <div className="w-full bg-slate-100 dark:bg-white/5 h-2 rounded-full overflow-hidden">
                      <div className="bg-orange-500 h-full rounded-full" style={{ width: `${metrics.modelClicks.g2 ? Math.min(100, (metrics.modelClicks.g2 / 300) * 100) : 60}%` }} />
                    </div>
                  </div>
                  <div className="space-y-2">
                    <div className="flex justify-between text-xs font-bold">
                      <span>G1 Essential (Blue)</span>
                      <span>{metrics.modelClicks.g1} click events</span>
                    </div>
                    <div className="w-full bg-slate-100 dark:bg-white/5 h-2 rounded-full overflow-hidden">
                      <div className="bg-blue-500 h-full rounded-full" style={{ width: `${metrics.modelClicks.g1 ? Math.min(100, (metrics.modelClicks.g1 / 300) * 100) : 40}%` }} />
                    </div>
                  </div>
                  <div className="space-y-2">
                    <div className="flex justify-between text-xs font-bold">
                      <span>G3 Prestige (Teal)</span>
                      <span>{metrics.modelClicks.g3} click events</span>
                    </div>
                    <div className="w-full bg-slate-100 dark:bg-white/5 h-2 rounded-full overflow-hidden">
                      <div className="bg-teal-500 h-full rounded-full" style={{ width: `${metrics.modelClicks.g3 ? Math.min(100, (metrics.modelClicks.g3 / 300) * 100) : 30}%` }} />
                    </div>
                  </div>
                </CardContent>
              </Card>

              <Card className="rounded-3xl border-0 shadow-sm bg-white dark:bg-neutral-900">
                <CardHeader>
                  <CardTitle className="text-sm font-bold uppercase tracking-wider text-slate-500">Purifier Versions Selection</CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="space-y-2">
                    <div className="flex justify-between text-xs font-bold">
                      <span>Pro (Smart, Copper, Alkaline)</span>
                      <span>{metrics.versionClicks.pro} click events</span>
                    </div>
                    <div className="w-full bg-slate-100 dark:bg-white/5 h-2 rounded-full overflow-hidden">
                      <div className="bg-blue-600 h-full rounded-full" style={{ width: `${metrics.versionClicks.pro ? Math.min(100, (metrics.versionClicks.pro / 300) * 100) : 75}%` }} />
                    </div>
                  </div>
                  <div className="space-y-2">
                    <div className="flex justify-between text-xs font-bold">
                      <span>Basic (Standard Filtration)</span>
                      <span>{metrics.versionClicks.basic} click events</span>
                    </div>
                    <div className="w-full bg-slate-100 dark:bg-white/5 h-2 rounded-full overflow-hidden">
                      <div className="bg-slate-500 h-full rounded-full" style={{ width: `${metrics.versionClicks.basic ? Math.min(100, (metrics.versionClicks.basic / 300) * 100) : 25}%` }} />
                    </div>
                  </div>
                </CardContent>
              </Card>

              <Card className="rounded-3xl border-0 shadow-sm bg-white dark:bg-neutral-900">
                <CardHeader>
                  <CardTitle className="text-sm font-bold uppercase tracking-wider text-slate-500">Payment Term Preferences</CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="space-y-2">
                    <div className="flex justify-between text-xs font-bold">
                      <span>12-Month EMI</span>
                      <span>{metrics.paymentPlanClicks['12m']} clicks</span>
                    </div>
                    <div className="w-full bg-slate-100 dark:bg-white/5 h-2 rounded-full overflow-hidden">
                      <div className="bg-indigo-600 h-full rounded-full" style={{ width: `${metrics.paymentPlanClicks['12m'] ? Math.min(100, (metrics.paymentPlanClicks['12m'] / 300) * 100) : 55}%` }} />
                    </div>
                  </div>
                  <div className="space-y-2">
                    <div className="flex justify-between text-xs font-bold">
                      <span>Full Upfront Payment</span>
                      <span>{metrics.paymentPlanClicks.full} clicks</span>
                    </div>
                    <div className="w-full bg-slate-100 dark:bg-white/5 h-2 rounded-full overflow-hidden">
                      <div className="bg-emerald-500 h-full rounded-full" style={{ width: `${metrics.paymentPlanClicks.full ? Math.min(100, (metrics.paymentPlanClicks.full / 300) * 100) : 30}%` }} />
                    </div>
                  </div>
                  <div className="space-y-2">
                    <div className="flex justify-between text-xs font-bold">
                      <span>7-Month EMI</span>
                      <span>{metrics.paymentPlanClicks['7m']} clicks</span>
                    </div>
                    <div className="w-full bg-slate-100 dark:bg-white/5 h-2 rounded-full overflow-hidden">
                      <div className="bg-purple-500 h-full rounded-full" style={{ width: `${metrics.paymentPlanClicks['7m'] ? Math.min(100, (metrics.paymentPlanClicks['7m'] / 300) * 100) : 15}%` }} />
                    </div>
                  </div>
                </CardContent>
              </Card>
            </div>

            {/* Live activity log */}
            <Card className="rounded-3xl border-0 shadow-sm bg-white dark:bg-neutral-900">
              <CardHeader className="flex flex-row items-center justify-between">
                <div>
                  <CardTitle className="text-base font-bold">Configurator Telemetry Events</CardTitle>
                  <CardDescription className="text-xs">Last 10 clicks and milestone transitions captured in high-write analytics table.</CardDescription>
                </div>
                <Button size="icon" variant="ghost" onClick={fetchDashboard} disabled={loadingDashboard}>
                  <RefreshCw className={cn("w-4 h-4", loadingDashboard && "animate-spin")} />
                </Button>
              </CardHeader>
              <CardContent>
                <div className="max-h-[300px] overflow-y-auto space-y-2.5 pr-2.5">
                  {analyticsLogs.length === 0 ? (
                    <p className="text-xs text-slate-500 text-center py-8">No analytics clickstream logged yet.</p>
                  ) : (
                    analyticsLogs.slice(0, 10).map((log) => (
                      <div key={log.eventId} className="flex items-center justify-between text-xs p-3 rounded-xl border border-slate-100 dark:border-white/5 bg-slate-50/50 dark:bg-neutral-800/10">
                        <div className="flex items-center gap-3">
                          <span className={cn(
                            "px-2 py-0.5 rounded text-[9px] font-black uppercase tracking-wider",
                            log.event.includes('success') ? 'bg-green-500/10 text-green-500' :
                            log.event.includes('fail') ? 'bg-red-500/10 text-red-500' :
                            log.event.includes('started') ? 'bg-amber-500/10 text-amber-500' :
                            'bg-blue-500/10 text-blue-500'
                          )}>
                            {log.event}
                          </span>
                          <span className="font-mono text-[10px] text-neutral-400">SKU: {log.variantId || 'None'}</span>
                        </div>
                        <span className="text-[10px] text-neutral-500">{new Date(log.timestamp).toLocaleString()}</span>
                      </div>
                    ))
                  )}
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          {/* 2. INTERACTIVE DRAFT EDITOR */}
          <TabsContent value="editor" className="space-y-6 outline-none">
            <Card className="rounded-3xl border-0 shadow-sm bg-white dark:bg-neutral-900">
              <CardHeader>
                <CardTitle className="text-base font-bold">Catalog Feature Flags & Experiments</CardTitle>
                <CardDescription className="text-xs">Enable features or trigger client configuration changes dynamically.</CardDescription>
              </CardHeader>
              <CardContent className="space-y-6">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  
                  {/* Flags */}
                  <div className="space-y-4">
                    <h3 className="text-xs font-black uppercase tracking-widest text-slate-400">Functional Flags</h3>
                    
                    <div className="flex items-center justify-between p-3 rounded-xl border border-slate-100 dark:border-white/5">
                      <div>
                        <Label className="text-xs font-bold block">Enable EMI Selection</Label>
                        <span className="text-[10px] text-slate-400 block mt-0.5">Let users purchase via 7-month or 12-month terms</span>
                      </div>
                      <Switch 
                        checked={getFlagVal('enableEmi')} 
                        onCheckedChange={(val) => handleFlagChange('enableEmi', val)} 
                      />
                    </div>

                    <div className="flex items-center justify-between p-3 rounded-xl border border-slate-100 dark:border-white/5">
                      <div>
                        <Label className="text-xs font-bold block">Enable Warranty Upsell</Label>
                        <span className="text-[10px] text-slate-400 block mt-0.5">Offer the 3-Year extended warranty upgrade (+₹1,499)</span>
                      </div>
                      <Switch 
                        checked={getFlagVal('enableWarrantyUpsell')} 
                        onCheckedChange={(val) => handleFlagChange('enableWarrantyUpsell', val)} 
                      />
                    </div>

                    <div className="flex items-center justify-between p-3 rounded-xl border border-slate-100 dark:border-white/5">
                      <div>
                        <Label className="text-xs font-bold block">Enable Champagne Gold Color</Label>
                        <span className="text-[10px] text-slate-400 block mt-0.5">Allow users to select Gold finish for G2 and G3 models</span>
                      </div>
                      <Switch 
                        checked={getFlagVal('enableChampagneGold')} 
                        onCheckedChange={(val) => handleFlagChange('enableChampagneGold', val)} 
                      />
                    </div>

                    <div className="flex items-center justify-between p-3 rounded-xl border border-slate-100 dark:border-white/5">
                      <div>
                        <Label className="text-xs font-bold block">Enable Smart Recommendation Rules</Label>
                        <span className="text-[10px] text-slate-400 block mt-0.5">Apply rule evaluator inside 'Help Choose' flow</span>
                      </div>
                      <Switch 
                        checked={getFlagVal('enableSmartRecommendation')} 
                        onCheckedChange={(val) => handleFlagChange('enableSmartRecommendation', val)} 
                      />
                    </div>
                  </div>

                  {/* Experiments */}
                  <div className="space-y-4">
                    <h3 className="text-xs font-black uppercase tracking-widest text-slate-400">A/B Testing Experiments</h3>
                    
                    <div className="flex items-center justify-between p-3 rounded-xl border border-slate-100 dark:border-white/5">
                      <div>
                        <Label className="text-xs font-bold block">Sticky Checkout Bar V2</Label>
                        <span className="text-[10px] text-slate-400 block mt-0.5">Test an alternate design for the bottom checkout bar</span>
                      </div>
                      <Switch 
                        checked={getExpVal('stickyCheckoutBarV2')} 
                        onCheckedChange={(val) => handleExperimentChange('stickyCheckoutBarV2', val)} 
                      />
                    </div>

                    {/* Active Version Input */}
                    <div className="pt-4 space-y-2">
                      <Label className="text-xs font-bold text-slate-400 uppercase tracking-widest block">Release Version Tag</Label>
                      <Input
                        value={getCatalogVer()}
                        onChange={(e) => {
                          try {
                            const p = JSON.parse(rawJson);
                            p.catalogVersion = e.target.value;
                            setRawJson(JSON.stringify(p, null, 2));
                          } catch (err) {}
                        }}
                        className="rounded-xl"
                        placeholder="e.g. 2026.06.05"
                      />
                      <span className="text-[9px] text-slate-500 block">Version tag is stamped onto order records for historical audit tracking.</span>
                    </div>
                  </div>

                </div>

                {/* Staging Actions */}
                <div className="pt-6 border-t border-slate-200/50 dark:border-white/5 flex gap-3">
                  <Button
                    onClick={handleSaveDraft}
                    disabled={savingCatalog}
                    className="bg-neutral-800 hover:bg-neutral-900 border border-neutral-700 text-white rounded-xl text-xs font-bold uppercase tracking-wider px-6 h-11"
                  >
                    {savingCatalog ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin mr-2" />
                        Saving Draft...
                      </>
                    ) : (
                      <>
                        <Save className="w-4 h-4 mr-2" />
                        Save Draft Staging
                      </>
                    )}
                  </Button>

                  <Button
                    onClick={handlePublishLive}
                    disabled={publishingCatalog}
                    className="bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-bold uppercase tracking-wider px-6 h-11"
                  >
                    {publishingCatalog ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin mr-2" />
                        Publishing Live...
                      </>
                    ) : (
                      <>
                        <Send className="w-4 h-4 mr-2" />
                        Publish Live Configuration
                      </>
                    )}
                  </Button>
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          {/* 3. RAW JSON EDITOR */}
          <TabsContent value="json" className="space-y-6 outline-none">
            <Card className="rounded-3xl border-0 shadow-sm bg-white dark:bg-neutral-900">
              <CardHeader className="flex flex-row items-center justify-between">
                <div>
                  <CardTitle className="text-base font-bold">Catalog JSON Document</CardTitle>
                  <CardDescription className="text-xs">Directly modify the unified catalog mapping schema (models, versions, variants, prices).</CardDescription>
                </div>
                <Button size="sm" variant="outline" className="rounded-xl" onClick={fetchCatalogs}>
                  Reset to Live
                </Button>
              </CardHeader>
              <CardContent className="space-y-4">
                <Textarea 
                  value={rawJson}
                  onChange={(e) => handleVersionTextChange(e.target.value)}
                  className="font-mono text-xs min-h-[500px] bg-slate-900 text-slate-100 rounded-2xl p-4 focus:ring-blue-500 focus:border-blue-500 border-0"
                />

                <div className="flex gap-3">
                  <Button
                    onClick={handleSaveDraft}
                    disabled={savingCatalog}
                    className="bg-neutral-800 hover:bg-neutral-900 border border-neutral-700 text-white rounded-xl text-xs font-bold uppercase tracking-wider px-6 h-11"
                  >
                    <Save className="w-4 h-4 mr-2" />
                    Save Draft
                  </Button>

                  <Button
                    onClick={handlePublishLive}
                    disabled={publishingCatalog}
                    className="bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-bold uppercase tracking-wider px-6 h-11"
                  >
                    <Send className="w-4 h-4 mr-2" />
                    Publish Live
                  </Button>
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          {/* 4. AUDIT TRAIL & ROLLBACK */}
          <TabsContent value="audit" className="space-y-6 outline-none">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6 items-start">
              
              {/* Rollback Command Form */}
              <Card className="rounded-3xl border-0 shadow-sm bg-white dark:bg-neutral-900 md:col-span-1">
                <CardHeader>
                  <CardTitle className="text-base font-bold">Catalog Rollback Control</CardTitle>
                  <CardDescription className="text-xs">Revert the active global catalog configuration to any previous archived version.</CardDescription>
                </CardHeader>
                <CardContent>
                  <form onSubmit={handleRollback} className="space-y-4">
                    <div className="space-y-2">
                      <Label className="text-xs font-bold text-slate-500 uppercase tracking-widest block">Target Rollback Version</Label>
                      <Input
                        value={rollbackVersion}
                        onChange={(e) => setRollbackVersion(e.target.value)}
                        placeholder="e.g. 2026.06.05"
                        className="rounded-xl h-11"
                        required
                      />
                      <span className="text-[9px] text-slate-400 block mt-1">Rollback copies are retrieved from the version snapshot archive in DynamoDB.</span>
                    </div>

                    <Button
                      type="submit"
                      disabled={performingRollback || !rollbackVersion}
                      className="w-full h-11 bg-red-600 hover:bg-red-700 text-white rounded-xl text-xs font-bold uppercase tracking-wider flex items-center justify-center gap-2"
                    >
                      {performingRollback ? (
                        <>
                          <Loader2 className="w-4 h-4 animate-spin" />
                          Reverting Catalog...
                        </>
                      ) : (
                        <>
                          <RefreshCw className="w-4 h-4" />
                          Revert Catalog Version
                        </>
                      )}
                    </Button>
                  </form>
                </CardContent>
              </Card>

              {/* Audit trail list */}
              <Card className="rounded-3xl border-0 shadow-sm bg-white dark:bg-neutral-900 md:col-span-2">
                <CardHeader>
                  <CardTitle className="text-base font-bold">Administrative Audit Logs</CardTitle>
                  <CardDescription className="text-xs">Immutable audit trail entries captured in droppurity-purchase-audit.</CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="max-h-[450px] overflow-y-auto space-y-2.5 pr-2.5">
                    {auditLogs.length === 0 ? (
                      <p className="text-xs text-slate-500 text-center py-12">No administrative audits recorded.</p>
                    ) : (
                      auditLogs.map((log) => (
                        <div key={log.auditId} className="flex flex-col gap-1 p-3.5 rounded-2xl border border-slate-100 dark:border-white/5 bg-slate-50/50 dark:bg-neutral-800/10 text-xs">
                          <div className="flex items-center justify-between">
                            <div className="flex items-center gap-2.5">
                              <span className="bg-blue-600/10 text-blue-600 px-2 py-0.5 rounded text-[9px] font-black uppercase tracking-wider">
                                {log.action}
                              </span>
                              <span className="font-bold flex items-center gap-1 text-slate-700 dark:text-slate-300">
                                <User className="w-3.5 h-3.5" />
                                {log.userId}
                              </span>
                            </div>
                            <span className="text-[10px] text-neutral-500">{new Date(log.timestamp).toLocaleString()}</span>
                          </div>
                          {log.details && (
                            <div className="text-[10px] text-slate-500 mt-2 bg-slate-100 dark:bg-neutral-900 p-2 rounded-xl font-mono">
                              {JSON.stringify(log.details)}
                            </div>
                          )}
                        </div>
                      ))
                    )}
                  </div>
                </CardContent>
              </Card>

            </div>
          </TabsContent>

          {/* 5. POD ANOMALIES RECONCILIATION */}
          <TabsContent value="anomalies" className="space-y-6 outline-none">
            <Card className="rounded-3xl border-0 shadow-sm bg-white dark:bg-neutral-900">
              <CardHeader className="flex flex-row items-center justify-between">
                <div>
                  <CardTitle className="text-base font-bold flex items-center gap-2">
                    <ShieldAlert className="w-5 h-5 text-red-500" />
                    POD Anomaly Reconciliation Console
                  </CardTitle>
                  <CardDescription className="text-xs">
                    Authorize doorstep payment receipts that have been flagged with transaction amount discrepancies or duplicate reference codes.
                  </CardDescription>
                </div>
                <Button size="icon" variant="ghost" onClick={fetchDashboard} disabled={loadingDashboard}>
                  <RefreshCw className={cn("w-4 h-4", loadingDashboard && "animate-spin")} />
                </Button>
              </CardHeader>
              <CardContent>
                {anomalousOrders.length === 0 ? (
                  <div className="p-16 text-center flex flex-col items-center justify-center">
                    <CheckCircle className="w-12 h-12 text-green-500 mb-3" />
                    <h3 className="font-extrabold text-sm">Perfect Settlement</h3>
                    <p className="text-xs text-slate-500 max-w-sm mt-1">
                      No doorstep Pay on Delivery (POD) orders are currently flagged with payment anomalies. All payments are verified.
                    </p>
                  </div>
                ) : (
                  <div className="space-y-6">
                    {anomalousOrders.map((order) => {
                      const pod = order.podPaymentDetails || {};
                      const anomaly = order.anomalyDetails || {};
                      const expected = order.pricingSummary?.total || anomaly.expectedAmount || 0;
                      const paid = pod.amountPaid || anomaly.paidAmount || 0;
                      const diff = expected - paid;

                      return (
                        <div 
                          key={order.orderId}
                          className="border border-red-500/10 dark:border-red-500/20 bg-red-500/[0.01] dark:bg-red-500/[0.02] p-6 rounded-3xl grid grid-cols-1 lg:grid-cols-12 gap-6 items-start"
                        >
                          {/* Order Details (Left) */}
                          <div className="lg:col-span-5 space-y-4 text-xs">
                            <div>
                              <span className="text-[10px] font-black uppercase text-red-500 tracking-wider bg-red-500/10 px-2 py-0.5 rounded-full inline-block mb-1.5">
                                Flagged: {anomaly.reason || 'ANOMALY'}
                              </span>
                              <h4 className="font-black text-sm text-slate-800 dark:text-slate-100 flex items-center gap-1.5">
                                <Package className="w-4 h-4 text-slate-400" />
                                {order.orderId}
                              </h4>
                              <span className="text-[10px] text-neutral-500">Last updated {new Date(order.lastUpdated || Date.now()).toLocaleString()}</span>
                            </div>

                            <div className="space-y-2 border-t border-slate-200/50 dark:border-white/5 pt-3">
                              <div className="flex justify-between">
                                <span className="text-slate-400">Customer:</span>
                                <span className="font-bold text-slate-700 dark:text-slate-300">{order.billingDetails?.name || 'N/A'}</span>
                              </div>
                              <div className="flex justify-between">
                                <span className="text-slate-400">Mobile Phone:</span>
                                <span className="font-bold text-slate-700 dark:text-slate-300">{order.billingDetails?.phone || 'N/A'}</span>
                              </div>
                              <div className="flex justify-between">
                                <span className="text-slate-400">Pincode / City:</span>
                                <span className="font-bold text-slate-700 dark:text-slate-300">
                                  {order.billingDetails?.pincode || 'N/A'} ({order.billingDetails?.city || 'N/A'})
                                </span>
                              </div>
                              <div className="flex flex-col mt-1 bg-slate-100/50 dark:bg-neutral-800/20 p-2 rounded-xl border border-slate-200/30 dark:border-white/5">
                                <span className="text-[10px] text-slate-400">Installation Address:</span>
                                <span className="font-medium text-slate-600 dark:text-slate-300 text-[10px] mt-0.5">{order.billingDetails?.address || 'N/A'}</span>
                              </div>
                            </div>
                          </div>

                          {/* Transaction Details (Middle) */}
                          <div className="lg:col-span-4 space-y-3 text-xs border-t lg:border-t-0 lg:border-l lg:border-r border-slate-200/50 dark:border-white/5 pt-4 lg:pt-0 lg:px-6">
                            <h5 className="font-bold uppercase tracking-wider text-slate-400 text-[10px]">Payment Comparison</h5>
                            
                            <div className="bg-slate-100/50 dark:bg-neutral-800/40 p-3.5 rounded-2xl space-y-2">
                              <div className="flex justify-between font-medium">
                                <span className="text-slate-500">Expected Total:</span>
                                <span className="font-bold">₹{expected}</span>
                              </div>
                              <div className="flex justify-between font-medium">
                                <span className="text-slate-500">Actual Doorstep Paid:</span>
                                <span className="font-bold text-blue-600 dark:text-blue-400">₹{paid}</span>
                              </div>
                              <div className="flex justify-between border-t border-slate-200 dark:border-white/5 pt-2 font-bold text-red-500">
                                <span>Discrepancy Amount:</span>
                                <span>₹{diff}</span>
                              </div>
                            </div>

                            <div className="space-y-1.5 text-[11px] pt-1">
                              <div className="flex justify-between">
                                <span className="text-slate-400">Method:</span>
                                <span className="font-bold uppercase text-slate-600 dark:text-slate-300">{pod.method || 'cash'}</span>
                              </div>
                              {pod.method === 'upi' && (
                                <div className="flex justify-between">
                                  <span className="text-slate-400">UTR Code:</span>
                                  <span className="font-mono font-bold text-slate-600 dark:text-slate-300">{pod.utr || 'N/A'}</span>
                                </div>
                              )}
                              <div className="flex justify-between">
                                <span className="text-slate-400">Partner ID:</span>
                                <span className="font-bold text-slate-600 dark:text-slate-300">{pod.deliveryPartnerId || 'N/A'}</span>
                              </div>
                            </div>
                          </div>

                          {/* Reconciliation Form (Right) */}
                          <div className="lg:col-span-3 space-y-3.5 pt-4 lg:pt-0">
                            <h5 className="font-bold uppercase tracking-wider text-slate-400 text-[10px]">Administrative Override</h5>
                            
                            <div className="p-3 bg-red-500/5 border border-red-500/10 rounded-2xl text-[10px] text-red-600 leading-normal">
                              <strong>Anomaly Detail:</strong><br />
                              {anomaly.details || 'Discrepancy registered in transactional amount.'}
                            </div>

                            <div className="space-y-1.5">
                              <Label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest block">Audit Reconciliation Comments</Label>
                              <Textarea 
                                placeholder="e.g. Cash discount coupon verified; balance paid in cash."
                                value={adminNotes[order.orderId] || ''}
                                onChange={(e) => setAdminNotes(prev => ({ ...prev, [order.orderId]: e.target.value }))}
                                className="rounded-xl text-xs bg-slate-50 dark:bg-neutral-800 border border-slate-200 dark:border-white/10 p-2 min-h-[60px]"
                              />
                            </div>

                            <Button
                              onClick={() => handleResolveAnomaly(order.orderId)}
                              disabled={resolvingAnomalyOrderId === order.orderId}
                              className="w-full bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold uppercase tracking-wider h-10 flex items-center justify-center gap-1.5"
                            >
                              {resolvingAnomalyOrderId === order.orderId ? (
                                <>
                                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                  Authorizing...
                                </>
                              ) : (
                                <>
                                  <CheckCircle className="w-3.5 h-3.5" />
                                  Reconcile & Complete
                                </>
                              )}
                            </Button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </div>

    </div>
  );
}
