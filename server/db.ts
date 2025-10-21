import { Pool, neonConfig } from '@neondatabase/serverless';
import { drizzle } from 'drizzle-orm/neon-serverless';
import ws from "ws";
import * as schema from "@shared/schema";

if (process.env.NODE_TLS_REJECT_UNAUTHORIZED === '0') {
  console.warn('⚠️ TLS certificate validation is disabled');
}

const DATABASE_URL = process.env.DATABASE_URL;

if (!DATABASE_URL) {
  throw new Error(
    "DATABASE_URL must be set. Did you forget to provision a database?",
  );
}

const isNeonDatabase = DATABASE_URL.includes('neon.tech') || DATABASE_URL.includes('.pooler.supabase');

if (isNeonDatabase && process.env.NODE_ENV !== 'production') {
  neonConfig.webSocketConstructor = ws;
  console.log('🔌 Neon WebSocket configured for serverless environment');
} else {
  neonConfig.useSecureWebSocket = false;
  neonConfig.pipelineConnect = false;
  console.log('🔌 Using direct PostgreSQL connection (no WebSocket)');
}

export const pool = new Pool({ connectionString: DATABASE_URL });
export const db = drizzle({ client: pool, schema });