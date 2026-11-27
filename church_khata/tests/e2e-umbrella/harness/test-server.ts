/**
 * Ephemeral Test Server Manager for E2E Umbrella Tests
 * Supports:
 * - Mock Mode (default): In-process Bun HTTP server on ephemeral port (port 0) running MockUmbrellaHandler
 * - Live Mode (TEST_E2E_MODE=live): Bootstraps NestJS AppModule on port 0
 * - Remote Mode (TEST_API_URL): Targets external server
 */

import { MockUmbrellaHandler } from "./mock-umbrella-handler";
import { getDefaultFixtures, type DefaultFixtures } from "./fixtures";

export interface E2ETestServer {
  baseUrl: string;
  fixtures: DefaultFixtures;
  stop: () => Promise<void>;
  reset?: () => void;
  handler?: MockUmbrellaHandler;
}

export async function startTestServer(): Promise<E2ETestServer> {
  const fixtures = getDefaultFixtures();

  // 1. External URL override
  if (process.env.TEST_API_URL) {
    const baseUrl = process.env.TEST_API_URL.replace(/\/+$/, "");
    return {
      baseUrl,
      fixtures,
      stop: async () => {},
    };
  }

  // 2. Live NestJS Server Mode (TEST_E2E_MODE=live)
  if (process.env.TEST_E2E_MODE === "live") {
    try {
      const { bootstrap } = await import("../../../apps/api/src/main");
      const app = await bootstrap();
      await app.listen(0);
      const server = app.getHttpServer();
      const address = server.address();
      const port = typeof address === "string" ? address : address.port;
      const baseUrl = `http://localhost:${port}`;

      return {
        baseUrl,
        fixtures,
        stop: async () => {
          await app.close();
        },
      };
    } catch (err: any) {
      console.warn("Could not bootstrap live NestJS API, falling back to mock server:", err.message);
    }
  }

  // 3. Contract Mock Mode (default)
  const handler = new MockUmbrellaHandler(fixtures);
  const bunServer = Bun.serve({
    port: 0, // OS assigns an available ephemeral port
    fetch(req) {
      return handler.handle(req);
    },
  });

  const baseUrl = `http://localhost:${bunServer.port}`;

  return {
    baseUrl,
    fixtures,
    handler,
    stop: async () => {
      bunServer.stop(true);
    },
    reset: () => {
      handler.reset(fixtures);
    },
  };
}
