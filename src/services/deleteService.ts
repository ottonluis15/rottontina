import { createRepository } from '../db/repository';
import { loadTrashConfig } from './trashService';
import type { ConfirmOptions, EntityBase, TrashRecord } from '../types';

/**
 * Lixeira local ativada na Etapa 10 (v1.10.0).
 * Toda exclusão de item do usuário passa por `deleteItem` e é enviada para a Lixeira
 * (retenção configurável de 7 a 30 dias), podendo ser restaurada antes da expiração.
 */
export const TRASH_ENABLED = true;

export interface DeleteItemParams<T extends EntityBase = EntityBase> {
  /** Nome da coleção no repositório genérico (ex.: 'weekly_tasks', 'hobbies') */
  collection: string;
  /** ID do item a excluir */
  id: string;
  /** Nome amigável do item mostrado na confirmação e salvo na Lixeira */
  label: string;
  /** Função de diálogo de confirmação fornecida pelo AppContext */
  confirm: (options: ConfirmOptions) => Promise<boolean>;
  /** Descrição personalizada opcional para o diálogo */
  description?: string;
  /** Permite sobrescrever o comportamento padrão de Lixeira caso necessário */
  useTrash?: boolean;
  /** Callback opcional para remover o item também do estado em memória */
  onDeleted?: (item?: T) => void;
}

export interface DeleteItemResult {
  deleted: boolean;
  movedToTrash: boolean;
  trashRecord?: TrashRecord;
}

/**
 * Serviço central de exclusão do Rottontina.
 * Regra arquitetural: toda remoção de item do usuário deve passar por esta função.
 */
export async function deleteItem<T extends EntityBase = EntityBase>(
  params: DeleteItemParams<T>
): Promise<DeleteItemResult> {
  const trashCfg = await loadTrashConfig().catch(() => ({
    enabled: TRASH_ENABLED,
    retentionDays: 30,
  }));
  const shouldMoveToTrash = params.useTrash ?? (TRASH_ENABLED && trashCfg.enabled);

  const confirmed = await params.confirm({
    title: `Excluir "${params.label}"?`,
    description:
      params.description ||
      (shouldMoveToTrash
        ? `O item será movido para a Lixeira por ${trashCfg.retentionDays} dias e poderá ser restaurado antes disso.`
        : 'Esta ação removerá o item permanentemente. Deseja continuar?'),
    confirmLabel: shouldMoveToTrash ? 'Mover para Lixeira' : 'Excluir',
    cancelLabel: 'Cancelar',
    danger: true,
  });

  if (!confirmed) {
    return { deleted: false, movedToTrash: false };
  }

  const repo = createRepository<T>(params.collection);

  if (shouldMoveToTrash) {
    const trashRecord = await repo.softDelete(params.id, params.label);
    if (!trashRecord) {
      return { deleted: false, movedToTrash: false };
    }
    params.onDeleted?.(trashRecord.data);
    return { deleted: true, movedToTrash: true, trashRecord };
  }

  const existing = await repo.getById(params.id);
  const removed = await repo.hardDelete(params.id);
  if (removed) {
    params.onDeleted?.(existing ?? undefined);
  }
  return { deleted: removed, movedToTrash: false };
}
