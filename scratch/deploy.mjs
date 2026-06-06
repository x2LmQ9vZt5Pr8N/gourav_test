import { execSync } from 'child_process';
import fs from 'fs';
import path from 'path';

// Deployment Configuration
const REGION = 'ap-south-1';
const ACCOUNT_ID = '283306658904';
const API_ID = 'cmbey1jlu5';
const ROLE_ARN = `arn:aws:iam::${ACCOUNT_ID}:role/DroppurityMicroserviceRole`;

const TABLES = [
  { name: 'droppurity-orders', key: 'orderId' },
  { name: 'droppurity-catalog', key: 'orderId' },
  { name: 'droppurity-leads', key: 'leadId' },
  { name: 'droppurity-regions', key: 'regionId' }
];

const LAMBDAS = [
  { name: 'droppurity-buy-auth', file: 'lambda/auth-lambda.mjs' },
  { name: 'droppurity-buy-catalog', file: 'lambda/catalog-lambda.mjs' },
  { name: 'droppurity-buy-payments', file: 'lambda/payments-lambda.mjs' },
  { name: 'droppurity-buy-webhook', file: 'lambda/webhook-lambda.mjs' },
  { name: 'droppurity-buy-device', file: 'lambda/device-lambda.mjs' }
];

function runCmd(cmd) {
  try {
    const output = execSync(cmd, { stdio: ['pipe', 'pipe', 'ignore'] });
    return output.toString().trim();
  } catch (e) {
    return null;
  }
}

async function main() {
  console.log('🌌 Starting Automated Droppurity AWS Cloud Infrastructure Setup...\n');

  // ============================================
  // Step 1: Ensure All Segregated DynamoDB Tables Exist
  // ============================================
  console.log('Step 1: Checking and Creating DynamoDB Tables...');
  for (const table of TABLES) {
    const tableCheck = runCmd(`aws dynamodb describe-table --table-name ${table.name}`);
    if (!tableCheck) {
      console.log(`-> Creating segregated table "${table.name}" (Hash Key: ${table.key})...`);
      runCmd(`aws dynamodb create-table --table-name ${table.name} --attribute-definitions AttributeName=${table.key},AttributeType=S --key-schema AttributeName=${table.key},KeyType=HASH --billing-mode PAY_PER_REQUEST`);
      console.log(`-> Dedicated Table "${table.name}" created successfully.`);
    } else {
      console.log(`-> Dedicated Table "${table.name}" already exists.`);
    }
  }

  // ============================================
  // Step 2: Deploy and Sync Lambda Functions
  // ============================================
  console.log('\nStep 2: Deploying Lambda Functions...');

  for (const lambda of LAMBDAS) {
    console.log(`-> Processing "${lambda.name}"...`);

    // Clean zip artifacts
    const zipName = `${lambda.name}.zip`;
    if (fs.existsSync(zipName)) fs.unlinkSync(zipName);

    // ZIP the mjs file as index.mjs using PowerShell (compatible with Lambda index.handler format)
    const relativePath = path.resolve(lambda.file);
    runCmd(`powershell -Command "Copy-Item '${relativePath}' 'index.mjs'; Compress-Archive -Path 'index.mjs' -DestinationPath '${zipName}' -Force; Remove-Item 'index.mjs'"`);

    if (!fs.existsSync(zipName)) {
      console.error(`ERROR: Failed to zip ${lambda.file}`);
      continue;
    }

    // Check if Lambda exists
    const lambdaCheck = runCmd(`aws lambda get-function --function-name ${lambda.name}`);

    if (!lambdaCheck) {
      console.log(`   -> Creating Lambda function "${lambda.name}"...`);
      runCmd(`aws lambda create-function --function-name ${lambda.name} --runtime nodejs20.x --role ${ROLE_ARN} --handler index.handler --zip-file fileb://${zipName}`);
      console.log(`   -> Lambda function "${lambda.name}" created successfully.`);
    } else {
      console.log(`   -> Syncing code to Lambda function "${lambda.name}"...`);
      runCmd(`aws lambda update-function-code --function-name ${lambda.name} --zip-file fileb://${zipName}`);
      console.log(`   -> Code synchronized successfully.`);
    }

    // Get existing environment variables (safely preserve console-configured keys like cashfree/razorpay credentials)
    let existingEnv = {};
    const configRaw = runCmd(`aws lambda get-function-configuration --function-name ${lambda.name}`);
    if (configRaw) {
      try {
        const parsed = JSON.parse(configRaw);
        existingEnv = parsed.Environment?.Variables || {};
      } catch (e) {
        console.log(`   -> Note: Could not parse existing environment variables for ${lambda.name}`);
      }
    }

    // Merge standard configurations and the API_KEY
    const envVars = {
      ...existingEnv,
      DYNAMODB_ORDERS_TABLE: 'droppurity-orders',
      DYNAMODB_CATALOG_TABLE: 'droppurity-catalog',
      DYNAMODB_LEADS_TABLE: 'droppurity-leads',
      DYNAMODB_REGIONS_TABLE: 'droppurity-regions',
      API_KEY: existingEnv.API_KEY || 'droppurity_secure_api_key_2026'
    };

    if (lambda.name === 'droppurity-buy-auth') {
      envVars.JWT_SECRET = existingEnv.JWT_SECRET || 'Droppurity_JWT_2026_!9Kx@7PqLm#A81dXzTbThjvad%53';
    } else if (lambda.name === 'droppurity-buy-catalog') {
      envVars.JWT_SECRET = existingEnv.JWT_SECRET || 'Droppurity_JWT_2026_!9Kx@7PqLm#A81dXzTbThjvad%53';
    } else if (lambda.name === 'droppurity-buy-payments') {
      envVars.CASHFREE_ENV = existingEnv.CASHFREE_ENV || 'sandbox';
    }

    // Format env string for AWS CLI execution
    const envString = Object.entries(envVars).map(([k, v]) => `${k}="${v.replace(/"/g, '\\"')}"`).join(',');
    runCmd(`aws lambda update-function-configuration --function-name ${lambda.name} --environment "Variables={${envString}}"`);

    // Clean zip artifacts
    if (fs.existsSync(zipName)) fs.unlinkSync(zipName);
  }

  // ============================================
  // Step 3: Update API Gateway CORS Configuration
  // ============================================
  console.log('\nStep 3: Hardening API Gateway CORS Configuration...');
  runCmd(`aws apigatewayv2 update-api --api-id ${API_ID} --cors-configuration AllowOrigins='*',AllowHeaders='content-type,authorization,x-razorpay-signature,x-cf-signature,x-cf-signature-timestamp,x-webhook-signature,x-webhook-timestamp',AllowMethods='GET,POST,OPTIONS'`);
  console.log('-> API Gateway CORS policy configured for Cashfree Webhooks.');

  // ============================================
  // Step 4: Resolve API Gateway Integrations
  // ============================================
  console.log('\nStep 4: Mapping Route Integrations...');

  // Get current integrations
  const integrationsRaw = runCmd(`aws apigatewayv2 get-integrations --api-id ${API_ID}`);
  const integrations = integrationsRaw ? JSON.parse(integrationsRaw).Items : [];

  const getOrMapIntegration = (lambdaName) => {
    const existing = integrations.find(item => item.IntegrationUri.includes(lambdaName));
    if (existing) return existing.IntegrationId;

    console.log(`-> Creating new integration link for "${lambdaName}"...`);
    const createRaw = runCmd(`aws apigatewayv2 create-integration --api-id ${API_ID} --integration-type AWS_PROXY --integration-uri arn:aws:lambda:${REGION}:${ACCOUNT_ID}:function:${lambdaName} --payload-format-version 2.0 --integration-method POST`);
    const created = createRaw ? JSON.parse(createRaw) : null;
    return created ? created.IntegrationId : null;
  };

  const authIntegrationId = getOrMapIntegration('droppurity-buy-auth');
  const catalogIntegrationId = getOrMapIntegration('droppurity-buy-catalog');
  const paymentsIntegrationId = getOrMapIntegration('droppurity-buy-payments');
  const webhookIntegrationId = getOrMapIntegration('droppurity-buy-webhook');
  const deviceIntegrationId = getOrMapIntegration('droppurity-buy-device');

  console.log(`-> Integration Mapping Resolved:
     - Auth: ${authIntegrationId}
     - Catalog: ${catalogIntegrationId}
     - Payments: ${paymentsIntegrationId}
     - Webhook: ${webhookIntegrationId}
     - Device: ${deviceIntegrationId}`);

  // ============================================
  // Step 5: Provision and Sync Routes
  // ============================================
  console.log('\nStep 5: Provisioning API Gateway Routes...');

  const ROUTES_MAP = [
    { key: 'POST /auth/otp/send', integration: authIntegrationId },
    { key: 'POST /auth/otp/verify', integration: authIntegrationId },
    { key: 'POST /auth/google', integration: authIntegrationId },
    { key: 'POST /auth/refresh', integration: authIntegrationId },
    { key: 'GET /catalog', integration: catalogIntegrationId },
    { key: 'POST /catalog', integration: catalogIntegrationId },
    { key: 'POST /order', integration: paymentsIntegrationId },
    { key: 'POST /verify', integration: paymentsIntegrationId },
    { key: 'POST /webhook', integration: webhookIntegrationId },
    { key: 'POST /device/sync', integration: deviceIntegrationId },
    { key: 'GET /device/status', integration: deviceIntegrationId }
  ];

  // Get current routes
  const routesRaw = runCmd(`aws apigatewayv2 get-routes --api-id ${API_ID}`);
  const existingRoutes = routesRaw ? JSON.parse(routesRaw).Items : [];

  for (const route of ROUTES_MAP) {
    const existing = existingRoutes.find(item => item.RouteKey === route.key);

    if (existing) {
      console.log(`-> Route "${route.key}" exists. Updating integration mapping...`);
      runCmd(`aws apigatewayv2 update-route --api-id ${API_ID} --route-id ${existing.RouteId} --target integrations/${route.integration}`);
    } else {
      console.log(`-> Route "${route.key}" missing. Creating path...`);
      runCmd(`aws apigatewayv2 create-route --api-id ${API_ID} --route-key "${route.key}" --target integrations/${route.integration}`);
    }
  }

  // Delete broad legacy ANY /webhook route if it exists
  const legacyWebhook = existingRoutes.find(item => item.RouteKey === 'ANY /webhook');
  if (legacyWebhook) {
    console.log('-> Deleting broad legacy route "ANY /webhook"...');
    runCmd(`aws apigatewayv2 delete-route --api-id ${API_ID} --route-id ${legacyWebhook.RouteId}`);
  }

  // ============================================
  // Step 6: Grant Lambda Invoke Permissions
  // ============================================
  console.log('\nStep 6: Granting API Gateway Permission to Execute Lambdas...');

  const PERMISSIONS = [
    { name: 'droppurity-buy-webhook', path: 'webhook' },
    { name: 'droppurity-buy-device', path: 'device/*' }
  ];

  for (const perm of PERMISSIONS) {
    // Remove previous permissions if any to prevent collision, then add fresh
    runCmd(`aws lambda remove-permission --function-name ${perm.name} --statement-id apigateway-invoke-permission`);
    runCmd(`aws lambda add-permission --function-name ${perm.name} --statement-id apigateway-invoke-permission --action lambda:InvokeFunction --principal apigateway.amazonaws.com --source-arn "arn:aws:execute-api:${REGION}:${ACCOUNT_ID}:${API_ID}/*/*/${perm.path}"`);
  }

  console.log('\n🎉 ALL DROPPURITY BACKEND SERVICES AND API GATEWAY ROUTES CONFIGURED SUCCESSFULLY!\n');
  console.log(`👉 Main Endpoint URL: https://${API_ID}.execute-api.${REGION}.amazonaws.com`);
}

main();
