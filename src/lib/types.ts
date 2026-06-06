
import type { LucideIcon } from 'lucide-react';

export interface Feature {
  id: string;
  name: string;
  icon?: LucideIcon | React.ElementType;
  description?: string;
}

export interface PlanPriceDetail {
  pricePerMonth: number;
  payingMonths?: number; // How many months are actually paid for this tenure. If undefined, defaults to tenure.durationMonths
  additionalFeatures?: string[]; // e.g., ["+1 month free"]
  savingsText?: string; // Optional: custom text for savings, e.g. "Best Value!"
}

export interface Plan {
  id: string;
  name: string; // "Basic", "Value", "Commercial"
  tenurePricing: {
    [tenureId: string]: PlanPriceDetail; // Keyed by tenureOption.id
  };
  baseFeatures: string[]; // Features common to this plan regardless of tenure
  limits: string; // e.g., "Upto 150 ltrs/m"
  recommended?: boolean;
  pillText?: string; // e.g. "BASIC", "VALUE"
}

export interface TenureOption {
  id: string;
  durationDays: number;
  durationMonths: number; // For easier calculation of total costs/savings over the period
  displayName: string;
  lockInNote?: string;
  offerPillText?: string; // Text for a small offer badge on the tenure button
}

export interface Purifier {
  id: string;
  name: string;
  shortDescription?: string;
  plans: Plan[];
  image: string;
  thumbnailImages?: string[];
  storageCapacity?: string;
  keyFeatures: Feature[];
  accentColor: 'blue' | 'teal' | 'copper';
  dataAiHint?: string;
  tagline?: string;
  taglineIcon?: LucideIcon | React.ElementType;
}

export interface PurchaseModel {
  id: string;
  name: string;
  designDescriptor: string;
  accentColor: 'blue' | 'copper' | 'teal' | string;
  images?: {
    hero: string;
    thumbnail: string;
    gallery: string[];
  };
}

export interface PurchaseVersion {
  id: string;
  name: string;
  description: string;
  features: string[];
}

export interface PurchaseColor {
  id: string;
  name: string;
  premium: number;
  colorHex: string;
}

export interface PurchaseWarranty {
  id: string;
  displayName: string;
  price: number;
  description: string;
}

export interface PurchaseVariantPrice {
  price: number;
  mrp: number;
}

export interface PurchaseVariantEmiPrice {
  pricePerMonth: number;
}

export interface PurchaseVariant {
  variantId: string;
  modelId: string;
  versionId: string;
  colorId: string;
  warrantyId: string;
  sku: string;
  prices: {
    full: PurchaseVariantPrice;
    '7m': PurchaseVariantEmiPrice;
    '12m': PurchaseVariantEmiPrice;
  };
  inventory: {
    trackStock: boolean;
    available: boolean;
  };
  images: {
    hero: string;
    thumbnail: string;
    gallery: string[];
  };
}

export interface PurchaseCatalog {
  orderId: string;
  catalogVersion: string;
  status: 'live' | 'draft';
  active: boolean;
  brand: string;
  productFamily: string;
  flags: {
    enableEmi: boolean;
    enableWarrantyUpsell: boolean;
    enableChampagneGold: boolean;
    enableSmartRecommendation: boolean;
  };
  experiments?: {
    [key: string]: boolean;
  };
  models: PurchaseModel[];
  versions: PurchaseVersion[];
  colors: PurchaseColor[];
  warranties: PurchaseWarranty[];
  variants: PurchaseVariant[];
  rules?: any[];
  recommendationRules?: any[];
  paymentPlans: { id: string; name: string }[];
  offers?: any[];
  updatedAt: string;
}

