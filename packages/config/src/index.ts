import { SecretsManagerWrapper } from '@miermontoto/secrets-manager';

export interface ConfigGetOptions {
  secretId?: string;
}

export class Config {
  private static instance: Config;
  private secretsManager?: SecretsManagerWrapper;
  private defaultSecretId?: string;

  private constructor() {
    // solo inicializar secrets manager si AWS_SECRET_ID está definido
    if (process.env.AWS_SECRET_ID) {
      this.secretsManager = new SecretsManagerWrapper();
      this.defaultSecretId = process.env.AWS_SECRET_ID;
    } else {
      console.warn('AWS_SECRET_ID is not defined. Config will only use environment variables.');
    }
  }

  // permite cambiar el secret id por defecto en runtime
  public setSecretId(secretId: string): void {
    this.defaultSecretId = secretId;
    // inicializar secrets manager si no existe
    if (!this.secretsManager) {
      this.secretsManager = new SecretsManagerWrapper();
    }
  }

  // resetea el secret id al valor original de AWS_SECRET_ID
  public reset(): void {
    this.defaultSecretId = process.env.AWS_SECRET_ID;
  }

  public static getInstance(): Config {
    if (!Config.instance) {
      Config.instance = new Config();
    }
    return Config.instance;
  }

  // versión síncrona: solo lee de variables de entorno, no hace peticiones a AWS
  public getSync(key: string, defaultValue: string): string;
  public getSync(key: string, defaultValue?: string): string | undefined;
  public getSync(key: string, defaultValue?: string): string | undefined {
    return process.env[key] ?? defaultValue;
  }

  // sobrecarga: cuando se proporciona un valor por defecto, el resultado nunca será undefined
  public async get(key: string, defaultValue: string, options?: ConfigGetOptions): Promise<string>;
  // sobrecarga: cuando no se proporciona valor por defecto, el resultado puede ser undefined
  public async get(
    key: string,
    defaultValue?: string,
    options?: ConfigGetOptions
  ): Promise<string | undefined>;
  // implementación
  public async get(
    key: string,
    defaultValue?: string,
    options?: ConfigGetOptions
  ): Promise<string | undefined> {
    // 1. intentar obtener el valor de variables de entorno
    const envValue = this.getSync(key);
    if (envValue) {
      return envValue;
    }

    // 2. intentar obtener el valor de Secrets Manager
    const secretId = options?.secretId ?? this.defaultSecretId;
    if (secretId && this.secretsManager) {
      try {
        const secretValue = await this.secretsManager.getValue(secretId, key);
        if (secretValue) {
          return secretValue;
        }
      } catch (error) {
        // si hay un error, no lanzar excepción: imprimir error y seguir
        console.error(`Error getting secret value for ${key}:`, error);
      }
    }

    // 3. si no está en ninguno de los dos, devolver el valor por defecto
    return defaultValue;
  }
}

export const config = Config.getInstance();
