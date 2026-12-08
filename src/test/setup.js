// IndexedDB falso em memória para os testes automáticos.
import 'fake-indexeddb/auto';
import { beforeEach } from 'vitest';
import { IDBFactory } from 'fake-indexeddb';
import { fecharBancoParaTestes } from '../dados/db';

class LocalStorageFalso {
  constructor() { this.dados = {}; }
  getItem(k) { return k in this.dados ? this.dados[k] : null; }
  setItem(k, v) { this.dados[k] = String(v); }
  removeItem(k) { delete this.dados[k]; }
  clear() { this.dados = {}; }
}

beforeEach(async () => {
  await fecharBancoParaTestes();
  globalThis.indexedDB = new IDBFactory();
  globalThis.localStorage = new LocalStorageFalso();
});
