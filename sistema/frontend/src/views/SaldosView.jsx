import React, { useEffect, useState } from 'react';
import { Search } from 'lucide-react';
import { inputCls } from '../components/UI';
import { apiFetch, fmtBRL, fmtNum } from '../lib/api';

export default function SaldosView() {
  const [produtos, setProdutos] = useState([]);
  const [q, setQ] = useState('');
  const [bloco, setBloco] = useState('');
  const [freq, setFreq] = useState('');
  const [crit, setCrit] = useState('');

  useEffect(() => {
    apiFetch('/api/produtos').then(setProdutos);
  }, []);

  const filtered = produtos.filter((p) => {
    if (bloco && p.bloco !== bloco) return false;
    if (freq && p.frequencia !== freq) return false;
    const pctRest = p.valor_contratado_pi > 0 ? (p.saldo_valor_aprovado_pi / p.valor_contratado_pi) * 100 : 100;
    if (crit === 'esgotado' && pctRest > 0.1) return false;
    if (crit === 'critico' && pctRest > 20.0) return false;
    if (crit === 'disponivel' && pctRest <= 20.0) return false;
    if (q && !`${p.codigo} ${p.descricao} ${p.bloco}`.toLowerCase().includes(q.toLowerCase())) return false;
    return true;
  });

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2.5">
        <div className="relative w-72">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar produto ou descrição..." className={`${inputCls} pl-9`} />
        </div>
        <select value={bloco} onChange={(e) => setBloco(e.target.value)} className={`${inputCls} !w-44`}>
          <option value="">Todos os blocos</option>
          <option value="Etapa Inicial">Etapa Inicial</option>
          <option value="4ª e 5ª Etapas">4ª e 5ª Etapas</option>
          <option value="2ª Adequação">2ª Adequação</option>
        </select>
        <select value={freq} onChange={(e) => setFreq(e.target.value)} className={`${inputCls} !w-40`}>
          <option value="">Todas frequências</option>
          <option value="Mensal">Mensal</option>
          <option value="Por Demanda">Por Demanda</option>
        </select>
        <select value={crit} onChange={(e) => setCrit(e.target.value)} className={`${inputCls} !w-44`}>
          <option value="">Qualquer saldo</option>
          <option value="esgotado">Esgotados (0%)</option>
          <option value="critico">Críticos (&le; 20%)</option>
          <option value="disponivel">Com saldo (&gt; 20%)</option>
        </select>
        <span className="ml-auto text-xs font-medium text-slate-400">{filtered.length} itens exibidos</span>
      </div>

      <div className="rounded-2xl bg-white border border-slate-200/80 shadow-[0_1px_2px_rgba(15,23,42,0.03)] overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-[12.5px]">
            <thead>
              <tr className="border-b border-slate-100 bg-slate-50/70 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                <th className="px-4 py-3">Bloco</th>
                <th className="px-3 py-3">Produto</th>
                <th className="px-3 py-3">Descrição</th>
                <th className="px-3 py-3">Freq.</th>
                <th className="px-3 py-3 text-right">Qtde Contr.</th>
                <th className="px-3 py-3 text-right">P. Unit</th>
                <th className="px-3 py-3 text-right">Contratado (PI)</th>
                <th className="px-3 py-3 text-right">Aprovado 46ª</th>
                <th className="px-3 py-3 text-right">Pend. 47ª</th>
                <th className="px-3 py-3 text-right">Saldo Aprov.</th>
                <th className="px-4 py-3 w-32">Consumo</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.map((p) => {
                const pctCons = p.valor_contratado_pi > 0
                  ? Math.min(100, Math.max(0, (p.valor_acumulado_aprovado_pi / p.valor_contratado_pi) * 100))
                  : 0;
                const barCls = pctCons >= 98 ? 'bg-rose-500' : pctCons >= 80 ? 'bg-amber-500' : 'bg-slate-900';
                return (
                  <tr key={p.id} className="hover:bg-slate-50/60 transition-colors">
                    <td className="px-4 py-3 whitespace-nowrap">
                      <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600">{p.bloco}</span>
                    </td>
                    <td className="px-3 py-3 font-semibold text-slate-900 whitespace-nowrap">{p.codigo}</td>
                    <td className="px-3 py-3 text-slate-600 max-w-xs">{p.descricao}</td>
                    <td className="px-3 py-3 text-slate-500 whitespace-nowrap">{p.frequencia}</td>
                    <td className="px-3 py-3 text-right tabular-nums whitespace-nowrap">{fmtNum(p.qtd_contratada, 2)} {p.unidade}</td>
                    <td className="px-3 py-3 text-right tabular-nums text-slate-500 whitespace-nowrap">{fmtBRL(p.preco_unitario)}</td>
                    <td className="px-3 py-3 text-right tabular-nums whitespace-nowrap">{fmtBRL(p.valor_contratado_pi)}</td>
                    <td className="px-3 py-3 text-right tabular-nums text-slate-700 whitespace-nowrap">{fmtBRL(p.valor_acumulado_aprovado_pi)}</td>
                    <td className="px-3 py-3 text-right tabular-nums whitespace-nowrap">
                      {p.valor_pendente_47_pi > 0 ? <span className="font-semibold text-rose-600">{fmtBRL(p.valor_pendente_47_pi)}</span> : <span className="text-slate-300">—</span>}
                    </td>
                    <td className="px-3 py-3 text-right tabular-nums font-semibold text-slate-900 whitespace-nowrap">{fmtBRL(p.saldo_valor_aprovado_pi)}</td>
                    <td className="px-4 py-3">
                      <div className="text-[11px] font-semibold text-right tabular-nums text-slate-700 mb-1">{fmtNum(pctCons, 1)}%</div>
                      <div className="h-1.5 w-full rounded-full bg-slate-100 overflow-hidden">
                        <div className={`h-full rounded-full ${barCls}`} style={{ width: `${pctCons}%` }} />
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
