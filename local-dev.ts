import { createServer, IncomingMessage, ServerResponse } from 'http';
import { ExampleHandler } from './src/handlers/example/ExampleHandler';
import { URL } from 'url';
import { DynamoDBClient } from '@aws-sdk/client-dynamodb';
import { DynamoDBDocumentClient } from '@aws-sdk/lib-dynamodb';

// Configure AWS for local development
const dynamoDbConfig = {
  region: 'local',
  endpoint: 'http://localhost:8000',
  credentials: {
    accessKeyId: 'local',
    secretAccessKey: 'local'
  }
};

// Create DynamoDB client
const client = new DynamoDBClient(dynamoDbConfig);
const dynamoDb = DynamoDBDocumentClient.from(client);

const PORT = 3456;
const HOST = '0.0.0.0';

// Create handler instances
const exampleHandler = new ExampleHandler();

// Set up routes with handlers
const routes: Record<string, any> = {
  '/example': exampleHandler,
};

// Configure all handlers with the DynamoDB client
Object.values(routes).forEach(handler => {
  handler.setDynamoDbClient(dynamoDb);
});

const server = createServer(async (req: IncomingMessage, res: ServerResponse) => {
  console.log(`\n[${new Date().toISOString()}] ${req.method} ${req.url}`);
  
  try {
    if (!req.url) {
      res.statusCode = 400;
      return res.end(JSON.stringify({ error: 'Invalid URL' }));
    }

    const url = new URL(req.url, `http://${req.headers.host}`);
    const route = routes[url.pathname];

    if (!route) {
      console.log(`Route not found: ${url.pathname}`);
      res.statusCode = 404;
      return res.end(JSON.stringify({ error: 'Not Found' }));
    }

    let body = '';
    req.on('data', (chunk) => {
      body += chunk.toString();
    });

    await new Promise<void>((resolve) => {
      req.on('end', () => resolve());
    });

    console.log('Request headers:', req.headers);
    console.log('Request body:', body);

    const event = {
      headers: { 
        ...req.headers,
        // Mock API key for local development
        'authorization': 'Bearer test-key'
      },
      body: body || '{}',
      httpMethod: req.method,
      path: url.pathname,
      queryStringParameters: Object.fromEntries(url.searchParams.entries()),
      requestContext: {
        http: {
          method: req.method || 'GET',
          path: url.pathname,
        },
        authorizer: {
          principalId: 'local-dev-user',
          apiKey: 'test-key'
        }
      },
    };

    console.log('Processing request...');
    const result = await route.handler(event as any);
    
    res.setHeader('Content-Type', 'application/json');
    res.statusCode = result.success ? 200 : 400;
    console.log('Response:', JSON.stringify(result, null, 2));
    res.end(JSON.stringify(result));
  } catch (error) {
    console.error('Error processing request:', error);
    res.statusCode = 500;
    res.end(JSON.stringify({ 
      error: 'Internal Server Error',
      message: error instanceof Error ? error.message : String(error)
    }));
  }
});

server.on('error', (error: NodeJS.ErrnoException) => {
  if (error.code === 'EADDRINUSE') {
    console.error(`Port ${PORT} is already in use. Please check if another instance is running.`);
  } else {
    console.error('Server error:', error);
  }
  process.exit(1);
});

// Set environment variables for local development
process.env.API_KEYS_TABLE = 'local-api-keys';
process.env.NODE_ENV = 'local';
process.env.SKIP_API_KEY_VALIDATION = 'true';

server.listen(PORT, HOST, () => {
  console.log(`\n🚀 Server running at http://localhost:${PORT}`);
  console.log('\nAvailable routes:');
  Object.entries(routes).forEach(([path]) => {
    console.log(`  - http://localhost:${PORT}${path} (POST)`);
  });
  console.log('\nExample curl command (no API key required locally):');
  console.log(`  curl -X POST http://localhost:${PORT}/example \\
    -H "Content-Type: application/json" \\
    -d '{"name": "John", "age": 30}'`);
  console.log('\n⚠️  Running in local development mode - API key validation is disabled');
});
