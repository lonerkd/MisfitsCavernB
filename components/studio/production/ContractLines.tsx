'use client';

// What a contract pays for (BACKLOG 3.79 part 2): one row per line, with its amount, the budget line it draws on and, when it
// differs, an account of its own. The chart files a line by its own account first, else by its budget line's. Row security is
// Money's (budget.read to see, budget.write to change), so the editor asks for the same.
import React, { useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { useLoad } from '@/lib/hooks/useLoad';
import { useToast } from '@/components/ui/Toast';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { studio, money } from '@/lib/studio';
import { CHART_OF_ACCOUNTS } from '@/lib/industry/accounts';
import {
  addContractLine, listContractLines, removeContractLine, updateContractLine,
  type ContractLine, type ContractLineInput,
} from '@/lib/supabase/contractLines';
import s from '../studio.module.css';

const asInput = (l: ContractLine, over: Partial<ContractLineInput> = {}): ContractLineInput => ({
  description: l.description, amount: Number(l.amount), budgetItemId: l.budget_item_id, accountNumber: l.account_number, ...over,
});

/** The lines of one contract, for whoever may write the budget; read-only for whoever may only read it. */
export function ContractLines({ projectId, documentId, title, canWrite }: { projectId: string; documentId: string; title: string; canWrite: boolean }) {
  const { toast } = useToast();
  const lines = useLoad(`contract-lines:${projectId}`, () => listContractLines(projectId));
  const budget = useLoad(`contract-budget:${projectId}`, () => studio.listBudgetLines(projectId));
  const [busy, setBusy] = useState(false);
  const [description, setDescription] = useState('');
  const [amount, setAmount] = useState('');
  const [budgetItem, setBudgetItem] = useState('');
  const [account, setAccount] = useState('');

  const mine = (lines.data ?? []).filter((l) => l.document_id === documentId);
  const total = mine.reduce((n, l) => n + Number(l.amount), 0);
  const budgetName = (id: string | null) => {
    const b = budget.data?.find((x) => x.id === id);
    return b ? (b.description ? `${b.category}: ${b.description}` : b.category) : '';
  };

  const run = async (work: () => Promise<unknown>, done: string) => {
    setBusy(true);
    try {
      await work();
      lines.reload();
      if (done) toast(done, 'success');
      return true;
    } catch (e) {
      toast(e instanceof Error ? e.message : 'Couldn’t save the contract line', 'error');
      return false;
    } finally {
      setBusy(false);
    }
  };

  const add = async () => {
    const ok = await run(
      () => addContractLine(projectId, documentId, mine.length, {
        description, amount: Number(amount), budgetItemId: budgetItem || null, accountNumber: account ? Number(account) : null,
      }),
      'Line added',
    );
    if (ok) { setDescription(''); setAmount(''); setBudgetItem(''); setAccount(''); }
  };

  if (lines.error) {
    return (
      <p role="alert" className={s.hint} style={{ margin: 0 }}>
        Couldn’t load the lines of this contract. <Button type="button" variant="ghost" size="sm" onClick={() => lines.reload()}>Try again</Button>
      </p>
    );
  }
  if (lines.loading && !lines.data) return <p className={s.hint} style={{ margin: 0 }}>Loading the lines of this contract…</p>;

  return (
    <section aria-label={`What ${title} pays for`} className={s.stack} style={{ gap: 8 }}>
      <div className={s.hint}>
        What this contract pays for{mine.length ? ` · ${money(total)} in all` : ''}
      </div>
      {mine.length === 0 && <p className={s.hint} style={{ margin: 0 }}>{canWrite ? 'No lines yet. Add what the contract pays for, so the budget can count it.' : 'No lines yet.'}</p>}
      {mine.map((l) => (
        <div key={l.id} className={s.row} style={{ gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
          {canWrite ? (
            <>
              <Input size="sm" aria-label={`Description of ${l.description}`} defaultValue={l.description} key={`d:${l.updated_at}`} maxLength={200} style={{ flex: '2 1 160px' }}
                onBlur={(e) => { const v = e.target.value.trim(); if (v && v !== l.description) void run(() => updateContractLine(l.id, asInput(l, { description: v })), ''); }} />
              <Input size="sm" type="number" min={0} step="0.01" aria-label={`Amount of ${l.description}`} defaultValue={Number(l.amount)} key={`a:${l.updated_at}`} style={{ flex: '1 1 90px' }}
                onBlur={(e) => { const v = Number(e.target.value); if (Number.isFinite(v) && v !== Number(l.amount)) void run(() => updateContractLine(l.id, asInput(l, { amount: v })), ''); }} />
              <Select size="sm" aria-label={`Budget line of ${l.description}`} value={l.budget_item_id ?? ''} disabled={busy} style={{ flex: '2 1 160px' }}
                onChange={(e) => void run(() => updateContractLine(l.id, asInput(l, { budgetItemId: e.target.value || null })), '')}>
                <option value="">No budget line</option>
                {(budget.data ?? []).map((b) => <option key={b.id} value={b.id}>{b.description ? `${b.category}: ${b.description}` : b.category}</option>)}
              </Select>
              <Select size="sm" aria-label={`Account of ${l.description}`} value={l.account_number == null ? '' : String(l.account_number)} disabled={busy} style={{ flex: '2 1 160px' }}
                onChange={(e) => void run(() => updateContractLine(l.id, asInput(l, { accountNumber: e.target.value ? Number(e.target.value) : null })), '')}>
                <option value="">Account of its budget line</option>
                {CHART_OF_ACCOUNTS.map((a) => <option key={a.number} value={a.number}>{a.number} · {a.name}</option>)}
              </Select>
              <Button type="button" variant="ghost" size="sm" aria-label={`Remove ${l.description}`} disabled={busy}
                onClick={() => void run(() => removeContractLine(l.id), 'Line removed')}><Trash2 aria-hidden /></Button>
            </>
          ) : (
            <span style={{ fontSize: 13 }}>
              {l.description} · {money(Number(l.amount))}
              {budgetName(l.budget_item_id) ? ` · ${budgetName(l.budget_item_id)}` : ''}
              {l.account_number != null ? ` · ${l.account_number}` : ''}
            </span>
          )}
        </div>
      ))}
      {canWrite && (
        <div className={s.row} style={{ gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
          <Input size="sm" aria-label="What the new line pays for" placeholder="What it pays for" value={description} maxLength={200} style={{ flex: '2 1 160px' }}
            onChange={(e) => setDescription(e.target.value)} />
          <Input size="sm" type="number" min={0} step="0.01" aria-label="Amount of the new line" placeholder="Amount" value={amount} style={{ flex: '1 1 90px' }}
            onChange={(e) => setAmount(e.target.value)} />
          <Select size="sm" aria-label="Budget line of the new line" value={budgetItem} onChange={(e) => setBudgetItem(e.target.value)} style={{ flex: '2 1 160px' }}>
            <option value="">No budget line</option>
            {(budget.data ?? []).map((b) => <option key={b.id} value={b.id}>{b.description ? `${b.category}: ${b.description}` : b.category}</option>)}
          </Select>
          <Select size="sm" aria-label="Account of the new line" value={account} onChange={(e) => setAccount(e.target.value)} style={{ flex: '2 1 160px' }}>
            <option value="">Account of its budget line</option>
            {CHART_OF_ACCOUNTS.map((a) => <option key={a.number} value={a.number}>{a.number} · {a.name}</option>)}
          </Select>
          <Button type="button" variant="quiet" size="sm" disabled={busy || !description.trim() || !amount} onClick={() => void add()}>
            <Plus aria-hidden /> Add line
          </Button>
        </div>
      )}
    </section>
  );
}
