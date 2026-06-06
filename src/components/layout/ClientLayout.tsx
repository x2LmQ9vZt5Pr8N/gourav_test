
"use client";

import { Toaster } from "@/components/ui/toaster";
import Header from '@/components/layout/Header';
import Footer from '@/components/layout/Footer';
import WhatsAppButton from '@/components/layout/WhatsAppButton';
import { usePathname } from 'next/navigation';
import { Agentation } from "agentation";

import { useState, useEffect } from 'react';

export default function ClientLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  // Avoid hydration mismatch by rendering header/footer on client first-pass
  // to match the server-rendered static layout (where usePathname() was null/defaulted to showing them)
  const showHeader = !mounted || (pathname !== '/plans' && pathname !== '/');
  const showFooter = !mounted || (pathname !== '/');


  return (
    <>
      {showHeader && <Header />}
      <main className="flex-grow">
        {children}
      </main>
      {showFooter && <Footer />}
      <WhatsAppButton />
      <Toaster />
      <Agentation />
    </>
  );
}


