import { z } from 'zod';

export const ApiResponse = <T extends z.ZodTypeAny>(dataSchema: T) => {
  return z.object({
    success: z.boolean(),
    data: dataSchema.optional(),
    error: z.object({
      message: z.string(),
      code: z.string(),
    }).optional(),
  });
};

export type ApiResponse<T> = {
  success: boolean;
  data?: T;
  error?: {
    message: string;
    code: string;
  };
};

export interface ApiRequest<T = any> {
  headers: Record<string, string>;
  body: T;
  queryStringParameters: Record<string, string> | null;
  pathParameters: Record<string, string> | null;
  requestContext: {
    http: {
      method: string;
      path: string;
    };
    authorizer?: {
      principalId: string;
      apiKey: string;
    };
  };
}
