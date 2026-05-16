import { drizzle } from 'drizzle-orm/node-postgres';
import { Pool } from 'pg';
import { ConfigService } from '@nestjs/config';
import * as schema from './schema';

export const DRIZZLE = 'DRIZZLE';

export const databaseProvider = {
  provide: DRIZZLE,
  inject: [ConfigService],
  useFactory: async (configService: ConfigService) => {
    const databaseUrl = configService.get<string>('DATABASE_URL');
    const pool = new Pool({
      connectionString: databaseUrl,
      ssl: databaseUrl?.includes('neon') ? { rejectUnauthorized: false } : false,
    });
    return drizzle(pool, { schema });
  },
};
