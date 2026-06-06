import type { Purifier, TenureOption, Feature, Plan, PlanPriceDetail, PurchaseCatalog } from '@/lib/types';
import { Sparkles, Star, Check, Atom, TrendingDown } from 'lucide-react';

// ==========================================
// 1. LEGACY SUBSCRIPTION PLAN CONFIGURATIONS
// ==========================================

export const tenureOptions: TenureOption[] = [
  { id: '28d', durationDays: 28, durationMonths: 1, displayName: '28 days', lockInNote: '12 Month Lock-in' },
  { id: '7m', durationDays: 210, durationMonths: 7, displayName: '7 Months', lockInNote: '12 Month Lock-in' },
  { id: '12m', durationDays: 360, durationMonths: 12, displayName: '12 Months', lockInNote: '12 Month Lock-in' },
];

const commonFeaturesList: Feature[] = [
  { id: 'multi-stage', name: 'Multistage Universal Water purifier', icon: Check },
  { id: 'ro-purification', name: 'RO Purification', icon: Check },
  { id: 'in-tank-uv', name: 'In-Tank UV purification', icon: Check },
  { id: 'inline-uf', name: 'Inline UF purification', icon: Check },
];

const copperSpecificFeature: Feature = { id: 'copper-goodness', name: 'Goodness of copper', icon: Atom };
const alkalineSpecificFeature: Feature = { id: 'alkaline-ph', name: 'Alkaline pH Boost', icon: Check };

export const basePlanDefinitions: Array<Omit<Plan, 'id' | 'tenurePricing' | 'pillText' | 'recommended'> & { name: 'Basic' | 'Value', recommended?: boolean }> = [
  {
    name: 'Basic',
    limits: 'Upto 500 L/month',
    baseFeatures: ['Free installation', 'Regular maintenance', 'Free relocation'],
  },
  {
    name: 'Value',
    limits: 'Unlimited',
    baseFeatures: ['Free installation', 'Priority maintenance', 'Free relocation'],
    recommended: true,
  },
];

const roPlusPricing: { [planName in 'Basic' | 'Value']: { [tenureId: string]: PlanPriceDetail } } = {
  Basic: {
    '28d': { pricePerMonth: 449 },
    '7m': { pricePerMonth: 333 },
    '12m': { pricePerMonth: 299, payingMonths: 12 },
  },
  Value: {
    '28d': { pricePerMonth: 499 },
    '7m': { pricePerMonth: 449 },
    '12m': { pricePerMonth: 399, payingMonths: 12 },
  },
};

const generatePlansForPurifier = (
  purifierIdPrefix: string,
  priceIncrement: number,
  overrides?: { [planName: string]: { [tenureId: string]: number } }
): Plan[] => {
  return basePlanDefinitions.map(basePlanDef => {
    const planPricing: { [tenureId: string]: PlanPriceDetail } = {};
    const basePurifierPlanPricing = roPlusPricing[basePlanDef.name];

    for (const tenureId in basePurifierPlanPricing) {
      const originalPriceDetail = basePurifierPlanPricing[tenureId];
      planPricing[tenureId] = {
        ...originalPriceDetail,
        pricePerMonth: overrides?.[basePlanDef.name]?.[tenureId] ?? (originalPriceDetail.pricePerMonth + priceIncrement),
      };
    }

    return {
      ...basePlanDef,
      id: `${purifierIdPrefix}-${basePlanDef.name.toLowerCase()}`,
      pillText: basePlanDef.name.toUpperCase(),
      tenurePricing: planPricing,
      recommended: basePlanDef.recommended || false,
    };
  });
};

const getCopperMiniPlan = (): Plan => ({
  id: 'copper-mini',
  name: 'Mini',
  limits: 'Upto 200 L/month',
  baseFeatures: ['Free installation', 'Regular maintenance', 'Free relocation'],
  pillText: 'MINI',
  tenurePricing: {
     '28d': { pricePerMonth: 449 },
     '7m': { pricePerMonth: 399 },
     '12m': { pricePerMonth: 349, payingMonths: 12 }
  }
});

const getAlkalineMiniPlan = (): Plan => ({
  id: 'alkaline-mini',
  name: 'Mini',
  limits: 'Upto 200 L/month',
  baseFeatures: ['Free installation', 'Regular maintenance', 'Free relocation'],
  pillText: 'MINI',
  tenurePricing: {
     '28d': { pricePerMonth: 549 },
     '7m': { pricePerMonth: 499 },
     '12m': { pricePerMonth: 399, payingMonths: 12 }
  }
});

export const purifiers: Purifier[] = [
  {
    id: 'droppurity-ro-plus',
    name: 'Droppurity RO+',
    shortDescription: 'Advanced 7-stage filtration with UV-LED tech.',
    tagline: 'Best Value',
    taglineIcon: TrendingDown,
    plans: generatePlansForPurifier('ro-plus', 0),
    image: '/5.png',
    thumbnailImages: ['/2.png', '/7.png', '/8.png'],
    storageCapacity: '10 Litre Storage',
    keyFeatures: commonFeaturesList,
    accentColor: 'blue',
    dataAiHint: 'ro water purifier',
  },
  {
    id: 'droppurity-copper',
    name: 'Droppurity Copper',
    shortDescription: 'Enriched with natural copper minerals for immunity.',
    tagline: 'Bestseller',
    taglineIcon: Sparkles,
    plans: [
      getCopperMiniPlan(),
      ...generatePlansForPurifier('copper', 150, { 
        Basic: { '7m': 499 },
        Value: { '12m': 499 }
      })
    ],
    image: '/1.png',
    thumbnailImages: ['/2.png', '/3.png', '/4.png'],
    storageCapacity: '10 Litre Storage',
    keyFeatures: [ ...commonFeaturesList, copperSpecificFeature ],
    accentColor: 'copper',
    dataAiHint: 'copper water purifier',
  },
  {
    id: 'droppurity-alkaline',
    name: 'Droppurity Alkaline Upto 8.5 pH',
    shortDescription: 'Restores essential minerals and provides upto 8.5 pH balance.',
    tagline: 'Popular choice',
    taglineIcon: Star,
    plans: [
      getAlkalineMiniPlan(),
      ...generatePlansForPurifier('alkaline', 150, {
        Basic: { '7m': 549 },
        Value: { '12m': 499 }
      })
    ],
    image: '/9.png',
    thumbnailImages: ['/2.png', '/11.png', '/4.png'],
    storageCapacity: '10 Litre Storage',
    keyFeatures: [ ...commonFeaturesList, alkalineSpecificFeature ],
    accentColor: 'teal',
    dataAiHint: 'alkaline water purifier',
  },
];

export const defaultPurifierId = 'droppurity-ro-plus';
export const defaultTenureId = tenureOptions[1].id;

const getDefaultPlanForDefaultPurifier = () => {
    const defaultPurifier = purifiers.find(p => p.id === defaultPurifierId) || purifiers[0];
    const basicPlan = defaultPurifier.plans.find(plan => plan.name.toLowerCase() === 'basic');
    if (basicPlan) return basicPlan.id;
    const recommendedPlan = defaultPurifier.plans.find(plan => plan.recommended);
    if (recommendedPlan) return recommendedPlan.id;
    return defaultPurifier.plans[0]?.id;
};

export const defaultPlanId = getDefaultPlanForDefaultPurifier();


// ==========================================
// 2. NORMALIZED OUTRIGHT PURCHASE CATALOG FALLBACKS
// ==========================================

export const staticPurchaseCatalog: PurchaseCatalog = {
  orderId: 'global-catalog',
  catalogVersion: '2026.06.05',
  status: 'live',
  active: true,
  brand: 'droppurity',
  productFamily: 'water-purifier',
  flags: {
    enableEmi: true,
    enableWarrantyUpsell: true,
    enableChampagneGold: true,
    enableSmartRecommendation: true
  },
  experiments: {
    stickyCheckoutBarV2: false
  },
  models: [
    { id: 'g1', name: 'Droppurity G1', designDescriptor: 'Essential Design', accentColor: 'blue' },
    { id: 'g2', name: 'Droppurity G2', designDescriptor: 'Signature Design', accentColor: 'copper' },
    { id: 'g3', name: 'Droppurity G3', designDescriptor: 'Prestige Design', accentColor: 'teal' }
  ],
  versions: [
    {
      id: 'basic',
      name: 'Basic',
      description: 'Essential purification features.',
      features: ['RO Filtration', 'UV Sterilization', 'UF Filtration', 'Mineral Enrichment']
    },
    {
      id: 'pro',
      name: 'Pro',
      description: 'Enhanced purification and smart functionality.',
      features: [
        'RO Filtration', 'UV Sterilization', 'UF Filtration', 'Mineral Enrichment',
        'Alkaline Enhancement', 'Copper Enrichment', 'Taste Enhancement',
        'IoT Connectivity', 'Mobile App Integration', 'One-Touch Cleaning'
      ]
    }
  ],
  colors: [
    { id: 'midnight-black', name: 'Midnight Black', premium: 0, colorHex: '#121212' },
    { id: 'arctic-white', name: 'Arctic White', premium: 0, colorHex: '#FAFAFA' },
    { id: 'champagne-gold', name: 'Champagne Gold', premium: 999, colorHex: '#E6C17A' }
  ],
  warranties: [
    { id: '2y', displayName: '2 Years Care', price: 0, description: '2 Yrs Warranty Included' },
    { id: '3y', displayName: '3 Years Care', price: 1499, description: '3 Yrs Warranty (+₹1,499)' }
  ],
  variants: [
    // G1 variants (Midnight Black & Arctic White only)
    {
      variantId: 'G1-BASIC-MIDNIGHTBLACK-2Y',
      modelId: 'g1',
      versionId: 'basic',
      colorId: 'midnight-black',
      warrantyId: '2y',
      sku: 'DP-G1-BAS-BLK-2Y',
      prices: {
        full: { price: 6999, mrp: 14999 },
        '7m': { pricePerMonth: 999 },
        '12m': { pricePerMonth: 599 }
      },
      inventory: { trackStock: false, available: true },
      images: {
        hero: 'droppurity-catalog/5_GEH58H3Zz.png',
        thumbnail: 'droppurity-catalog/5_GEH58H3Zz.png',
        gallery: ['droppurity-catalog/5_GEH58H3Zz.png', 'droppurity-catalog/2_side.png']
      }
    },
    {
      variantId: 'G1-PRO-MIDNIGHTBLACK-2Y',
      modelId: 'g1',
      versionId: 'pro',
      colorId: 'midnight-black',
      warrantyId: '2y',
      sku: 'DP-G1-PRO-BLK-2Y',
      prices: {
        full: { price: 8999, mrp: 17999 },
        '7m': { pricePerMonth: 1299 },
        '12m': { pricePerMonth: 799 }
      },
      inventory: { trackStock: false, available: true },
      images: {
        hero: 'droppurity-catalog/5_GEH58H3Zz.png',
        thumbnail: 'droppurity-catalog/5_GEH58H3Zz.png',
        gallery: ['droppurity-catalog/5_GEH58H3Zz.png', 'droppurity-catalog/2_side.png']
      }
    },
    // G2 variants (All 3 colors)
    {
      variantId: 'G2-BASIC-MIDNIGHTBLACK-2Y',
      modelId: 'g2',
      versionId: 'basic',
      colorId: 'midnight-black',
      warrantyId: '2y',
      sku: 'DP-G2-BAS-BLK-2Y',
      prices: {
        full: { price: 8999, mrp: 18999 },
        '7m': { pricePerMonth: 1299 },
        '12m': { pricePerMonth: 799 }
      },
      inventory: { trackStock: false, available: true },
      images: {
        hero: 'droppurity-catalog/1_rDVnUL8f-.png',
        thumbnail: 'droppurity-catalog/1_rDVnUL8f-.png',
        gallery: ['droppurity-catalog/1_rDVnUL8f-.png', 'droppurity-catalog/2_side.png']
      }
    },
    {
      variantId: 'G2-PRO-MIDNIGHTBLACK-2Y',
      modelId: 'g2',
      versionId: 'pro',
      colorId: 'midnight-black',
      warrantyId: '2y',
      sku: 'DP-G2-PRO-BLK-2Y',
      prices: {
        full: { price: 10999, mrp: 21999 },
        '7m': { pricePerMonth: 1499 },
        '12m': { pricePerMonth: 899 }
      },
      inventory: { trackStock: false, available: true },
      images: {
        hero: 'droppurity-catalog/1_rDVnUL8f-.png',
        thumbnail: 'droppurity-catalog/1_rDVnUL8f-.png',
        gallery: ['droppurity-catalog/1_rDVnUL8f-.png', 'droppurity-catalog/2_side.png']
      }
    },
    // G3 variants (All 3 colors)
    {
      variantId: 'G3-BASIC-MIDNIGHTBLACK-2Y',
      modelId: 'g3',
      versionId: 'basic',
      colorId: 'midnight-black',
      warrantyId: '2y',
      sku: 'DP-G3-BAS-BLK-2Y',
      prices: {
        full: { price: 11999, mrp: 24999 },
        '7m': { pricePerMonth: 1499 },
        '12m': { pricePerMonth: 899 }
      },
      inventory: { trackStock: false, available: true },
      images: {
        hero: 'droppurity-catalog/9_8RZON6OCe.png',
        thumbnail: 'droppurity-catalog/9_8RZON6OCe.png',
        gallery: ['droppurity-catalog/9_8RZON6OCe.png', 'droppurity-catalog/2_side.png']
      }
    },
    {
      variantId: 'G3-PRO-MIDNIGHTBLACK-2Y',
      modelId: 'g3',
      versionId: 'pro',
      colorId: 'midnight-black',
      warrantyId: '2y',
      sku: 'DP-G3-PRO-BLK-2Y',
      prices: {
        full: { price: 13999, mrp: 27999 },
        '7m': { pricePerMonth: 1699 },
        '12m': { pricePerMonth: 999 }
      },
      inventory: { trackStock: false, available: true },
      images: {
        hero: 'droppurity-catalog/9_8RZON6OCe.png',
        thumbnail: 'droppurity-catalog/9_8RZON6OCe.png',
        gallery: ['droppurity-catalog/9_8RZON6OCe.png', 'droppurity-catalog/2_side.png']
      }
    }
  ],
  rules: [
    {
      if: { modelId: 'g1' },
      allowedColors: ['midnight-black', 'arctic-white']
    }
  ],
  recommendationRules: [
    {
      answers: { smartConnectivity: true, tasteEnhancement: true },
      recommend: 'pro'
    },
    {
      answers: { smartConnectivity: false, tasteEnhancement: false },
      recommend: 'basic'
    }
  ],
  paymentPlans: [
    { id: 'full', name: 'Full Payment' },
    { id: '7m', name: '7-Month EMI' },
    { id: '12m', name: '12-Month EMI' }
  ],
  offers: [
    {
      id: 'emi-june',
      title: "No Cost EMI",
      description: "Zero interest EMI on all credit cards",
      active: true,
      priority: 1,
      startDate: "2026-06-01T00:00:00Z",
      endDate: "2026-06-30T23:59:59Z",
      conditions: {
        paymentPlan: ["12m"],
        region: ["jharkhand"]
      }
    }
  ],
  updatedAt: "2026-06-04T22:50:00Z"
};
