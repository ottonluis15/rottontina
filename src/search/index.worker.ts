import { getDatabase } from '../db/database';
import { getCollectionLabel, loadTrashConfig } from '../services/trashService';
import type {
  BucketListItemEntity, ContentBlock, DiaryEntryEntity, EntityBase, GoalFieldEntity,
  HobbyEntity, TableRowEntity, TableSchemaRecord, TimeCapsuleEntity, WeeklyArchiveEntity,
  WeeklyTaskEntity,
} from '../types';
import { GROUP_NAMES, type SearchGroup, type SearchHit, type SearchReply,
  type SearchRequest, type SearchTarget } from './types';

interface Document {
  hit: SearchHit;
  terms: string;
  titleTerms: string;
  expiresAt?: number;
}

function normalize(text: string) {
  return text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLocaleLowerCase('pt-BR').trim();
}

function plainText(blocks: ContentBlock[]) {
  return blocks.map(({ html, caption }) =>
    [html.replace(/<[^>]*>/g, ' ').replace(/&nbsp;/gi, ' ').replace(/&amp;/gi, '&'), caption]
      .filter(Boolean).join(' ')
  ).join(' ');
}

function documentFor(group: SearchGroup, title: string, detail: string, target: SearchTarget,
  extra = ''): Document {
  return { hit: { group, title, detail, target }, titleTerms: normalize(title),
    terms: normalize([title, detail, extra].join(' ')) };
}

async function read<T extends EntityBase>(collection: string) {
  const db = await getDatabase();
  const records = await db.getAllFromIndex('entities', 'by-collection', collection);
  return records.map(record => record.data as T);
}

function brDate(date: string) {
  return date.split('-').reverse().join('/');
}

/** Tabelas e linhas precisam do contexto do dono e dos rótulos atuais das opções. */
async function indexTables(): Promise<Document[]> {
  const [hobbies, tables, rows] = await Promise.all([
    read<HobbyEntity>('hobbies'), read<TableSchemaRecord>('tables'), read<TableRowEntity>('table_rows'),
  ]);
  const byHobby = new Map(hobbies.map(hobby => [hobby.id, hobby]));
  const byTable = new Map(tables.map(table => [table.id, table]));
  const docs = hobbies.map(hobby => documentFor('hobbies', hobby.name, '',
    { route: 'hobbies', id: hobby.id, hobbyId: hobby.id }, plainText(hobby.notesBlocks)));
  for (const row of rows) {
    const table = byTable.get(row.tableId);
    if (!table) continue;
    const hobby = table.scope.startsWith('hobby:') ? byHobby.get(table.scope.slice(6)) : undefined;
    if (!hobby && table.scope !== 'upcoming') continue;
    const values = table.fields.map(field => {
      const value = row.values[field.id];
      if (value == null) return '';
      if (field.type === 'select' || field.type === 'tags') {
        const selected = Array.isArray(value) ? value : [value];
        return selected.map(id => field.options?.find(opt => opt.id === id)?.label).filter(Boolean).join(' ');
      }
      if (field.type === 'checkbox') return value ? 'Marcado' : 'Desmarcado';
      if (field.type === 'rating') return Number(value) > 0 ? `${value} estrelas` : '';
      if (field.type === 'progress') {
        if (typeof value === 'object' && value !== null && !Array.isArray(value)) {
          const p = value as { current?: number; total?: number };
          return `${p.current ?? 0}/${p.total ?? 0}`;
        }
        return String(value);
      }
      return String(value);
    });
    const nameIndex = table.fields.findIndex(field => field.type === 'text');
    const title = values[Math.max(0, nameIndex)]?.trim() || 'Item sem título';
    const detail = hobby ? hobby.name + ' · ' + table.name : table.name;
    docs.push(documentFor(hobby ? 'hobbyItems' : 'upcoming', title, detail,
      { route: hobby ? 'hobbies' : 'home', id: row.id, tableId: table.id, hobbyId: hobby?.id },
      values.join(' ')));
  }
  return docs;
}

let diaryLocked = true;
const loaders: Record<string, () => Promise<Document[]>> = {
  async weekly_tasks() {
    return (await read<WeeklyTaskEntity>('weekly_tasks')).map(t => documentFor('weekly', t.text,
      t.day + ' · Semana de ' + brDate(t.weekKey), { route: 'weekly', id: t.id, weekKey: t.weekKey }));
  },
  async weekly_archives() {
    return (await read<WeeklyArchiveEntity>('weekly_archives')).flatMap(a => a.tasks.map(t =>
      documentFor('weekly', t.text, t.day + ' · Arquivo de ' + brDate(a.weekKey),
        { route: 'weekly', id: t.id, weekKey: a.weekKey, archiveId: a.id })));
  },
  async diary_entries() {
    if (diaryLocked) return [];
    return (await read<DiaryEntryEntity>('diary_entries')).map(d => documentFor('diary',
      d.title || 'Página de ' + brDate(d.date), brDate(d.date),
      { route: 'diary', id: d.date }, d.date + ' ' + plainText(d.blocks)));
  },
  async goal_fields() {
    return (await read<GoalFieldEntity>('goal_fields')).flatMap(f => f.items.map(g =>
      documentFor('goals', g.text, f.name, { route: 'goals', id: g.id })));
  },
  async bucket_list() {
    return (await read<BucketListItemEntity>('bucket_list')).map(b => documentFor('bucket', b.text,
      b.done ? 'Realizado' : 'A realizar', { route: 'bucket', id: b.id }, b.note));
  },
  async time_capsules() {
    return (await read<TimeCapsuleEntity>('time_capsules')).map(c =>
      documentFor('capsules', c.title, '', { route: 'capsules', id: c.id }));
  },
  tables: indexTables,
  async trash() {
    const db = await getDatabase();
    const [records, config] = await Promise.all([db.getAll('trash'), loadTrashConfig()]);
    return records.filter(r => !diaryLocked || r.collection !== 'diary_entries').map(r => {
      const capsule = r.collection === 'time_capsules';
      const title = capsule ? (r.data as TimeCapsuleEntity).title : r.label;
      const doc = documentFor('trash', title, capsule ? '' : getCollectionLabel(r.collection),
        { route: 'trash', id: r.id });
      doc.expiresAt = Date.parse(r.deletedAt) + config.retentionDays * 86_400_000;
      return doc;
    });
  },
};

const index = new Map<string, Document[]>();
const dirty = new Set<string>();
let revision = 0;
let busy = false;
let failed = false;
let query = '';
let limit = 15;
let timer: ReturnType<typeof setTimeout> | undefined;

/** Tanto a comparação quanto a leitura e normalização acontecem fora da interface. */
function reply() {
  const answer: SearchReply = { revision, query, hits: [], total: 0, status: failed ? 'error' : 'ready' };
  const words = normalize(query).split(/\s+/).filter(Boolean);
  if (words.length && !failed) {
    const groups = new Map<SearchGroup, Document[]>();
    const now = Date.now();
    for (const docs of index.values()) {
      for (const doc of docs) {
        if (doc.expiresAt && doc.expiresAt <= now) continue;
        if (!words.every(word => doc.terms.includes(word))) continue;
        const group = doc.hit.group;
        if (!groups.has(group)) groups.set(group, []);
        groups.get(group)!.push(doc);
        answer.total++;
      }
    }
    const phrase = words.join(' ');
    const rank = (doc: Document) => doc.titleTerms === phrase ? 0 : doc.titleTerms.startsWith(phrase) ? 1 : 2;
    for (const group of Object.keys(GROUP_NAMES) as SearchGroup[]) {
      const matches = groups.get(group);
      if (!matches) continue;
      matches.sort((a, b) => rank(a) - rank(b) || a.hit.title.localeCompare(b.hit.title, 'pt-BR'));
      answer.hits.push(...matches.slice(0, limit).map(doc => doc.hit));
    }
  }
  self.postMessage(answer);
}

async function refresh() {
  timer = undefined;
  if (busy) return;
  busy = true;
  try {
    while (dirty.size) {
      const batch = Array.from(dirty);
      dirty.clear();
      const blocks = await Promise.all(batch.map(async key => [key, await loaders[key]()] as const));
      for (const [key, docs] of blocks) index.set(key, docs);
    }
    failed = false;
  } catch {
    failed = true;
  } finally {
    busy = false;
    reply();
  }
}

self.onmessage = ({ data }: MessageEvent<SearchRequest>) => {
  if (data.type === 'query') {
    query = data.query;
    limit = data.limit;
    if (!busy && !dirty.size) reply();
    return;
  }
  if (data.type === 'start') diaryLocked = data.diaryLocked;
  else revision = data.revision;
  const collections = data.type === 'start' || data.collections.includes('*')
    ? Object.keys(loaders) : data.collections;
  for (const collection of collections) {
    const key = collection === 'table_rows' || collection === 'hobbies' ? 'tables' : collection;
    if (Object.hasOwn(loaders, key)) dirty.add(key);
  }
  if (busy || timer !== undefined) return;
  if (dirty.size) timer = setTimeout(refresh, data.type === 'start' ? 0 : 80);
  else reply();
};
