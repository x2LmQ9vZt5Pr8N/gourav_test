const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const ImageKit = require('imagekit');
const dotenv = require('dotenv');

function base64url(source) {
  let encoded = Buffer.from(source).toString('base64');
  encoded = encoded.replace(/=/g, '').replace(/\+/g, '-').replace(/\//g, '_');
  return encoded;
}

function signToken(payload, secret) {
  const header = { alg: 'HS256', typ: 'JWT' };
  const headerStr = base64url(JSON.stringify(header));
  const payloadStr = base64url(JSON.stringify(payload));
  const signature = crypto
    .createHmac('sha256', secret)
    .update(`${headerStr}.${payloadStr}`)
    .digest('base64')
    .replace(/=/g, '')
    .replace(/\+/g, '-')
    .replace(/\//g, '_');
  return `${headerStr}.${payloadStr}.${signature}`;
}
const { DynamoDBClient } = require('@aws-sdk/client-dynamodb');
const { DynamoDBDocumentClient, PutCommand } = require('@aws-sdk/lib-dynamodb');

// Load environment variables from the project's .env.local file
const envPath = path.resolve(__dirname, '../.env.local');
console.log('Loading environment from:', envPath);
dotenv.config({ path: envPath });

// Retrieve credentials
const region = process.env.AWS_REGION || 'ap-south-1';
const tableName = process.env.DYNAMODB_CATALOG_TABLE || 'droppurity-catalog';

// Configure DynamoDB Client
const ddbClient = new DynamoDBClient({
  region,
  ...(process.env.AWS_ACCESS_KEY_ID && process.env.AWS_SECRET_ACCESS_KEY
    ? {
        credentials: {
          accessKeyId: process.env.AWS_ACCESS_KEY_ID,
          secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY,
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

async function run() {
  try {
    const uploadedImages = {
      '5.png': 'https://ik.imagekit.io/gdal96mht/droppurity-catalog/5_GEH58H3Zz.png',
      '1.png': 'https://ik.imagekit.io/gdal96mht/droppurity-catalog/1_rDVnUL8f-.png',
      '9.png': 'https://ik.imagekit.io/gdal96mht/droppurity-catalog/9_8RZON6OCe.png',
      '2.png': '/2.png',
      'product.png': '/product.png',
      'logo.png': '/logo.png'
    };

    console.log('\nUsing cached ImageKit CDN URLs and local fallback paths:');
    console.log(JSON.stringify(uploadedImages, null, 2));

    // Construct the fully dynamic, database-manageable high-fidelity catalog payload
    const updatedCatalog = {
      orderId: 'global-catalog',
      promoBanner: {
        enabled: true,
        badge: "Special Promo",
        text: "50% OFF | No Cost EMI available on all credit cards | Free Installation",
        items: ["🔥 50% OFF", "💳 NO COST EMI", "🚚 FREE INSTALLATION"]
      },
      purifiers: [
        {
          id: 'droppurity-g1-standard',
          name: 'Droppurity G1 Standard',
          shortDescription: '7-stage RO+UV+UF filtration in a compact design.',
          tagline: 'Best Value',
          image: uploadedImages['5.png'],
          thumbnailImages: [
            uploadedImages['2.png'],
            uploadedImages['5.png']
          ],
          basePrice: 6999,
          mrp: 14999,
          storageCapacity: '10 Litre Storage',
          accentColor: 'blue',
          dataAiHint: 'ro water purifier',
          keyFeatures: [
            { name: '7-Stage Advanced RO+UV+UF Filtration' },
            { name: '2-Year No-Questions-Asked Warranty' },
            { name: 'Same-Day Service Guarantee' },
            { name: '10 Litre Anti-bacterial Food-Grade Storage' }
          ],
          plans: [
            {
              id: 'g1-std-basic',
              name: 'Basic',
              limits: 'Upto 500 L/month',
              baseFeatures: ['Free installation', 'Regular maintenance', 'Free relocation'],
              pillText: 'BASIC',
              tenurePricing: {
                '28d': { pricePerMonth: 449 },
                '7m': { pricePerMonth: 333 },
                '12m': { pricePerMonth: 299, payingMonths: 12 }
              },
              recommended: false
            }
          ]
        },
        {
          id: 'droppurity-g1-pro',
          name: 'Droppurity G1 Pro',
          shortDescription: 'Active Copper + Alkaline pH Boost and Smart IoT app tracking.',
          tagline: 'Recommended',
          image: uploadedImages['5.png'],
          thumbnailImages: [
            uploadedImages['2.png'],
            uploadedImages['5.png']
          ],
          basePrice: 8999,
          mrp: 17999,
          storageCapacity: '10 Litre Storage',
          accentColor: 'blue',
          dataAiHint: 'ro water purifier',
          keyFeatures: [
            { name: '7-Stage Advanced RO+UV+UF Filtration' },
            { name: 'Active Copper & Zinc Mineralizer' },
            { name: 'Alkaline pH Balance Boost' },
            { name: 'Real-Time TDS & pH Smart App Tracking' },
            { name: '2-Year No-Questions-Asked Warranty' },
            { name: 'Same-Day Service Guarantee' }
          ],
          plans: [
            {
              id: 'g1-pro-basic',
              name: 'Basic',
              limits: 'Upto 500 L/month',
              baseFeatures: ['Free installation', 'Regular maintenance', 'Free relocation'],
              pillText: 'BASIC',
              tenurePricing: {
                '28d': { pricePerMonth: 599 },
                '7m': { pricePerMonth: 499 },
                '12m': { pricePerMonth: 449, payingMonths: 12 }
              },
              recommended: false
            }
          ]
        },
        {
          id: 'droppurity-g2-standard',
          name: 'Droppurity G2 Standard',
          shortDescription: 'Advanced multi-stage RO purification with high recovery rate.',
          tagline: 'Bestseller',
          image: uploadedImages['1.png'],
          thumbnailImages: [
            uploadedImages['2.png'],
            uploadedImages['1.png']
          ],
          basePrice: 8999,
          mrp: 18999,
          storageCapacity: '10 Litre Storage',
          accentColor: 'copper',
          dataAiHint: 'copper water purifier',
          keyFeatures: [
            { name: '7-Stage Advanced RO+UV+UF Filtration' },
            { name: 'High Recovery Rate Membrane' },
            { name: '2-Year No-Questions-Asked Warranty' },
            { name: 'Same-Day Service Guarantee' }
          ],
          plans: [
            {
              id: 'g2-std-basic',
              name: 'Basic',
              limits: 'Upto 500 L/month',
              baseFeatures: ['Free installation', 'Regular maintenance', 'Free relocation'],
              pillText: 'BASIC',
              tenurePricing: {
                '28d': { pricePerMonth: 599 },
                '7m': { pricePerMonth: 499 },
                '12m': { pricePerMonth: 449, payingMonths: 12 }
              },
              recommended: false
            }
          ]
        },
        {
          id: 'droppurity-g2-pro',
          name: 'Droppurity G2 Pro',
          shortDescription: 'Active Copper + Alkaline pH Boost and Smart IoT app tracking.',
          tagline: 'Bestseller Pro',
          image: uploadedImages['1.png'],
          thumbnailImages: [
            uploadedImages['2.png'],
            uploadedImages['1.png']
          ],
          basePrice: 10999,
          mrp: 21999,
          storageCapacity: '10 Litre Storage',
          accentColor: 'copper',
          dataAiHint: 'copper water purifier',
          keyFeatures: [
            { name: '7-Stage Advanced RO+UV+UF Filtration' },
            { name: 'Active Copper & Zinc Mineralizer' },
            { name: 'Alkaline pH Balance Boost' },
            { name: 'Real-Time TDS & pH Smart App Tracking' },
            { name: '2-Year No-Questions-Asked Warranty' },
            { name: 'Same-Day Service Guarantee' }
          ],
          plans: [
            {
              id: 'g2-pro-basic',
              name: 'Basic',
              limits: 'Upto 500 L/month',
              baseFeatures: ['Free installation', 'Regular maintenance', 'Free relocation'],
              pillText: 'BASIC',
              tenurePricing: {
                '28d': { pricePerMonth: 649 },
                '7m': { pricePerMonth: 599 },
                '12m': { pricePerMonth: 499, payingMonths: 12 }
              },
              recommended: false
            }
          ]
        },
        {
          id: 'droppurity-g3-standard',
          name: 'Droppurity G3 Standard',
          shortDescription: 'Flagship high-speed filtration system with premium aesthetics.',
          tagline: 'Flagship',
          image: uploadedImages['9.png'],
          thumbnailImages: [
            uploadedImages['2.png'],
            uploadedImages['9.png']
          ],
          basePrice: 11999,
          mrp: 24999,
          storageCapacity: '10 Litre Storage',
          accentColor: 'teal',
          dataAiHint: 'alkaline water purifier',
          keyFeatures: [
            { name: '7-Stage Advanced RO+UV+UF Filtration' },
            { name: 'High Flow Rate & Fast Delivery' },
            { name: 'Premium High-Fidelity Design' },
            { name: '2-Year No-Questions-Asked Warranty' }
          ],
          plans: [
            {
              id: 'g3-std-basic',
              name: 'Basic',
              limits: 'Upto 500 L/month',
              baseFeatures: ['Free installation', 'Regular maintenance', 'Free relocation'],
              pillText: 'BASIC',
              tenurePricing: {
                '28d': { pricePerMonth: 649 },
                '7m': { pricePerMonth: 599 },
                '12m': { pricePerMonth: 499, payingMonths: 12 }
              },
              recommended: false
            }
          ]
        },
        {
          id: 'droppurity-g3-pro',
          name: 'Droppurity G3 Pro',
          shortDescription: 'Active Copper + Alkaline pH Boost and Smart IoT app tracking.',
          tagline: 'Flagship Pro',
          image: uploadedImages['9.png'],
          thumbnailImages: [
            uploadedImages['2.png'],
            uploadedImages['9.png']
          ],
          basePrice: 13999,
          mrp: 27999,
          storageCapacity: '10 Litre Storage',
          accentColor: 'teal',
          dataAiHint: 'alkaline water purifier',
          keyFeatures: [
            { name: '7-Stage Advanced RO+UV+UF Filtration' },
            { name: 'Active Copper & Zinc Mineralizer' },
            { name: 'Alkaline pH Balance Boost' },
            { name: 'Real-Time TDS & pH Smart App Tracking' },
            { name: '2-Year No-Questions-Asked Warranty' },
            { name: 'Same-Day Service Guarantee' }
          ],
          plans: [
            {
              id: 'g3-pro-basic',
              name: 'Basic',
              limits: 'Upto 500 L/month',
              baseFeatures: ['Free installation', 'Regular maintenance', 'Free relocation'],
              pillText: 'BASIC',
              tenurePricing: {
                '28d': { pricePerMonth: 749 },
                '7m': { pricePerMonth: 699 },
                '12m': { pricePerMonth: 599, payingMonths: 12 }
              },
              recommended: false
            }
          ]
        }
      ],
      colors: [
        { id: 'midnight-black', name: 'Midnight Black', premium: 0, previewClass: 'bg-neutral-900 border-neutral-700' },
        { id: 'arctic-white', name: 'Arctic White', premium: 0, previewClass: 'bg-neutral-100 border-neutral-300' },
        { id: 'champagne-gold', name: 'Champagne Gold', premium: 999, previewClass: 'bg-gradient-to-br from-[#d4af37] to-[#f3e5ab] border-[#b8860b]' }
      ],
      warranties: [
        { id: '2y', displayName: '2 Years Care', price: 0, description: '2 Yrs No-Questions-Asked Warranty — Included FREE' },
        { id: '3y', displayName: '3 Years Care', price: 1499, description: '3 Yrs Comprehensive Protection (+₹1,499)' },
        { id: '5y', displayName: '5 Years Care', price: 2999, description: '5 Yrs Ultimate Peace of Mind (+₹2,999)' }
      ],
      gallery: [
        { src: uploadedImages['product.png'], label: 'i8 RO+ Smart' },
        { src: uploadedImages['1.png'], label: 'i8 Copper' },
        { src: uploadedImages['9.png'], label: 'i8 Alkaline' },
        { src: uploadedImages['2.png'], label: 'Side View' }
      ],
      updatedAt: new Date().toISOString()
    };

    const jwtSecret = process.env.JWT_SECRET || 'Droppurity_JWT_2026_!9Kx@7PqLm#A81dXzTbThjvad%53';
    const jwtPayload = {
      username: 'admin',
      role: 'admin',
      iss: 'api.droppurity.in',
      exp: Date.now() + 24 * 60 * 60 * 1000,
    };
    const adminToken = signToken(jwtPayload, jwtSecret);

    console.log(`\nWriting dynamic catalog directly to DynamoDB table "${tableName}"...`);
    try {
      await ddbDocClient.send(
        new PutCommand({
          TableName: tableName,
          Item: updatedCatalog
        })
      );
      console.log('SUCCESS: Catalog successfully written directly to DynamoDB!');
    } catch (dbErr) {
      console.error('Direct DynamoDB Seeding Failed:', dbErr.message);
    }

    console.log(`\nPushing dynamic catalog to Next.js API endpoint: http://localhost:3000/api/buy/catalog...`);
    const response = await fetch('http://localhost:3000/api/buy/catalog', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${adminToken}`
      },
      body: JSON.stringify(updatedCatalog)
    });

    const result = await response.json();
    if (response.ok && result.success) {
      console.log('\nSUCCESS: Catalog successfully pushed to AWS DynamoDB via Next.js Lambda proxy API!');
      console.log('Update Timestamp:', result.catalog?.updatedAt);
    } else {
      console.error('\nAPI Seeding Failed:', result);
    }

  } catch (error) {
    console.error('Script failed:', error);
  }
}

run();
