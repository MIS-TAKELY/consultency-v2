import "reflect-metadata";
import { NestFactory } from "@nestjs/core";
import { NestExpressApplication } from "@nestjs/platform-express";
import express from "express";
import { toNodeHandler } from "better-auth/node";
import { auth } from "./auth/auth";
import { sessionNormalizationMiddleware } from "./common/middleware/session-normalization.middleware";
import { AppModule } from "./app.module";

export async function bootstrap() {
  const app = await NestFactory.create<NestExpressApplication>(AppModule, {
    bodyParser: false,
    logger: false,
  });

  // Enable CORS with credentials
  app.enableCors({
    origin: (origin, callback) => {
      if (!origin) return callback(null, true);
      if (
        /^https?:\/\/([a-zA-Z0-9-]+\.)*localhost(:\d+)?$/.test(origin) ||
        /^https?:\/\/([a-zA-Z0-9-]+\.)*vercel\.app$/.test(origin)
      ) {
        return callback(null, true);
      }
      return callback(null, true);
    },
    credentials: true,
  });

  // 1. Mount session normalization middleware (subdomain cookie collision prevention)
  app.use(sessionNormalizationMiddleware);

  // 2. Mount Better Auth raw handler BEFORE standard body parsers
  app.use("/api/auth", toNodeHandler(auth));

  // 3. Mount standard JSON and URL-encoded body parsers for all NestJS API controllers
  app.use(express.json({ limit: "5mb" }));
  app.use(express.urlencoded({ extended: true, limit: "5mb" }));

  return app;
}

if (
  typeof require !== "undefined" &&
  require.main === module &&
  process.env.NODE_ENV !== "test"
) {
  bootstrap().then((app) => {
    const port = process.env.PORT || 4005;
    app.listen(port, () => {
      console.log(`Church Khata NestJS API listening on http://localhost:${port}`);
    });
  });
}
