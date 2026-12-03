'use client';

import { createConduit } from '@fielddaylabs/conduit-sdk';

const memoryStorage = new Map();
const storage = {
  get(key) { try { return window.localStorage.getItem(key); } catch { return memoryStorage.get(key) ?? null; } },
  set(key, value) { try { window.localStorage.setItem(key, value); } catch { memoryStorage.set(key, value); } },
};

const appKey = process.env.NEXT_PUBLIC_CONDUIT_APP_KEY;
export const conduit = appKey ? createConduit({ appKey, respectDoNotTrack: true, storage }) : null;
