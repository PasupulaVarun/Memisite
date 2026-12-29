import type { Project } from './project';
export type Card = Pick<Project, 'id' | 'name' | 'updated'> & {
  thumbnail: string;
  video: boolean;
  layers: number;
};
type Stored = Project;
let database: Promise<IDBDatabase> | undefined;
function db() {
  if (!database)
    database = new Promise<IDBDatabase>((resolve, reject) => {
      const request = indexedDB.open('memisite-lab', 1);
      request.onupgradeneeded = () => {
        for (const table of ['projects', 'sources', 'cards']) request.result.createObjectStore(table);
      };
      request.onerror = () => reject(request.error);
      request.onsuccess = () => {
        const connection = request.result;
        connection.onversionchange = () => {
          connection.close();
          database = undefined;
        };
        resolve(connection);
      };
    });
  return database;
}
function single<T>(r: IDBRequest<T>) {
  return new Promise<T>((resolve, reject) => {
    r.onsuccess = () => resolve(r.result);
    r.onerror = () => reject(r.error);
  });
}
// Serialize route changes and pending autosaves. List views never deserialize full videos.
let queue = Promise.resolve();
function ordered<T>(operation: () => Promise<T>) {
  const result = queue.then(operation);
  queue = result.then(
    () => {},
    () => {},
  );
  return result;
}
const tables = ['projects', 'cards', 'sources'];
export function listProjects() {
  return ordered(async () => {
    const rows = await single<Card[]>((await db()).transaction('cards').objectStore('cards').getAll());
    return rows.sort((a, b) => b.updated - a.updated);
  });
}
export function openProject(id: string) {
  return ordered(async () => {
    const tx = (await db()).transaction(['projects', 'sources']);
    const [stored, source] = await Promise.all([
      single<Stored | undefined>(tx.objectStore('projects').get(id)),
      single<Blob | undefined>(tx.objectStore('sources').get(id)),
    ]);
    if (!stored) return null;
    if (!stored.source.mediaId && !source) throw new Error('The source is missing.');
    return { ...stored, source: { ...stored.source, file: source } } as Project;
  });
}
export function removeProject(id: string, updated: number) {
  return ordered(async () => {
    const tx = (await db()).transaction(tables, 'readwrite');
    return new Promise<void>((resolve, reject) => {
      const request = tx.objectStore('projects').get(id);
      request.onsuccess = () => {
        if (request.result?.updated !== updated) {
          tx.abort();
          return;
        }
        for (const name of tables) tx.objectStore(name).delete(id);
      };
      tx.oncomplete = () => resolve();
      tx.onabort = () => reject(new Error('Project changed. Refresh before deleting.'));
    });
  });
}
export function writerFor(initial: Project) {
  let expected = initial.updated,
    previous = initial.updated ? initial.source.file : undefined;
  return (p: Project, thumbnail: string) =>
    ordered(async () => {
      const tx = (await db()).transaction(tables, 'readwrite');
      return new Promise<void>((resolve, reject) => {
        const projects = tx.objectStore('projects'),
          files = tx.objectStore('sources');
        const read = projects.get(p.id);
        let conflict = false;
        const updated = Math.max(Date.now(), expected + 1);
        read.onsuccess = () => {
          if ((read.result?.updated ?? 0) !== expected) {
            conflict = true;
            tx.abort();
            return;
          }
          const { file, ...source } = p.source;
          if (file !== previous) {
            if (file) files.put(file, p.id);
            else files.delete(p.id);
          }
          projects.put({ ...p, source, updated }, p.id);
          const card: Card = {
            id: p.id,
            name: p.name || 'Untitled',
            thumbnail,
            video: source.kind === 'video',
            layers: p.layers.length,
            updated,
          };
          tx.objectStore('cards').put(card, p.id);
        };
        tx.oncomplete = () => {
          expected = updated;
          previous = p.source.file;
          resolve();
        };
        tx.onabort = () =>
          reject(
            new Error(
              conflict
                ? 'This project was changed in another tab. Save a copy.'
                : 'Storage unavailable or full. Export before leaving.',
            ),
          );
      });
    });
}
