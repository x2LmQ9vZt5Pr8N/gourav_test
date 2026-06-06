'use client';

import { useState, useEffect, Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Phone, 
  Loader2, 
  Lock, 
  ShieldCheck, 
  ArrowRight,
  Sparkles
} from 'lucide-react';
import { sendOtp, verifyOtpAndLogin } from '@/app/actions/auth';
import { useToast } from '@/hooks/use-toast';

function LoginPageContent() {
  const searchParams = useSearchParams();
  const redirectTo = searchParams.get('redirect') || '/buy';
  const router = useRouter();
  const { toast } = useToast();

  // Form states
  const [phone, setPhone] = useState('');
  const [otp, setOtp] = useState('');

  // Operational states
  const [isOtpSent, setIsOtpSent] = useState(false);
  const [sendingOtp, setSendingOtp] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const [timer, setTimer] = useState(0);
  const [sandboxCode, setSandboxCode] = useState<string | null>(null);

  // Resend OTP countdown
  useEffect(() => {
    let interval: any;
    if (timer > 0) {
      interval = setInterval(() => {
        setTimer((prev) => prev - 1);
      }, 1000);
    }
    return () => clearInterval(interval);
  }, [timer]);

  // Request OTP Handler
  const handleSendOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!phone) {
      toast({
        variant: "destructive",
        title: "Phone Required",
        description: "Please enter your WhatsApp mobile number.",
      });
      return;
    }

    if (!/^[6-9]\d{9}$/.test(phone)) {
      toast({
        variant: "destructive",
        title: "Invalid Phone",
        description: "Please enter a valid 10-digit Indian mobile number.",
      });
      return;
    }

    setSendingOtp(true);
    const result = await sendOtp(phone);
    setSendingOtp(false);

    if (result.success) {
      setIsOtpSent(true);
      setTimer(60);
      if (result.sandboxMode && result.otpCode) {
        setSandboxCode(result.otpCode);
        toast({
          title: "Sandbox OTP Generated",
          description: `Dev mode active. Verification code is: ${result.otpCode}`,
        });
      } else {
        toast({
          title: "OTP Dispatched",
          description: "Verification code sent to your WhatsApp number.",
        });
      }
    } else {
      toast({
        variant: "destructive",
        title: "OTP Failed",
        description: result.message || "Unable to deliver verification code.",
      });
    }
  };

  // Verify OTP and Login
  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!otp || otp.length !== 6) {
      toast({
        variant: "destructive",
        title: "Invalid Code",
        description: "Please enter the 6-digit OTP verification code.",
      });
      return;
    }

    setVerifying(true);
    const result = await verifyOtpAndLogin({
      phone,
      otp,
    });
    setVerifying(false);

    if (result.success) {
      toast({
        title: "Login Successful",
        description: "Welcome back to Droppurity!",
      });

      // Save user session in localStorage
      if (result.user) {
        localStorage.setItem('droppurity_user', JSON.stringify(result.user));
      }

      // Redirect user to store
      setTimeout(() => {
        router.push(redirectTo);
      }, 1500);
    } else {
      toast({
        variant: "destructive",
        title: "Login Failed",
        description: result.message || "Invalid OTP code or user not found.",
      });
    }
  };

  return (
    <div className="relative min-h-screen bg-slate-50 dark:bg-black/95 flex items-center justify-center py-12 px-4 sm:px-6 lg:px-8 overflow-hidden font-body text-slate-800 dark:text-white">
      {/* Background Decorative Blobs */}
      <div className="absolute top-[-10%] left-[-10%] w-[500px] h-[500px] bg-blue-500/10 blur-[120px] rounded-full pointer-events-none" />
      <div className="absolute bottom-[-10%] right-[-10%] w-[500px] h-[500px] bg-indigo-500/10 blur-[120px] rounded-full pointer-events-none" />

      <motion.div 
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.6 }}
        className="w-full max-w-md glass-card p-8 sm:p-10 border border-slate-200/80 dark:border-white/10 shadow-[0_20px_50px_rgba(0,0,0,0.06)] relative z-10 bg-white/70 dark:bg-white/[0.02] backdrop-blur-2xl rounded-[32px]"
      >
        {/* Header Block */}
        <div className="text-center mb-8">
          <Link href="/" className="inline-block mb-4 select-none">
            <img src="/logo.png" alt="Droppurity" className="h-9 w-auto object-contain mx-auto" />
          </Link>
          <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-blue-500/10 text-[#3b82f6] text-[10px] font-bold uppercase tracking-wider mb-2">
            <Sparkles className="w-3 h-3" />
            Welcome back
          </span>
          <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-white leading-tight">
            Log In to Account
          </h2>
          <p className="text-xs text-muted-foreground mt-2 max-w-xs mx-auto">
            Authorize with your mobile number to view subscriptions, billing orders, or diagnostics.
          </p>
        </div>

        {/* Login Form */}
        <form onSubmit={isOtpSent ? handleLogin : handleSendOtp} className="space-y-5">
          
          <AnimatePresence mode="wait">
            {!isOtpSent ? (
              /* Phase 1 Fields: Enter Mobile Number */
              <motion.div
                key="phone-pane"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="space-y-4"
              >
                {/* Phone Number Input */}
                <div>
                  <label className="text-[11px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-widest block mb-2">WhatsApp Mobile Number</label>
                  <div className="relative">
                    <span className="absolute left-4 top-[15px] text-sm text-slate-500 font-bold tracking-wider select-none">+91</span>
                    <input
                      type="tel"
                      required
                      placeholder="9876543210"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value.replace(/\D/g, '').slice(0, 10))}
                      className="w-full pl-14 pr-4 py-3 bg-slate-50 border border-slate-200 focus:border-blue-500 dark:bg-white/5 dark:border-white/10 dark:focus:border-blue-500 focus:outline-none rounded-xl text-sm transition-colors text-slate-900 dark:text-white font-semibold tracking-wide"
                    />
                  </div>
                  <p className="text-[10px] text-slate-400 dark:text-slate-500 mt-1">We will send a WhatsApp OTP verification code to confirm ownership.</p>
                </div>

                {/* Send OTP Submit Button */}
                <button
                  type="submit"
                  disabled={sendingOtp}
                  className="w-full py-3.5 rounded-xl bg-gradient-to-r from-blue-500 to-blue-700 hover:from-blue-600 hover:to-blue-800 text-white font-bold text-sm uppercase tracking-widest transition-all duration-300 shadow-md shadow-blue-500/20 active:scale-98 flex items-center justify-center gap-2 select-none disabled:opacity-60 cursor-pointer mt-6"
                >
                  {sendingOtp ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      Requesting OTP...
                    </>
                  ) : (
                    <>
                      Send OTP Code
                      <ArrowRight className="w-4 h-4" />
                    </>
                  )}
                </button>
              </motion.div>
            ) : (
              /* Phase 2 Fields: OTP Input */
              <motion.div
                key="otp-pane"
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0 }}
                className="space-y-5"
              >
                {/* Notification Area */}
                <div className="p-4 rounded-xl bg-blue-500/10 border border-blue-500/20 flex items-start gap-3">
                  <Lock className="w-5 h-5 text-blue-500 mt-0.5 shrink-0" />
                  <div className="text-left">
                    <h4 className="text-xs font-bold text-slate-800 dark:text-white uppercase tracking-wider mb-0.5">Verification code sent</h4>
                    <p className="text-[10px] text-slate-500 dark:text-white/60">
                      Enter the 6-digit OTP code sent to WhatsApp number <strong className="font-semibold text-slate-800 dark:text-white">+91 {phone}</strong>
                    </p>
                  </div>
                </div>

                {/* Sandbox Info */}
                {sandboxCode && (
                  <div className="p-3.5 rounded-xl bg-amber-500/10 border border-amber-500/20 flex items-center justify-between text-xs text-amber-700 dark:text-amber-400 font-bold uppercase select-none">
                    <span>Dev OTP: <strong className="font-mono text-sm ml-1 select-all">{sandboxCode}</strong></span>
                    <button type="button" onClick={() => setOtp(sandboxCode)} className="underline hover:text-amber-500">Auto Fill</button>
                  </div>
                )}

                {/* OTP Input */}
                <div>
                  <label className="text-[11px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-widest block mb-2 text-center">OTP Verification Code</label>
                  <input
                    type="text"
                    required
                    placeholder="Enter 6-digit OTP"
                    value={otp}
                    onChange={(e) => setOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
                    className="w-full py-3.5 px-4 bg-slate-50 border border-slate-200 focus:border-blue-500 dark:bg-white/5 dark:border-white/10 dark:focus:border-blue-500 focus:outline-none rounded-xl text-center text-lg font-black tracking-[0.4em] transition-colors text-slate-900 dark:text-white font-mono placeholder:tracking-normal placeholder:font-sans placeholder:text-sm placeholder:font-normal"
                  />
                </div>

                {/* Verify Login Submit Button */}
                <button
                  type="submit"
                  disabled={verifying}
                  className="w-full py-3.5 rounded-xl bg-gradient-to-r from-emerald-500 to-emerald-700 hover:from-emerald-600 hover:to-emerald-800 text-white font-bold text-sm uppercase tracking-widest transition-all duration-300 shadow-md shadow-emerald-500/20 active:scale-98 flex items-center justify-center gap-2 select-none disabled:opacity-60 cursor-pointer"
                >
                  {verifying ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      Logging In...
                    </>
                  ) : (
                    <>
                      <ShieldCheck className="w-4 h-4" />
                      Verify & Log In
                    </>
                  )}
                </button>

                {/* Actions: Resend / Back */}
                <div className="flex flex-col sm:flex-row justify-between items-center gap-3 pt-3 text-xs">
                  <button
                    type="button"
                    onClick={() => {
                      setIsOtpSent(false);
                      setSandboxCode(null);
                      setOtp('');
                    }}
                    className="font-bold text-slate-400 hover:text-slate-650 transition-colors uppercase tracking-wider select-none cursor-pointer"
                  >
                    Edit Phone Number
                  </button>

                  <button
                    type="button"
                    disabled={timer > 0 || sendingOtp}
                    onClick={handleSendOtp}
                    className="font-extrabold text-blue-500 hover:text-blue-600 disabled:text-slate-400 transition-colors uppercase tracking-wider select-none cursor-pointer"
                  >
                    {timer > 0 ? `Resend Code in ${timer}s` : 'Resend Code'}
                  </button>
                </div>
              </motion.div>
            )}
          </AnimatePresence>

        </form>

        {/* Toggle link to Signup */}
        <div className="text-center mt-8 pt-6 border-t border-slate-200/60 dark:border-white/5 text-xs select-none">
          <p className="text-slate-400">
            Don't have an account yet?{' '}
            <Link href={`/signup${redirectTo !== '/buy' ? `?redirect=${encodeURIComponent(redirectTo)}` : ''}`} className="text-blue-500 font-bold hover:underline">
              Sign Up
            </Link>
          </p>
        </div>
      </motion.div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={
      <div className="min-h-screen bg-slate-50 dark:bg-black/95 flex items-center justify-center text-slate-500">
        <Loader2 className="w-8 h-8 animate-spin text-blue-500" />
      </div>
    }>
      <LoginPageContent />
    </Suspense>
  );
}
