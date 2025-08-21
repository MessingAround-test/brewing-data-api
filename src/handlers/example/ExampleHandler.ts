import { z } from 'zod';
import { DynamoDBDocumentClient, PutCommand } from '@aws-sdk/lib-dynamodb';
import { BaseHandler } from '../BaseHandler';

// Define input schema using Zod
const ExampleInput = z.object({
  name: z.string().min(1, 'Name is required'),
  age: z.number().int().positive('Age must be a positive number'),
});

type ExampleInputType = z.infer<typeof ExampleInput>;

export class ExampleHandler extends BaseHandler<ExampleInputType, { message: string }> {
  constructor() {
    super();
  }

  protected validateInput(data: any): ExampleInputType {
    return ExampleInput.parse(data);
  }

  protected async handleRequest(request: any): Promise<any> {
    const { name, age } = request.body;
    
    // Example of using DynamoDB (will work with local DynamoDB if configured)
    try {
      const command = new PutCommand({
        TableName: 'example-requests',
        Item: {
          id: Date.now().toString(),
          name,
          age,
          timestamp: new Date().toISOString()
        }
      });

      await this.dynamoDb.send(command);
    } catch (error) {
      console.error('Error saving to DynamoDB:', error);
      // Continue execution even if DynamoDB fails in local development
      if (process.env.NODE_ENV !== 'local' && process.env.IS_OFFLINE !== 'true') {
        throw error;
      }
    }

    return this.createSuccessResponse({
      message: `Hello ${name}, you are ${age} years old!`
    });
  }
}

// For local development, we'll use this instance
export const handler = new ExampleHandler().handler;
