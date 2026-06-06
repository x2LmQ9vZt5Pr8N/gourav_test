"use client";

import { Check, X, Shield, Smartphone, Heart, Sparkles } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { Card } from '@/components/ui/card';

interface TableRowData {
  feature: {
    name: string;
    icon: LucideIcon;
    description: string;
  };
  basic: {
    supported: boolean;
    text?: string;
  };
  pro: {
    supported: boolean;
    text?: string;
  };
}

const tableData: TableRowData[] = [
  {
    feature: { name: 'RO Filtration', icon: Shield, description: 'Eliminates heavy metals, TDS, and dissolved salts.' },
    basic: { supported: true },
    pro: { supported: true },
  },
  {
    feature: { name: 'UV Sterilization', icon: Shield, description: 'Destroys 99.9% of bacteria, viruses, and pathogens.' },
    basic: { supported: true },
    pro: { supported: true },
  },
  {
    feature: { name: 'UF Filtration', icon: Shield, description: 'Micro-filtration block that removes suspended solids.' },
    basic: { supported: true },
    pro: { supported: true },
  },
  {
    feature: { name: 'Mineral Enrichment', icon: Heart, description: 'Infuses essential calcium, magnesium, and potassium.' },
    basic: { supported: true },
    pro: { supported: true },
  },
  {
    feature: { name: 'Alkaline pH Boost', icon: Sparkles, description: 'Balances water acidity to maintain optimal pH levels.' },
    basic: { supported: false },
    pro: { supported: true },
  },
  {
    feature: { name: 'Copper Infusion', icon: Sparkles, description: 'Active copper minerals to support immunity.' },
    basic: { supported: false },
    pro: { supported: true },
  },
  {
    feature: { name: 'Taste Enhancement', icon: Heart, description: 'Polishes water flavor for a crisp, sweet taste.' },
    basic: { supported: false },
    pro: { supported: true },
  },
  {
    feature: { name: 'IoT Connectivity', icon: Smartphone, description: 'Monitors real-time TDS and filter health.' },
    basic: { supported: false },
    pro: { supported: true },
  },
  {
    feature: { name: 'Mobile App Integration', icon: Smartphone, description: 'Enables filter telemetry monitoring and service alerts.' },
    basic: { supported: false },
    pro: { supported: true },
  },
  {
    feature: { name: 'One-Touch Cleaning', icon: Shield, description: 'Automated membrane self-cleaning system.' },
    basic: { supported: false },
    pro: { supported: true },
  },
];

export default function ComparisonTable() {
  const GRID_COLS = "grid-cols-[46%_27%_27%]";

  return (
    <section className="py-8 sm:py-12 bg-[#FBFBFD] dark:bg-black/30">
      <div className="container mx-auto max-w-4xl px-4 sm:px-6">
        <div className="text-center mb-8">
          <h2 className="text-2xl sm:text-3xl font-extrabold text-[#1D1D1F] dark:text-[#F5F5F7] tracking-tight">
            Compare Configurations
          </h2>
          <p className="text-sm text-[#86868B] mt-2">
            Choose between standard essential filtration or smart health enhancements.
          </p>
        </div>

        <Card className="shadow-sm overflow-hidden border border-slate-200/80 dark:border-white/5 rounded-2xl bg-white dark:bg-neutral-900/50 backdrop-blur-md">
          {/* Header Row */}
          <div className={`grid ${GRID_COLS} border-b border-slate-100 dark:border-white/5 bg-slate-50/50 dark:bg-neutral-800/10`}>
            <div className="p-4 flex items-center">
              <span className="text-xs font-bold text-[#86868B] uppercase tracking-wider">Features</span>
            </div>
            <div className="p-4 text-center border-l border-slate-100 dark:border-white/5 flex flex-col justify-center">
              <span className="text-sm font-bold text-[#1D1D1F] dark:text-[#F5F5F7]">Basic</span>
              <span className="text-[10px] text-[#86868B] mt-0.5">Essential Purification</span>
            </div>
            <div className="p-4 text-center border-l border-slate-100 dark:border-white/5 bg-blue-500/[0.02] flex flex-col justify-center relative">
              <div className="absolute top-1 right-2 bg-blue-600 text-white text-[8px] font-black uppercase tracking-widest px-1.5 py-0.5 rounded-full scale-90">
                Recommended
              </div>
              <span className="text-sm font-black text-blue-600 dark:text-blue-400">Pro</span>
              <span className="text-[10px] text-[#86868B] mt-0.5">Smart & Enhanced</span>
            </div>
          </div>

          {/* Data Rows */}
          {tableData.map((row, rowIndex) => (
            <div
              key={rowIndex}
              className={`grid ${GRID_COLS} items-stretch ${rowIndex < tableData.length - 1 ? 'border-b border-slate-100 dark:border-white/5' : ''}`}
            >
              {/* Feature Description Column */}
              <div className="p-4 flex flex-col justify-center">
                <div className="flex items-start gap-2.5">
                  <row.feature.icon className="w-4 h-4 text-slate-400 dark:text-slate-500 mt-0.5 shrink-0" />
                  <div>
                    <h4 className="text-xs font-bold text-[#1D1D1F] dark:text-[#F5F5F7]">{row.feature.name}</h4>
                    <p className="text-[10px] text-[#86868B] mt-0.5 leading-relaxed">{row.feature.description}</p>
                  </div>
                </div>
              </div>

              {/* Basic Column */}
              <div className="p-4 border-l border-slate-100 dark:border-white/5 flex items-center justify-center bg-card">
                {row.basic.supported ? (
                  <Check className="w-4 h-4 text-green-500 shrink-0" />
                ) : (
                  <X className="w-4 h-4 text-slate-300 dark:text-slate-700 shrink-0" />
                )}
              </div>

              {/* Pro Column */}
              <div className="p-4 border-l border-slate-100 dark:border-white/5 bg-blue-500/[0.01] flex items-center justify-center">
                {row.pro.supported ? (
                  <Check className="w-4.5 h-4.5 text-blue-600 dark:text-blue-400 shrink-0" />
                ) : (
                  <X className="w-4.5 h-4.5 text-slate-300 dark:text-slate-700 shrink-0" />
                )}
              </div>
            </div>
          ))}
        </Card>
      </div>
    </section>
  );
}
