import { registerAs } from '@nestjs/config';

export default registerAs('app', () => ({
  nodeEnv: process.env.NODE_ENV || 'development',
  port: parseInt(process.env.PORT!, 10) || 3000,
  apiVersion: process.env.API_VERSION || '1',
  apiPrefix: process.env.API_PREFIX || 'api',
}));
