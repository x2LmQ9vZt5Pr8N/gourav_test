"use client";

import type { TenureOption } from "@/lib/types";
import { Lock, Gift } from "lucide-react";

interface TenureSelectorProps {
  tenureOptions: TenureOption[];
  selectedTenureId: string;
  onSelectTenure: (id: string) => void;
}

export default function TenureSelector({
  tenureOptions,
  selectedTenureId,
  onSelectTenure,
}: TenureSelectorProps) {
  const selectedOption = tenureOptions.find(opt => opt.id === selectedTenureId);

  return (
    <div className="w-full overflow-visible animate-fade-up">
      <div className={`mt-2.5 pt-1 grid gap-2.5 sm:gap-3.5 w-full overflow-visible ${tenureOptions.length === 2 ? 'grid-cols-2' : tenureOptions.length === 1 ? 'grid-cols-1' : 'grid-cols-3'}`}>
        {tenureOptions.map((option, index) => {
          const isSelected = option.id === selectedTenureId;
          const nameParts = option.displayName.split(' ');
          const numberPart = nameParts[0];
          const unitPart = nameParts.slice(1).join(' ');

          return (
            <div 
              key={option.id} 
              className="flex flex-col items-center justify-end animate-scale-in"
              style={{ animationDelay: `${index * 100}ms` }}
            >
              {option.offerPillText ? (
                <div className={`mb-1 px-2 py-0.5 rounded-full text-[8.5px] sm:text-[9.5px] font-bold shadow-sm flex items-center gap-1 whitespace-nowrap ${isSelected ? 'bg-yellow-400 text-yellow-950' : 'bg-yellow-100 text-yellow-800'}`}>
                  <Gift className="w-2.5 h-2.5" />
                  {option.offerPillText}
                </div>
              ) : (
                <div className="mb-1 h-[14px]" />
              )}
              <button
                onClick={() => onSelectTenure(option.id)}
                className={`
                  w-full flex flex-col justify-center items-center py-1.5 sm:py-2 px-1.5 
                  rounded-xl border-2 transition-all duration-300 ease-in-out focus:outline-none focus:ring-2 focus:ring-offset-2 active:scale-[0.97]
                  ${isSelected 
                    ? 'bg-gradient-to-br from-dynamic-accent to-blue-600 text-white border-transparent shadow-lg shadow-dynamic-accent/30 scale-[1.04] z-10' 
                    : 'bg-card border-slate-300 hover:border-dynamic-accent/50 hover:bg-slate-50/50 hover:scale-[1.02] hover:shadow-sm scale-100'
                  }
                `}
              >
                <div className="flex flex-col items-center">
                  <span className={`text-base sm:text-lg font-black font-headline ${isSelected ? 'text-white' : 'text-slate-800'}`}>
                    {numberPart}
                  </span>
                  <span className={`text-[9px] sm:text-[10px] font-extrabold uppercase tracking-wider ${isSelected ? 'text-blue-100' : 'text-slate-600'}`}>
                    {unitPart}
                  </span>
                </div>
              </button>
            </div>
          );
        })}
      </div>
      
      {selectedOption?.lockInNote && (
        <div className="flex items-center justify-center text-[9px] sm:text-[10px] text-slate-800 mt-2 font-bold bg-slate-200/50 w-fit mx-auto px-4 py-1 rounded-full border border-slate-300/80">
          <Lock className="w-3 h-3 mr-1 text-slate-700" />
          <span>{selectedOption.lockInNote}</span>
        </div>
      )}
    </div>
  );
}
