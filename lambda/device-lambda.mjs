/**
 * AWS Lambda - IoT Device Service (ES Module)
 * Brand: Drop Technologies Private Limited
 * Path: lambda/device-lambda.mjs
 * 
 * Standalone, zero external dependency script. Uses AWS SDK v3 to sync ESP32 IoT kitchen telemetry
 * (TDS, pH, flow rates, total consumption) and fetch subscription state updates.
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

export const handler = async (event) => {
  const headers = {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Headers': 'Content-Type,Authorization,x-device-signature',
    'Access-Control-Allow-Methods': 'OPTIONS,GET,POST',
    'Content-Type': 'application/json',
  };

  if (event.httpMethod === 'OPTIONS') {
    return {
      statusCode: 200,
      headers,
      body: JSON.stringify({ message: 'Preflight options verified' }),
    };
  }

  try {
    const tableName = process.env.DYNAMODB_TABLE_NAME || 'droppurity-orders';

    // Parse Body
    let body = null;
    if (event.body) {
      try {
        body = typeof event.body === 'string' ? JSON.parse(event.body) : event.body;
      } catch (e) {
        body = event.body;
      }
    }

    const path = event.path || event.requestContext?.http?.path || '';
    let method = event.httpMethod || event.requestContext?.http?.method || '';

    // Route: POST /device/sync
    if (path.includes('/sync') && method === 'POST') {
      const { deviceId, tdsInput, tdsOutput, pH, totalFlowLitres, filterLifePercent } = body || {};

      if (!deviceId) {
        return {
          statusCode: 400,
          headers,
          body: JSON.stringify({ success: false, error: 'deviceId is a required body parameter' }),
        };
      }

      // Check for custom ESP hardware cryptographic signature header (Optional security mechanism)
      const devSignature = event.headers && (event.headers['x-device-signature'] || event.headers['X-Device-Signature']);
      if (process.env.REQUIRE_DEVICE_SIGNATURE === 'true' && !devSignature) {
        return {
          statusCode: 401,
          headers,
          body: JSON.stringify({ success: false, error: 'Unauthorized: Missing secure device signature header' }),
        };
      }

      // Single-Table record mapping: DEV#<deviceId>
      const deviceStatusKey = `DEV#${deviceId}`;
      
      const statusItem = {
        orderId: deviceStatusKey, // Mapping orderId as primary key for compatibility with single table 'orderId' PK
        deviceId,
        tdsInput: Number(tdsInput || 0),
        tdsOutput: Number(tdsOutput || 0),
        pH: Number(pH || 7.0),
        totalFlowLitres: Number(totalFlowLitres || 0),
        filterLifePercent: Number(filterLifePercent || 100),
        lastSyncedAt: new Date().toISOString(),
        subscriptionStatus: 'ACTIVE', // ACTIVE, INACTIVE, SUSPENDED
        lockCommand: false, // ESP32 will read this to lock valve if subscription drops
      };

      await ddbDocClient.send(
        new PutCommand({
          TableName: tableName,
          Item: statusItem,
        })
      );

      return {
        statusCode: 200,
        headers,
        body: JSON.stringify({
          success: true,
          message: 'ESP32 telemetry sync accepted successfully',
          commands: {
            lockCommand: statusItem.lockCommand,
            filterLifePercent: statusItem.filterLifePercent,
            subscriptionStatus: statusItem.subscriptionStatus
          }
        }),
      };
    }

    // Route: GET /device/status
    if (path.includes('/status') && method === 'GET') {
      const deviceId = event.queryStringParameters?.deviceId || event.queryStringParameters?.device_id;

      if (!deviceId) {
        return {
          statusCode: 400,
          headers,
          body: JSON.stringify({ success: false, error: 'Missing deviceId query string parameter' }),
        };
      }

      const deviceStatusKey = `DEV#${deviceId}`;

      const ddbResponse = await ddbDocClient.send(
        new GetCommand({
          TableName: tableName,
          Key: { orderId: deviceStatusKey }, // Single table mapping
        })
      );

      if (!ddbResponse.Item) {
        // Safe default fallback if device is registering for the first time
        return {
          statusCode: 200,
          headers,
          body: JSON.stringify({
            success: true,
            deviceId,
            subscriptionStatus: 'NEW_UNCONFIGURED',
            lockCommand: false,
            filterLifePercent: 100,
            message: 'Device has not completed telemetry sync registration yet'
          }),
        };
      }

      return {
        statusCode: 200,
        headers,
        body: JSON.stringify({
          success: true,
          deviceId: ddbResponse.Item.deviceId,
          subscriptionStatus: ddbResponse.Item.subscriptionStatus || 'ACTIVE',
          lockCommand: ddbResponse.Item.lockCommand || false,
          filterLifePercent: ddbResponse.Item.filterLifePercent ?? 100,
          tdsOutput: ddbResponse.Item.tdsOutput || 0,
          pH: ddbResponse.Item.pH || 7.0,
          lastSyncedAt: ddbResponse.Item.lastSyncedAt,
        }),
      };
    }

    return {
      statusCode: 404,
      headers,
      body: JSON.stringify({ success: false, error: 'Requested device route not found' }),
    };

  } catch (error) {
    console.error('Device Lambda Handler Error:', error);
    return {
      statusCode: 500,
      headers,
      body: JSON.stringify({ success: false, error: error.message || 'Device Service internal crash' }),
    };
  }
};
