// Definições de tipos TypeScript para toda a arquitetura de dados do Rottontina

export type DayOfWeekKey = 'seg' | 'ter' | 'qua' | 'qui' | 'sex' | 'sab' | 'dom';

export type NavRoute =
  | { section: 'home' }
  | { section: 'hobby'; hobbyId: string }
  | { section: 'weekly'; tab?: 'planejamento' | 'rotina' }
  | { section: 'habits' }
  | { section: 'diary'; date?: string }
  | { section: 'goals' }
  | { section: 'reflection'; monthKey?: string }
  | { section: 'bucket' }
  | { section: 'life-summary' }
  | { section: 'shopping' }
  | { section: 'calculator' }
  | { section: 'settings' };

// ---------- Aparência e Configurações ----------

export type FontFamilyOption = 'sans' | 'serif' | 'mono' | 'rounded';

export interface ThemeSettings {
  bgColor: string;
  textColor: string;
  accentColor: string;
  fontFamily: FontFamilyOption;
  fontSize: number;
  backgroundImageId: string | null;
  backgroundOpacity: number;
}

export interface ChaosControlSettings {
  /** Caminho do executável no PC, URL web/PWA ou package name Android (ex: br.com.chaoscontrol.financeiro) */
  target: string;
  /** Quando for URL, tenta abrir em visualização interna (modal/janela) antes do navegador externo */
  preferInternalView: boolean;
}

// ---------- Tabelas Personalizáveis (O que vem por aí & Hobbies) ----------

export type ColumnFieldType = 'text' | 'number' | 'date' | 'select' | 'tags' | 'checkbox' | 'link';

export interface TagOption {
  id: string;
  label: string;
  color: string;
}

export interface CustomColumn {
  id: string;
  name: string;
  type: ColumnFieldType;
  /** Colunas padrão (ex.: Name, Date, Tags) não podem ser excluídas em "O que vem por aí" */
  locked?: boolean;
  options?: TagOption[];
}

export type CellValue = string | number | boolean | string[] | null;

export interface DynamicRow {
  id: string;
  values: Record<string, CellValue>;
}

export interface CustomTable {
  id: string;
  name: string;
  columns: CustomColumn[];
  rows: DynamicRow[];
}

// ---------- Blocos de Conteúdo Rico (Diário, Vida em Resumo, Hobbies) ----------

export type ContentBlockType =
  | 'paragraph'
  | 'heading1'
  | 'heading2'
  | 'heading3'
  | 'bullet'
  | 'todo'
  | 'quote'
  | 'divider'
  | 'image';

export interface ContentBlock {
  id: string;
  type: ContentBlockType;
  html: string;
  checked?: boolean;
  mediaId?: string;
  caption?: string;
  widthPercent?: number;
}

// ---------- Hobbies ----------

export interface HobbyPage {
  id: string;
  name: string;
  icon: string;
  coverImageId: string | null;
  blocks: ContentBlock[];
  tables: CustomTable[];
  createdAt: string;
  updatedAt: string;
}

// ---------- Dia a Dia ----------

export interface WeeklyTask {
  id: string;
  text: string;
  done: boolean;
}

export interface WeeklyPlan {
  days: Record<DayOfWeekKey, WeeklyTask[]>;
}

export interface RoutineCategory {
  id: string;
  name: string;
  color: string;
}

export interface RoutineCell {
  text: string;
  categoryId: string | null;
}

export interface RoutineRow {
  id: string;
  timeLabel: string;
  cells: Record<DayOfWeekKey, RoutineCell>;
}

export interface RoutineTable {
  id: string;
  name: string;
  rows: RoutineRow[];
}

export interface RoutineData {
  categories: RoutineCategory[];
  tables: RoutineTable[];
  activeTableId: string;
}

export interface DiaryEntry {
  id: string; // Formato YYYY-MM-DD
  date: string; // Formato YYYY-MM-DD
  title: string;
  coverImageId: string | null;
  blocks: ContentBlock[];
  updatedAt: string;
}

// ---------- Vida ----------

export interface GoalItem {
  id: string;
  text: string;
  done: boolean;
}

export interface GoalField {
  id: string;
  name: string;
  color: string;
  items: GoalItem[];
}

export interface ReflectionQuestion {
  id: string;
  prompt: string;
  answer: string;
}

export interface MonthlyReflection {
  id: string; // Formato YYYY-MM
  monthKey: string; // Formato YYYY-MM
  questions: ReflectionQuestion[];
  updatedAt: string;
}

export interface BucketListItem {
  id: string;
  text: string;
  done: boolean;
  completedDate: string | null;
  note: string;
}

export interface LifeSummaryData {
  title: string;
  subtitle: string;
  coverImageId: string | null;
  blocks: ContentBlock[];
}

// ---------- Finanças ----------

export interface ShoppingItem {
  id: string;
  name: string;
  quantity: string;
  category: string;
  done: boolean;
}

export type FinanceEntryType = 'renda' | 'despesa' | 'cofrinho';

export interface MonthlyFinanceEntry {
  id: string;
  monthKey: string; // Formato YYYY-MM
  type: FinanceEntryType;
  description: string;
  amount: number;
  createdAt: string;
}

// ---------- Estado Raiz Persistido ----------

export interface AppData {
  schemaVersion: number;
  theme: ThemeSettings;
  chaosControl: ChaosControlSettings;
  upcoming: CustomTable;
  hobbies: HobbyPage[];
  weeklyPlan: WeeklyPlan;
  routine: RoutineData;
  diary: Record<string, DiaryEntry>;
  goalsYear: number;
  goalFields: GoalField[];
  defaultReflectionPrompts: string[];
  reflections: Record<string, MonthlyReflection>;
  bucketList: BucketListItem[];
  lifeSummary: LifeSummaryData;
  shoppingList: ShoppingItem[];
  financeEntries: MonthlyFinanceEntry[];
}

// ---------- Exportação / Importação ----------

export interface SerializedMediaAsset {
  id: string;
  name: string;
  mimeType: string;
  dataUrl: string;
  createdAt: string;
}

export interface RottontinaBackupFile {
  app: 'Rottontina';
  schemaVersion: number;
  exportedAt: string;
  data: AppData;
  media: SerializedMediaAsset[];
}

// Declaração da ponte Electron exposta pelo preload.cjs
declare global {
  interface Window {
    rottontinaDesktop?: {
      isElectron: boolean;
      platform: string;
      launchChaosControl: (
        target: string,
        preferInternalWindow?: boolean
      ) => Promise<{ ok: boolean; method?: string; reason?: string; message: string }>;
      pickChaosControlFile: () => Promise<string | null>;
    };
  }
}
