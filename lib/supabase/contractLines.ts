// The lines of a contract (BACKLOG 3.79 part 2, table public.contract_lines, migration 20270101210000): what each pays for,
// its amount, the budget line it draws on and, when it differs, an account number of its own. Row security is Money's:
// budget.read to read, budget.write to change.
import { supabase } from './client';
import type { Tables } from './database.types';
import { isChartAccount } from '@/lib/industry/accounts';

export type ContractLine = Tables<'contract_lines'>;

const COLUMNS = 'id, project_id, document_id, description, amount, budget_item_id, account_number, position, created_by, created_at, updated_at';

/** A project's contract lines, each contract's in its own order. */
export async function listContractLines(projectId: string): Promise<ContractLine[]> {
  const { data, error } = await supabase.from('contract_lines').select(COLUMNS)
    .eq('project_id', projectId).order('document_id').order('position').order('created_at');
  if (error) throw new Error(error.message || 'Could not read the contract lines');
  return data ?? [];
}

export interface ContractLineInput { description: string; amount: number; budgetItemId?: string | null; accountNumber?: number | null }

/** The fields a write sends, checked here first so a refusal names what is wrong. */
export function contractLineRow(p: ContractLineInput): Pick<ContractLine, 'description' | 'amount' | 'budget_item_id' | 'account_number'> {
  const description = p.description.trim().slice(0, 200);
  if (!description) throw new Error('Say what the line pays for');
  if (!Number.isFinite(p.amount) || p.amount < 0) throw new Error('The amount is a number of zero or more');
  const account = p.accountNumber ?? null;
  if (account !== null && !isChartAccount(account)) throw new Error(`Account ${account} is not on the chart`);
  return { description, amount: Math.round(p.amount * 100) / 100, budget_item_id: p.budgetItemId ?? null, account_number: account };
}

export async function addContractLine(projectId: string, documentId: string, position: number, p: ContractLineInput): Promise<ContractLine> {
  const { data, error } = await supabase.from('contract_lines')
    .insert({ project_id: projectId, document_id: documentId, position, ...contractLineRow(p) }).select(COLUMNS).single();
  if (error) throw new Error(error.message || 'Could not add the line');
  return data;
}

export async function updateContractLine(id: string, p: ContractLineInput): Promise<ContractLine> {
  const { data, error } = await supabase.from('contract_lines').update(contractLineRow(p)).eq('id', id).select(COLUMNS).single();
  if (error) throw new Error(error.message || 'Could not save the line');
  return data;
}

export async function removeContractLine(id: string): Promise<void> {
  // A delete that row security filters out returns no error and no rows: say so, instead of looking like it worked.
  const { data, error } = await supabase.from('contract_lines').delete().eq('id', id).select('id');
  if (error) throw new Error(error.message || 'Could not remove the line');
  if (!data?.length) throw new Error('You cannot change the budget of this project');
}
