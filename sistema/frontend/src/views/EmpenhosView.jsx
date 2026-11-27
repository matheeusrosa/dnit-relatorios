import React, { useEffect, useState } from 'react';
import { Plus, Pencil, Trash2, CreditCard, CheckCircle2, AlertTriangle } from 'lucide-react';
import { KpiCard, StatusBadge, Modal, inputCls, btnPrimary, btnOutline } from '../components/UI';
import { apiFetch, fmtBRL } from '../lib/api';

export default function EmpenhosView({ onToast, onDataChanged }) {
  const [empenhos, setEmpenhos] = useState([]);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState({});

  const load = async () => setEmpenhos(await apiFetch('/api/empenhos'));
  useEffect(() => { load(); }, []);

  const totEmp = empenhos.reduce((s, e) => s + e.valor_empenhado, 0);
  const totUso = empenhos.reduce((s, e) => s + e.valor_utilizado, 0);
  const totSaldo = empenhos.filter((e) => e.status === 'Ativo').reduce((s, e) => s + e.saldo_disponivel, 0);

  const openModal = (it = null) => {
    setEditing(it);
    setForm(
      it ? { ...it } : {
        numero_ne: '',
        data_emissao: '2026-11-23',
        exercicio: 2026,
        fonte: 'DNIT / Orçamento Federal',
        valor_empenhado: 0,
        valor_utilizado: 0,
        status: 'Ativo',
        observacoes: '',
      }
    );
    setModalOpen(true);
  };

  const save = async (e) => {
    e.preventDefault();
    if (editing) {
      await apiFetch(`/api/empenhos/${editing.id}`, {
        method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(form),
      });
      onToast('Nota de Empenho atualizada!', 'success');
    } else {
      await apiFetch('/api/empenhos', {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(form),
      });
      onToast('Nota de Empenho registrada!', 'success');
    }
    setModalOpen(false);
    await load();
    onDataChanged();
  };

  const remove = async (id) => {
    if (!window.confirm('Excluir este registro de empenho?')) return;
    await apiFetch(`/api/empenhos/${id}`, { method: 'DELETE' });
    await load();
    onDataChanged();
  };

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <KpiCard label="Total Empenhado Registrado" value={fmtBRL(totEmp)} foot={`${empenhos.length} registro(s) de NE`} icon={CreditCard} />
        <KpiCard label="Total Utilizado / Liquidado" value={fmtBRL(totUso)} foot="Vinculado às medições aprovadas" icon={CheckCircle2} tone="warning" />
        <KpiCard
          label="Saldo Livre Disponível"
          value={fmtBRL(totSaldo)}
          foot={totSaldo <= 0 ? 'Necessário reforço orçamentário no DNIT' : 'Disponível para medições'}
          icon={AlertTriangle}
          tone={totSaldo <= 0 ? 'danger' : 'success'}
        />
      </div>

      <div className="rounded-2xl bg-white border border-slate-200/80 shadow-[0_1px_2px_rgba(15,23,42,0.03)] overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100">
          <h3 className="text-[15px] font-semibold text-slate-900">Controle de Notas de Empenho (NE)</h3>
          <button onClick={() => openModal(null)} className={btnPrimary}>
            <Plus className="h-4 w-4" /> Registrar NE
          </button>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-[13px]">
            <thead>
              <tr className="border-b border-slate-100 bg-slate-50/70 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                <th className="px-5 py-3">Número NE</th>
                <th className="px-3 py-3">Data</th>
                <th className="px-3 py-3">Exercício</th>
                <th className="px-3 py-3">Fonte</th>
                <th className="px-3 py-3 text-right">Empenhado</th>
                <th className="px-3 py-3 text-right">Utilizado</th>
                <th className="px-3 py-3 text-right">Saldo Livre</th>
                <th className="px-3 py-3">Status</th>
                <th className="px-3 py-3">Observações</th>
                <th className="px-5 py-3 text-right">Ações</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {empenhos.map((e) => (
                <tr key={e.id} className="hover:bg-slate-50/60">
                  <td className="px-5 py-3.5 font-semibold text-slate-900 whitespace-nowrap">{e.numero_ne}</td>
                  <td className="px-3 py-3.5 text-slate-500 whitespace-nowrap">{e.data_emissao}</td>
                  <td className="px-3 py-3.5 text-slate-600">{e.exercicio}</td>
                  <td className="px-3 py-3.5 text-slate-600">{e.fonte}</td>
                  <td className="px-3 py-3.5 text-right tabular-nums whitespace-nowrap">{fmtBRL(e.valor_empenhado)}</td>
                  <td className="px-3 py-3.5 text-right tabular-nums whitespace-nowrap">{fmtBRL(e.valor_utilizado)}</td>
                  <td className="px-3 py-3.5 text-right tabular-nums font-semibold text-slate-900 whitespace-nowrap">{fmtBRL(e.saldo_disponivel)}</td>
                  <td className="px-3 py-3.5 whitespace-nowrap"><StatusBadge status={e.status} /></td>
                  <td className="px-3 py-3.5 text-xs text-slate-500 max-w-xs">{e.observacoes}</td>
                  <td className="px-5 py-3.5 text-right whitespace-nowrap">
                    <button onClick={() => openModal(e)} className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-800 cursor-pointer"><Pencil className="h-3.5 w-3.5" /></button>
                    <button onClick={() => remove(e.id)} className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600 cursor-pointer"><Trash2 className="h-3.5 w-3.5" /></button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title={editing ? 'Editar Nota de Empenho' : 'Registrar Nota de Empenho'}>
        <form onSubmit={save} className="grid grid-cols-2 gap-3.5">
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Número da NE</label>
            <input value={form.numero_ne || ''} onChange={(e) => setForm({ ...form, numero_ne: e.target.value })} placeholder="2026NE000451" required className={inputCls} />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Data de Emissão</label>
            <input type="date" value={form.data_emissao || ''} onChange={(e) => setForm({ ...form, data_emissao: e.target.value })} className={inputCls} />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Valor Empenhado (R$)</label>
            <input type="number" step="0.01" value={form.valor_empenhado ?? 0} onChange={(e) => setForm({ ...form, valor_empenhado: Number(e.target.value) })} required className={inputCls} />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Valor Utilizado (R$)</label>
            <input type="number" step="0.01" value={form.valor_utilizado ?? 0} onChange={(e) => setForm({ ...form, valor_utilizado: Number(e.target.value) })} className={inputCls} />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Exercício</label>
            <input type="number" value={form.exercicio ?? 2026} onChange={(e) => setForm({ ...form, exercicio: Number(e.target.value) })} className={inputCls} />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Status</label>
            <select value={form.status || 'Ativo'} onChange={(e) => setForm({ ...form, status: e.target.value })} className={inputCls}>
              <option>Ativo</option><option>Solicitado</option><option>Esgotado</option><option>Anulado</option>
            </select>
          </div>
          <div className="col-span-2">
            <label className="block text-xs font-medium text-slate-600 mb-1">Fonte</label>
            <input value={form.fonte || ''} onChange={(e) => setForm({ ...form, fonte: e.target.value })} className={inputCls} />
          </div>
          <div className="col-span-2">
            <label className="block text-xs font-medium text-slate-600 mb-1">Observações</label>
            <textarea rows={2} value={form.observacoes || ''} onChange={(e) => setForm({ ...form, observacoes: e.target.value })} className={inputCls} />
          </div>
          <div className="col-span-2 flex justify-end gap-2 pt-3 border-t border-slate-100">
            <button type="button" onClick={() => setModalOpen(false)} className={btnOutline}>Cancelar</button>
            <button type="submit" className={btnPrimary}>Salvar NE</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
