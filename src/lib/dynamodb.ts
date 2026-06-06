import { DynamoDBClient } from '@aws-sdk/client-dynamodb';
import { DynamoDBDocumentClient } from '@aws-sdk/lib-dynamodb';

const region = process.env.AWS_REGION || 'ap-south-1';
const accessKeyId = process.env.AWS_ACCESS_KEY_ID;
const secretAccessKey = process.env.AWS_SECRET_ACCESS_KEY;

// Table Name Constants for Segregated Multi-Table Design
export const DYNAMODB_ORDERS_TABLE = process.env.DYNAMODB_ORDERS_TABLE || 'droppurity-purchase-orders';
export const DYNAMODB_CATALOG_TABLE = process.env.DYNAMODB_CATALOG_TABLE || 'droppurity-purchase-catalog';
export const DYNAMODB_LEADS_TABLE = process.env.DYNAMODB_LEADS_TABLE || 'droppurity-purchase-leads';
export const DYNAMODB_ORDER_EVENTS_TABLE = process.env.DYNAMODB_ORDER_EVENTS_TABLE || 'droppurity-purchase-order-events';
export const DYNAMODB_REGIONS_TABLE = process.env.DYNAMODB_REGIONS_TABLE || 'droppurity-purchase-regions';
export const DYNAMODB_ANALYTICS_TABLE = process.env.DYNAMODB_ANALYTICS_TABLE || 'droppurity-purchase-analytics';
export const DYNAMODB_AUDIT_TABLE = process.env.DYNAMODB_AUDIT_TABLE || 'droppurity-purchase-audit';


// Detect if explicit programmatic credentials are provided (local or non-AWS hosting)
const hasCredentials = accessKeyId && secretAccessKey;

const ddbClient = new DynamoDBClient({
  region,
  ...(hasCredentials
    ? {
        credentials: {
          accessKeyId: accessKeyId!,
          secretAccessKey: secretAccessKey!,
        },
      }
    : {}),
});

export const ddbDocClient = DynamoDBDocumentClient.from(ddbClient, {
  marshallOptions: {
    convertEmptyValues: true,
    removeUndefinedValues: true,
    convertClassInstanceToMap: true,
  },
  unmarshallOptions: {
    wrapNumbers: false,
  },
});
