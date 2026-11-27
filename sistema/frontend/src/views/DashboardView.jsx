import React from 'react';
import {
  AreaChart,
  Area,
  BarChart,
  Bar,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Line,
  ComposedChart,
} from 'recharts';
import {
  Wallet,
  CheckCircle2,
  Scale,
  AlertTriangle,
  Clock,
  Layers,
  ArrowRight,
  Info,
  AlertOctagon,
} from 'lucide-react';
import { KpiCard, StatusBadge } from '../components/UI';
import { fmtBRL, fmtBRLCompact, fmtNum } from '../lib/api';

function CurvaSTooltip({ active, payload }) {
  if (!active || !payload?.length) return null;
  const d = payload[0].payload;
  const pct = d.global_pi ? ((d.acum_pi / d.global_pi) * 100).toFixed(1) : '0.0';
  return (
    <div className="rounded-xl border border-slate-200 bg-white/95 backdrop-blur-md px-3.5 py-2.5 shadow-lg text-xs">
      <div className="font-semibold text-slate-900 mb-1">
        {d.numero}ª Medição ({d.mes_label}) • {d.status}
      </div>
      <div className="space-y-0.5 text-slate-600 tabular-nums">
        <div>Acumulado PI: <b className="text-slate-900">{fmtBRL(d.acum_pi)}</b> ({pct}%)</div>
        <div>Valor do Mês PI: <b className="text-slate-900">{fmtBRL(d.mes_pi)}</b></div>
        <div>Global Vigente: {fmtBRL(d.global_pi)}</div>
      </div>
    </div>
  );
}

function MensalTooltip({ active, payload }) {
  if (!active || !payload?.length) return null;
  const d = payload[0].payload;
  return (
    <div className="rounded-xl border border-slate-200 bg-white/95 backdrop-blur-md px-3.5 py-2.5 shadow-lg text-xs">
      <div className="font-semibold text-slate-900 mb-1">
        {d.numero}ª Medição — {d.mes_label}
      </div>
      <div className="space-y-0.5 text-slate-600 tabular-nums">
        <div>Status: <b className="text-slate-900">{d.status}</b></div>
        <div>Valor PI: <b className="text-slate-900">{fmtBRL(d.mes_pi)}</b></div>
        <div>Estimado PI+R: <b className="text-slate-900">{fmtBRL(d.mes_pir)}</b></div>
      </div>
    </div>
  );
}

export default function DashboardView({ data, onNavigate }) {
  if (!data) {
    return (
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 animate-pulse">
        {[1, 2, 3, 4, 5, 6].map((i) => (
          <div key={i} className="h-32 rounded-2xl bg-white border border-slate-200/70" />
        ))}
      </div>
    );
  }

  const { kpis: k, alertas, blocos, produtos_criticos, serie_medicoes } = data;

  return (
    <div className="space-y-6">
      {/* Governance Alerts */}
      {alertas?.length > 0 && (
        <div className="space-y-2.5">
          {alertas.map((a, idx) => {
            const isCrit = a.nivel === 'critico';
            const isWarn = a.nivel === 'alerta';
            const cls = isCrit
              ? 'bg-rose-50/70 border-rose-200/80 text-rose-900'
              : isWarn
              ? 'bg-amber-50/70 border-amber-200/80 text-amber-900'
              : 'bg-slate-50 border-slate-200/80 text-slate-800';
            const Icon = isCrit ? AlertOctagon : isWarn ? AlertTriangle : Info;
            const iconCol = isCrit ? 'text-rose-600' : isWarn ? 'text-amber-600' : 'text-slate-500';
            return (
              <div key={idx} className={`flex items-start gap-3 rounded-xl border px-4 py-3 text-[13px] ${cls}`}>
                <Icon className={`mt-0.5 h-4 w-4 shrink-0 ${iconCol}`} />
                <div>
                  <span className="font-semibold">{a.titulo}: </span>
                  <span className="opacity-90">{a.texto}</span>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
        <KpiCard
          label="Valor Global Vigente (PI)"
          value={fmtBRL(k.valor_global_pi)}
          foot="Contrato 393/2022 + 4ª/5ª Etapas + 2ª Adequação"
          icon={Wallet}
        />
        <KpiCard
          label={`Acumulado Aprovado (${k.ultima_aprovada_num}ª – ${k.ultima_aprovada_label})`}
          value={fmtBRL(k.acumulado_aprovado_pi)}
          foot={<span><b className="text-emerald-700">{fmtNum(k.pct_executado, 2)}%</b> executado • {k.qtd_aprovadas} medições fechadas</span>}
          icon={CheckCircle2}
          tone="success"
        />
        <KpiCard
          label="Saldo Contratual Aprovado (PI)"
          value={fmtBRL(k.saldo_global_pi)}
          foot={`Média últimos 6 meses: ${fmtBRL(k.media_6m_pi)}/mês (PI)`}
          icon={Scale}
        />
        <KpiCard
          label="Saldo de Empenho Disponível"
          value={fmtBRL(k.empenho_saldo)}
          foot={k.empenho_saldo <= 0 ? 'Sem saldo de empenho — faturamento travado' : 'Disponível para liquidação'}
          icon={AlertTriangle}
          tone={k.empenho_saldo <= 0 ? 'danger' : 'success'}
        />
        <KpiCard
          label="47ª Medição Pendente (Jun/2026)"
          value={fmtBRL(k.pendente_pi)}
          foot={<span>Estimado PI+R (×{k.fator_reajuste}): <b className="text-slate-700">{fmtBRL(k.pendente_pir)}</b></span>}
          icon={Clock}
          tone="warning"
        />
        <KpiCard
          label="Passivo / Prateleira Total (PI+R)"
          value={fmtBRL(k.prateleira_pir)}
          foot={`${k.prateleira_qtd} item(ns) represados • Base PI: ${fmtBRL(k.prateleira_pi)}`}
          icon={Layers}
          tone="danger"
        />
      </div>

      {/* Curva S + Consumo por Bloco */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-5">
        <div className="xl:col-span-2 rounded-2xl bg-white border border-slate-200/80 p-6 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
          <div className="flex flex-wrap items-start justify-between gap-3 mb-5">
            <div>
              <h3 className="text-[15px] font-semibold text-slate-900">Curva S — Evolução Acumulada (PI)</h3>
              <p className="text-xs text-slate-500 mt-0.5">Teto global vigente × acumulado executado desde ago/2022</p>
            </div>
            <div className="flex items-center gap-4 text-[11.5px] text-slate-500">
              <span className="inline-flex items-center gap-1.5"><i className="h-2 w-2 rounded-full bg-slate-900" /> Acumulado</span>
              <span className="inline-flex items-center gap-1.5"><i className="h-2 w-2 rounded-full bg-slate-300" /> Global Vigente</span>
            </div>
          </div>
          <div className="h-[280px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={serie_medicoes} margin={{ top: 8, right: 12, left: 4, bottom: 4 }}>
                <defs>
                  <linearGradient id="acumFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#0F172A" stopOpacity={0.14} />
                    <stop offset="100%" stopColor="#0F172A" stopOpacity={0.01} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#F1F5F9" vertical={false} />
                <XAxis dataKey="mes_label" tick={{ fontSize: 11, fill: '#64748B' }} axisLine={false} tickLine={false} minTickGap={34} />
                <YAxis tickFormatter={fmtBRLCompact} tick={{ fontSize: 11, fill: '#64748B' }} axisLine={false} tickLine={false} width={64} />
                <Tooltip content={<CurvaSTooltip />} />
                <Line type="stepAfter" dataKey="global_pi" stroke="#CBD5E1" strokeWidth={1.8} strokeDasharray="5 4" dot={false} />
                <Area type="monotone" dataKey="acum_pi" stroke="#0F172A" strokeWidth={2.2} fill="url(#acumFill)" activeDot={{ r: 5, fill: '#0F172A', stroke: '#fff', strokeWidth: 2 }} />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-2xl bg-white border border-slate-200/80 p-6 shadow-[0_1px_2px_rgba(15,23,42,0.03)] flex flex-col">
          <div className="mb-5">
            <h3 className="text-[15px] font-semibold text-slate-900">Consumo por Bloco Contratual</h3>
            <p className="text-xs text-slate-500 mt-0.5">Base oficial: 46ª Medição (Mai/2026)</p>
          </div>
          <div className="space-y-4 flex-1">
            {blocos.map((b) => {
              const barColor = b.pct >= 90 ? 'bg-rose-500' : b.pct >= 75 ? 'bg-amber-500' : 'bg-slate-900';
              return (
                <div key={b.bloco} className="rounded-xl border border-slate-100 bg-slate-50/60 p-4">
                  <div className="flex items-center justify-between text-[13px] font-semibold text-slate-900">
                    <span>{b.bloco}</span>
                    <span className="tabular-nums">{fmtNum(b.pct, 1)}%</span>
                  </div>
                  <div className="mt-2 h-1.5 w-full rounded-full bg-slate-200/80 overflow-hidden">
                    <div className={`h-full rounded-full ${barColor}`} style={{ width: `${Math.min(100, b.pct)}%` }} />
                  </div>
                  <div className="mt-2.5 flex justify-between text-[11.5px] text-slate-500 tabular-nums">
                    <span>Aprovado: <b className="text-slate-700">{fmtBRL(b.aprovado)}</b></span>
                    <span>Saldo: <b className="text-slate-700">{fmtBRL(b.saldo)}</b></span>
                  </div>
                  <div className="mt-1 text-[11px] text-slate-400 tabular-nums">
                    Contratado: {fmtBRL(b.contratado)}
                    {b.pendente > 0 && <span className="text-rose-600 font-medium"> • Pend. 47ª: {fmtBRL(b.pendente)}</span>}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Faturamento Mensal */}
      <div className="rounded-2xl bg-white border border-slate-200/80 p-6 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
        <div className="flex flex-wrap items-start justify-between gap-3 mb-5">
          <div>
            <h3 className="text-[15px] font-semibold text-slate-900">Faturamento Mensal por Medição (01ª até a mais recente — PI)</h3>
            <p className="text-xs text-slate-500 mt-0.5">Histórico completo das medições oficiais — passe o mouse para inspecionar PI e PI+R</p>
          </div>
          <div className="flex items-center gap-4 text-[11.5px] text-slate-500">
            <span className="inline-flex items-center gap-1.5"><i className="h-2 w-2 rounded-full bg-slate-800" /> Aprovada</span>
            <span className="inline-flex items-center gap-1.5"><i className="h-2 w-2 rounded-full bg-amber-400" /> Zerada</span>
            <span className="inline-flex items-center gap-1.5"><i className="h-2 w-2 rounded-full bg-rose-500" /> Pendente Empenho</span>
          </div>
        </div>
        <div className="h-[250px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={serie_medicoes} margin={{ top: 8, right: 12, left: 4, bottom: 4 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#F1F5F9" vertical={false} />
              <XAxis dataKey="label" tick={{ fontSize: 10.5, fill: '#64748B' }} axisLine={false} tickLine={false} interval={1} />
              <YAxis tickFormatter={fmtBRLCompact} tick={{ fontSize: 11, fill: '#64748B' }} axisLine={false} tickLine={false} width={64} />
              <Tooltip content={<MensalTooltip />} cursor={{ fill: '#F8FAFC' }} />
              <Bar dataKey="mes_pi" radius={[4, 4, 0, 0]} maxBarSize={20}>
                {serie_medicoes.map((entry, idx) => {
                  const fill =
                    entry.status === 'Zerada' ? '#F59E0B' :
                    entry.status !== 'Aprovada' ? '#E11D48' : '#1E293B';
                  return <Cell key={idx} fill={fill} />;
                })}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Produtos Críticos */}
      <div className="rounded-2xl bg-white border border-slate-200/80 shadow-[0_1px_2px_rgba(15,23,42,0.03)] overflow-hidden">
        <div className="flex items-center justify-between gap-4 px-6 py-4 border-b border-slate-100">
          <div>
            <h3 className="text-[15px] font-semibold text-slate-900">Produtos com Saldo Crítico ou Esgotado (&le; 20% restante)</h3>
            <p className="text-xs text-slate-500 mt-0.5">Monitoramento preventivo para planejamento de adequações</p>
          </div>
          <button
            onClick={() => onNavigate('saldos')}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700 hover:text-slate-950 cursor-pointer"
          >
            Ver mapa completo <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-[13px]">
            <thead>
              <tr className="border-b border-slate-100 bg-slate-50/70 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                <th className="px-6 py-3">Bloco</th>
                <th className="px-4 py-3">Produto</th>
                <th className="px-4 py-3">Descrição</th>
                <th className="px-4 py-3 text-right">Saldo Qtde</th>
                <th className="px-4 py-3 text-right">Saldo Valor (PI)</th>
                <th className="px-6 py-3 text-right">Restante</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {produtos_criticos.map((p, i) => (
                <tr key={i} className="hover:bg-slate-50/60 transition-colors">
                  <td className="px-6 py-3 whitespace-nowrap"><span className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600">{p.bloco}</span></td>
                  <td className="px-4 py-3 font-semibold text-slate-900 whitespace-nowrap">{p.codigo}</td>
                  <td className="px-4 py-3 text-slate-600 max-w-md truncate">{p.descricao}</td>
                  <td className="px-4 py-3 text-right tabular-nums text-slate-700 whitespace-nowrap">{fmtNum(p.saldo_qtd, 2)} {p.unidade}</td>
                  <td className="px-4 py-3 text-right tabular-nums font-medium text-slate-900 whitespace-nowrap">{fmtBRL(p.saldo_valor)}</td>
                  <td className="px-6 py-3 text-right whitespace-nowrap">
                    <StatusBadge status={p.pct_restante <= 0.1 ? 'Esgotado' : `${fmtNum(p.pct_restante, 1)}% Crítico`} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
