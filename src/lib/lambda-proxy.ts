import { ddbDocClient } from './dynamodb';
import { PutCommand } from '@aws-sdk/lib-dynamodb';

/**
 * Saves a customer lead (Contact, Trial, Subscription, Referral, Commercial)
 * by routing the payload to the AWS payments-lambda via HTTP API Gateway,
 * with a fallback to direct DynamoDB operations if the proxy is not configured or fails.
 * 
 * @param type The lead type namespace (e.g. 'contact', 'trial', 'subscribe', 'referral', 'commercial')
 * @param data The validated schema payload
 */
export async function saveLeadToLambdaOrDb(type: string, data: any) {
    const lambdaUrl = process.env.LAMBDA_BUY_API_URL;
    const apiKey = process.env.BUY_API_KEY || 'droppurity_secure_api_key_2026';

    if (lambdaUrl) {
        console.log(`Routing ${type} lead to AWS payments-lambda API proxy...`);
        try {
            // Clean up the URL to prevent double slashes or missing paths
            const targetUrl = lambdaUrl.endsWith('/') ? lambdaUrl.slice(0, -1) : lambdaUrl;
            
            const res = await fetch(targetUrl, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'x-api-key': apiKey,
                },
                body: JSON.stringify({
                    action: 'save-lead',
                    type,
                    data,
                }),
                // Prevent hanging by setting a sensible timeout
                signal: AbortSignal.timeout(8000)
            });

            if (!res.ok) {
                const errText = await res.text();
                throw new Error(`Lambda returned status ${res.status}: ${errText}`);
            }

            const result = await res.json();
            if (result.success) {
                console.log(`Lambda proxy successfully saved ${type} lead: ${result.leadId}`);
                return { success: true, leadId: result.leadId };
            }
            throw new Error(result.error || 'Lambda save-lead action failed');
        } catch (error: any) {
            console.error(`Lambda proxy failed for ${type} lead. Attempting direct DynamoDB fallback...`, error.message || error);
        }
    }

    // Direct DynamoDB Fallback
    console.log(`Executing direct DynamoDB write fallback for ${type} lead...`);
    const tableName = process.env.DYNAMODB_TABLE_NAME || 'droppurity-orders';
    const uniqueId = `${Date.now()}_${Math.floor(1000 + Math.random() * 9000)}`;
    const leadKey = `LEAD#${type.toUpperCase()}#${uniqueId}`;

    const leadItem = {
        orderId: leadKey,
        leadType: type.toLowerCase(),
        ...data,
        createdAt: new Date().toISOString(),
    };

    await ddbDocClient.send(
        new PutCommand({
            TableName: tableName,
            Item: leadItem,
        })
    );

    console.log(`Direct DynamoDB successfully saved fallback ${type} lead: ${leadKey}`);
    return { success: true, leadId: leadKey };
}
