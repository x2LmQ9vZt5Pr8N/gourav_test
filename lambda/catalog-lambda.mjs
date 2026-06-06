/**
 * AWS Lambda - Catalog Service (ES Module)
 * Brand: Drop Technologies Private Limited
 * Path: lambda/catalog-lambda.mjs
 * 
 * Standalone, zero external dependency script. Uses AWS SDK v3 to manage the
 * purchase pricing catalog from DynamoDB with JWT administrative verification,
 * CQRS projections, rollbacks, caching, and audit trail logs.
 */

import { DynamoDBClient } from "@aws-sdk/client-dynamodb";
import { DynamoDBDocumentClient, PutCommand, GetCommand } from "@aws-sdk/lib-dynamodb";
import crypto from 'crypto';

// Cached DynamoDB Clients
const region = process.env.AWS_REGION || 'ap-south-1';
const ddbClient = new DynamoDBClient({ region });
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

// In-Memory Catalog Cache
let cachedCatalog = null;
let cacheExpiry = 0;
const CACHE_TTL = 5 * 60 * 1000; // 5 Minutes in ms

// Pure-JS JWT verification utility to maintain zero-dependencies
function verifyToken(token, secret) {
  try {
    const parts = token.split('.');
    if (parts.length !== 3) return null;
    const [headerStr, payloadStr, signature] = parts;
    const expectedSignature = crypto
      .createHmac('sha256', secret)
      .update(`${headerStr}.${payloadStr}`)
      .digest('base64')
      .replace(/=/g, '')
      .replace(/\+/g, '-')
      .replace(/\//g, '_');
    if (signature !== expectedSignature) return null;
    
    const payload = JSON.parse(Buffer.from(payloadStr, 'base64').toString('utf8'));
    if (payload.exp && Date.now() > payload.exp) {
      return null; // Token expired
    }
    return payload;
  } catch (err) {
    return null;
  }
}

// Normalized Default Catalog Schema Fallback
const DEFAULT_CATALOG = {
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
    {
      variantId: 'G2-PRO-BLACK-2Y',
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
      inventory: {
        trackStock: false,
        available: true
      },
      images: {
        hero: 'droppurity-catalog/1_rDVnUL8f-.png',
        thumbnail: 'droppurity-catalog/1_rDVnUL8f-.png',
        gallery: ['droppurity-catalog/1_rDVnUL8f-.png', 'droppurity-catalog/2_side.png']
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

// Write admin audit log entry helper
async function logAudit(userId, action, catalogVersion, details, auditTable) {
  try {
    const auditId = `audit_${crypto.randomUUID()}`;
    await ddbDocClient.send(
      new PutCommand({
        TableName: auditTable,
        Item: {
          auditId,
          timestamp: new Date().toISOString(),
          userId,
          action,
          catalogVersion,
          details
        }
      })
    );
  } catch (err) {
    console.error('Failed to write admin audit log:', err.message);
  }
}

export const handler = async (event) => {
  const headers = {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Headers': 'Content-Type,Authorization,x-api-key',
    'Access-Control-Allow-Methods': 'OPTIONS,GET,POST',
    'Content-Type': 'application/json',
  };

  if (event.httpMethod === 'OPTIONS' || event.requestContext?.http?.method === 'OPTIONS') {
    return {
      statusCode: 200,
      headers,
      body: JSON.stringify({ message: 'Preflight options verified' }),
    };
  }

  // API Key validation for mutating actions (POST)
  const method = event.httpMethod || event.requestContext?.http?.method || '';
  if (method === 'POST') {
    const expectedApiKey = process.env.API_KEY || 'droppurity_secure_api_key_2026';
    const incomingHeaders = event.headers || {};
    const incomingApiKey = incomingHeaders['x-api-key'] || incomingHeaders['X-Api-Key'];

    if (!incomingApiKey || incomingApiKey !== expectedApiKey) {
      return {
        statusCode: 401,
        headers,
        body: JSON.stringify({ success: false, error: 'Unauthorized: Invalid or missing API Key' }),
      };
    }
  }

  try {
    const tableName = process.env.DYNAMODB_CATALOG_TABLE || 'droppurity-purchase-catalog';
    const auditTable = 'droppurity-purchase-audit';
    const regionsTable = process.env.DYNAMODB_REGIONS_TABLE || 'droppurity-purchase-regions';
    const jwtSecret = process.env.JWT_SECRET || 'Droppurity_JWT_2026_!9Kx@7PqLm#A81dXzTbThjvad%53';

    let action = 'get-catalog';
    let body = null;

    if (method === 'POST') {
      try {
        body = typeof event.body === 'string' ? JSON.parse(event.body) : event.body;
      } catch (e) {
        body = event.body;
      }
      action = (body && typeof body === 'object' && body.action) || (body && typeof body === 'object' && body.variants ? 'update-catalog' : 'get-catalog');
    }

    // ACTION: Get Pricing Catalog (Read projection with optional regional overrides)
    if (action === 'get-catalog' || event.httpMethod === 'GET') {
      const incomingQuery = event.queryStringParameters || {};
      const previewMode = incomingQuery.preview === 'true';
      const rawCity = incomingQuery.city || incomingQuery.region || '';
      const city = rawCity.trim().toLowerCase();

      // Implement Caching (Only cached for normal live queries)
      let catalogItem = null;
      if (!previewMode && cachedCatalog && Date.now() < cacheExpiry) {
        catalogItem = JSON.parse(JSON.stringify(cachedCatalog)); // Deep clone from cache
      } else {
        const queryKey = previewMode ? 'global-catalog-draft' : 'global-catalog';
        const getResult = await ddbDocClient.send(
          new GetCommand({
            TableName: tableName,
            Key: { orderId: queryKey },
          })
        );

        catalogItem = getResult.Item;
        if (!catalogItem && previewMode) {
          // If no draft exists, fall back to live
          const fallbackLive = await ddbDocClient.send(
            new GetCommand({
              TableName: tableName,
              Key: { orderId: 'global-catalog' },
            })
          );
          catalogItem = fallbackLive.Item;
        }

        if (!catalogItem) {
          // Empty DB fallback
          catalogItem = { ...DEFAULT_CATALOG };
        }

        // Cache live item in memory
        if (!previewMode) {
          cachedCatalog = JSON.parse(JSON.stringify(catalogItem));
          cacheExpiry = Date.now() + CACHE_TTL;
        }
      }

      // Apply regional overrides if a city query parameter is present
      if (city && catalogItem) {
        try {
          const regionResult = await ddbDocClient.send(
            new GetCommand({
              TableName: regionsTable,
              Key: { regionId: city }
            })
          );

          if (regionResult.Item) {
            const rData = regionResult.Item;
            catalogItem = JSON.parse(JSON.stringify(catalogItem)); // Clone
            
            catalogItem.regionEnabled = rData.serviceAvailable ?? true;
            catalogItem.regionId = rData.regionId;
            catalogItem.deliveryCharge = rData.deliveryCharge || 0;
            catalogItem.installationCharge = rData.installationCharge || 0;
            catalogItem.localTaxRate = rData.localTaxRate || 0.18;
          }
        } catch (regErr) {
          console.error('Error fetching regional configuration:', regErr.message);
        }
      }

      // Attach dynamic catalog CDN version header
      const responseHeaders = {
        ...headers,
        'Cache-Control': 'public, max-age=31536000, immutable',
        'x-catalog-version': catalogItem.catalogVersion || 'unknown'
      };

      return {
        statusCode: 200,
        headers: responseHeaders,
        body: JSON.stringify(catalogItem),
      };
    }

    // ADMINISTRATIVE ACTIONS (Requires JWT Auth & RBAC checks)
    const authHeader = event.headers && (event.headers.Authorization || event.headers.authorization);
    let token = null;

    if (authHeader && authHeader.toLowerCase().startsWith('bearer ')) {
      token = authHeader.substring(7);
    } else if (body && body.token) {
      token = body.token;
    }

    if (!token) {
      return {
        statusCode: 401,
        headers,
        body: JSON.stringify({ success: false, error: 'Unauthorized: Missing token header' }),
      };
    }

    const decoded = verifyToken(token, jwtSecret);
    if (!decoded || !['admin', 'catalog_editor', 'catalog_publisher', 'finance_admin', 'super_admin'].includes(decoded.role)) {
      return {
        statusCode: 403,
        headers,
        body: JSON.stringify({ success: false, error: 'Forbidden: Invalid administrative privileges' }),
      };
    }

    const adminRole = decoded.role;
    const adminUser = decoded.username || 'admin';

    // ACTION: Save Draft or Publish Catalog
    if (action === 'update-catalog') {
      const { models, versions, colors, warranties, variants, rules, recommendationRules, paymentPlans, offers, catalogVersion, publishLive } = body;
      
      if (!variants || !models || !versions) {
        return {
          statusCode: 400,
          headers,
          body: JSON.stringify({ success: false, error: 'Missing mandatory catalog list parameters' }),
        };
      }

      // RBAC check: Only publishers, finance admins, or super admins can publish live. Editors can only save drafts.
      if (publishLive && ['catalog_editor'].includes(adminRole)) {
        return {
          statusCode: 403,
          headers,
          body: JSON.stringify({ success: false, error: 'Forbidden: Editors cannot publish changes live. Draft saved only.' }),
        };
      }

      const versionString = catalogVersion || new Date().toISOString().split('T')[0].replace(/-/g, '.');
      const catalogData = {
        catalogVersion: versionString,
        brand: body.brand || 'droppurity',
        productFamily: body.productFamily || 'water-purifier',
        flags: body.flags || {
          enableEmi: true,
          enableWarrantyUpsell: true,
          enableChampagneGold: true,
          enableSmartRecommendation: true
        },
        experiments: body.experiments || { stickyCheckoutBarV2: false },
        models,
        versions,
        colors,
        warranties,
        variants,
        rules: rules || [],
        recommendationRules: recommendationRules || [],
        paymentPlans: paymentPlans || [],
        offers: offers || [],
        updatedAt: new Date().toISOString()
      };

      if (publishLive) {
        // Publish Live: Write to global-catalog AND create history copy
        catalogData.orderId = 'global-catalog';
        catalogData.status = 'live';
        catalogData.active = true;

        await ddbDocClient.send(new PutCommand({ TableName: tableName, Item: catalogData }));
        
        const archiveCopy = { ...catalogData, orderId: `catalog-version-${versionString}` };
        await ddbDocClient.send(new PutCommand({ TableName: tableName, Item: archiveCopy }));

        // Clear in-memory catalog cache to force refresh
        cachedCatalog = null;

        // Log audit
        await logAudit(adminUser, 'PUBLISH_CATALOG', versionString, { version: versionString }, auditTable);

        return {
          statusCode: 200,
          headers,
          body: JSON.stringify({ success: true, message: 'Catalog published live successfully', catalog: catalogData }),
        };
      } else {
        // Save as Draft only
        catalogData.orderId = 'global-catalog-draft';
        catalogData.status = 'draft';
        catalogData.active = false;

        await ddbDocClient.send(new PutCommand({ TableName: tableName, Item: catalogData }));

        // Log audit
        await logAudit(adminUser, 'SAVE_DRAFT_CATALOG', versionString, { version: versionString }, auditTable);

        return {
          statusCode: 200,
          headers,
          body: JSON.stringify({ success: true, message: 'Catalog draft saved successfully', catalog: catalogData }),
        };
      }
    }

    // ACTION: Rollback Catalog to Historical Version
    if (action === 'rollback-catalog') {
      const targetVersion = body.version;
      if (!targetVersion) {
        return {
          statusCode: 400,
          headers,
          body: JSON.stringify({ success: false, error: 'Missing target version parameters for rollback' }),
        };
      }

      // RBAC check: Editors cannot execute rollbacks
      if (['catalog_editor'].includes(adminRole)) {
        return {
          statusCode: 403,
          headers,
          body: JSON.stringify({ success: false, error: 'Forbidden: Insufficient role permissions for rollbacks' }),
        };
      }

      const getRes = await ddbDocClient.send(
        new GetCommand({
          TableName: tableName,
          Key: { orderId: `catalog-version-${targetVersion}` }
        })
      );

      if (!getRes.Item) {
        return {
          statusCode: 404,
          headers,
          body: JSON.stringify({ success: false, error: `Catalog backup version "${targetVersion}" not found` }),
        };
      }

      const rollbackData = {
        ...getRes.Item,
        orderId: 'global-catalog',
        status: 'live',
        active: true,
        updatedAt: new Date().toISOString()
      };

      await ddbDocClient.send(new PutCommand({ TableName: tableName, Item: rollbackData }));
      
      // Clear in-memory catalog cache
      cachedCatalog = null;

      // Log audit
      await logAudit(adminUser, 'ROLLBACK_CATALOG', targetVersion, { rolledBackTo: targetVersion }, auditTable);

      return {
        statusCode: 200,
        headers,
        body: JSON.stringify({ success: true, message: `Catalog successfully rolled back to version ${targetVersion}`, catalog: rollbackData }),
      };
    }

    return {
      statusCode: 400,
      headers,
      body: JSON.stringify({ success: false, error: 'Invalid action option requested' }),
    };

  } catch (error) {
    console.error('Catalog Service Error:', error);
    return {
      statusCode: 500,
      headers,
      body: JSON.stringify({ success: false, error: error.message || 'Catalog Service internal exception' }),
    };
  }
};
