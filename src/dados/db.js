// Implementação LOCAL da camada de dados (IndexedDB no navegador).
// Quando a estratégia de armazenamento definitiva for escolhida, só este
// arquivo (e repositorio.js) muda: telas e regras continuam iguais.
import { openDB } from 'idb';

export const DB_NAME = 'climapress_selecao';
export const DB_VERSION = 2; // v2: propostas e anexos (Fase 5)

let dbPromise = null;

export function abrirBanco() {
  if (!dbPromise) {
    dbPromise = openDB(DB_NAME, DB_VERSION, {
      upgrade(db) {
        if (!db.objectStoreNames.contains('obras')) {
          db.createObjectStore('obras', { keyPath: 'id' });
        }
        if (!db.objectStoreNames.contains('equipamentos')) {
          const eq = db.createObjectStore('equipamentos', { keyPath: 'id' });
          eq.createIndex('porObra', 'obraId');
        }
        if (!db.objectStoreNames.contains('eventos')) {
          const ev = db.createObjectStore('eventos', { keyPath: 'id' });
          ev.createIndex('porObra', 'obraId');
        }
        if (!db.objectStoreNames.contains('meta')) {
          db.createObjectStore('meta', { keyPath: 'chave' });
        }
        if (!db.objectStoreNames.contains('propostas')) {
          const pr = db.createObjectStore('propostas', { keyPath: 'id' });
          pr.createIndex('porObra', 'obraId');
        }
        if (!db.objectStoreNames.contains('anexos')) {
          const an = db.createObjectStore('anexos', { keyPath: 'id' });
          an.createIndex('porObra', 'obraId');
        }
      }
    });
  }
  return dbPromise;
}

// Usado só pelos testes automáticos, para começar cada teste do zero.
export async function fecharBancoParaTestes() {
  if (dbPromise) {
    const db = await dbPromise;
    db.close();
    dbPromise = null;
  }
}
