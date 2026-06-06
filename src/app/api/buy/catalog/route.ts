import { NextRequest, NextResponse } from 'next/server';
import { ddbDocClient, DYNAMODB_CATALOG_TABLE, DYNAMODB_REGIONS_TABLE, DYNAMODB_AUDIT_TABLE } from '@/lib/dynamodb';
import { GetCommand, PutCommand } from '@aws-sdk/lib-dynamodb';
import { staticPurchaseCatalog } from '@/config/siteData';
import { PurchaseCatalog } from '@/lib/types';
import crypto from 'crypto';

// In-Memory Catalog Cache
let cachedCatalog: any = null;
let cacheExpiry = 0;
const CACHE_TTL = 5 * 60 * 1000; // 5 Minutes in ms

// Pure-JS JWT verification utility to maintain zero-dependencies
function verifyToken(token: string, secret: string): any {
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

// Write admin audit log entry helper
async function logAudit(userId: string, action: string, catalogVersion: string, details: any) {
  try {
    const auditId = `audit_${crypto.randomUUID()}`;
    await ddbDocClient.send(
      new PutCommand({
        TableName: DYNAMODB_AUDIT_TABLE,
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
  } catch (err: any) {
    console.error('Failed to write admin audit log:', err.message);
  }
}

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const previewMode = searchParams.get('preview') === 'true';
    const city = (searchParams.get('city') || searchParams.get('region') || '').trim().toLowerCase();

    // Check environment lambda proxy override
    const lambdaUrl = process.env.LAMBDA_BUY_API_URL;
    if (lambdaUrl && !process.env.BYPASS_LAMBDA_PROXY) {
      const targetUrl = previewMode 
        ? `${lambdaUrl}/catalog?preview=true${city ? `&city=${encodeURIComponent(city)}` : ''}`
        : `${lambdaUrl}/catalog${city ? `?city=${encodeURIComponent(city)}` : ''}`;
      
      console.log('Routing GET request to catalog Lambda proxy:', targetUrl);
      try {
        const response = await fetch(targetUrl, {
          method: 'GET',
          headers: {
            'Content-Type': 'application/json',
            'x-api-key': process.env.BUY_API_KEY || '',
          },
        });
        const lambdaResult = await response.json();
        return NextResponse.json(lambdaResult, { 
          status: response.status,
          headers: {
            'Cache-Control': 'public, max-age=31536000, immutable',
            'x-catalog-version': response.headers.get('x-catalog-version') || 'unknown'
          }
        });
      } catch (err: any) {
        console.error('Catalog GET Lambda Proxy Error, falling back to local query:', err);
      }
    }

    let catalogItem: any = null;

    // Resolve query through in-memory cache if not in preview mode
    if (!previewMode && cachedCatalog && Date.now() < cacheExpiry) {
      catalogItem = JSON.parse(JSON.stringify(cachedCatalog));
    } else {
      const queryKey = previewMode ? 'global-catalog-draft' : 'global-catalog';
      try {
        const getResult = await ddbDocClient.send(
          new GetCommand({
            TableName: DYNAMODB_CATALOG_TABLE,
            Key: { orderId: queryKey },
          })
        );
        catalogItem = getResult.Item;
      } catch (dbErr: any) {
        console.error('DynamoDB Catalog Get Failed:', dbErr.message);
      }

      if (!catalogItem && previewMode) {
        // Draft fallback to live
        try {
          const fallbackLive = await ddbDocClient.send(
            new GetCommand({
              TableName: DYNAMODB_CATALOG_TABLE,
              Key: { orderId: 'global-catalog' },
            })
          );
          catalogItem = fallbackLive.Item;
        } catch (e) {}
      }

      if (!catalogItem) {
        // Local static fallback
        catalogItem = { ...staticPurchaseCatalog };
      }

      // Cache live result in memory
      if (!previewMode && catalogItem) {
        cachedCatalog = JSON.parse(JSON.stringify(catalogItem));
        cacheExpiry = Date.now() + CACHE_TTL;
      }
    }

    // Apply regional settings override
    if (city && catalogItem) {
      try {
        const regionResult = await ddbDocClient.send(
          new GetCommand({
            TableName: DYNAMODB_REGIONS_TABLE,
            Key: { regionId: city }
          })
        );

        if (regionResult.Item) {
          const rData = regionResult.Item;
          catalogItem = JSON.parse(JSON.stringify(catalogItem));
          
          catalogItem.regionEnabled = rData.serviceAvailable ?? true;
          catalogItem.regionId = rData.regionId;
          catalogItem.deliveryCharge = rData.deliveryCharge || 0;
          catalogItem.installationCharge = rData.installationCharge || 0;
          catalogItem.localTaxRate = rData.localTaxRate || 0.18;
        }
      } catch (regErr: any) {
        console.error('Error fetching regional configuration locally:', regErr.message);
      }
    }

    const versionString = catalogItem.catalogVersion || 'unknown';

    return NextResponse.json(catalogItem, {
      status: 200,
      headers: {
        'Cache-Control': 'public, max-age=31536000, immutable',
        'x-catalog-version': versionString
      }
    });
  } catch (error: any) {
    console.error('Local Catalog GET API Crash:', error);
    return NextResponse.json({ ...staticPurchaseCatalog, offline: true, errorMsg: error.message });
  }
}

export async function POST(req: NextRequest) {
  try {
    const expectedApiKey = process.env.API_KEY || 'droppurity_secure_api_key_2026';
    const incomingApiKey = req.headers.get('x-api-key') || req.headers.get('X-Api-Key');

    if (!incomingApiKey || incomingApiKey !== expectedApiKey) {
      return NextResponse.json({ success: false, error: 'Unauthorized: Invalid or missing API Key' }, { status: 401 });
    }

    const body = await req.json();
    const action = body.action || (body.variants ? 'update-catalog' : 'get-catalog');

    // Route to Lambda Proxy if URL is configured
    const lambdaUrl = process.env.LAMBDA_BUY_API_URL;
    if (lambdaUrl && !process.env.BYPASS_LAMBDA_PROXY) {
      console.log('Routing POST request to catalog Lambda proxy:', lambdaUrl);
      try {
        const authHeader = req.headers.get('Authorization') || req.headers.get('authorization');
        const response = await fetch(`${lambdaUrl}/catalog`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-api-key': expectedApiKey,
            ...(authHeader ? { 'Authorization': authHeader } : {}),
          },
          body: JSON.stringify(body)
        });
        const lambdaResult = await response.json();
        return NextResponse.json(lambdaResult, { status: response.status });
      } catch (err) {
        console.error('Catalog POST Lambda Proxy Error, falling back to local query:', err);
      }
    }

    // Administrative updates check
    const authHeader = req.headers.get('Authorization') || req.headers.get('authorization');
    let token = null;
    if (authHeader && authHeader.toLowerCase().startsWith('bearer ')) {
      token = authHeader.substring(7);
    } else if (body.token) {
      token = body.token;
    }

    if (!token) {
      return NextResponse.json({ success: false, error: 'Unauthorized: Missing session token' }, { status: 401 });
    }

    const jwtSecret = process.env.JWT_SECRET || 'Droppurity_JWT_2026_!9Kx@7PqLm#A81dXzTbThjvad%53';
    const decoded = verifyToken(token, jwtSecret);
    if (!decoded || !['admin', 'catalog_editor', 'catalog_publisher', 'finance_admin', 'super_admin'].includes(decoded.role)) {
      return NextResponse.json({ success: false, error: 'Forbidden: Insufficient session privileges' }, { status: 403 });
    }

    const adminRole = decoded.role;
    const adminUser = decoded.username || 'admin';

    // Update Action
    if (action === 'update-catalog') {
      const { models, versions, colors, warranties, variants, rules, recommendationRules, paymentPlans, offers, catalogVersion, publishLive } = body;
      
      if (!variants || !models || !versions) {
        return NextResponse.json({ success: false, error: 'Missing mandatory catalog list parameters' }, { status: 400 });
      }

      if (publishLive && ['catalog_editor'].includes(adminRole)) {
        return NextResponse.json({ success: false, error: 'Forbidden: Editors cannot publish changes live. Draft saved only.' }, { status: 403 });
      }

      const versionString = catalogVersion || new Date().toISOString().split('T')[0].replace(/-/g, '.');
      const catalogData: any = {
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
        catalogData.orderId = 'global-catalog';
        catalogData.status = 'live';
        catalogData.active = true;

        await ddbDocClient.send(new PutCommand({ TableName: DYNAMODB_CATALOG_TABLE, Item: catalogData }));
        
        const archiveCopy = { ...catalogData, orderId: `catalog-version-${versionString}` };
        await ddbDocClient.send(new PutCommand({ TableName: DYNAMODB_CATALOG_TABLE, Item: archiveCopy }));

        // Clear cache
        cachedCatalog = null;

        // Log audit
        await logAudit(adminUser, 'PUBLISH_CATALOG', versionString, { version: versionString });

        return NextResponse.json({ success: true, message: 'Catalog published live successfully', catalog: catalogData });
      } else {
        catalogData.orderId = 'global-catalog-draft';
        catalogData.status = 'draft';
        catalogData.active = false;

        await ddbDocClient.send(new PutCommand({ TableName: DYNAMODB_CATALOG_TABLE, Item: catalogData }));

        // Log audit
        await logAudit(adminUser, 'SAVE_DRAFT_CATALOG', versionString, { version: versionString });

        return NextResponse.json({ success: true, message: 'Catalog draft saved successfully', catalog: catalogData });
      }
    }

    // Rollback Action
    if (action === 'rollback-catalog') {
      const targetVersion = body.version;
      if (!targetVersion) {
        return NextResponse.json({ success: false, error: 'Missing target version parameters for rollback' }, { status: 400 });
      }

      if (['catalog_editor'].includes(adminRole)) {
        return NextResponse.json({ success: false, error: 'Forbidden: Insufficient role permissions for rollbacks' }, { status: 403 });
      }

      const getRes = await ddbDocClient.send(
        new GetCommand({
          TableName: DYNAMODB_CATALOG_TABLE,
          Key: { orderId: `catalog-version-${targetVersion}` }
        })
      );

      if (!getRes.Item) {
        return NextResponse.json({ success: false, error: `Catalog backup version "${targetVersion}" not found` }, { status: 404 });
      }

      const rollbackData = {
        ...getRes.Item,
        orderId: 'global-catalog',
        status: 'live',
        active: true,
        updatedAt: new Date().toISOString()
      };

      await ddbDocClient.send(new PutCommand({ TableName: DYNAMODB_CATALOG_TABLE, Item: rollbackData }));
      
      // Clear cache
      cachedCatalog = null;

      // Log audit
      await logAudit(adminUser, 'ROLLBACK_CATALOG', targetVersion, { rolledBackTo: targetVersion });

      return NextResponse.json({ success: true, message: `Catalog successfully rolled back to version ${targetVersion}`, catalog: rollbackData });
    }

    return NextResponse.json({ success: false, error: 'Invalid action requested' }, { status: 400 });
  } catch (error: any) {
    console.error('Local Catalog POST API Crash:', error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}
