import {
  SecretsManager,
  type SecretsManagerClientConfig,
} from '@aws-sdk/client-secrets-manager';

export interface SecretsManagerOptions {
  region?: string;
  credentials?: {
    accessKeyId: string;
    secretAccessKey: string;
  };
}

export class SecretsManagerWrapper {
  private readonly client: SecretsManager;

  constructor(options?: SecretsManagerOptions) {
    const config: SecretsManagerClientConfig = {};

    if (options?.region) config.region = options.region;
    if (options?.credentials) config.credentials = options.credentials;

    this.client = new SecretsManager(config);
  }

  // obtiene un secret completo como JSON parseado
  async getSecret<T = Record<string, string>>(secretId: string): Promise<T> {
    const raw = await this.getRaw(secretId);
    try {
      return JSON.parse(raw) as T;
    } catch {
      throw new Error(`secret '${secretId}' is not valid JSON`);
    }
  }

  // obtiene un valor específico dentro de un secret JSON
  async getValue(secretId: string, key: string): Promise<string | undefined> {
    try {
      const secret = await this.getSecret(secretId);
      return key in secret ? String(secret[key as keyof typeof secret]) : undefined;
    } catch (error) {
      if (error instanceof Error && error.message.includes('is not valid JSON')) {
        return undefined;
      }
      throw error;
    }
  }

  // obtiene el valor crudo del secret sin parsear
  async getRaw(secretId: string): Promise<string> {
    const response = await this.client.getSecretValue({ SecretId: secretId });

    if (!response.SecretString) {
      throw new Error(`secret '${secretId}' has no string value`);
    }

    return response.SecretString;
  }
}
