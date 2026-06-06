import { DynamoDBClient, DescribeTableCommand, CreateTableCommand } from '@aws-sdk/client-dynamodb';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Load env variables manually from .env.local
const envPath = path.resolve(__dirname, '../.env.local');
const envVars = { ...process.env };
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

const REGION = envVars.AWS_REGION || 'ap-south-1';
const AWS_ACCESS_KEY_ID = envVars.AWS_ACCESS_KEY_ID || '';
const AWS_SECRET_ACCESS_KEY = envVars.AWS_SECRET_ACCESS_KEY || '';

const ddbClient = new DynamoDBClient({
  region: REGION,
  credentials: {
    accessKeyId: AWS_ACCESS_KEY_ID,
    secretAccessKey: AWS_SECRET_ACCESS_KEY
  }
});

const TABLES = [
  { name: 'droppurity-purchase-catalog', key: 'orderId' },
  { name: 'droppurity-purchase-order-events', key: 'orderId', rangeKey: 'eventTimestamp' },
  { name: 'droppurity-purchase-orders', key: 'orderId' },
  { name: 'droppurity-purchase-leads', key: 'leadId' },
  { name: 'droppurity-purchase-regions', key: 'regionId' },
  { name: 'droppurity-purchase-analytics', key: 'eventId', rangeKey: 'timestamp' },
  { name: 'droppurity-purchase-audit', key: 'auditId', rangeKey: 'timestamp' }
];

async function checkAndCreateTable(table) {
  try {
    await ddbClient.send(new DescribeTableCommand({ TableName: table.name }));
    console.log(`-> Table "${table.name}" already exists.`);
  } catch (err) {
    if (err.name === 'ResourceNotFoundException') {
      console.log(`-> Table "${table.name}" missing. Creating table...`);
      
      const attributeDefinitions = [
        { AttributeName: table.key, AttributeType: 'S' }
      ];
      const keySchema = [
        { AttributeName: table.key, KeyType: 'HASH' }
      ];

      if (table.rangeKey) {
        attributeDefinitions.push({ AttributeName: table.rangeKey, AttributeType: 'S' });
        keySchema.push({ AttributeName: table.rangeKey, KeyType: 'RANGE' });
      }

      const createCommand = new CreateTableCommand({
        TableName: table.name,
        AttributeDefinitions: attributeDefinitions,
        KeySchema: keySchema,
        BillingMode: 'PAY_PER_REQUEST'
      });

      await ddbClient.send(createCommand);
      console.log(`-> Table "${table.name}" created successfully.`);
    } else {
      console.error(`ERROR: Failed to describe table "${table.name}":`, err.message);
    }
  }
}

async function main() {
  console.log('🌌 Starting Automated Droppurity Purchase AWS Tables Setup (Node SDK Version)...\n');
  console.log(`Region: ${REGION}`);
  console.log(`AWS Access Key ID: ${AWS_ACCESS_KEY_ID.substring(0, 8)}...`);

  for (const table of TABLES) {
    await checkAndCreateTable(table);
  }

  console.log('\n🎉 ALL DROPPURITY PURCHASE DYNAMODB TABLES PROVISIONED SUCCESSFULLY!\n');
}

main().catch(err => {
  console.error('Fatal deployment crash:', err);
});
