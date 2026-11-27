import React, { useEffect, useMemo, useState } from 'react';
import { Plus, Calculator, Check, Minus, X, Pencil, Trash2, Layers, Clock, CheckCircle2, Coins } from 'lucide-react';
import { KpiCard, StatusBadge, Modal, inputCls, btnPrimary, btnOutline } from '../components/UI';
import { apiFetch, fmtBRL, fmtNum } from '../lib/api';

export default function PrateleiraView({ onToast, onDataChanged }) {
  const [items, setItems] = useState([]);
  const [produtos, setProdutos] = useState([]);
  const [simBudget, setSimBudget] = useState(1500000);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState({});

  const load = async () => {
    const [p, cat] = await Promise.all([apiFetch('/api/prateleira'), apiFetch('/api/produtos')]);
    setItems(p);
    setProdutos(cat);
  };

  useEffect(() => {
    load();
  }, []);

  const ativos = useMemo(() => items.filter((p) => p.status !== 'Medido'), [items]);
  const totPI = ativos.reduce((s, p) => s + p.valor_pi, 0);
  const totPIR = ativos.reduce((s, p) => s + p.valor_pi_r, 0);
  const prontosPIR = ativos
    .filter((p) => p.status === 'Pronto p/ Medir' || p.status === 'Incluído em Medição')
    .reduce((s, p) => s + p.valor_pi_r, 0);

  const sim = useMemo(() => {
    let rem = Number(simBudget || 0);
    let coveredCount = 0;
    let coveredTotal = 0;
    const chips = [];
    for (const it of ativos) {
      if (rem >= it.valor_pi_r) {
        rem -= it.valor_pi_r;
        coveredCount++;
        coveredTotal += it.valor_pi_r;
        chips.push({ type: 'covered', it });
      } else if (rem > 1000) {
        const pct = Math.round((rem / it.valor_pi_r) * 100);
        chips.push({ type: 'partial', it, pct, falta: it.valor_pi_r - rem });
        rem = 0;
      } else {
        chips.push({ type: 'uncovered', it });
      }
    }
    return {
      coveredCount,
      coveredTotal,
      rem,
      deficit: Math.max(0, totPIR - Number(simBudget || 0)),
      chips,
    };
  }, [ativos, simBudget, totPIR]);

  const openModal = (it = null) => {
    setEditing(it);
    setForm(
      it
        ? { ...it }
        : {
            competencia: '2026-11',
            tipo: 'Por Demanda',
            produto_codigo: '',
            bloco: '4ª e 5ª Etapas',
            descricao: '',
            unidade: 'unid.',
            quantidade: 1,
            preco_unitario: 0,
            valor_pi: 0,
            prioridade: 'Alta',
            status: 'Pronto p/ Medir',
            local_km: '',
            observacoes: '',
          }
    );
    setModalOpen(true);
  };

  const applyCatalog = (prodId) => {
    const p = produtos.find((x) => String(x.id) === String(prodId));
    if (!p) return;
    const qtd = Number(form.quantidade || 1);
    setForm({
      ...form,
      produto_codigo: p.codigo,
      bloco: p.bloco,
      descricao: p.descricao,
      unidade: p.unidade,
      preco_unitario: p.preco_unitario,
      valor_pi: Number((qtd * p.preco_unitario).toFixed(2)),
    });
  };

  const save = async (e) => {
    e.preventDefault();
    if (editing) {
      await apiFetch(`/api/prateleira/${editing.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form),
      });
      onToast('Item da prateleira atualizado!', 'success');
    } else {
      await apiFetch('/api/prateleira', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form),
      });
      onToast('Item adicionado à prateleira!', 'success');
    }
    setModalOpen(false);
    await load();
    onDataChanged();
  };

  const remove = async (id) => {
    if (!window.confirm('Remover este item da prateleira?')) return;
    await apiFetch(`/api/prateleira/${id}`, { method: 'DELETE' });
    onToast('Item removido.', 'info');
    await load();
    onDataChanged();
  };

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <KpiCard label="Total em Prateleira (PI+R)" value={fmtBRL(totPIR)} foot={`${ativos.length} item(ns) aguardando empenho`} icon={Layers} tone="danger" />
        <KpiCard label="Base a Preços Iniciais (PI)" value={fmtBRL(totPI)} foot={`Reajuste estimado: ${fmtBRL(totPIR - totPI)}`} icon={Coins} />
        <KpiCard label="Prontos p/ Faturamento" value={fmtBRL(prontosPIR)} foot='Status "Pronto" ou "Incluído em Medição"' icon={CheckCircle2} tone="warning" />
        <KpiCard label="Em Elaboração / Estimado" value={fmtBRL(totPIR - prontosPIR)} foot="Meses subsequentes represados" icon={Clock} />
      </div>

      {/* Simulador de Empenho */}
      <div className="rounded-2xl bg-white border border-slate-200/80 p-6 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
        <div className="flex items-start gap-3 mb-5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-slate-100 text-slate-700 shrink-0">
            <Calculator className="h-4.5 w-4.5" />
          </div>
          <div>
            <h3 className="text-[15px] font-semibold text-slate-900">Simulador de Cobertura de Empenho</h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Simule a chegada de um novo empenho para visualizar exatamente quais meses/itens ficam destravados (base PI+R).
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-end gap-3 mb-5">
          <div>
            <label className="block text-[11.5px] font-medium text-slate-500 mb-1">Valor do Empenho Previsto (R$)</label>
            <input
              type="number"
              step="50000"
              value={simBudget}
              onChange={(e) => setSimBudget(Number(e.target.value))}
              className="w-60 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-lg font-semibold text-slate-900 tabular-nums focus:border-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900/10"
            />
          </div>
          <div className="flex flex-wrap gap-2">
            {[600000, 1500000, 2500000, 4000000].map((v) => (
              <button
                key={v}
                onClick={() => setSimBudget(v)}
                className={`rounded-lg px-3 py-2 text-xs font-medium border transition-colors cursor-pointer ${
                  simBudget === v
                    ? 'bg-slate-900 text-white border-slate-900'
                    : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                }`}
              >
                {v >= 1e6 ? `R$ ${(v / 1e6).toFixed(1).replace('.', ',')}M` : `R$ ${v / 1000} mil`}
              </button>
            ))}
          </div>
        </div>

        <div className="rounded-xl border border-slate-100 bg-slate-50/70 p-4">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 mb-4">
            <div>
              <div className="text-[10.5px] font-semibold uppercase tracking-wider text-slate-400">Itens Cobertos</div>
              <div className="text-lg font-semibold text-slate-900 tabular-nums mt-0.5">{sim.coveredCount} de {ativos.length}</div>
            </div>
            <div>
              <div className="text-[10.5px] font-semibold uppercase tracking-wider text-slate-400">Valor Destravado</div>
              <div className="text-lg font-semibold text-emerald-700 tabular-nums mt-0.5">{fmtBRL(sim.coveredTotal)}</div>
            </div>
            <div>
              <div className="text-[10.5px] font-semibold uppercase tracking-wider text-slate-400">Sobra de Empenho</div>
              <div className="text-lg font-semibold text-slate-900 tabular-nums mt-0.5">{fmtBRL(sim.rem)}</div>
            </div>
            <div>
              <div className="text-[10.5px] font-semibold uppercase tracking-wider text-slate-400">Déficit p/ Zerar Passivo</div>
              <div className={`text-lg font-semibold tabular-nums mt-0.5 ${sim.deficit > 0 ? 'text-rose-600' : 'text-emerald-700'}`}>
                {fmtBRL(sim.deficit)}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            {sim.chips.map((c, idx) => {
              if (c.type === 'covered') {
                return (
                  <span key={idx} className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-50 border border-emerald-200/70 px-2.5 py-1 text-xs font-medium text-emerald-800">
                    <Check className="h-3.5 w-3.5" /> {c.it.competencia} • {c.it.produto_codigo} ({fmtBRL(c.it.valor_pi_r)})
                  </span>
                );
              }
              if (c.type === 'partial') {
                return (
                  <span key={idx} className="inline-flex items-center gap-1.5 rounded-lg bg-amber-50 border border-amber-200/70 px-2.5 py-1 text-xs font-medium text-amber-800">
                    <Minus className="h-3.5 w-3.5" /> {c.it.competencia} • {c.it.produto_codigo} ({c.pct}% — faltam {fmtBRL(c.falta)})
                  </span>
                );
              }
              return (
                <span key={idx} className="inline-flex items-center gap-1.5 rounded-lg bg-slate-100 border border-slate-200/70 px-2.5 py-1 text-xs font-medium text-slate-500">
                  <X className="h-3.5 w-3.5" /> {c.it.competencia} • {c.it.produto_codigo} ({fmtBRL(c.it.valor_pi_r)})
                </span>
              );
            })}
          </div>
        </div>
      </div>

      {/* Table */}
      <div className="rounded-2xl bg-white border border-slate-200/80 shadow-[0_1px_2px_rgba(15,23,42,0.03)] overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100">
          <h3 className="text-[15px] font-semibold text-slate-900">Itens em Prateleira / Meses Represados</h3>
          <button onClick={() => openModal(null)} className={btnPrimary}>
            <Plus className="h-4 w-4" /> Adicionar Item
          </button>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-[13px]">
            <thead>
              <tr className="border-b border-slate-100 bg-slate-50/70 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                <th className="px-5 py-3">Competência</th>
                <th className="px-3 py-3">Tipo</th>
                <th className="px-3 py-3">Produto</th>
                <th className="px-3 py-3">Descrição / Local</th>
                <th className="px-3 py-3 text-right">Qtde</th>
                <th className="px-3 py-3 text-right">Valor PI</th>
                <th className="px-3 py-3 text-right">Valor PI+R</th>
                <th className="px-3 py-3">Prioridade</th>
                <th className="px-3 py-3">Status</th>
                <th className="px-5 py-3 text-right">Ações</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {items.map((p) => (
                <tr key={p.id} className="hover:bg-slate-50/60 transition-colors">
                  <td className="px-5 py-3.5 font-semibold text-slate-900 whitespace-nowrap">{p.competencia}</td>
                  <td className="px-3 py-3.5 text-slate-500 whitespace-nowrap">{p.tipo}</td>
                  <td className="px-3 py-3.5 font-semibold text-slate-900 whitespace-nowrap">{p.produto_codigo}</td>
                  <td className="px-3 py-3.5 text-slate-600">
                    <div>{p.descricao}</div>
                    {p.local_km && <div className="text-[11px] text-slate-400">Local: {p.local_km}</div>}
                  </td>
                  <td className="px-3 py-3.5 text-right tabular-nums whitespace-nowrap">{fmtNum(p.quantidade, 2)} {p.unidade}</td>
                  <td className="px-3 py-3.5 text-right tabular-nums whitespace-nowrap">{fmtBRL(p.valor_pi)}</td>
                  <td className="px-3 py-3.5 text-right tabular-nums font-semibold text-slate-900 whitespace-nowrap">{fmtBRL(p.valor_pi_r)}</td>
                  <td className="px-3 py-3.5 whitespace-nowrap"><StatusBadge status={p.prioridade} /></td>
                  <td className="px-3 py-3.5 whitespace-nowrap"><StatusBadge status={p.status} /></td>
                  <td className="px-5 py-3.5 text-right whitespace-nowrap">
                    <button onClick={() => openModal(p)} className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-800 cursor-pointer"><Pencil className="h-3.5 w-3.5" /></button>
                    <button onClick={() => remove(p.id)} className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600 cursor-pointer"><Trash2 className="h-3.5 w-3.5" /></button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title={editing ? 'Editar Item da Prateleira' : 'Adicionar Item à Prateleira'}>
        <form onSubmit={save} className="grid grid-cols-2 gap-3.5">
          {!editing && (
            <div className="col-span-2">
              <label className="block text-xs font-medium text-slate-600 mb-1">Preencher pelo Catálogo do Contrato (opcional)</label>
              <select onChange={(e) => applyCatalog(e.target.value)} className={inputCls}>
                <option value="">— Selecionar produto —</option>
                {produtos.filter((p) => p.bloco !== 'Estorno').map((p) => (
                  <option key={p.id} value={p.id}>{p.codigo} [{p.bloco}] — {fmtBRL(p.preco_unitario)}/{p.unidade}</option>
                ))}
              </select>
            </div>
          )}
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Competência</label>
            <input value={form.competencia || ''} onChange={(e) => setForm({ ...form, competencia: e.target.value })} required className={inputCls} />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Tipo</label>
            <select value={form.tipo || 'Por Demanda'} onChange={(e) => setForm({ ...form, tipo: e.target.value })} className={inputCls}>
              <option>Mensal</option><option>Por Demanda</option><option>Medição Represada</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Código Produto</label>
            <input value={form.produto_codigo || ''} onChange={(e) => setForm({ ...form, produto_codigo: e.target.value })} required className={inputCls} />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Bloco</label>
            <input value={form.bloco || ''} onChange={(e) => setForm({ ...form, bloco: e.target.value })} className={inputCls} />
          </div>
          <div className="col-span-2">
            <label className="block text-xs font-medium text-slate-600 mb-1">Descrição</label>
            <input value={form.descricao || ''} onChange={(e) => setForm({ ...form, descricao: e.target.value })} required className={inputCls} />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Quantidade</label>
            <input
              type="number" step="0.01" value={form.quantidade ?? 1}
              onChange={(e) => {
                const q = Number(e.target.value);
                setForm({ ...form, quantidade: q, valor_pi: Number((q * Number(form.preco_unitario || 0)).toFixed(2)) });
              }}
              className={inputCls}
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Unidade</label>
            <input value={form.unidade || ''} onChange={(e) => setForm({ ...form, unidade: e.target.value })} className={inputCls} />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Preço Unitário (PI)</label>
            <input
              type="number" step="0.0001" value={form.preco_unitario ?? 0}
              onChange={(e) => {
                const pu = Number(e.target.value);
                setForm({ ...form, preco_unitario: pu, valor_pi: Number((Number(form.quantidade || 1) * pu).toFixed(2)) });
              }}
              className={inputCls}
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Valor Total PI (R$)</label>
            <input type="number" step="0.01" value={form.valor_pi ?? 0} onChange={(e) => setForm({ ...form, valor_pi: Number(e.target.value) })} required className={inputCls} />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Prioridade</label>
            <select value={form.prioridade || 'Alta'} onChange={(e) => setForm({ ...form, prioridade: e.target.value })} className={inputCls}>
              <option>Crítica</option><option>Alta</option><option>Média</option><option>Baixa</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Status</label>
            <select value={form.status || 'Pronto p/ Medir'} onChange={(e) => setForm({ ...form, status: e.target.value })} className={inputCls}>
              <option>Pronto p/ Medir</option><option>Em Elaboração</option><option>Incluído em Medição</option><option>Medido</option>
            </select>
          </div>
          <div className="col-span-2">
            <label className="block text-xs font-medium text-slate-600 mb-1">Local / KM</label>
            <input value={form.local_km || ''} onChange={(e) => setForm({ ...form, local_km: e.target.value })} placeholder="Ex: BR-230/PA km 743,40" className={inputCls} />
          </div>
          <div className="col-span-2">
            <label className="block text-xs font-medium text-slate-600 mb-1">Observações</label>
            <textarea rows={2} value={form.observacoes || ''} onChange={(e) => setForm({ ...form, observacoes: e.target.value })} className={inputCls} />
          </div>
          <div className="col-span-2 flex justify-end gap-2 pt-3 border-t border-slate-100">
            <button type="button" onClick={() => setModalOpen(false)} className={btnOutline}>Cancelar</button>
            <button type="submit" className={btnPrimary}>Salvar</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
