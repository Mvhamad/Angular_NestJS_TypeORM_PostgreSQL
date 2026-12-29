import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import { join } from 'node:path';
import { AppController } from './app.controller.js';
import { AppService } from './app.service.js';

@Module({
  imports: [
    ConfigModule.forRoot({
      envFilePath: '.env',
      isGlobal: true,
    }),
    TypeOrmModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => {
        const host = config.get<string>('PG_HOST') || 'localhost';
        const port = Number(config.get<string>('PG_PORT') || 5432);
        const username = config.getOrThrow<string>('PG_USER');
        const password = config.getOrThrow<string>('PG_PASSWORD');
        const database = config.getOrThrow<string>('PG_DB');
        const syncSetting = (config.get<string>('DB_SYNC') || 'false').toLowerCase();

        if (!Number.isInteger(port) || port < 1 || port > 65535) {
          throw new Error('PG_PORT must be an integer between 1 and 65535.');
        }
        if (syncSetting !== 'true' && syncSetting !== 'false') {
          throw new Error('DB_SYNC must be either true or false.');
        }

        console.log(`PostgreSQL connection: ${username}@${host}:${port}/${database}`);

        return {
          type: 'postgres' as const,
          host,
          port,
          username,
          password,
          database,
          autoLoadEntities: true,
          migrations: [join(import.meta.dirname, 'db/migrations/*.js')],
          migrationsRun: true,
          synchronize: syncSetting === 'true',
        };
      },
    }),
  ],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}
