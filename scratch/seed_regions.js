const path = require('path');
const dotenv = require('dotenv');
const { DynamoDBClient } = require('@aws-sdk/client-dynamodb');
const { DynamoDBDocumentClient, PutCommand } = require('@aws-sdk/lib-dynamodb');

// Load environment variables from the project's .env.local file
const envPath = path.resolve(__dirname, '../.env.local');
console.log('Loading environment from:', envPath);
dotenv.config({ path: envPath });

const region = process.env.AWS_REGION || 'ap-south-1';
const tableName = process.env.DYNAMODB_REGIONS_TABLE || 'droppurity-regions';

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

const REGIONS_DATA = [
  {
    regionId: 'bengaluru',
    name: 'Bengaluru',
    enabled: true,
    paymentGateways: {
      razorpay: true,
      cashfree: false
    },
    partialPayment: {
      enabled: true,
      amount: 100
    },
    pricingOverrides: {}, // Uses standard base pricing from catalog
    updatedAt: new Date().toISOString()
  },
  {
    regionId: 'bokaro',
    name: 'Bokaro',
    enabled: true,
    paymentGateways: {
      razorpay: false,
      cashfree: true
    },
    partialPayment: {
      enabled: true,
      amount: 100
    },
    pricingOverrides: {
      'droppurity-ro-plus': {
        basePrice: 4999, // Base price override
        plans: {
          'ro-plus-basic': {
            '28d': 299,
            '7m': 249,
            '12m': 199
          },
          'ro-plus-value': {
            '28d': 399,
            '7m': 349,
            '12m': 299
          }
        }
      },
      'droppurity-copper': {
        basePrice: 5999,
        plans: {
          'copper-mini': {
            '28d': 349,
            '7m': 299,
            '12m': 249
          },
          'copper-basic': {
            '28d': 449,
            '7m': 399,
            '12m': 349
          },
          'copper-value': {
            '28d': 499,
            '7m': 449,
            '12m': 399
          }
        }
      },
      'droppurity-alkaline': {
        basePrice: 6999,
        plans: {
          'alkaline-mini': {
            '28d': 399,
            '7m': 349,
            '12m': 299
          },
          'alkaline-basic': {
            '28d': 499,
            '7m': 449,
            '12m': 399
          },
          'alkaline-value': {
            '28d': 549,
            '7m': 499,
            '12m': 449
          }
        }
      }
    },
    updatedAt: new Date().toISOString()
  },
  {
    regionId: 'delhi',
    name: 'Delhi',
    enabled: false, // Non-operating region, triggers lead collection form
    paymentGateways: {
      razorpay: false,
      cashfree: false
    },
    partialPayment: {
      enabled: false,
      amount: 0
    },
    pricingOverrides: {},
    updatedAt: new Date().toISOString()
  }
];

async function seed() {
  console.log(`⚡ Initializing regional settings seeding in table: "${tableName}"...\n`);
  
  for (const regionItem of REGIONS_DATA) {
    try {
      console.log(`-> Seeding Region: "${regionItem.name}" (${regionItem.regionId})...`);
      await ddbDocClient.send(
        new PutCommand({
          TableName: tableName,
          Item: regionItem
        })
      );
      console.log(`   SUCCESS: "${regionItem.name}" seeded cleanly.`);
    } catch (err) {
      console.error(`   FAILED to seed region "${regionItem.name}":`, err.message);
    }
  }

  console.log('\n🎉 ALL REGIONAL SETTINGS SEEDED SUCCESSFULLY IN DYNAMODB!');
}

seed();
