const fs = require('fs');
const path = require('path');

// Load environment variables manually from .env.local
const envPath = path.resolve(__dirname, '../.env.local');
const envVars = {};
if (fs.existsSync(envPath)) {
  const envContent = fs.readFileSync(envPath, 'utf8');
  envContent.split('\n').forEach(line => {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) return;
    const firstEq = trimmed.indexOf('=');
    if (firstEq === -1) return;
    const key = trimmed.substring(0, firstEq).trim();
    let val = trimmed.substring(firstEq + 1).trim();
    if (val.startsWith('"') && val.endsWith('"')) {
      val = val.substring(1, val.length - 1);
    } else if (val.startsWith("'") && val.endsWith("'")) {
      val = val.substring(1, val.length - 1);
    }
    envVars[key] = val;
  });
}

const { DynamoDBClient } = require('@aws-sdk/client-dynamodb');
const { DynamoDBDocumentClient, PutCommand } = require('@aws-sdk/lib-dynamodb');

const region = envVars.AWS_REGION || 'ap-south-1';
const tableName = 'droppurity-purchase-catalog';

const ddbClient = new DynamoDBClient({
  region,
  ...(envVars.AWS_ACCESS_KEY_ID && envVars.AWS_SECRET_ACCESS_KEY
    ? {
        credentials: {
          accessKeyId: envVars.AWS_ACCESS_KEY_ID,
          secretAccessKey: envVars.AWS_SECRET_ACCESS_KEY,
        },
      }
    : {}),
});

const ddbDocClient = DynamoDBDocumentClient.from(ddbClient, {
  marshallOptions: {
    convertEmptyValues: true,
    removeUndefinedValues: true,
    convertClassInstanceToMap: true,
  },
  unmarshallOptions: {
    wrapNumbers: false,
  },
});

const MODELS = [
  { id: 'g1', name: 'Droppurity G1', designDescriptor: 'Essential Design', accentColor: 'blue' },
  { id: 'g2', name: 'Droppurity G2', designDescriptor: 'Signature Design', accentColor: 'copper' },
  { id: 'g3', name: 'Droppurity G3', designDescriptor: 'Prestige Design', accentColor: 'teal' }
];

const VERSIONS = [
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
];

const COLORS = [
  { id: 'midnight-black', name: 'Midnight Black', premium: 0, colorHex: '#121212', shortName: 'BLK' },
  { id: 'arctic-white', name: 'Arctic White', premium: 0, colorHex: '#FAFAFA', shortName: 'WHT' },
  { id: 'champagne-gold', name: 'Champagne Gold', premium: 999, colorHex: '#E6C17A', shortName: 'GLD' }
];

const WARRANTIES = [
  { id: '2y', displayName: '2 Years Care', price: 0, description: '2 Yrs Warranty Included', shortName: '2Y' },
  { id: '3y', displayName: '3 Years Care', price: 1499, description: '3 Yrs Warranty (+₹1,499)', shortName: '3Y' }
];

const BASE_PRICES = {
  'g1-basic': { price: 6999, mrp: 14999, emi7: 999, emi12: 599 },
  'g1-pro':   { price: 8999, mrp: 17999, emi7: 1299, emi12: 799 },
  'g2-basic': { price: 8999, mrp: 18999, emi7: 1299, emi12: 799 },
  'g2-pro':   { price: 10999, mrp: 21999, emi7: 1499, emi12: 899 },
  'g3-basic': { price: 11999, mrp: 24999, emi7: 1499, emi12: 899 },
  'g3-pro':   { price: 13999, mrp: 27999, emi7: 1699, emi12: 999 }
};

const IMAGE_PATHS = {
  g1: {
    hero: 'droppurity-catalog/5_GEH58H3Zz.png',
    thumbnail: 'droppurity-catalog/5_GEH58H3Zz.png',
    gallery: ['droppurity-catalog/5_GEH58H3Zz.png', 'droppurity-catalog/2_side.png']
  },
  g2: {
    hero: 'droppurity-catalog/1_rDVnUL8f-.png',
    thumbnail: 'droppurity-catalog/1_rDVnUL8f-.png',
    gallery: ['droppurity-catalog/1_rDVnUL8f-.png', 'droppurity-catalog/2_side.png']
  },
  g3: {
    hero: 'droppurity-catalog/9_8RZON6OCe.png',
    thumbnail: 'droppurity-catalog/9_8RZON6OCe.png',
    gallery: ['droppurity-catalog/9_8RZON6OCe.png', 'droppurity-catalog/2_side.png']
  }
};

function generateVariants() {
  const variants = [];
  for (const model of MODELS) {
    for (const version of VERSIONS) {
      for (const color of COLORS) {
        // Enforce configuration rule: G1 does not allow Champagne Gold
        if (model.id === 'g1' && color.id === 'champagne-gold') continue;

        for (const warranty of WARRANTIES) {
          const key = `${model.id}-${version.id}`;
          const base = BASE_PRICES[key];
          
          // Calculate premium additions
          const colorPremium = color.premium;
          const warrantyPrice = warranty.price;
          
          const fullPrice = base.price + colorPremium + warrantyPrice;
          const fullMrp = base.mrp + colorPremium + warrantyPrice;
          
          const emi7Price = base.emi7 + Math.round(colorPremium / 7) + Math.round(warrantyPrice / 7);
          const emi12Price = base.emi12 + Math.round(colorPremium / 12) + Math.round(warrantyPrice / 12);
          
          const variantId = `${model.id.toUpperCase()}-${version.id.toUpperCase()}-${color.id.replace('-','').toUpperCase()}-${warranty.id.toUpperCase()}`;
          const sku = `DP-${model.id.toUpperCase()}-${version.id.substring(0, 3).toUpperCase()}-${color.shortName}-${warranty.shortName}`;
          
          variants.push({
            variantId,
            modelId: model.id,
            versionId: version.id,
            colorId: color.id,
            warrantyId: warranty.id,
            sku,
            prices: {
              full: { price: fullPrice, mrp: fullMrp },
              '7m': { pricePerMonth: emi7Price },
              '12m': { pricePerMonth: emi12Price }
            },
            inventory: {
              trackStock: false,
              available: true
            },
            images: IMAGE_PATHS[model.id]
          });
        }
      }
    }
  }
  return variants;
}

const SEED_CATALOG = {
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
  models: MODELS.map(m => ({ ...m, images: IMAGE_PATHS[m.id] })),
  versions: VERSIONS,
  colors: COLORS.map(c => ({ id: c.id, name: c.name, premium: c.premium, colorHex: c.colorHex })),
  warranties: WARRANTIES.map(w => ({ id: w.id, displayName: w.displayName, price: w.price, description: w.description })),
  variants: generateVariants(),
  rules: [
    {
      if: { modelId: 'g1' },
      allowedColors: ['midnight-black', 'arctic-white']
    }
  ],
  recommendationRules: [
    {
      answers: {
        smartConnectivity: true,
        tasteEnhancement: true
      },
      recommend: 'pro'
    },
    {
      answers: {
        smartConnectivity: false,
        tasteEnhancement: false
      },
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
  updatedAt: new Date().toISOString()
};

async function run() {
  console.log(`Writing dynamic catalog directly to DynamoDB table "${tableName}"...`);
  try {
    // Write global catalog
    await ddbDocClient.send(
      new PutCommand({
        TableName: tableName,
        Item: SEED_CATALOG
      })
    );
    console.log('SUCCESS: Global catalog successfully written directly to DynamoDB!');
    
    // Also write versioned archive backup copy
    const archivedCatalog = {
      ...SEED_CATALOG,
      orderId: `catalog-version-${SEED_CATALOG.catalogVersion}`
    };
    await ddbDocClient.send(
      new PutCommand({
        TableName: tableName,
        Item: archivedCatalog
      })
    );
    console.log(`SUCCESS: Versioned catalog backup "${archivedCatalog.orderId}" archived successfully.`);
  } catch (err) {
    console.error('Direct DynamoDB Seeding Failed:', err.message);
  }
}

run();
