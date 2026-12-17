import { Injectable, signal } from '@angular/core';
import Dexie, { type Table } from 'dexie';
import type {
  BigramStat,
  ContentText,
  KeyStat,
  LayoutProfile,
  SessionRecord,
  Settings,
  UserProgress,
  WordStat,
} from '../../domain/model/contracts';

export interface KeystrokeEventRow {
  id: string;
  sessionId: string;
  seq: number;
  at: number;
  expected: string;
  got: string;
  errorKind: string;
  expectedKeyId: string;
  ts: number;
}

export interface MetaRow {
  key: string;
  value: unknown;
}

export interface BackupRow {
  id: string;
  createdAt: number;
  reason: string;
  schemaVersion: number;
  payload: unknown;
}

@Injectable({ providedIn: 'root' })
export class DactiloDb extends Dexie {
  sessions!: Table<SessionRecord, string>;
  keystrokeEvents!: Table<KeystrokeEventRow, string>;
  keyStats!: Table<KeyStat, string>;
  bigramStats!: Table<BigramStat, string>;
  wordStats!: Table<WordStat, string>;
  contentTexts!: Table<ContentText, string>;
  settings!: Table<Settings, string>;
  progress!: Table<UserProgress, string>;
  layouts!: Table<LayoutProfile, string>;
  backups!: Table<BackupRow, string>;
  meta!: Table<MetaRow, string>;

  readonly browserStorageAvailable = signal(typeof indexedDB !== 'undefined');

  constructor() {
    super('dactilo');
    this.version(1).stores({
      sessions: 'id, startedAt, kind, status, contentId',
      keystrokeEvents: 'id, sessionId',
      keyStats: 'keyId',
      bigramStats: 'bigram',
      wordStats: 'word',
      contentTexts: 'id, language, topic, updatedAt',
      settings: 'profileId',
      progress: 'profileId',
      layouts: 'id',
      backups: 'id, createdAt',
      meta: 'key',
    });
  }

  async ensureOpen(): Promise<boolean> {
    if (!this.browserStorageAvailable()) return false;
    try {
      if (!this.isOpen()) await this.open();
      return true;
    } catch {
      this.browserStorageAvailable.set(false);
      return false;
    }
  }
}
