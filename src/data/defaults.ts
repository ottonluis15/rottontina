import type {
  AppData,
  DayOfWeekKey,
  RoutineCell,
  RoutineRow,
  ThemeSettings,
} from '../types';

export const SCHEMA_VERSION = 1;

export const DAYS_OF_WEEK: { key: DayOfWeekKey; label: string; short: string }[] = [
  { key: 'seg', label: 'Segunda', short: 'Seg' },
  { key: 'ter', label: 'Terça', short: 'Ter' },
  { key: 'qua', label: 'Quarta', short: 'Qua' },
  { key: 'qui', label: 'Quinta', short: 'Qui' },
  { key: 'sex', label: 'Sexta', short: 'Sex' },
  { key: 'sab', label: 'Sábado', short: 'Sáb' },
  { key: 'dom', label: 'Domingo', short: 'Dom' },
];

export const DEFAULT_THEME: ThemeSettings = {
  bgColor: '#191919',
  textColor: '#f0efed',
  accentColor: '#7c6af7',
  fontFamily: 'sans',
  fontSize: 15,
  backgroundImageId: null,
  backgroundOpacity: 0.16,
};

export const DEFAULT_REFLECTION_PROMPTS: string[] = [
  'O que foi bom neste mês?',
  'O que eu aprendi?',
  'O que posso melhorar?',
  'Metas para o próximo mês',
];

export function createId(prefix = 'id'): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}_${crypto.randomUUID().slice(0, 10)}`;
  }
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

export function getTodayIso(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getCurrentMonthKey(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  return `${y}-${m}`;
}

export function createEmptyRoutineRow(timeLabel: string): RoutineRow {
  const emptyCell = (): RoutineCell => ({ text: '', categoryId: null });
  return {
    id: createId('row'),
    timeLabel,
    cells: {
      seg: emptyCell(),
      ter: emptyCell(),
      qua: emptyCell(),
      qui: emptyCell(),
      sex: emptyCell(),
      sab: emptyCell(),
      dom: emptyCell(),
    },
  };
}

function buildInitialRoutineRows(): RoutineRow[] {
  const schedule: Array<{
    time: string;
    weekdays?: [string, string];
    weekend?: [string, string];
    custom?: Partial<Record<DayOfWeekKey, [string, string]>>;
  }> = [
    { time: '06:30', weekdays: ['Acordar e café', 'cat_refeicao'], weekend: ['Descanso', 'cat_descanso'] },
    { time: '07:00', weekdays: ['Deslocamento', 'cat_deslocamento'], weekend: ['Descanso', 'cat_descanso'] },
    { time: '08:00', weekdays: ['Escola / Trabalho', 'cat_escola'], weekend: ['Café da manhã', 'cat_refeicao'] },
    { time: '09:00', weekdays: ['Escola / Trabalho', 'cat_escola'], weekend: ['Lazer / Hobby', 'cat_lazer'] },
    { time: '10:00', weekdays: ['Escola / Trabalho', 'cat_escola'], weekend: ['Lazer / Hobby', 'cat_lazer'] },
    { time: '11:00', weekdays: ['Escola / Trabalho', 'cat_escola'], weekend: ['Organização', 'cat_refeicao'] },
    { time: '12:00', weekdays: ['Almoço', 'cat_refeicao'], weekend: ['Almoço', 'cat_refeicao'] },
    { time: '13:00', weekdays: ['Deslocamento', 'cat_deslocamento'], weekend: ['Descanso', 'cat_descanso'] },
    { time: '14:00', weekdays: ['Estudo focado', 'cat_estudo'], weekend: ['Lazer', 'cat_lazer'] },
    { time: '15:00', weekdays: ['Estudo focado', 'cat_estudo'], weekend: ['Lazer', 'cat_lazer'] },
    { time: '16:00', weekdays: ['Lanche / Pausa', 'cat_refeicao'], weekend: ['Passeio / Amigos', 'cat_lazer'] },
    { time: '17:00', weekdays: ['Exercício físico', 'cat_exercicio'], weekend: ['Exercício leve', 'cat_exercicio'] },
    { time: '18:00', weekdays: ['Banho e tarefas', 'cat_refeicao'], weekend: ['Banho e descanso', 'cat_descanso'] },
    { time: '19:00', weekdays: ['Jantar', 'cat_refeicao'], weekend: ['Jantar', 'cat_refeicao'] },
    { time: '20:00', weekdays: ['Lazer / Jogos / Leitura', 'cat_lazer'], weekend: ['Filme / Série', 'cat_lazer'] },
    { time: '21:00', weekdays: ['Lazer / Diário', 'cat_lazer'], weekend: ['Lazer', 'cat_lazer'] },
    { time: '22:00', weekdays: ['Preparar para dormir', 'cat_descanso'], weekend: ['Descanso', 'cat_descanso'] },
  ];

  return schedule.map((slot) => {
    const row = createEmptyRoutineRow(slot.time);
    const weekdayKeys: DayOfWeekKey[] = ['seg', 'ter', 'qua', 'qui', 'sex'];
    const weekendKeys: DayOfWeekKey[] = ['sab', 'dom'];

    if (slot.weekdays) {
      for (const d of weekdayKeys) {
        row.cells[d] = { text: slot.weekdays[0], categoryId: slot.weekdays[1] };
      }
    }
    if (slot.weekend) {
      for (const d of weekendKeys) {
        row.cells[d] = { text: slot.weekend[0], categoryId: slot.weekend[1] };
      }
    }
    if (slot.custom) {
      for (const [k, val] of Object.entries(slot.custom)) {
        if (val) {
          row.cells[k as DayOfWeekKey] = { text: val[0], categoryId: val[1] };
        }
      }
    }
    return row;
  });
}

export function createInitialAppData(): AppData {
  const today = getTodayIso();
  const currentYear = new Date().getFullYear();

  return {
    schemaVersion: SCHEMA_VERSION,
    theme: { ...DEFAULT_THEME },
    chaosControl: {
      // Package name oficial descoberto no capacitor.config.json do Chaos Control
      target: 'br.com.chaoscontrol.financeiro',
      preferInternalView: false,
    },
    upcoming: {
      id: 'upcoming_main',
      name: 'O que vem por aí',
      columns: [
        { id: 'name', name: 'Name', type: 'text', locked: true },
        { id: 'date', name: 'Date', type: 'date', locked: true },
        {
          id: 'tags',
          name: 'Tags',
          type: 'tags',
          locked: true,
          options: [
            { id: 'tag_pessoal', label: 'Pessoal', color: '#7c6af7' },
            { id: 'tag_estudo', label: 'Estudo', color: '#3b82f6' },
            { id: 'tag_saude', label: 'Saúde', color: '#10b981' },
            { id: 'tag_financas', label: 'Finanças', color: '#f59e0b' },
            { id: 'tag_urgente', label: 'Importante', color: '#ef4444' },
            { id: 'tag_lazer', label: 'Lazer', color: '#ec4899' },
          ],
        },
      ],
      rows: [
        {
          id: createId('up'),
          values: {
            name: 'Revisar planejamento da semana',
            date: today,
            tags: ['tag_pessoal'],
          },
        },
      ],
    },
    hobbies: [
      {
        id: 'hobby_leitura',
        name: 'Leitura',
        icon: '📚',
        coverImageId: null,
        blocks: [
          {
            id: createId('blk'),
            type: 'paragraph',
            html: 'Espaço para registrar livros, anotações, capas e metas de leitura.',
          },
        ],
        tables: [
          {
            id: createId('tbl'),
            name: 'Lista de Livros',
            columns: [
              { id: 'col_titulo', name: 'Título', type: 'text' },
              { id: 'col_autor', name: 'Autor', type: 'text' },
              {
                id: 'col_status',
                name: 'Status',
                type: 'select',
                options: [
                  { id: 'st_quero', label: 'Quero ler', color: '#64748b' },
                  { id: 'st_lendo', label: 'Lendo', color: '#3b82f6' },
                  { id: 'st_concluido', label: 'Concluído', color: '#10b981' },
                ],
              },
              { id: 'col_nota', name: 'Nota (0-10)', type: 'number' },
            ],
            rows: [
              {
                id: createId('r'),
                values: {
                  col_titulo: 'Hábitos Atômicos',
                  col_autor: 'James Clear',
                  col_status: 'st_lendo',
                  col_nota: 9,
                },
              },
            ],
          },
        ],
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      },
    ],
    weeklyPlan: {
      days: {
        seg: [{ id: createId('wt'), text: 'Definir prioridades da semana', done: false }],
        ter: [],
        qua: [],
        qui: [],
        sex: [],
        sab: [],
        dom: [{ id: createId('wt'), text: 'Preparar rotina da próxima semana', done: false }],
      },
    },
    routine: {
      categories: [
        { id: 'cat_deslocamento', name: 'Deslocamento', color: '#475569' },
        { id: 'cat_escola', name: 'Escola', color: '#6366f1' },
        { id: 'cat_estudo', name: 'Estudo', color: '#2563eb' },
        { id: 'cat_exercicio', name: 'Exercício', color: '#059669' },
        { id: 'cat_refeicao', name: 'Refeições / Tarefas', color: '#d97706' },
        { id: 'cat_lazer', name: 'Lazer', color: '#db2777' },
        { id: 'cat_descanso', name: 'Descanso', color: '#334155' },
      ],
      tables: [
        {
          id: 'rotina_padrao',
          name: 'Rotina padrão',
          rows: buildInitialRoutineRows(),
        },
        {
          id: 'rotina_ferias',
          name: 'Rotina de férias',
          rows: [
            createEmptyRoutineRow('08:00'),
            createEmptyRoutineRow('09:00'),
            createEmptyRoutineRow('10:00'),
            createEmptyRoutineRow('12:00'),
            createEmptyRoutineRow('14:00'),
            createEmptyRoutineRow('16:00'),
            createEmptyRoutineRow('18:00'),
            createEmptyRoutineRow('20:00'),
            createEmptyRoutineRow('22:00'),
          ],
        },
      ],
      activeTableId: 'rotina_padrao',
    },
    diary: {},
    goalsYear: currentYear,
    goalFields: [
      {
        id: 'gf_hobbies',
        name: 'Hobbies',
        color: '#ec4899',
        items: [{ id: createId('g'), text: 'Dedicar tempo semanal aos meus projetos pessoais', done: false }],
      },
      {
        id: 'gf_viagens',
        name: 'Viagens',
        color: '#06b6d4',
        items: [{ id: createId('g'), text: 'Planejar uma viagem especial este ano', done: false }],
      },
      {
        id: 'gf_relacionamento',
        name: 'Relacionamento',
        color: '#f43f5e',
        items: [{ id: createId('g'), text: 'Passar mais tempo de qualidade com quem amo', done: false }],
      },
      {
        id: 'gf_saude',
        name: 'Saúde',
        color: '#10b981',
        items: [{ id: createId('g'), text: 'Manter constância nos exercícios físicos', done: false }],
      },
      {
        id: 'gf_financeiro',
        name: 'Financeiro',
        color: '#f59e0b',
        items: [{ id: createId('g'), text: 'Alimentar o cofrinho todos os meses', done: false }],
      },
    ],
    defaultReflectionPrompts: [...DEFAULT_REFLECTION_PROMPTS],
    reflections: {},
    bucketList: [
      {
        id: createId('bl'),
        text: 'Conhecer um lugar novo fora da minha rotina',
        done: false,
        completedDate: null,
        note: '',
      },
    ],
    lifeSummary: {
      title: 'VIDA EM RESUMO',
      subtitle: 'Visão geral dos seus objetivos, memórias e direção de vida.',
      coverImageId: null,
      blocks: [
        {
          id: createId('ls'),
          type: 'heading2',
          html: 'Meus princípios e foco atual',
        },
        {
          id: createId('ls'),
          type: 'paragraph',
          html: 'Use este espaço para registrar sua visão de longo prazo, colar imagens inspiradoras, GIFs favoritos e acompanhar sua evolução.',
        },
      ],
    },
    shoppingList: [],
    financeEntries: [],
  };
}
