import { DynamoDBClient, DynamoDBClientConfig } from "@aws-sdk/client-dynamodb";
import { DynamoDBDocumentClient, GetCommand } from "@aws-sdk/lib-dynamodb";
import { ApiRequest, ApiResponse } from '../types/api';

export abstract class BaseHandler<TInput = any, TOutput = any> {
  protected dynamoDb: ReturnType<typeof DynamoDBDocumentClient.from>;
  protected tableName: string;
  private isLocal: boolean;

  constructor() {
    this.isLocal = process.env.NODE_ENV === 'local' || process.env.IS_OFFLINE === 'true';
    this.tableName = process.env.API_KEYS_TABLE || 'api-keys';
    
    // Configure DynamoDB client
    const config: DynamoDBClientConfig = this.isLocal 
      ? {
          region: 'local',
          endpoint: 'http://localhost:8000',
          credentials: {
            accessKeyId: 'local',
            secretAccessKey: 'local'
          }
        }
      : {};

    const client = new DynamoDBClient(config);
    this.dynamoDb = DynamoDBDocumentClient.from(client);
  }

  // Allow setting custom DynamoDB client (for testing/local dev)
  public setDynamoDbClient(client: ReturnType<typeof DynamoDBDocumentClient.from>) {
    this.dynamoDb = client;
  }

  protected abstract handleRequest(request: ApiRequest<TInput>): Promise<ApiResponse<TOutput>>;
  protected abstract validateInput(data: any): TInput;

  public async handler(event: any): Promise<ApiResponse<TOutput>> {
    try {
      // Skip API key validation in local/test environments
      if (!this.isLocal && !process.env.SKIP_API_KEY_VALIDATION) {
        const apiKey = this.getApiKeyFromRequest(event);
        if (!apiKey) {
          return this.createErrorResponse('MISSING_API_KEY', 'API key is required');
        }

        const isValid = await this.validateApiKey(apiKey);
        if (!isValid) {
          return this.createErrorResponse('INVALID_API_KEY', 'Invalid API key');
        }
      }

      // Parse and validate input
      const input = this.parseAndValidateInput(event);
      
      // Process the request
      const response = await this.handleRequest({
        ...event,
        body: input
      });

      return response;
    } catch (error) {
      console.error('Error processing request:', error);
      return this.createErrorResponse(
        'INTERNAL_ERROR', 
        error instanceof Error ? error.message : 'An internal server error occurred'
      );
    }
  }

  private async validateApiKey(apiKey: string): Promise<boolean> {
    try {
      // In local development, accept any key that starts with 'test-'
      if (this.isLocal) {
        return apiKey.startsWith('test-');
      }

      const command = new GetCommand({
        TableName: this.tableName,
        Key: { api_key: apiKey },
      });

      const result = await this.dynamoDb.send(command);
      return !!result.Item && (!result.Item.expires_at || result.Item.expires_at > Math.floor(Date.now() / 1000));
    } catch (error) {
      console.error('Error validating API key:', error);
      return false;
    }
  }

  private getApiKeyFromRequest(event: any): string | null {
    const authHeader = event.headers?.authorization || event.headers?.Authorization || '';
    if (!authHeader.startsWith('Bearer ')) {
      return null;
    }
    return authHeader.split(' ')[1] || null;
  }

  private parseAndValidateInput(event: any): TInput {
    try {
      const body = event.body ? (typeof event.body === 'string' ? JSON.parse(event.body) : event.body) : {};
      return this.validateInput(body);
    } catch (error) {
      throw new Error('Invalid request body');
    }
  }

  protected createSuccessResponse(data?: TOutput): ApiResponse<TOutput> {
    return {
      success: true,
      data
    };
  }

  protected createErrorResponse(code: string, message: string): ApiResponse<TOutput> {
    return {
      success: false,
      error: { code, message }
    };
  }
}
