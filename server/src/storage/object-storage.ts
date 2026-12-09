import { createReadStream } from 'node:fs'
import { mkdir, rm, stat, writeFile } from 'node:fs/promises'
import path from 'node:path'
import type { Readable } from 'node:stream'
import {
  DeleteObjectCommand,
  GetObjectCommand,
  PutObjectCommand,
  S3Client,
} from '@aws-sdk/client-s3'
import { env } from '../config/env.js'
import { AppError } from '../lib/errors.js'

export type StoredObject = { body: Readable; contentType?: string }

export interface ObjectStorage {
  put(input: { key: string; body: Buffer; contentType: string }): Promise<void>
  get(key: string): Promise<StoredObject>
  delete(key: string): Promise<void>
}

const notFound = () => new AppError('not-found', 'The stored file was not found.', 404)

/** Files on local disk, for development and tests. */
class LocalObjectStorage implements ObjectStorage {
  private readonly root = path.resolve(env.LOCAL_STORAGE_DIR)

  private resolve(key: string) {
    const full = path.resolve(this.root, key)
    if (!full.startsWith(this.root + path.sep)) {
      throw new AppError('invalid-request', 'Invalid storage key.', 400)
    }
    return full
  }

  async put({ key, body }: { key: string; body: Buffer; contentType: string }) {
    const full = this.resolve(key)
    await mkdir(path.dirname(full), { recursive: true })
    await writeFile(full, body)
  }

  async get(key: string): Promise<StoredObject> {
    const full = this.resolve(key)
    try {
      await stat(full)
    } catch {
      throw notFound()
    }
    return { body: createReadStream(full) }
  }

  async delete(key: string) {
    await rm(this.resolve(key), { force: true })
  }
}

/** Cloudflare R2 through its S3-compatible API, for production. */
class R2ObjectStorage implements ObjectStorage {
  private readonly bucket = env.R2_BUCKET_NAME as string
  private readonly client = new S3Client({
    region: 'auto',
    endpoint: env.R2_ENDPOINT ?? `https://${env.R2_ACCOUNT_ID}.r2.cloudflarestorage.com`,
    credentials: {
      accessKeyId: env.R2_ACCESS_KEY_ID as string,
      secretAccessKey: env.R2_SECRET_ACCESS_KEY as string,
    },
  })

  async put({ key, body, contentType }: { key: string; body: Buffer; contentType: string }) {
    await this.client.send(
      new PutObjectCommand({ Bucket: this.bucket, Key: key, Body: body, ContentType: contentType }),
    )
  }

  async get(key: string): Promise<StoredObject> {
    try {
      const result = await this.client.send(new GetObjectCommand({ Bucket: this.bucket, Key: key }))
      if (!result.Body) throw notFound()
      return { body: result.Body as Readable, contentType: result.ContentType }
    } catch (error) {
      if (error instanceof AppError) throw error
      if ((error as { name?: string }).name === 'NoSuchKey') throw notFound()
      throw error
    }
  }

  async delete(key: string) {
    await this.client.send(new DeleteObjectCommand({ Bucket: this.bucket, Key: key }))
  }
}

let instance: ObjectStorage | null = null

export function getObjectStorage(): ObjectStorage {
  instance ??= env.storageDriver === 'r2' ? new R2ObjectStorage() : new LocalObjectStorage()
  return instance
}
