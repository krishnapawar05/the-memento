export type StorageBackend = "s3_configured_adapter_pending" | "local_filesystem";

export type RuntimeEnvironment = {
  nodeEnv: string;
  isProduction: boolean;
  isPreview: boolean;
  isRailway: boolean;
  port: number;
  host: string;
  databaseConfigured: boolean;
  showFixtures: boolean;
  storageBackend: StorageBackend;
  s3CredentialsPresent: boolean;
  razorpayConfigured: boolean;
  codEnabled: boolean;
  aiProvider: string;
  emailConfigured: boolean;
  whatsappConfigured: boolean;
};

export function hasS3Credentials(): boolean {
  return Boolean(
    process.env.S3_BUCKET &&
      (process.env.S3_REGION || process.env.S3_ENDPOINT) &&
      process.env.S3_ACCESS_KEY_ID &&
      process.env.S3_SECRET_ACCESS_KEY,
  );
}

export function getRuntimeEnvironment(): RuntimeEnvironment {
  const nodeEnv = process.env.NODE_ENV ?? "development";
  const isRailway = Boolean(process.env.RAILWAY_ENVIRONMENT_ID);
  const s3CredentialsPresent = hasS3Credentials();
  const aiConfigured = process.env.AI_IMAGE_PROVIDER === "openai" && Boolean(process.env.OPENAI_API_KEY);

  return {
    nodeEnv,
    isProduction: nodeEnv === "production",
    isPreview: nodeEnv === "preview",
    isRailway,
    port: Number(process.env.PORT ?? 3000),
    host: process.env.HOST ?? (isRailway ? "0.0.0.0" : "127.0.0.1"),
    databaseConfigured: Boolean(process.env.DATABASE_URL),
    showFixtures: process.env.MEMENTO_SHOW_FIXTURES === "true",
    storageBackend: s3CredentialsPresent ? "s3_configured_adapter_pending" : "local_filesystem",
    s3CredentialsPresent,
    razorpayConfigured: Boolean(process.env.RAZORPAY_KEY_ID && process.env.RAZORPAY_KEY_SECRET),
    codEnabled: process.env.MEMENTO_ENABLE_COD !== "false",
    aiProvider: aiConfigured ? "openai" : "unconfigured",
    emailConfigured: Boolean(process.env.RESEND_API_KEY || process.env.SMTP_HOST),
    whatsappConfigured: Boolean(process.env.WHATSAPP_API_TOKEN && process.env.WHATSAPP_PHONE_NUMBER_ID),
  };
}
