import React, { useEffect, useState } from 'react';
import { Plus, Trash2, Pencil } from 'lucide-react';
import { StatusBadge, Modal, inputCls, btnPrimary, btnOutline } from '../components/UI';
import { apiFetch, fmtNum } from '../lib/api';

const STATUS_ENTREGAS = ['Não Iniciado', 'Em Elaboração', 'Em Revisão', 'Entregue DNIT', 'Aprovado'];

export default function RelatoriosView({ onToast }) {
  const [tab, setTab] = useState('entregas');
  const [entregas, setEntregas] = useState([]);
  const [obras, setObras] = useState([]);
  const [compFilter, setCompFilter] = useState('');
  const [stFilter, setStFilter] = useState('');
  const [openEntModal, setOpenEntModal] = useState(false);
  const [openObraModal, setOpenObraModal] = useState(false);
  const [editingObra, setEditingObra] = useState(null);
  const [obraForm, setObraForm] = useState({});

  const load = async () => {
    const [e, o] = await Promise.all([apiFetch('/api/entregas'), apiFetch('/api/contratos-supervisionados')]);
    setEntregas(e);
    setObras(o);
  };

  useEffect(() => { load(); }, []);

  const quickStatus = async (id, status) => {
    await apiFetch(`/api/entregas/${id}`, {
      method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ status }),
    });
    setEntregas((prev) => prev.map((x) => (x.id === id ? { ...x, status } : x)));
    onToast(`Status atualizado para "${status}"`, 'success');
  };

  const createEntrega = async (e) => {
    e.preventDefault();
    const body = Object.fromEntries(new FormData(e.target).entries());
    await apiFetch('/api/entregas', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    onToast('Relatório adicionado ao checklist!', 'success');
    setOpenEntModal(false);
    load();
  };

  const deleteEntrega = async (id) => {
    if (!window.confirm('Remover este entregável do checklist?')) return;
    await apiFetch(`/api/entregas/${id}`, { method: 'DELETE' });
    load();
  };

  const openObra = (o = null) => {
    setEditingObra(o);
    setObraForm(o ? { ...o } : {
      numero_contrato: '', construtora: '', tipo_servico: '', segmento: '',
      extensao_km: 0, produtos_vinculados: '', ultima_medicao_obra: '', status: 'Ativo', observacoes: '',
    });
    setOpenObraModal(true);
  };

  const saveObra = async (e) => {
    e.preventDefault();
    if (editingObra) {
      await apiFetch(`/api/contratos-supervisionados/${editingObra.id}`, {
        method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(obraForm),
      });
      onToast('Contrato atualizado!', 'success');
    } else {
      await apiFetch('/api/contratos-supervisionados', {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(obraForm),
      });
      onToast('Contrato supervisionado adicionado!', 'success');
    }
    setOpenObraModal(false);
    load();
  };

  const filteredEnt = entregas.filter((e) => (!compFilter || e.competencia === compFilter) && (!stFilter || e.status === stFilter));

  return (
    <div className="space-y-5">
      {/* Segmented Control */}
      <div className="inline-flex rounded-xl bg-slate-100 p-1">
        <button
          onClick={() => setTab('entregas')}
          className={`rounded-lg px-4 py-1.5 text-[13px] font-medium transition-all cursor-pointer ${
            tab === 'entregas' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          Checklist de Relatórios ({entregas.length})
        </button>
        <button
          onClick={() => setTab('obras')}
          className={`rounded-lg px-4 py-1.5 text-[13px] font-medium transition-all cursor-pointer ${
            tab === 'obras' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          Contratos Supervisionados BR-230/PA ({obras.length})
        </button>
      </div>

      {tab === 'entregas' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap gap-2.5">
              <select value={compFilter} onChange={(e) => setCompFilter(e.target.value)} className={`${inputCls} !w-48`}>
                <option value="">Todas as competências</option>
                <option value="2026-11">Nov/2026 (Mês Atual)</option>
                <option value="2026-06">Jun/2026 (47ª Medição)</option>
              </select>
              <select value={stFilter} onChange={(e) => setStFilter(e.target.value)} className={`${inputCls} !w-44`}>
                <option value="">Todos os status</option>
                {STATUS_ENTREGAS.map((s) => <option key={s} value={s}>{s}</option>)}
              </select>
            </div>
            <button onClick={() => setOpenEntModal(true)} className={btnPrimary}>
              <Plus className="h-4 w-4" /> Novo Relatório
            </button>
          </div>

          <div className="rounded-2xl bg-white border border-slate-200/80 shadow-[0_1px_2px_rgba(15,23,42,0.03)] overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-[13px]">
                <thead>
                  <tr className="border-b border-slate-100 bg-slate-50/70 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                    <th className="px-5 py-3">Comp.</th>
                    <th className="px-3 py-3">Produto</th>
                    <th className="px-3 py-3">Relatório / Entregável</th>
                    <th className="px-3 py-3">Categoria</th>
                    <th className="px-3 py-3">Prazo</th>
                    <th className="px-3 py-3">Status (1 clique)</th>
                    <th className="px-3 py-3">Observações</th>
                    <th className="px-5 py-3 text-right"></th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredEnt.map((e) => (
                    <tr key={e.id} className="hover:bg-slate-50/60">
                      <td className="px-5 py-3.5 font-semibold text-slate-900 whitespace-nowrap">{e.competencia}</td>
                      <td className="px-3 py-3.5 whitespace-nowrap">
                        <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[11.5px] font-semibold text-slate-700">{e.produto_codigo}</span>
                      </td>
                      <td className="px-3 py-3.5 font-medium text-slate-900">{e.titulo}</td>
                      <td className="px-3 py-3.5 text-slate-500 whitespace-nowrap">{e.categoria}</td>
                      <td className="px-3 py-3.5 text-slate-500 whitespace-nowrap">{e.prazo || '—'}</td>
                      <td className="px-3 py-3.5">
                        <select
                          value={e.status}
                          onChange={(ev) => quickStatus(e.id, ev.target.value)}
                          className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 focus:border-slate-900 focus:outline-none cursor-pointer"
                        >
                          {STATUS_ENTREGAS.map((s) => <option key={s} value={s}>{s}</option>)}
                        </select>
                      </td>
                      <td className="px-3 py-3.5 text-xs text-slate-500 max-w-xs">{e.observacoes}</td>
                      <td className="px-5 py-3.5 text-right">
                        <button onClick={() => deleteEntrega(e.id)} className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600 cursor-pointer">
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {tab === 'obras' && (
        <div className="rounded-2xl bg-white border border-slate-200/80 shadow-[0_1px_2px_rgba(15,23,42,0.03)] overflow-hidden">
          <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100">
            <h3 className="text-[15px] font-semibold text-slate-900">Carteira de Contratos Supervisionados na BR-230/PA</h3>
            <button onClick={() => openObra(null)} className={btnPrimary}>
              <Plus className="h-4 w-4" /> Novo Contrato
            </button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-[13px]">
              <thead>
                <tr className="border-b border-slate-100 bg-slate-50/70 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  <th className="px-5 py-3">Contrato</th>
                  <th className="px-3 py-3">Construtora</th>
                  <th className="px-3 py-3">Tipo de Serviço</th>
                  <th className="px-3 py-3">Segmento</th>
                  <th className="px-3 py-3 text-right">Extensão</th>
                  <th className="px-3 py-3">Produtos</th>
                  <th className="px-3 py-3">Últ. Med.</th>
                  <th className="px-3 py-3">Status</th>
                  <th className="px-5 py-3 text-right"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {obras.map((o) => (
                  <tr key={o.id} className="hover:bg-slate-50/60">
                    <td className="px-5 py-3.5 font-semibold text-slate-900 whitespace-nowrap">{o.numero_contrato}</td>
                    <td className="px-3 py-3.5 text-slate-800">{o.construtora}</td>
                    <td className="px-3 py-3.5 text-slate-600">{o.tipo_servico}</td>
                    <td className="px-3 py-3.5 text-slate-500 whitespace-nowrap">{o.segmento}</td>
                    <td className="px-3 py-3.5 text-right tabular-nums whitespace-nowrap">{o.extensao_km > 0 ? `${fmtNum(o.extensao_km, 2)} km` : '—'}</td>
                    <td className="px-3 py-3.5 whitespace-nowrap"><span className="rounded-md bg-blue-50 px-2 py-0.5 text-[11px] font-semibold text-blue-700">{o.produtos_vinculados}</span></td>
                    <td className="px-3 py-3.5 text-slate-600">{o.ultima_medicao_obra}</td>
                    <td className="px-3 py-3.5 whitespace-nowrap"><StatusBadge status={o.status} /></td>
                    <td className="px-5 py-3.5 text-right">
                      <button onClick={() => openObra(o)} className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-800 cursor-pointer"><Pencil className="h-3.5 w-3.5" /></button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <Modal open={openEntModal} onClose={() => setOpenEntModal(false)} title="Novo Relatório / Entregável">
        <form onSubmit={createEntrega} className="grid grid-cols-2 gap-3.5">
          <div><label className="block text-xs font-medium text-slate-600 mb-1">Competência</label><input name="competencia" defaultValue="2026-11" required className={inputCls} /></div>
          <div><label className="block text-xs font-medium text-slate-600 mb-1">Produto</label><input name="produto_codigo" placeholder="PRODUTO 01" required className={inputCls} /></div>
          <div className="col-span-2"><label className="block text-xs font-medium text-slate-600 mb-1">Título</label><input name="titulo" required className={inputCls} /></div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Categoria</label>
            <select name="categoria" className={inputCls}><option>Mensal</option><option>Por Demanda</option><option>Técnico Especial</option></select>
          </div>
          <div><label className="block text-xs font-medium text-slate-600 mb-1">Prazo</label><input type="date" name="prazo" className={inputCls} /></div>
          <div><label className="block text-xs font-medium text-slate-600 mb-1">Responsável</label><input name="responsavel" defaultValue="Matheus Nascimento Rosa" className={inputCls} /></div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Status</label>
            <select name="status" defaultValue="Em Elaboração" className={inputCls}>{STATUS_ENTREGAS.map((s) => <option key={s}>{s}</option>)}</select>
          </div>
          <div className="col-span-2"><label className="block text-xs font-medium text-slate-600 mb-1">Observações</label><textarea rows={2} name="observacoes" className={inputCls} /></div>
          <div className="col-span-2 flex justify-end gap-2 pt-3 border-t border-slate-100">
            <button type="button" onClick={() => setOpenEntModal(false)} className={btnOutline}>Cancelar</button>
            <button type="submit" className={btnPrimary}>Cadastrar</button>
          </div>
        </form>
      </Modal>

      <Modal open={openObraModal} onClose={() => setOpenObraModal(false)} title={editingObra ? 'Editar Contrato Supervisionado' : 'Novo Contrato Supervisionado'}>
        <form onSubmit={saveObra} className="grid grid-cols-2 gap-3.5">
          <div><label className="block text-xs font-medium text-slate-600 mb-1">Nº Contrato</label><input value={obraForm.numero_contrato || ''} onChange={(e) => setObraForm({ ...obraForm, numero_contrato: e.target.value })} required className={inputCls} /></div>
          <div><label className="block text-xs font-medium text-slate-600 mb-1">Construtora</label><input value={obraForm.construtora || ''} onChange={(e) => setObraForm({ ...obraForm, construtora: e.target.value })} required className={inputCls} /></div>
          <div><label className="block text-xs font-medium text-slate-600 mb-1">Tipo de Serviço</label><input value={obraForm.tipo_servico || ''} onChange={(e) => setObraForm({ ...obraForm, tipo_servico: e.target.value })} required className={inputCls} /></div>
          <div><label className="block text-xs font-medium text-slate-600 mb-1">Segmento</label><input value={obraForm.segmento || ''} onChange={(e) => setObraForm({ ...obraForm, segmento: e.target.value })} className={inputCls} /></div>
          <div><label className="block text-xs font-medium text-slate-600 mb-1">Extensão (km)</label><input type="number" step="0.01" value={obraForm.extensao_km ?? 0} onChange={(e) => setObraForm({ ...obraForm, extensao_km: Number(e.target.value) })} className={inputCls} /></div>
          <div><label className="block text-xs font-medium text-slate-600 mb-1">Produtos Vinculados</label><input value={obraForm.produtos_vinculados || ''} onChange={(e) => setObraForm({ ...obraForm, produtos_vinculados: e.target.value })} className={inputCls} /></div>
          <div><label className="block text-xs font-medium text-slate-600 mb-1">Última Medição Obra</label><input value={obraForm.ultima_medicao_obra || ''} onChange={(e) => setObraForm({ ...obraForm, ultima_medicao_obra: e.target.value })} className={inputCls} /></div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Status</label>
            <select value={obraForm.status || 'Ativo'} onChange={(e) => setObraForm({ ...obraForm, status: e.target.value })} className={inputCls}>
              <option>Ativo</option><option>Encerrado/Sem medição no mês</option><option>Paralisado</option>
            </select>
          </div>
          <div className="col-span-2"><label className="block text-xs font-medium text-slate-600 mb-1">Observações</label><textarea rows={2} value={obraForm.observacoes || ''} onChange={(e) => setObraForm({ ...obraForm, observacoes: e.target.value })} className={inputCls} /></div>
          <div className="col-span-2 flex justify-end gap-2 pt-3 border-t border-slate-100">
            <button type="button" onClick={() => setOpenObraModal(false)} className={btnOutline}>Cancelar</button>
            <button type="submit" className={btnPrimary}>Salvar</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
