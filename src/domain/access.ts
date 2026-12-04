/**
 * Contrato comum de autorização por registro: canRead / canEdit / canShare /
 * canManage.
 *
 * IMPORTANTE: estas funções servem apenas para a interface decidir o que
 * MOSTRAR (botões, avisos "quem verá"). A autorização efetiva é sempre feita
 * no banco, pelas políticas RLS (ver supabase/migrations), que reaplicam as
 * mesmas regras com `auth.uid()` + membership ativa + concessões.
 *
 * Regras (docs 00 e 08):
 *  - privado por padrão; somente o proprietário acessa;
 *  - `group`: membros ATIVOS do grupo-contexto podem ler (não editar);
 *  - `selected`: somente usuários com concessão explícita;
 *  - editar implica ler; ler nunca implica editar;
 *  - compartilhar/gerenciar: somente o proprietário (guardiões de perfis
 *    gerenciados serão tratados na Etapa 8);
 *  - administrador de grupo ou da plataforma NÃO ganha acesso por ser admin.
 */
export type RecordVisibility = 'private' | 'group' | 'selected';
export type SharePermission = 'read' | 'edit';

export interface RecordGrant {
  userId: string;
  permission: SharePermission;
}

export interface RecordAccessDescriptor {
  ownerUserId: string;
  visibility: RecordVisibility;
  groupId: string | null;
  grants: readonly RecordGrant[];
}

export interface Actor {
  userId: string;
  /** Grupos em que o usuário possui membership ATIVA. */
  activeGroupIds: ReadonlySet<string>;
}

function isOwner(record: RecordAccessDescriptor, actor: Actor): boolean {
  return record.ownerUserId === actor.userId;
}

function grantFor(record: RecordAccessDescriptor, actor: Actor): SharePermission | null {
  if (record.visibility !== 'selected') return null;
  const grant = record.grants.find((g) => g.userId === actor.userId);
  return grant?.permission ?? null;
}

export function canRead(record: RecordAccessDescriptor, actor: Actor): boolean {
  if (isOwner(record, actor)) return true;
  if (record.visibility === 'group') {
    return record.groupId !== null && actor.activeGroupIds.has(record.groupId);
  }
  return grantFor(record, actor) !== null;
}

export function canEdit(record: RecordAccessDescriptor, actor: Actor): boolean {
  if (isOwner(record, actor)) return true;
  return grantFor(record, actor) === 'edit';
}

export function canShare(record: RecordAccessDescriptor, actor: Actor): boolean {
  return isOwner(record, actor);
}

export function canManage(record: RecordAccessDescriptor, actor: Actor): boolean {
  return isOwner(record, actor);
}
