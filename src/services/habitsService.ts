import { notifyCollections } from '../db/changes';
import { getDatabase } from '../db/database';
import { createEntityId } from '../config/appInfo';
import { createRepository, getSettingValue, setSettingValue } from '../db/repository';
import type {
  DayOfWeekKey,
  HabitEntity,
  RoutineCategoryEntity,
  RoutineCell,
  RoutineRow,
  RoutineTableEntity,
} from '../types';

export const ROUTINE_CATEGORIES_COLLECTION = 'routine_categories';
export const ROUTINE_TABLES_COLLECTION = 'routine_tables';
export const HABITS_COLLECTION = 'habits';

const ACTIVE_ROUTINE_KV_KEY = 'routine_active_table_id';
const HABITS_SEEDED_KV_KEY = 'habits_seeded_v1';

export const routineCategoriesRepo = createRepository<RoutineCategoryEntity>(
  ROUTINE_CATEGORIES_COLLECTION
);
export const routineTablesRepo = createRepository<RoutineTableEntity>(ROUTINE_TABLES_COLLECTION);
export const habitsRepo = createRepository<HabitEntity>(HABITS_COLLECTION);

export function createEmptyRoutineRow(timeLabel: string): RoutineRow {
  const empty = (): RoutineCell => ({ text: '', categoryId: null });
  return {
    id: createEntityId('rrow'),
    timeLabel,
    cells: {
      seg: empty(),
      ter: empty(),
      qua: empty(),
      qui: empty(),
      sex: empty(),
      sab: empty(),
      dom: empty(),
    },
  };
}

/** Constrói a tabela padrão fiel à referência visual enviada (cores Notion dark suaves) */
function buildReferenceRoutineRows(): RoutineRow[] {
  const make = (
    time: string,
    weekdays: [string, string] | null,
    weekend: [string, string] | null,
    overrides?: Partial<Record<DayOfWeekKey, [string, string]>>
  ): RoutineRow => {
    const row = createEmptyRoutineRow(time);
    const wdKeys: DayOfWeekKey[] = ['seg', 'ter', 'qua', 'qui', 'sex'];
    const weKeys: DayOfWeekKey[] = ['sab', 'dom'];

    if (weekdays) {
      for (const d of wdKeys) {
        row.cells[d] = { text: weekdays[0], categoryId: weekdays[1] };
      }
    }
    if (weekend) {
      for (const d of weKeys) {
        row.cells[d] = { text: weekend[0], categoryId: weekend[1] };
      }
    }
    if (overrides) {
      for (const [k, val] of Object.entries(overrides)) {
        if (val) row.cells[k as DayOfWeekKey] = { text: val[0], categoryId: val[1] };
      }
    }
    return row;
  };

  return [
    make('6:00', ['Acordar+Café', 'cat_refeicoes'], ['', 'cat_fim_semana']),
    make('7:00', ['Deslocamento', 'cat_deslocamento'], ['', 'cat_fim_semana']),
    make('8:00', ['Escola', 'cat_escola'], ['', 'cat_fim_semana']),
    make('9:00', ['Escola', 'cat_escola'], ['Acordar+Café', 'cat_fim_semana']),
    make('10:00', ['Escola', 'cat_escola'], ['Leitura', 'cat_fim_semana']),
    make('11:00', ['Escola', 'cat_escola'], ['Leitura', 'cat_fim_semana']),
    make('12:00', ['Escola', 'cat_escola'], ['Arrumar a casa', 'cat_fim_semana'], {
      dom: ['', 'cat_fim_semana'],
    }),
    make('13:00', ['Deslocamento', 'cat_deslocamento'], ['', 'cat_fim_semana']),
    make('14:00', ['Louça+Almoço', 'cat_refeicoes'], ['', 'cat_fim_semana']),
    make('15:00', ['Estudo', 'cat_estudo'], ['', 'cat_fim_semana']),
    make('16:00', ['Exercício', 'cat_exercicio'], ['Exercício', 'cat_fim_semana'], {
      qua: ['Obrigações', 'cat_exercicio'],
      sex: ['Obrigações', 'cat_exercicio'],
    }),
    make('17:00', ['Deslocamento', 'cat_deslocamento'], ['', 'cat_fim_semana'], {
      ter: ['Exercício', 'cat_deslocamento'],
      qua: ['', 'cat_deslocamento'],
      qui: ['Exercício', 'cat_deslocamento'],
    }),
    make('18:00', ['Deslocamento', 'cat_deslocamento'], ['', 'cat_fim_semana'], {
      ter: ['', 'cat_deslocamento'],
      qua: ['', 'cat_deslocamento'],
      qui: ['', 'cat_deslocamento'],
    }),
    make('19:00', ['', 'cat_exercicio'], ['', 'cat_fim_semana'], {
      seg: ['Karatê', 'cat_exercicio'],
      qui: ['Kung Fu', 'cat_exercicio'],
      sex: ['Karatê', 'cat_exercicio'],
    }),
  ];
}

/** Inicializa categorias e tabelas padrão na primeira abertura e carrega do IndexedDB */
let loadingRoutine:ReturnType<typeof readRoutine>|undefined;
export function loadRoutineState(){
  return loadingRoutine??=readRoutine().finally(()=>{loadingRoutine=undefined;});
}

async function readRoutine(): Promise<{
  categories: RoutineCategoryEntity[];
  tables: RoutineTableEntity[];
  activeTableId: string;
}> {
  let categories = await routineCategoriesRepo.list();
  let tables = await routineTablesRepo.list();
  const now = new Date().toISOString();

  if (categories.length === 0) {
    // Paleta dark fiel à imagem de referência
    const defaultCategories: RoutineCategoryEntity[] = [
      { id: 'cat_refeicoes', name: 'Refeições / Tarefas', color: '#3b352d', createdAt: now, updatedAt: now },
      { id: 'cat_deslocamento', name: 'Deslocamento', color: '#4f2c25', createdAt: now, updatedAt: now },
      { id: 'cat_escola', name: 'Escola', color: '#4c2b3c', createdAt: now, updatedAt: now },
      { id: 'cat_estudo', name: 'Estudo', color: '#243c54', createdAt: now, updatedAt: now },
      { id: 'cat_exercicio', name: 'Exercício / Obrigações', color: '#38304d', createdAt: now, updatedAt: now },
      { id: 'cat_fim_semana', name: 'Fim de semana / Lazer', color: '#25392d', createdAt: now, updatedAt: now },
    ];
    for (const c of defaultCategories) {
      await routineCategoriesRepo.save(c);
    }
    categories = defaultCategories;
  }

  if (tables.length === 0) {
    const escolar: RoutineTableEntity = {
      id: 'rotina_escolar',
      name: 'Rotina escolar',
      rows: buildReferenceRoutineRows(),
      createdAt: now,
      updatedAt: now,
    };
    const ferias: RoutineTableEntity = {
      id: 'rotina_ferias',
      name: 'Rotina de férias',
      rows: [
        createEmptyRoutineRow('8:00'),
        createEmptyRoutineRow('9:00'),
        createEmptyRoutineRow('10:00'),
        createEmptyRoutineRow('12:00'),
        createEmptyRoutineRow('14:00'),
        createEmptyRoutineRow('16:00'),
        createEmptyRoutineRow('18:00'),
        createEmptyRoutineRow('20:00'),
      ],
      createdAt: now,
      updatedAt: now,
    };
    await routineTablesRepo.save(escolar);
    await routineTablesRepo.save(ferias);
    await setSettingValue(ACTIVE_ROUTINE_KV_KEY, escolar.id);
    tables = [escolar, ferias];
  }

  categories.sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  tables.sort((a, b) => a.createdAt.localeCompare(b.createdAt));

  const storedActiveId = await getSettingValue<string>(ACTIVE_ROUTINE_KV_KEY, tables[0].id);
  const activeTableId = tables.some((t) => t.id === storedActiveId) ? storedActiveId : tables[0].id;

  return { categories, tables, activeTableId };
}

export async function setActiveRoutineTableId(id: string): Promise<void> {
  await setSettingValue(ACTIVE_ROUTINE_KV_KEY, id);
  notifyCollections(ROUTINE_TABLES_COLLECTION);
}

export async function saveRoutineTable(table: RoutineTableEntity): Promise<RoutineTableEntity> {
  return routineTablesRepo.save(table);
}

export async function saveRoutineCategory(
  category: RoutineCategoryEntity
): Promise<RoutineCategoryEntity> {
  return routineCategoriesRepo.save(category);
}

/** Carrega hábitos do Rastreador (com 3 hábitos iniciais de exemplo na 1ª execução) */
let loadingHabits:Promise<HabitEntity[]>|undefined;
export function loadHabits(){
  return loadingHabits??=readHabits().finally(()=>{loadingHabits=undefined;});
}

async function readHabits(): Promise<HabitEntity[]> {
  const seeded = await getSettingValue<boolean>(HABITS_SEEDED_KV_KEY, false);
  let habits = await habitsRepo.list();

  if (!seeded && habits.length === 0) {
    const now = new Date().toISOString();
    const defaults: HabitEntity[] = [
      {
        id: createEntityId('hab'),
        name: 'Beber 2L de água',
        color: '#3b82f6',
        completedDates: [],
        createdAt: now,
        updatedAt: now,
      },
      {
        id: createEntityId('hab'),
        name: 'Ler 20 minutos',
        color: '#a855f7',
        completedDates: [],
        createdAt: now,
        updatedAt: now,
      },
      {
        id: createEntityId('hab'),
        name: 'Treinar / Exercício',
        color: '#10b981',
        completedDates: [],
        createdAt: now,
        updatedAt: now,
      },
    ];
    for (const h of defaults) {
      await habitsRepo.save(h);
    }
    await setSettingValue(HABITS_SEEDED_KV_KEY, true);
    habits = defaults;
  }

  return habits.sort((a, b) => a.createdAt.localeCompare(b.createdAt));
}

/** Reaplicar uma ação já confirmada mantém a data uma única vez. */
export async function setHabitCompletion(id:string,date:string,done:boolean){
  const db=await getDatabase();
  const tx=db.transaction('entities','readwrite');
  const row=await tx.store.get(HABITS_COLLECTION+':'+id);
  if(!row)return;
  const habit=row.data as HabitEntity;
  if(habit.completedDates.includes(date)===done)return;
  const completedDates=done?[...habit.completedDates,date].sort():habit.completedDates.filter(d=>d!==date);
  const updatedAt=new Date().toISOString();
  const data={...habit,completedDates,updatedAt};
  await tx.store.put({...row,data,updatedAt});
  await tx.done;
  notifyCollections(HABITS_COLLECTION);
  window.dispatchEvent(new CustomEvent('rottontina-habit',{detail:data}));
}

export async function saveHabit(habit: HabitEntity): Promise<HabitEntity> {
  return habitsRepo.save(habit);
}
