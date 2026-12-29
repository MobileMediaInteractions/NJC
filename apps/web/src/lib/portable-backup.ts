import { createCipheriv, createDecipheriv, createHash, randomBytes, scryptSync } from "node:crypto";
import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { gzip, gunzip } from "node:zlib";
import { promisify } from "node:util";
import { getTableColumns } from "drizzle-orm";
import { get, list } from "@vercel/blob";
import pack from "tar-stream";
import { getDb, hasDatabase } from "@harborline/backend/db";
import * as schema from "@harborline/backend/schema";
import { getPrivateBlobToken, getPublicBlobToken } from "@/lib/blob-storage";
import { siteConfig } from "@/lib/site";

const gzipAsync = promisify(gzip); const gunzipAsync = promisify(gunzip);
const format = "harborline-portable-backup-v1";
type Dataset = { name: string; table: Parameters<typeof getTableColumns>[0]; rows: Record<string, unknown>[] };

function toRecordRows(rows: unknown[]) { return rows.map((row) => ({ ...(row as Record<string, unknown>) })); }
function sanitize(name: string, rows: Record<string, unknown>[]) {
  if (name === "api_keys") return rows.map((row) => ({ ...row, keyHash: "DISABLED_AFTER_RESTORE", revokedAt: row.revokedAt ?? new Date().toISOString() }));
  if (name === "data_requests") return rows.map((row) => ({ ...row, verificationTokenHash: null }));
  if (name === "device_pairing_requests") return rows.map((row) => ({ ...row, deviceSecretHash: "REMOVED", claimNonceHash: "REMOVED", userCodeHash: "REMOVED", requesterIpHash: "REMOVED", status: "expired" }));
  if (name === "premium_beta_keys") return rows.map((row) => ({ ...row, keyHash: `REMOVED:${row.id}`, revokedAt: row.redeemedAt ? row.revokedAt : row.revokedAt ?? new Date().toISOString() }));
  if (name === "game_result_links") return rows.map((row) => ({ ...row, tokenHash: `REMOVED:${row.id}`, revokedAt: row.revokedAt ?? new Date().toISOString() }));
  if (name === "device_sessions") return rows.map((row) => ({ ...row, tokenHash: "REMOVED", revokedAt: row.revokedAt ?? new Date().toISOString() }));
  if (name === "push_devices" || name === "employee_push_devices") return rows.map((row) => ({ ...row, token: "REMOVED", isActive: false }));
  if (name === "web_push_subscriptions") return rows.map((row) => ({
    ...row,
    endpoint: `REMOVED:${row.id ?? "subscription"}`,
    p256dh: "REMOVED",
    auth: "REMOVED",
    isActive: false,
    revokedAt: row.revokedAt ?? new Date().toISOString(),
  }));
  if (name === "platform_licenses") return rows.map((row) => ({ ...row, keyHash: null, status: "revoked", revokedAt: row.revokedAt ?? new Date().toISOString() }));
  if (name === "platform_installations") return rows.map((row) => ({ ...row, pseudonymousDeviceIdHash: "REMOVED", deactivatedAt: row.deactivatedAt ?? new Date().toISOString() }));
  if (name === "platform_signing_keys") return rows.map((row) => ({ ...row, privateKeyReference: "REMOVED", status: "retired", retiredAt: row.retiredAt ?? new Date().toISOString() }));
  if (name === "platform_webhooks") return rows.map((row) => ({ ...row, secretReference: "REMOVED", isActive: false }));
  if (name === "press_kit_requests") return rows.map((row) => ({ ...row, accessTokenHash: null }));
  if (name === "press_kit_packages") return rows.map((row) => ({ ...row, downloadTokenHash: "REMOVED", status: "revoked", revokedAt: row.revokedAt ?? new Date().toISOString() }));
  return rows;
}

async function readDatasets(): Promise<Dataset[]> {
  if (!hasDatabase()) throw new Error("DATABASE_URL is required for a portable backup"); const db = getDb();
  const data = await Promise.all([
    db.select().from(schema.users), db.select().from(schema.categories), db.select().from(schema.stories), db.select().from(schema.storyRevisions), db.select().from(schema.storyAuthors), db.select().from(schema.linkInBioEntries), db.select().from(schema.pseudonymModerationEvents), db.select().from(schema.storyApprovals), db.select().from(schema.storyPublicationJobs), db.select().from(schema.siteConfigurationRevisions),
    db.select().from(schema.mediaAssets), db.select().from(schema.studioMagazines), db.select().from(schema.mediaAssetUsages), db.select().from(schema.assignments), db.select().from(schema.comments), db.select().from(schema.newsletterSubscribers),
    db.select().from(schema.alerts), db.select().from(schema.liveEvents), db.select().from(schema.liveEventUpdates), db.select().from(schema.liveEventUpdateRevisions), db.select().from(schema.newsTips), db.select().from(schema.communityBulletins), db.select().from(schema.communityEventSubmissions), db.select().from(schema.twentyUnderTwentyPrograms), db.select().from(schema.twentyUnderTwentySubmissions), db.select().from(schema.pressKitRequests), db.select().from(schema.pressAssets), db.select().from(schema.pressKitRequestAssets), db.select().from(schema.pressKitMessages), db.select().from(schema.pressKitPackages), db.select().from(schema.pressKitAuditLogs), db.select().from(schema.pressReleases), db.select().from(schema.apiKeys),
    db.select().from(schema.apiAuditLogs), db.select().from(schema.pushDevices), db.select().from(schema.webPushSubscriptions), db.select().from(schema.notificationCampaigns), db.select().from(schema.notificationDeliveries), db.select().from(schema.audienceInstallations), db.select().from(schema.audienceInstallationVersions), db.select().from(schema.audiencePresenceEvents), db.select().from(schema.analyticsEvents), db.select().from(schema.analyticsDailyViews), db.select().from(schema.analyticsPeriodArchives), db.select().from(schema.analyticsArchiveRevisions), db.select().from(schema.siteSettings), db.select().from(schema.legalCenterEntries), db.select().from(schema.dataRequests),
    db.select().from(schema.portableExports), db.select().from(schema.devicePairingRequests), db.select().from(schema.deviceSessions),
    db.select().from(schema.featureFlags), db.select().from(schema.premiumContent), db.select().from(schema.premiumContentRelations), db.select().from(schema.premiumHomepageModules), db.select().from(schema.premiumContentRevisions),
    db.select().from(schema.premiumTimelineSegments), db.select().from(schema.premiumPlatformIntros), db.select().from(schema.premiumPreviewConfigurations), db.select().from(schema.premiumPreviewInvitations), db.select().from(schema.premiumPreviewQuestions), db.select().from(schema.premiumPreviewResponses),
    db.select().from(schema.premiumTiers), db.select().from(schema.premiumOffers), db.select().from(schema.premiumSubscriptions),
    db.select().from(schema.financialSettings), db.select().from(schema.financialProviderEvents), db.select().from(schema.financialLedgerEntries), db.select().from(schema.financialPeriodCloses),
    db.select().from(schema.premiumEntitlements), db.select().from(schema.premiumBetaTesterGrants),
    db.select().from(schema.accessCreditLedger), db.select().from(schema.accessCreditRedemptionRules), db.select().from(schema.accessCreditRedemptions),
    db.select().from(schema.premiumPlaybackProgress), db.select().from(schema.premiumComments), db.select().from(schema.premiumCommentReports), db.select().from(schema.premiumAuditLogs),
    db.select().from(schema.employeeCapabilityGrants), db.select().from(schema.employeeAccessRequests), db.select().from(schema.employeeChatChannels),
    db.select().from(schema.employeeChatMembers), db.select().from(schema.employeeChatMessages), db.select().from(schema.employeeChatAttachments),
    db.select().from(schema.employeeChatReports), db.select().from(schema.employeePresence), db.select().from(schema.employeePushDevices),
    db.select().from(schema.employeeNotifications), db.select().from(schema.employeeAuditLogs),
    db.select().from(schema.distributionFiles), db.select().from(schema.distributionPackages), db.select().from(schema.distributionPackageItems),
    db.select().from(schema.distributionGrants), db.select().from(schema.distributionPlaybackProgress), db.select().from(schema.distributionAuditLogs),
    db.select().from(schema.distributionUserLibrary),
    db.select().from(schema.platformOrganizations), db.select().from(schema.platformCustomers), db.select().from(schema.platformProducts),
    db.select().from(schema.platformFeatureModules), db.select().from(schema.platformApplications), db.select().from(schema.platformApplicationIdentities),
    db.select().from(schema.platformPlans), db.select().from(schema.platformPlanEntitlements), db.select().from(schema.platformLicenses),
    db.select().from(schema.platformLicenseVersions), db.select().from(schema.platformSeats), db.select().from(schema.platformInstallations),
    db.select().from(schema.platformActivations), db.select().from(schema.platformOfflineLeases), db.select().from(schema.platformSigningKeys),
    db.select().from(schema.platformLicenseAudit), db.select().from(schema.platformWebhooks), db.select().from(schema.platformIdempotencyRecords),
    db.select().from(schema.platformUsageReports),
    db.select().from(schema.storyPackages), db.select().from(schema.storyPackageItems),
    db.select().from(schema.premiumBetaKeyBatches), db.select().from(schema.premiumBetaKeys), db.select().from(schema.premiumWatchlist),
    db.select().from(schema.gameEditions), db.select().from(schema.gameEditionRevisions), db.select().from(schema.gamePlays), db.select().from(schema.gameResultLinks), db.select().from(schema.gameSettings), db.select().from(schema.gameCounts), db.select().from(schema.rewardLedger), db.select().from(schema.rewardCatalog), db.select().from(schema.rewardRedemptions), db.select().from(schema.playerAchievements), db.select().from(schema.publishedTips),
  ]);
  const definitions = [
    ["users", schema.users], ["categories", schema.categories], ["stories", schema.stories], ["story_revisions", schema.storyRevisions], ["story_authors", schema.storyAuthors], ["link_in_bio_entries", schema.linkInBioEntries], ["pseudonym_moderation_events", schema.pseudonymModerationEvents], ["story_approvals", schema.storyApprovals], ["story_publication_jobs", schema.storyPublicationJobs], ["site_configuration_revisions", schema.siteConfigurationRevisions],
    ["media_assets", schema.mediaAssets], ["studio_magazines", schema.studioMagazines], ["media_asset_usages", schema.mediaAssetUsages], ["assignments", schema.assignments], ["comments", schema.comments], ["newsletter_subscribers", schema.newsletterSubscribers],
    ["alerts", schema.alerts], ["live_events", schema.liveEvents], ["live_event_updates", schema.liveEventUpdates], ["live_event_update_revisions", schema.liveEventUpdateRevisions], ["news_tips", schema.newsTips], ["community_bulletins", schema.communityBulletins], ["community_event_submissions", schema.communityEventSubmissions], ["twenty_under_twenty_programs", schema.twentyUnderTwentyPrograms], ["twenty_under_twenty_submissions", schema.twentyUnderTwentySubmissions], ["press_kit_requests", schema.pressKitRequests], ["press_assets", schema.pressAssets], ["press_kit_request_assets", schema.pressKitRequestAssets], ["press_kit_messages", schema.pressKitMessages], ["press_kit_packages", schema.pressKitPackages], ["press_kit_audit_logs", schema.pressKitAuditLogs], ["press_releases", schema.pressReleases], ["api_keys", schema.apiKeys],
    ["api_audit_logs", schema.apiAuditLogs], ["push_devices", schema.pushDevices], ["web_push_subscriptions", schema.webPushSubscriptions], ["notification_campaigns", schema.notificationCampaigns], ["notification_deliveries", schema.notificationDeliveries], ["audience_installations", schema.audienceInstallations], ["audience_installation_versions", schema.audienceInstallationVersions], ["audience_presence_events", schema.audiencePresenceEvents], ["analytics_events", schema.analyticsEvents], ["analytics_daily_views", schema.analyticsDailyViews], ["analytics_period_archives", schema.analyticsPeriodArchives], ["analytics_archive_revisions", schema.analyticsArchiveRevisions], ["site_settings", schema.siteSettings], ["legal_center_entries", schema.legalCenterEntries], ["data_requests", schema.dataRequests],
    ["portable_exports", schema.portableExports], ["device_pairing_requests", schema.devicePairingRequests], ["device_sessions", schema.deviceSessions],
    ["feature_flags", schema.featureFlags], ["premium_content", schema.premiumContent], ["premium_content_relations", schema.premiumContentRelations], ["premium_homepage_modules", schema.premiumHomepageModules], ["premium_content_revisions", schema.premiumContentRevisions],
    ["premium_timeline_segments", schema.premiumTimelineSegments], ["premium_platform_intros", schema.premiumPlatformIntros], ["premium_preview_configurations", schema.premiumPreviewConfigurations], ["premium_preview_invitations", schema.premiumPreviewInvitations], ["premium_preview_questions", schema.premiumPreviewQuestions], ["premium_preview_responses", schema.premiumPreviewResponses],
    ["premium_tiers", schema.premiumTiers], ["premium_offers", schema.premiumOffers], ["premium_subscriptions", schema.premiumSubscriptions],
    ["financial_settings", schema.financialSettings], ["financial_provider_events", schema.financialProviderEvents], ["financial_ledger_entries", schema.financialLedgerEntries], ["financial_period_closes", schema.financialPeriodCloses],
    ["premium_entitlements", schema.premiumEntitlements], ["premium_beta_tester_grants", schema.premiumBetaTesterGrants],
    ["access_credit_ledger", schema.accessCreditLedger], ["access_credit_redemption_rules", schema.accessCreditRedemptionRules], ["access_credit_redemptions", schema.accessCreditRedemptions],
    ["premium_playback_progress", schema.premiumPlaybackProgress], ["premium_comments", schema.premiumComments], ["premium_comment_reports", schema.premiumCommentReports], ["premium_audit_logs", schema.premiumAuditLogs],
    ["employee_capability_grants", schema.employeeCapabilityGrants], ["employee_access_requests", schema.employeeAccessRequests], ["employee_chat_channels", schema.employeeChatChannels],
    ["employee_chat_members", schema.employeeChatMembers], ["employee_chat_messages", schema.employeeChatMessages], ["employee_chat_attachments", schema.employeeChatAttachments],
    ["employee_chat_reports", schema.employeeChatReports], ["employee_presence", schema.employeePresence], ["employee_push_devices", schema.employeePushDevices],
    ["employee_notifications", schema.employeeNotifications], ["employee_audit_logs", schema.employeeAuditLogs],
    ["distribution_files", schema.distributionFiles], ["distribution_packages", schema.distributionPackages], ["distribution_package_items", schema.distributionPackageItems],
    ["distribution_grants", schema.distributionGrants], ["distribution_playback_progress", schema.distributionPlaybackProgress], ["distribution_audit_logs", schema.distributionAuditLogs],
    ["distribution_user_library", schema.distributionUserLibrary],
    ["platform_organizations", schema.platformOrganizations], ["platform_customers", schema.platformCustomers], ["platform_products", schema.platformProducts],
    ["platform_feature_modules", schema.platformFeatureModules], ["platform_applications", schema.platformApplications], ["platform_application_identities", schema.platformApplicationIdentities],
    ["platform_plans", schema.platformPlans], ["platform_plan_entitlements", schema.platformPlanEntitlements], ["platform_licenses", schema.platformLicenses],
    ["platform_license_versions", schema.platformLicenseVersions], ["platform_seats", schema.platformSeats], ["platform_installations", schema.platformInstallations],
    ["platform_activations", schema.platformActivations], ["platform_offline_leases", schema.platformOfflineLeases], ["platform_signing_keys", schema.platformSigningKeys],
    ["platform_license_audit", schema.platformLicenseAudit], ["platform_webhooks", schema.platformWebhooks], ["platform_idempotency_records", schema.platformIdempotencyRecords],
    ["platform_usage_reports", schema.platformUsageReports],
    ["story_packages", schema.storyPackages], ["story_package_items", schema.storyPackageItems],
    ["premium_beta_key_batches", schema.premiumBetaKeyBatches], ["premium_beta_keys", schema.premiumBetaKeys], ["premium_watchlist", schema.premiumWatchlist],
    ["game_editions", schema.gameEditions], ["game_edition_revisions", schema.gameEditionRevisions], ["game_plays", schema.gamePlays], ["game_result_links", schema.gameResultLinks], ["game_settings", schema.gameSettings], ["game_counts", schema.gameCounts], ["reward_ledger", schema.rewardLedger], ["reward_catalog", schema.rewardCatalog], ["reward_redemptions", schema.rewardRedemptions], ["player_achievements", schema.playerAchievements], ["published_tips", schema.publishedTips],
  ] as const;
  return definitions.map(([name, table], index) => ({ name, table, rows: sanitize(name, toRecordRows(data[index] as unknown[])) }));
}

function jsonValue(value: unknown) { return JSON.stringify(value, (_key, current) => current instanceof Date ? current.toISOString() : current, 2); }
function csvValue(value: unknown) { if (value === null || value === undefined) return ""; const text = value instanceof Date ? value.toISOString() : typeof value === "object" ? JSON.stringify(value) : String(value); return `"${text.replaceAll('"', '""')}"`; }
function sqlValue(value: unknown) { if (value === null || value === undefined) return "NULL"; if (typeof value === "number") return Number.isFinite(value) ? String(value) : "NULL"; if (typeof value === "boolean") return value ? "TRUE" : "FALSE"; const text = value instanceof Date ? value.toISOString() : typeof value === "object" ? JSON.stringify(value) : String(value); return `'${text.replaceAll("'", "''")}'`; }
function datasetCsv(dataset: Dataset) { const columns = Object.keys(getTableColumns(dataset.table)); const names = columns.map((key) => getTableColumns(dataset.table)[key].name); return [names.map(csvValue).join(","), ...dataset.rows.map((row) => columns.map((key) => csvValue(row[key])).join(","))].join("\n"); }
function datasetSql(dataset: Dataset) { if (!dataset.rows.length) return `-- ${dataset.name}: no rows\n`; const columns = Object.keys(getTableColumns(dataset.table)); const names = columns.map((key) => `"${getTableColumns(dataset.table)[key].name}"`).join(", "); const rows = dataset.rows.map((row) => `(${columns.map((key) => sqlValue(row[key])).join(", ")})`).join(",\n"); return `INSERT INTO "${dataset.name}" (${names}) VALUES\n${rows}\nON CONFLICT DO NOTHING;\n`; }
function entry(archive: pack.Pack, name: string, body: string | Buffer) { archive.entry({ name, mode: 0o600, mtime: new Date(0) }, body); }

async function collectArchive(archive: pack.Pack) { const chunks: Buffer[] = []; const done = new Promise<Buffer>((resolve, reject) => { archive.on("data", (chunk) => chunks.push(Buffer.from(chunk))); archive.on("end", () => resolve(Buffer.concat(chunks))); archive.on("error", reject); }); archive.finalize(); return done; }

export async function createPortableBackup(options: { passphrase: string; includeMedia?: boolean; maxBytes?: number }) {
  if (options.passphrase.length < 14) throw new Error("Use a backup passphrase with at least 14 characters");
  const datasets = await readDatasets(); const archive = pack.pack();
  const manifest = { format, createdAt: new Date().toISOString(), site: siteConfig, database: { engine: "PostgreSQL", tables: datasets.map((item) => ({ name: item.name, rows: item.rows.length })) }, security: { encrypted: true, apiKeys: "Raw keys are never stored. Restored hashed keys are disabled and must be rotated.", environment: "Variable names only; secret values excluded." }, media: { included: Boolean(options.includeMedia) } };
  entry(archive, "manifest.json", jsonValue(manifest)); entry(archive, "config/site.json", jsonValue(siteConfig));
  entry(archive, "config/environment-keys.txt", ["DATABASE_URL", "NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY", "CLERK_SECRET_KEY", "BLOB_READ_WRITE_TOKEN", "PRIVATE_BLOB_READ_WRITE_TOKEN", "PRIVATE_BLOB_STORE_ID", "NEXT_PUBLIC_PLUS_HOST", "NEXT_PUBLIC_COURIER_CUT_HOST", "NEXT_PUBLIC_DISTRIBUTION_HOST", "NEXT_PUBLIC_DISTRIBUTION_URL", "DISTRIBUTION_ENABLED", "NEXT_PUBLIC_PRESS_HOST", "NEXT_PUBLIC_PRESS_URL", "PRESS_SUBDOMAIN_ENABLED", "PRESS_KIT_TOKEN_PEPPER", "PRESS_CONTACT_EMAIL", "PRESS_EMAIL_FROM", "RESEND_API_KEY", "DOMAIN_CONTROL_ENABLED", "DOMAIN_CONTROL_OPERATOR_CLERK_IDS", "DOMAIN_CONTROL_CHALLENGE_SECRET", "VERCEL_API_TOKEN", "VERCEL_PROJECT_ID", "VERCEL_TEAM_ID", "IONOS_DNS_API_TOKEN", "IONOS_DNS_ZONE_ID", "IONOS_DNS_API_URL", "CLOUDFLARE_ACCOUNT_ID", "CLOUDFLARE_WORKERS_AI_TOKEN", "CLOUDFLARE_AI_TEXT_MODEL", "STRIPE_SECRET_KEY", "STRIPE_WEBHOOK_SECRET", "STRIPE_TAX_ENABLED", "STRIPE_BILLING_PORTAL_CONFIGURATION_ID", "NJC_PLUS_INVITED_BETA_LIMIT", "KV_REST_API_URL", "KV_REST_API_TOKEN", "KV_REST_API_READ_ONLY_TOKEN", "KV_URL", "REDIS_URL", "UPSTASH_REDIS_REST_URL", "UPSTASH_REDIS_REST_TOKEN", "API_KEY_PEPPER", "DEVICE_PAIRING_PEPPER", "CRON_SECRET", "NEXT_PUBLIC_WEB_PUSH_VAPID_KEY", "WEB_PUSH_VAPID_PRIVATE_KEY", "WEB_PUSH_CONTACT", "SITE_DESIGN_OVERRIDE", "SITE_DESIGN_PREVIEW_SECRET", "EXPO_PUBLIC_API_URL", "EXPO_PUBLIC_CLERK_PUBLISHABLE_KEY", "EXPO_PUBLIC_TV_API_URL", "READER_IOS_APP_ID", "READER_ANDROID_PACKAGE", "READER_ANDROID_SHA256_CERT_FINGERPRINTS", "EXPO_PUBLIC_EMPLOYEE_API_URL", "EXPO_PUBLIC_EMPLOYEE_LINK_HOST", "EMPLOYEE_MIN_APP_VERSION", "EMPLOYEE_IOS_INSTALL_URL", "EMPLOYEE_ANDROID_INSTALL_URL", "EMPLOYEE_INTERNAL_INSTALL_URL", "EMPLOYEE_IOS_APP_ID", "EMPLOYEE_ANDROID_PACKAGE", "EMPLOYEE_ANDROID_SHA256_CERT_FINGERPRINTS", "PLATFORM_LICENSE_ISSUER", "PLATFORM_LICENSE_AUDIENCE", "PLATFORM_LICENSE_KEY_ID", "PLATFORM_ED25519_PRIVATE_KEY_PEM", "PLATFORM_ED25519_PUBLIC_KEY_PEM", "PLATFORM_ED25519_PREVIOUS_PUBLIC_KEYS_JSON", "PLATFORM_LICENSE_KEY_PEPPER", "PLATFORM_INSTALLATION_PEPPER"].join("\n"));
  entry(
    archive,
    "config/press-legal-environment-keys.txt",
    [
      "PRESS_LEGAL_APPROVED_POLICY_VERSION",
      "PRESS_LEGAL_APPROVED_LICENSE_VERSION",
      "PRESS_LEGAL_ENTITY_NAME",
      "PRESS_LEGAL_JURISDICTION",
      "PRESS_REQUEST_RETENTION_DAYS",
    ].join("\n"),
  );
  for (const dataset of datasets) { entry(archive, `database/json/${dataset.name}.json`, jsonValue(dataset.rows)); entry(archive, `database/csv/${dataset.name}.csv`, datasetCsv(dataset)); }
  entry(archive, "database/data.sql", ["BEGIN;", ...datasets.map(datasetSql), "COMMIT;"].join("\n\n"));
  try { const migrationDir = path.join(process.cwd(), "drizzle"); for (const filename of (await readdir(migrationDir)).filter((name) => name.endsWith(".sql")).sort()) entry(archive, `database/migrations/${filename}`, await readFile(path.join(migrationDir, filename))); } catch { entry(archive, "database/migrations/README.txt", "Migration source files were unavailable in this runtime. Use the repository drizzle directory."); }
  let mediaBytes = 0; const maxBytes = options.maxBytes ?? Number(process.env.BACKUP_MAX_BYTES ?? 100_000_000);
  if (options.includeMedia) {
    const stores = [
      { access: "public" as const, token: getPublicBlobToken() },
      { access: "private" as const, token: getPrivateBlobToken() },
    ].filter((store): store is { access: "public" | "private"; token: string } => Boolean(store.token));
    for (const store of stores) {
      let cursor: string | undefined;
      do {
        const page = await list({ cursor, limit: 1000, token: store.token });
        for (const blob of page.blobs.filter((item) => !item.pathname.startsWith("backups/"))) {
          if (mediaBytes + blob.size > maxBytes) throw new Error(`Media exceeds the configured ${maxBytes} byte backup limit`);
          let body: Buffer;
          if (store.access === "private") {
            const privateBlob = await get(blob.pathname, { access: "private", token: store.token });
            if (!privateBlob || privateBlob.statusCode !== 200) throw new Error(`Could not download private Blob media: ${blob.pathname}`);
            body = Buffer.from(await new Response(privateBlob.stream).arrayBuffer());
          } else {
            const response = await fetch(blob.url);
            if (!response.ok) throw new Error(`Could not download public Blob media: ${blob.pathname}`);
            body = Buffer.from(await response.arrayBuffer());
          }
          mediaBytes += body.length;
          entry(archive, `media/files/${store.access}/${blob.pathname}`, body);
          entry(archive, `media/metadata/${store.access}/${encodeURIComponent(blob.pathname)}.json`, jsonValue({ ...blob, access: store.access }));
        }
        cursor = page.hasMore ? page.cursor : undefined;
      } while (cursor);
    }
  }
  entry(archive, "RESTORE.md", `# The New Jersey Courier restore\n\n1. Decrypt and unpack with \`pnpm backup:restore -- --input <file> --output <directory>\`.\n2. Create a PostgreSQL database and apply database/migrations in order.\n3. Apply database/data.sql with psql, or import the JSON/CSV files.\n4. Upload media/files/public to a public object store and media/files/private to an authenticated private store, then update media URLs if the host changes.\n5. Recreate the environment variables listed in config/environment-keys.txt with new secret values.\n6. Rotate every API key, Clerk secret, Blob token, database credential, cron secret and signing pepper.\n7. Run migrations, validation checks and a private preview before changing DNS.\n`);
  const tar = await collectArchive(archive); const compressed = await gzipAsync(tar, { level: 9 }); const plaintextChecksum = createHash("sha256").update(compressed).digest("hex");
  const salt = randomBytes(16); const iv = randomBytes(12); const key = scryptSync(options.passphrase, salt, 32); const cipher = createCipheriv("aes-256-gcm", key, iv); const ciphertext = Buffer.concat([cipher.update(compressed), cipher.final()]); const header = { format, cipher: "aes-256-gcm", kdf: "scrypt", salt: salt.toString("base64"), iv: iv.toString("base64"), tag: cipher.getAuthTag().toString("base64"), plaintextSha256: plaintextChecksum, createdAt: manifest.createdAt }; const output = Buffer.concat([Buffer.from(`${JSON.stringify(header)}\n`), ciphertext]);
  return { buffer: output, checksumSha256: createHash("sha256").update(output).digest("hex"), manifest, mediaBytes };
}

export async function decryptPortableBackup(input: Buffer, passphrase: string) { const split = input.indexOf(10); if (split < 0) throw new Error("Invalid The New Jersey Courier backup header"); const header = JSON.parse(input.subarray(0, split).toString("utf8")) as { format: string; salt: string; iv: string; tag: string; plaintextSha256: string }; if (header.format !== format) throw new Error("Unsupported backup format"); const key = scryptSync(passphrase, Buffer.from(header.salt, "base64"), 32); const decipher = createDecipheriv("aes-256-gcm", key, Buffer.from(header.iv, "base64")); decipher.setAuthTag(Buffer.from(header.tag, "base64")); const compressed = Buffer.concat([decipher.update(input.subarray(split + 1)), decipher.final()]); const checksum = createHash("sha256").update(compressed).digest("hex"); if (checksum !== header.plaintextSha256) throw new Error("Backup integrity check failed"); return gunzipAsync(compressed); }
