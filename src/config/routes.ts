import type { RouteDefinition, RouteKey } from '../types';

/** Mapa central de todas as rotas/seções do Rottontina */
export const ROUTES: Record<RouteKey, RouteDefinition> = {
  home: {
    key: 'home',
    title: 'Página Inicial',
    subtitle: 'Central de acesso às seções do seu dia a dia, vida, finanças e hobbies.',
    group: 'geral',
    plannedStage: 'Etapa 1',
  },
  weekly: {
    key: 'weekly',
    title: 'Planejamento semanal',
    subtitle: 'Quadro dos 7 dias da semana com navegação, tarefas recorrentes, histórico e aba Rotina.',
    group: 'dia-a-dia',
    plannedStage: 'Etapa 3',
  },
  habits: {
    key: 'habits',
    title: 'Hábitos',
    subtitle: 'Rotina diária colorida por categoria e rastreador de hábitos com mapa de calor.',
    group: 'dia-a-dia',
    plannedStage: 'Etapa 4',
  },
  diary: {
    key: 'diary',
    title: 'Diário',
    subtitle: 'Uma página por dia com humor, energia, perguntas guiadas e imagens/GIFs locais.',
    group: 'dia-a-dia',
    plannedStage: 'Etapa 5',
  },
  goals: {
    key: 'goals',
    title: 'Objetivos para o ano',
    subtitle: 'Metas anuais organizadas por áreas personalizáveis da sua vida.',
    group: 'vida',
    plannedStage: 'Etapa 6',
  },
  reflection: {
    key: 'reflection',
    title: 'Reflexão mensal',
    subtitle: 'Revisão de cada mês com perguntas editáveis e gráfico automático de humor e energia.',
    group: 'vida',
    plannedStage: 'Etapa 6',
  },
  bucket: {
    key: 'bucket',
    title: 'Antes de morrer',
    subtitle: 'Lista de experiências e sonhos com galeria/linha do tempo de memórias realizadas.',
    group: 'vida',
    plannedStage: 'Etapa 6',
  },
  capsules: {
    key: 'capsules',
    title: 'Cápsula do tempo',
    subtitle: 'Cartas e notas para o futuro lacradas até a data de desbloqueio escolhida.',
    group: 'vida',
    plannedStage: 'Etapa 6',
  },
  retrospective: { key: 'retrospective', title: 'Retrospectiva do Ano', subtitle: 'Seu ano em hábitos, memórias e finanças.', group: 'vida', plannedStage: 'Etapa 15' },
  'life-summary': {
    key: 'life-summary',
    title: 'VIDA EM RESUMO',
    subtitle: 'Visão geral da vida com painel de objetivos, humor/energia, hábitos e blocos livres.',
    group: 'vida',
    plannedStage: 'Etapa 6',
  },
  shopping: {
    key: 'shopping',
    title: 'Lista de compras',
    subtitle: 'Itens com checkbox, quantidade e categoria opcionais e limpeza rápida de comprados.',
    group: 'financas',
    plannedStage: 'Etapa 8',
  },
  calculator: {
    key: 'calculator',
    title: 'Calculadora mensal',
    subtitle: 'Renda, Despesa e Cofrinho por mês, Meta do Cofrinho e gráfico de evolução (6–12 meses).',
    group: 'financas',
    plannedStage: 'Etapa 8',
  },
  gestor: {
    key: 'gestor',
    title: 'Gestor',
    subtitle: 'Abertura rápida do Chaos Control (PC, Android ou WebView) e importação somente leitura do backup JSON.',
    group: 'financas',
    plannedStage: 'Etapa 9',
  },
  hobbies: {
    key: 'hobbies',
    title: 'Hobbies',
    subtitle: 'Páginas próprias com templates prontos, capa e tabelas em Tabela, Galeria e Kanban.',
    group: 'geral',
    plannedStage: 'Etapa 7',
  },
  trash: {
    key: 'trash',
    title: 'Lixeira',
    subtitle: 'Restaure ou apague definitivamente itens excluídos nos últimos 7 a 30 dias.',
    group: 'sistema',
    plannedStage: 'Etapa 10',
  },
  settings: {
    key: 'settings',
    title: 'Configurações',
    subtitle: 'Tema, bloqueio por PIN/biometria, notificações, backup .zip, exportações e Lixeira.',
    group: 'sistema',
    plannedStage: 'Etapa 10',
  },
};

export const ROUTE_LIST: RouteDefinition[] = Object.values(ROUTES);
