import { createRepository } from '../db/repository';
import type { ConfirmOptions, EntityBase } from '../types';

/**
 * Chave central para habilitar o envio de itens excluídos para a Lixeira (soft-delete).
 * Quando a tela de Lixeira for implementada em etapa futura, basta ativar esta flag
 * para que TODAS as exclusões do app passem a enviar itens à Lixeira sem refatorar telas.
 */
export const TRASH_ENABLED = false;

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
}

/**
 * Serviço central de exclusão do Rottontina.
 * Regra arquitetural: toda remoção de item do usuário deve passar por esta função.
 */
export async function deleteItem<T extends EntityBase = EntityBase>(
  params: DeleteItemParams<T>
): Promise<DeleteItemResult> {
  const shouldMoveToTrash = params.useTrash ?? TRASH_ENABLED;

  const confirmed = await params.confirm({
    title: `Excluir "${params.label}"?`,
    description:
      params.description ||
      (shouldMoveToTrash
        ? 'O item será movido para a Lixeira e poderá ser restaurado depois.'
        : 'Esta ação removerá o item localmente. Deseja continuar?'),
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
    return { deleted: true, movedToTrash: true };
  }

  const existing = await repo.getById(params.id);
  const removed = await repo.hardDelete(params.id);
  if (removed) {
    params.onDeleted?.(existing ?? undefined);
  }
  return { deleted: removed, movedToTrash: false };
}
