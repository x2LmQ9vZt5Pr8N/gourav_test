"use client";

import { useState } from 'react';
import {
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
  DialogClose,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { Label } from '@/components/ui/label';
import { Sparkles, Smartphone, CheckCircle } from 'lucide-react';

interface HelpMeChooseDialogProps {
  onSelectVersion?: (versionId: 'basic' | 'pro') => void;
  recommendationRules?: any[];
}

export default function HelpMeChooseDialog({ onSelectVersion, recommendationRules }: HelpMeChooseDialogProps) {
  const [smartPreference, setSmartPreference] = useState<string>('');
  const [tastePreference, setTastePreference] = useState<string>('');
  const [recommendedVersion, setRecommendedVersion] = useState<'basic' | 'pro' | null>(null);
  const [showRecommendation, setShowRecommendation] = useState<boolean>(false);

  const handleGetRecommendation = () => {
    const wantsSmart = smartPreference === 'yes';
    const wantsTaste = tastePreference === 'yes';

    let decision: 'basic' | 'pro' = 'basic';

    // Evaluate rules dynamically if present, otherwise use local logic
    if (recommendationRules && recommendationRules.length > 0) {
      const match = recommendationRules.find(rule => 
        rule.answers.smartConnectivity === wantsSmart && 
        rule.answers.tasteEnhancement === wantsTaste
      );
      if (match) {
        decision = match.recommend === 'pro' ? 'pro' : 'basic';
      } else {
        // Fallback: if either is wanted, suggest pro
        decision = (wantsSmart || wantsTaste) ? 'pro' : 'basic';
      }
    } else {
      // Local evaluation logic
      decision = (wantsSmart || wantsTaste) ? 'pro' : 'basic';
    }

    setRecommendedVersion(decision);
    setShowRecommendation(true);
  };

  const handleApply = () => {
    if (onSelectVersion && recommendedVersion) {
      onSelectVersion(recommendedVersion);
    }
    resetDialogState();
  };

  const resetDialogState = () => {
    setSmartPreference('');
    setTastePreference('');
    setRecommendedVersion(null);
    setShowRecommendation(false);
  };

  return (
    <DialogContent className="sm:max-w-[460px] rounded-3xl" onCloseAutoFocus={resetDialogState}>
      <DialogHeader>
        <DialogTitle className="text-xl font-bold tracking-tight text-foreground flex items-center gap-2">
          Find Your Configuration
        </DialogTitle>
        <DialogDescription className="text-xs text-muted-foreground">
          Answer two simple questions to select the right purification setup.
        </DialogDescription>
      </DialogHeader>

      {!showRecommendation ? (
        <div className="space-y-6 py-4">
          {/* Question 1 */}
          <div className="space-y-3">
            <Label className="text-xs font-bold text-[#1D1D1F] dark:text-[#F5F5F7] flex items-center gap-2">
              <Smartphone className="w-4 h-4 text-blue-500 shrink-0" />
              Do you prefer monitoring filter status from your smartphone?
            </Label>
            <RadioGroup 
              value={smartPreference} 
              onValueChange={setSmartPreference} 
              className="grid grid-cols-2 gap-3"
            >
              <div className="flex items-center">
                <RadioGroupItem value="yes" id="smart-yes" className="peer sr-only" />
                <Label 
                  htmlFor="smart-yes" 
                  className="flex-1 text-center py-2.5 px-4 rounded-xl border border-slate-200 dark:border-white/5 text-xs font-bold cursor-pointer transition-all peer-data-[state=checked]:border-blue-500 peer-data-[state=checked]:bg-blue-500/[0.03] peer-data-[state=checked]:text-blue-600 hover:bg-slate-50 dark:hover:bg-white/[0.01]"
                >
                  Yes, I want app tracking
                </Label>
              </div>
              <div className="flex items-center">
                <RadioGroupItem value="no" id="smart-no" className="peer sr-only" />
                <Label 
                  htmlFor="smart-no" 
                  className="flex-1 text-center py-2.5 px-4 rounded-xl border border-slate-200 dark:border-white/5 text-xs font-bold cursor-pointer transition-all peer-data-[state=checked]:border-blue-500 peer-data-[state=checked]:bg-blue-500/[0.03] peer-data-[state=checked]:text-blue-600 hover:bg-slate-50 dark:hover:bg-white/[0.01]"
                >
                  No, offline is fine
                </Label>
              </div>
            </RadioGroup>
          </div>

          {/* Question 2 */}
          <div className="space-y-3">
            <Label className="text-xs font-bold text-[#1D1D1F] dark:text-[#F5F5F7] flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-blue-500 shrink-0" />
              Do you want copper infusion & alkaline pH taste enhancement?
            </Label>
            <RadioGroup 
              value={tastePreference} 
              onValueChange={setTastePreference} 
              className="grid grid-cols-2 gap-3"
            >
              <div className="flex items-center">
                <RadioGroupItem value="yes" id="taste-yes" className="peer sr-only" />
                <Label 
                  htmlFor="taste-yes" 
                  className="flex-1 text-center py-2.5 px-4 rounded-xl border border-slate-200 dark:border-white/5 text-xs font-bold cursor-pointer transition-all peer-data-[state=checked]:border-blue-500 peer-data-[state=checked]:bg-blue-500/[0.03] peer-data-[state=checked]:text-blue-600 hover:bg-slate-50 dark:hover:bg-white/[0.01]"
                >
                  Yes, add minerals
                </Label>
              </div>
              <div className="flex items-center">
                <RadioGroupItem value="no" id="taste-no" className="peer sr-only" />
                <Label 
                  htmlFor="taste-no" 
                  className="flex-1 text-center py-2.5 px-4 rounded-xl border border-slate-200 dark:border-white/5 text-xs font-bold cursor-pointer transition-all peer-data-[state=checked]:border-blue-500 peer-data-[state=checked]:bg-blue-500/[0.03] peer-data-[state=checked]:text-blue-600 hover:bg-slate-50 dark:hover:bg-white/[0.01]"
                >
                  No, standard is fine
                </Label>
              </div>
            </RadioGroup>
          </div>
        </div>
      ) : (
        <div className="py-6 text-center space-y-4">
          <div className="mx-auto w-12 h-12 rounded-full bg-blue-100 dark:bg-blue-500/10 flex items-center justify-center">
            <CheckCircle className="w-6 h-6 text-blue-600 dark:text-blue-400" />
          </div>
          <div>
            <h3 className="text-base font-black text-foreground">
              Recommended: Droppurity {recommendedVersion === 'pro' ? 'Pro' : 'Basic'}
            </h3>
            <p className="text-xs text-muted-foreground mt-2 px-4 leading-relaxed">
              {recommendedVersion === 'pro'
                ? "Based on your preferences, the Pro configuration is best. It offers smart app-based TDS tracking, child lock, active copper, alkaline pH boost, and taste enhancements."
                : "The Basic configuration is recommended for you. It provides essential 7-stage RO+UV+UF filtration and mineral enrichment in a compact setup."}
            </p>
          </div>
        </div>
      )}

      <DialogFooter className="gap-2 sm:gap-0">
        {showRecommendation ? (
          <>
            <Button variant="outline" onClick={() => setShowRecommendation(false)} className="rounded-xl text-xs font-bold">
              Back
            </Button>
            <DialogClose asChild>
              <Button onClick={handleApply} className="bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-bold px-5">
                Apply & Close
              </Button>
            </DialogClose>
          </>
        ) : (
          <>
            <DialogClose asChild>
              <Button variant="outline" onClick={resetDialogState} className="rounded-xl text-xs font-bold">
                Cancel
              </Button>
            </DialogClose>
            <Button
              onClick={handleGetRecommendation}
              disabled={!smartPreference || !tastePreference}
              className="bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-bold px-5"
            >
              Show Configuration
            </Button>
          </>
        )}
      </DialogFooter>
    </DialogContent>
  );
}
