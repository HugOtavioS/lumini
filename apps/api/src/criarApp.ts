import 'reflect-metadata';
import { readFileSync } from 'node:fs';
import { NestFactory } from '@nestjs/core';
import type { INestApplication } from '@nestjs/common';
import type { NestExpressApplication } from '@nestjs/platform-express';

import { AppModule } from './app.module';
import type { ConfigApi } from './config';
import { middlewareHttps } from './seguranca/https';
import { Limitador, middlewareLimitador } from './seguranca/limitador';

export async function criarApp(config: ConfigApi, logs = true): Promise<INestApplication> {
  // SCRUM-100: com TLS_CERT/TLS_KEY a API atende direto em HTTPS (TLS 1.2+).
  const tls = config.seguranca.tls;
  const httpsOptions = tls ? { cert: readFileSync(tls.cert), key: readFileSync(tls.chave), minVersion: 'TLSv1.2' as const } : undefined;
  const app = await NestFactory.create<NestExpressApplication>(AppModule.com(config), {
    logger: logs ? ['log', 'warn', 'error'] : false,
    bodyParser: false,
    ...(httpsOptions ? { httpsOptions } : {}),
  });
  // SCRUM-32: corpo limitado e limitação de uso (geral e de login).
  if (config.limites.confiarProxy) app.set('trust proxy', 1);
  // SCRUM-100 (RNF06): HTTP puro recusado antes de qualquer outra coisa ler o corpo ou o token.
  app.use(middlewareHttps(config.seguranca));
  app.enableCors({ origin: config.origensCors, credentials: false });
  app.useBodyParser('json', { limit: config.limites.corpoMaximo });
  app.use(middlewareLimitador(new Limitador(config.limites), config.limites));
  app.enableShutdownHooks();
  return app;
}
