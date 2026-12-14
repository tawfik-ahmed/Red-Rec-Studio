import { ValidationPipe } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { NestFactory } from "@nestjs/core";
import { NestExpressApplication } from "@nestjs/platform-express";
import { IoAdapter } from "@nestjs/platform-socket.io";
import helmet from "helmet";
import { NextFunction, Request, Response } from "express";
import * as path from "path";
import { AppModule } from "./app.module";

async function bootstrap() {
  const app = await NestFactory.create<NestExpressApplication>(AppModule);
  app.useWebSocketAdapter(new IoAdapter(app));
  const configService = app.get(ConfigService);
  const isProduction = configService.get<string>("NODE_ENV") === "production";

  app.setGlobalPrefix("api");
  app.use(
    helmet({
      contentSecurityPolicy: {
        directives: {
          defaultSrc: ["'self'"],
          baseUri: ["'self'"],
          connectSrc: ["'self'"],
          fontSrc: ["'self'", "data:", "https://fonts.gstatic.com"],
          formAction: ["'self'"],
          frameAncestors: ["'none'"],
          imgSrc: ["'self'", "data:", "blob:", "https://res.cloudinary.com"],
          objectSrc: ["'none'"],
          scriptSrc: ["'self'"],
          styleSrc: ["'self'", "'unsafe-inline'"],
        },
      },
      hsts: isProduction
        ? { maxAge: 15_552_000, includeSubDomains: true }
        : false,
    }),
  );
  if (isProduction) {
    const frontendDist = path.resolve(__dirname, "..", "..", "frontend", "dist");
    app.useStaticAssets(frontendDist);
    app.use((request: Request, response: Response, next: NextFunction) => {
      if (
        request.method === "GET" &&
        !request.path.startsWith("/api") &&
        !path.extname(request.path)
      ) {
        response.sendFile(path.join(frontendDist, "index.html"));
        return;
      }
      next();
    });
  }

  const configuredOrigins = configService.get<string>("CORS_ORIGIN");
  const origins = (
    configuredOrigins
      ? configuredOrigins.split(",")
      : isProduction
        ? ["https://red-rec-studio.onrender.com"]
        : ["http://localhost:5173"]
  )
    .map((origin) => origin.trim())
    .filter(Boolean);

  if (origins.includes("*")) {
    throw new Error(
      "CORS_ORIGIN must contain explicit origins; wildcard origins are not allowed with credentials.",
    );
  }

  app.enableCors({
    origin: origins,
    credentials: true,
  });

  const allowedOrigins = new Set(origins);
  app.use((request: Request, response: Response, next: NextFunction) => {
    if (
      !["POST", "PUT", "PATCH", "DELETE"].includes(request.method) ||
      !request.path.startsWith("/api/")
    ) {
      next();
      return;
    }

    const requestOrigin = request.get("origin");
    if (!requestOrigin) {
      next();
      return;
    }

    let originHost: string;
    try {
      originHost = new URL(requestOrigin).host.toLowerCase();
    } catch {
      response.status(403).json({ message: "Request origin is not allowed." });
      return;
    }

    const requestHost = request.get("host")?.toLowerCase();
    if (!allowedOrigins.has(requestOrigin) && originHost !== requestHost) {
      response.status(403).json({ message: "Request origin is not allowed." });
      return;
    }

    next();
  });

  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      transform: true,
      forbidNonWhitelisted: false,
    }),
  );

  const port = Number(configService.get<string>("PORT") || 3001);
  const host = configService.get<string>("HOST") || "0.0.0.0";
  await app.listen(port, host);
  console.log(
    `RedRec NestJS backend listening on http://${host}:${port}/api`,
  );
}

bootstrap();
