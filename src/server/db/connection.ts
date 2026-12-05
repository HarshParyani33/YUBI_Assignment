import mongoose from 'mongoose';
import type { MongoMemoryServer } from 'mongodb-memory-server';

let memoryServer: MongoMemoryServer | null = null;

export async function connectDatabase(
  mongoUri: string,
  allowMemoryFallback = false
): Promise<{ uri: string; isInMemory: boolean }> {
  if (mongoose.connection.readyState === 1) {
    return { uri: mongoUri, isInMemory: Boolean(memoryServer) };
  }

  try {
    await mongoose.connect(mongoUri, {
      serverSelectionTimeoutMS: 10000,
    });
    return { uri: mongoUri, isInMemory: false };
  } catch (err) {
    if (!allowMemoryFallback) {
      throw err;
    }
    const { MongoMemoryServer: MemServer } = await import('mongodb-memory-server');
    memoryServer = await MemServer.create();
    const memUri = memoryServer.getUri();
    await mongoose.connect(memUri);
    return { uri: memUri, isInMemory: true };
  }
}

export async function disconnectDatabase(): Promise<void> {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
  }
  if (memoryServer) {
    await memoryServer.stop();
    memoryServer = null;
  }
}
