import React, { useEffect, useState } from 'react';
import { Plus, Upload, Search, ChevronRight, FileText } from 'lucide-react';
import { StatusBadge, Drawer, Modal, inputCls, btnPrimary, btnOutline } from '../components/UI';
import { apiFetch, fmtBRL, fmtNum } from '../lib/api';

export default function MedicoesView({ onToast, onDataChanged }) {
  const [medicoes, setMedicoes] = useState([]);
  const [showSub, setShowSub] = useState(false);
  const [search, setSearch] = useState('');
  const [ano, setAno] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [selected, setSelected] = useState(null);
  const [editForm, setEditForm] = useState({});
  const [openNew, setOpenNew] = useState(false);
  const [openImport, setOpenImport] = useState(false);

  const load = async () => {
    const data = await apiFetch(`/api/medicoes?incluir_substituidas=${showSub ? 1 : 0}`);
    setMedicoes(data);
  };

  useEffect(() => {
    load();
  }, [showSub]);

  const openDetail = async (id) => {
    const det = await apiFetch(`/api/medicoes/${id}`);
    setSelected(det);
    setEditForm({
      status: det.status,
      fator_reajuste: det.fator_reajuste,
      processo_sei: det.processo_sei || '',
      nota_fiscal: det.nota_fiscal || '',
      data_envio: det.data_envio || '',
      data_aprovacao: det.data_aprovacao || '',
      observacoes: det.observacoes || '',
    });
  };

  const saveEdit = async (e) => {
    e.preventDefault();
    await apiFetch(`/api/medicoes/${selected.id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(editForm),
    });
    onToast('Medição atualizada com sucesso!', 'success');
    setSelected(null);
    await load();
    onDataChanged();
  };

  const createNew = async (e) => {
    e.preventDefault();
    const fd = Object.fromEntries(new FormData(e.target).entries());
    await apiFetch('/api/medicoes', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(fd),
    });
    onToast('Nova medição cadastrada!', 'success');
    setOpenNew(false);
    await load();
    onDataChanged();
  };

  const importExcel = async (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    try {
      const res = await apiFetch('/api/importar-medicao-excel', { method: 'POST', body: fd });
      onToast(`${res.numero}ª Medição importada (${fmtBRL(res.valor_mes_pi)} PI)!`, 'success');
      setOpenImport(false);
      await load();
      onDataChanged();
    } catch (err) {
      onToast(err.message, 'error');
    }
  };

  const filtered = medicoes.filter((m) => {
    if (ano && !String(m.competencia || '').startsWith(ano)) return false;
    if (statusFilter && m.status !== statusFilter) return false;
    if (search) {
      const hay = `${m.numero}ª ${m.mes_label} ${m.status} ${m.processo_sei} ${m.nota_fiscal} ${m.observacoes}`.toLowerCase();
      if (!hay.includes(search.toLowerCase())) return false;
    }
    return true;
  });

  const nextNum = medicoes.length ? Math.max(...medicoes.map((m) => m.numero)) + 1 : 48;

  return (
    <div className="space-y-4">
      {/* Filters Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative w-64">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar nº, mês, SEI, NF..."
              className={`${inputCls} pl-9`}
            />
          </div>
          <select value={ano} onChange={(e) => setAno(e.target.value)} className={`${inputCls} !w-36`}>
            <option value="">Todos os anos</option>
            {['2026', '2025', '2024', '2023', '2022'].map((y) => (
              <option key={y} value={y}>{y}</option>
            ))}
          </select>
          <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className={`${inputCls} !w-44`}>
            <option value="">Todos os status</option>
            {['Aprovada', 'Pendente Empenho', 'Em Elaboracao', 'Em Analise DNIT', 'Zerada'].map((s) => (
              <option key={s} value={s}>{s}</option>
            ))}
          </select>
          <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-600 ml-1 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={showSub}
              onChange={(e) => setShowSub(e.target.checked)}
              className="rounded border-slate-300 text-slate-900 focus:ring-slate-900"
            />
            Mostrar substituídas
          </label>
        </div>

        <div className="flex items-center gap-2.5">
          <button onClick={() => setOpenImport(true)} className={btnOutline}>
            <Upload className="h-4 w-4" /> Importar Excel
          </button>
          <button onClick={() => setOpenNew(true)} className={btnPrimary}>
            <Plus className="h-4 w-4" /> Nova Medição
          </button>
        </div>
      </div>

      {/* Table */}
      <div className="rounded-2xl bg-white border border-slate-200/80 shadow-[0_1px_2px_rgba(15,23,42,0.03)] overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-[13px]">
            <thead>
              <tr className="border-b border-slate-100 bg-slate-50/70 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                <th className="px-5 py-3">Medição</th>
                <th className="px-4 py-3">Competência</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Mês (PI)</th>
                <th className="px-4 py-3 text-right">Mês (PI+R)</th>
                <th className="px-4 py-3 text-right">Acumulado (PI)</th>
                <th className="px-4 py-3 text-right">Global (PI)</th>
                <th className="px-4 py-3 text-right">Itens</th>
                <th className="px-4 py-3">SEI / NF</th>
                <th className="px-5 py-3"></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.map((m) => (
                <tr
                  key={m.id}
                  onClick={() => openDetail(m.id)}
                  className="hover:bg-slate-50/80 transition-colors cursor-pointer group"
                >
                  <td className="px-5 py-3.5 font-semibold text-slate-900 whitespace-nowrap">
                    {String(m.numero).padStart(2, '0')}ª
                    {!m.oficial && (
                      <span className="ml-1.5 rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium text-slate-500">
                        Antiga
                      </span>
                    )}
                  </td>
                  <td className="px-4 py-3.5 text-slate-700 whitespace-nowrap">{m.mes_label}</td>
                  <td className="px-4 py-3.5 whitespace-nowrap"><StatusBadge status={m.status} /></td>
                  <td className="px-4 py-3.5 text-right font-semibold tabular-nums text-slate-900 whitespace-nowrap">{fmtBRL(m.valor_mes_pi)}</td>
                  <td className="px-4 py-3.5 text-right tabular-nums text-slate-600 whitespace-nowrap">{fmtBRL(m.valor_mes_pi_r)}</td>
                  <td className="px-4 py-3.5 text-right tabular-nums text-slate-700 whitespace-nowrap">{fmtBRL(m.valor_acumulado_pi)}</td>
                  <td className="px-4 py-3.5 text-right tabular-nums text-slate-500 whitespace-nowrap">{fmtBRL(m.valor_global_pi)}</td>
                  <td className="px-4 py-3.5 text-right tabular-nums text-slate-600">{m.qtd_itens_medidos}</td>
                  <td className="px-4 py-3.5 text-slate-500 text-xs">{m.processo_sei || m.nota_fiscal || '—'}</td>
                  <td className="px-5 py-3.5 text-right">
                    <ChevronRight className="h-4 w-4 text-slate-300 group-hover:text-slate-700 inline transition-colors" />
                  </td>
                </tr>
              ))}
              {!filtered.length && (
                <tr>
                  <td colSpan={10} className="px-6 py-10 text-center text-slate-400">
                    Nenhuma medição encontrada com os filtros atuais.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Detail Drawer */}
      <Drawer
        open={!!selected}
        onClose={() => setSelected(null)}
        title={selected ? `${String(selected.numero).padStart(2, '0')}ª Medição Parcial — ${selected.mes_label}` : ''}
        subtitle={selected ? `${selected.periodo_texto || selected.competencia} • ${selected.status}` : ''}
      >
        {selected && (
          <div className="space-y-6">
            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-4">
                <div className="text-[11px] font-medium uppercase tracking-wider text-slate-500">Valor do Mês (PI)</div>
                <div className="mt-1 text-xl font-semibold text-slate-900 tabular-nums">{fmtBRL(selected.valor_mes_pi)}</div>
                <div className="text-[11.5px] text-slate-500 mt-0.5">Fator Reajuste: {selected.fator_reajuste}</div>
              </div>
              <div className="rounded-xl border border-emerald-200/70 bg-emerald-50/40 p-4">
                <div className="text-[11px] font-medium uppercase tracking-wider text-emerald-700">Estimado PI + Reajuste</div>
                <div className="mt-1 text-xl font-semibold text-emerald-800 tabular-nums">{fmtBRL(selected.valor_mes_pi_r)}</div>
                <div className="text-[11.5px] text-emerald-700/80 mt-0.5">Reajuste: {fmtBRL(selected.valor_reajuste)}</div>
              </div>
            </div>

            <form onSubmit={saveEdit} className="space-y-3 rounded-xl border border-slate-200/80 p-4">
              <div className="text-xs font-semibold uppercase tracking-wider text-slate-500">Governança &amp; Faturamento</div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">Status</label>
                  <select value={editForm.status} onChange={(e) => setEditForm({ ...editForm, status: e.target.value })} className={inputCls}>
                    {['Aprovada', 'Pendente Empenho', 'Em Elaboracao', 'Em Analise DNIT', 'Zerada', 'Substituida'].map((s) => (
                      <option key={s} value={s}>{s}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">Fator Reajuste</label>
                  <input type="number" step="0.0001" value={editForm.fator_reajuste} onChange={(e) => setEditForm({ ...editForm, fator_reajuste: e.target.value })} className={inputCls} />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">Processo SEI</label>
                  <input type="text" value={editForm.processo_sei} onChange={(e) => setEditForm({ ...editForm, processo_sei: e.target.value })} placeholder="50602.000000/2026-00" className={inputCls} />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">Nota Fiscal</label>
                  <input type="text" value={editForm.nota_fiscal} onChange={(e) => setEditForm({ ...editForm, nota_fiscal: e.target.value })} placeholder="NF 0000" className={inputCls} />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">Data Envio DNIT</label>
                  <input type="date" value={editForm.data_envio} onChange={(e) => setEditForm({ ...editForm, data_envio: e.target.value })} className={inputCls} />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">Data Aprovação</label>
                  <input type="date" value={editForm.data_aprovacao} onChange={(e) => setEditForm({ ...editForm, data_aprovacao: e.target.value })} className={inputCls} />
                </div>
                <div className="col-span-2">
                  <label className="block text-xs font-medium text-slate-600 mb-1">Observações</label>
                  <textarea rows={2} value={editForm.observacoes} onChange={(e) => setEditForm({ ...editForm, observacoes: e.target.value })} className={inputCls} />
                </div>
              </div>
              <div className="flex justify-end pt-1">
                <button type="submit" className={btnPrimary}>Salvar Alterações</button>
              </div>
            </form>

            <div>
              <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-2.5">
                Produtos Medidos no Mês ({selected.itens?.length || 0})
              </h4>
              <div className="rounded-xl border border-slate-200/80 overflow-hidden">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-slate-50 text-[10.5px] uppercase text-slate-500 border-b border-slate-100">
                      <th className="px-3 py-2.5">Bloco</th>
                      <th className="px-3 py-2.5">Produto</th>
                      <th className="px-3 py-2.5 text-right">Qtde</th>
                      <th className="px-3 py-2.5 text-right">Valor PI</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {(selected.itens || []).map((it) => (
                      <tr key={it.id}>
                        <td className="px-3 py-2.5 whitespace-nowrap"><span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10.5px] text-slate-600">{it.bloco}</span></td>
                        <td className="px-3 py-2.5">
                          <div className="font-semibold text-slate-900">{it.codigo}</div>
                          <div className="text-[11px] text-slate-500 line-clamp-1">{it.descricao}</div>
                        </td>
                        <td className="px-3 py-2.5 text-right tabular-nums whitespace-nowrap">{fmtNum(it.qtd_mes, 2)} {it.unidade}</td>
                        <td className="px-3 py-2.5 text-right tabular-nums font-semibold text-slate-900 whitespace-nowrap">{fmtBRL(it.valor_mes_pi)}</td>
                      </tr>
                    ))}
                    {!(selected.itens || []).length && (
                      <tr><td colSpan={4} className="px-4 py-6 text-center text-slate-400">Sem produtos medidos neste mês.</td></tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>

            {selected.arquivo_origem && (
              <div className="flex items-start gap-2 rounded-lg bg-slate-50 p-3 text-[11px] text-slate-500 break-all">
                <FileText className="h-3.5 w-3.5 shrink-0 mt-0.5" />
                <span>{selected.arquivo_origem}</span>
              </div>
            )}
          </div>
        )}
      </Drawer>

      {/* Modal Nova Medição */}
      <Modal open={openNew} onClose={() => setOpenNew(false)} title="Cadastrar Nova Medição">
        <form onSubmit={createNew} className="grid grid-cols-2 gap-3.5">
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Número da Medição</label>
            <input type="number" name="numero" defaultValue={nextNum} required className={inputCls} />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Status</label>
            <select name="status" className={inputCls}>
              <option value="Em Elaboracao">Em Elaboração</option>
              <option value="Pendente Empenho">Pendente Empenho</option>
              <option value="Em Analise DNIT">Em Análise DNIT</option>
              <option value="Aprovada">Aprovada</option>
              <option value="Zerada">Zerada</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Valor do Mês — PI (R$)</label>
            <input type="number" step="0.01" name="valor_mes_pi" defaultValue="0" required className={inputCls} />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Fator Reajuste</label>
            <input type="number" step="0.0001" name="fator_reajuste" defaultValue="1.225" className={inputCls} />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Processo SEI</label>
            <input type="text" name="processo_sei" className={inputCls} />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Qtd. de Produtos</label>
            <input type="number" name="qtd_itens_medidos" defaultValue="8" className={inputCls} />
          </div>
          <div className="col-span-2">
            <label className="block text-xs font-medium text-slate-600 mb-1">Observações</label>
            <textarea name="observacoes" rows={2} className={inputCls} />
          </div>
          <div className="col-span-2 flex justify-end gap-2 pt-3 border-t border-slate-100">
            <button type="button" onClick={() => setOpenNew(false)} className={btnOutline}>Cancelar</button>
            <button type="submit" className={btnPrimary}>Cadastrar</button>
          </div>
        </form>
      </Modal>

      {/* Modal Importar Excel */}
      <Modal open={openImport} onClose={() => setOpenImport(false)} title="Importar Medição de Planilha Excel (.xlsx)">
        <form onSubmit={importExcel} className="grid grid-cols-2 gap-3.5">
          <div className="col-span-2">
            <label className="block text-xs font-medium text-slate-600 mb-1">Planilha Excel (.xlsx)</label>
            <input type="file" name="file" accept=".xlsx" required className={inputCls} />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Número (opcional — detecta automático)</label>
            <input type="number" name="numero" placeholder="Ex: 48" className={inputCls} />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Status Inicial</label>
            <select name="status" className={inputCls}>
              <option value="Pendente Empenho">Pendente Empenho</option>
              <option value="Em Elaboracao">Em Elaboração</option>
              <option value="Em Analise DNIT">Em Análise DNIT</option>
              <option value="Aprovada">Aprovada</option>
            </select>
          </div>
          <div className="col-span-2 flex justify-end gap-2 pt-3 border-t border-slate-100">
            <button type="button" onClick={() => setOpenImport(false)} className={btnOutline}>Cancelar</button>
            <button type="submit" className={btnPrimary}>Importar</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
