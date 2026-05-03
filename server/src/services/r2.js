'use strict';

const { S3Client, PutObjectCommand, DeleteObjectCommand, GetObjectCommand } = require('@aws-sdk/client-s3');
const { getSignedUrl: presign } = require('@aws-sdk/s3-request-presigner');
const env = require('../config/env');
const logger = require('../config/logger');

let _client = null;

function getClient() {
  if (_client) return _client;
  if (!env.r2.accountId || !env.r2.accessKeyId || !env.r2.secretAccessKey) {
    throw new Error('R2 credentials not configured (R2_ACCOUNT_ID, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY)');
  }
  _client = new S3Client({
    region: 'auto',
    endpoint: `https://${env.r2.accountId}.r2.cloudflarestorage.com`,
    credentials: {
      accessKeyId: env.r2.accessKeyId,
      secretAccessKey: env.r2.secretAccessKey,
    },
  });
  return _client;
}

function sanitize(filename) {
  return filename.replace(/[^a-zA-Z0-9.\-_]/g, '_');
}

/**
 * Build an R2 object key from a prefix and filename.
 * @param {string} prefix  e.g. 'bills', 'employees/uuid'
 * @param {string} filename  original filename
 * @returns {string}
 */
function buildKey(prefix, filename) {
  return `${prefix}/${sanitize(filename)}`;
}

function keyToUrl(key) {
  if (!env.r2.publicUrl) return null;
  return `${env.r2.publicUrl.replace(/\/$/, '')}/${key}`;
}

function urlToKey(urlOrKey) {
  if (!urlOrKey) return null;
  const base = env.r2.publicUrl ? env.r2.publicUrl.replace(/\/$/, '') : null;
  if (base && urlOrKey.startsWith(base + '/')) {
    return urlOrKey.slice(base.length + 1);
  }
  return urlOrKey;
}

/**
 * Upload a buffer to Cloudflare R2.
 * @param {{ key: string, mimeType: string, buffer: Buffer }} opts
 * @returns {{ key: string, url: string|null, size: number }}
 */
async function uploadFile({ key, mimeType, buffer }) {
  const client = getClient();
  if (!env.r2.bucket) throw new Error('R2_BUCKET_NAME not set');

  await client.send(new PutObjectCommand({
    Bucket: env.r2.bucket,
    Key: key,
    Body: buffer,
    ContentType: mimeType,
    ContentLength: buffer.length,
  }));

  return { key, url: keyToUrl(key), size: buffer.length };
}

/**
 * Delete an object from R2. Best-effort — logs on failure.
 * Accepts either the full public URL or just the object key.
 * @param {string} urlOrKey
 */
async function deleteFile(urlOrKey) {
  if (!urlOrKey) return;
  const key = urlToKey(urlOrKey);
  try {
    const client = getClient();
    await client.send(new DeleteObjectCommand({
      Bucket: env.r2.bucket,
      Key: key,
    }));
  } catch (err) {
    logger.warn({ err, key }, 'r2: failed to delete object');
  }
}

/**
 * Generate a short-lived presigned download URL for an R2 object.
 * The Content-Disposition: attachment header forces a file download.
 * @param {string} keyOrUrl  R2 key or full public URL
 * @param {number} expiresIn  Seconds until expiry (default 5 min)
 * @returns {Promise<string>}
 */
async function getSignedDownloadUrl(keyOrUrl, expiresIn = 300) {
  if (!keyOrUrl) throw new Error('No key provided');
  const key = urlToKey(keyOrUrl);
  const client = getClient();
  const cmd = new GetObjectCommand({
    Bucket: env.r2.bucket,
    Key: key,
    ResponseContentDisposition: 'attachment',
  });
  return presign(client, cmd, { expiresIn });
}

module.exports = { uploadFile, deleteFile, buildKey, getSignedDownloadUrl };
