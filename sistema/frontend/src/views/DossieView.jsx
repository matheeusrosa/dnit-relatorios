import React, { useCallback, useEffect, useState } from 'react';
import {
  FolderCheck,
  RefreshCw,
  CheckCircle2,
  Clock,
  AlertTriangle,
  FileText,
  FileWarning,
  FolderOpen,
} from 'lucide-react';
import { KpiCard, btnOutline, btnPrimary, inputCls } from '../components/UI';
import { apiFetch, fmtBRL } from '../lib/api';

function DossieBadge({ status }) {
  const s = (status || '').toLowerCase();
  if (s.includes('pasta final')) {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11.5px] font-medium text-emerald-700 ring-1 ring-inset ring-emerald-200">
        <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
        Pronto na Pasta Final
      </span>
    );
  }
  if (s.includes('mover')) {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11.5px] font-medium text-emerald-700 ring-1 ring-inset ring-emerald-200">
        <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
        Pronto (Mover p/ Entrega)
      </span>
    );
  }
  if (s.includes('andamento')) {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-50 px-2.5 py-0.5 text-[11.5px] font-medium text-amber-700 ring-1 ring-inset ring-amber-200">
        <span className="h-1.5 w-1.5 rounded-full bg-amber-500" />
        Em Andamento (Falta PDF)
      </span>
    );
  }
  if (s.includes('verificar')) {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full bg-blue-50 px-2.5 py-0.5 text-[11.5px] font-medium text-blue-700 ring-1 ring-inset ring-blue-200">
        <span className="h-1.5 w-1.5 rounded-full bg-blue-500" />
        Verificar Demanda/Projeto
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full bg-rose-50 px-2.5 py-0.5 text-[11.5px] font-medium text-rose-700 ring-1 ring-inset ring-rose-200">
      <span className="h-1.5 w-1.5 rounded-full bg-rose-500" />
      Falta Fazer
    </span>
  );
}

export default function DossieView({ onToast }) {
  const [medNum, setMedNum] = useState(47);
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(false);

  const load = useCallback(
    async (num = medNum, sync = 0) => {
      setLoading(true);
      try {
        const res = await apiFetch(`/api/dossie/${num}?sync=${sync}`);
        setData(res);
        if (sync === 1) {
          onToast(`Pasta OneDrive sincronizada para a ${num}ª Medição (${res.concluidos}/${res.total_produtos} prontos)!`, 'success');
        }
      } catch (e) {
        onToast('Erro ao ler pasta do OneDrive: ' + e.message, 'error');
      } finally {
        setLoading(false);
      }
    },
    [medNum, onToast]
  );

  useEffect(() => {
    load(medNum, 0);
  }, [medNum, load]);

  const c = data?.contagem || {};
  const faltamTotal = (c.falta || 0) + (c.andamento || 0) + (c.verificar || 0);

  return (
    <div className="space-y-5">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <select
            className={`${inputCls} !w-auto min-w-[330px] font-medium`}
            value={medNum}
            onChange={(e) => setMedNum(Number(e.target.value))}
          >
            <option value={47}>47ª Medição — Jun/2026 (Em Fechamento)</option>
            <option value={46}>46ª Medição — Mai/2026 (Última Aprovada / Referência)</option>
            <option value={48}>48ª — Jul/2026 (Relatórios Adiantados / Sem Medição)</option>
            <option value={49}>49ª — Ago/2026 (Relatórios Adiantados / Sem Medição)</option>
            <option value={50}>50ª — Set/2026 (Relatórios Adiantados / Sem Medição)</option>
            <option value={51}>51ª — Out/2026 (Relatórios Adiantados / Sem Medição)</option>
            <option value={52}>52ª — Nov/2026 (Mês Atual / Sem Medição)</option>
          </select>
          {data && (
            <span className="text-xs text-slate-500">
              Última leitura: <b>{data.sincronizado_em}</b>
            </span>
          )}
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => load(medNum, 0)}
            disabled={loading}
            className={btnOutline}
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            Recarregar
          </button>
          <button
            onClick={() => load(medNum, 1)}
            disabled={loading}
            className={btnPrimary}
          >
            <FolderCheck className="h-3.5 w-3.5" />
            Sincronizar OneDrive &amp; Checklist
          </button>
        </div>
      </div>

      {/* KPIs */}
      {data && (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <KpiCard
              label={`Progresso — ${data.medicao_num}ª (${data.mes_label})`}
              value={`${data.concluidos} / ${data.total_produtos} (${data.pct_conclusao}%)`}
              foot={`Valor PI pronto: ${fmtBRL(data.valor_pronto_pi)} de ${fmtBRL(data.valor_total_pi)}`}
              icon={CheckCircle2}
              tone={data.pct_conclusao >= 100 ? 'success' : 'default'}
            />
            <KpiCard
              label="Em Andamento (Falta PDF)"
              value={String(c.andamento || 0)}
              foot="Arquivo .docx já salvo — basta finalizar e exportar PDF"
              icon={Clock}
              tone={(c.andamento || 0) > 0 ? 'warning' : 'default'}
            />
            <KpiCard
              label="Faltam Fazer (Rotina)"
              value={String(c.falta || 0)}
              foot="Ainda sem arquivo do mês na pasta 00_2026"
              icon={FileWarning}
              tone={(c.falta || 0) > 0 ? 'danger' : 'success'}
            />
            <KpiCard
              label="Demandas Especiais a Conferir"
              value={String(c.verificar || 0)}
              foot="Projetos/Estudos por demanda (ex: 15E, 17D) no Boletim"
              icon={AlertTriangle}
              tone={(c.verificar || 0) > 0 ? 'warning' : 'default'}
            />
          </div>

          {/* Delivery folder banner */}
          <div
            className={`rounded-2xl border px-5 py-3.5 flex items-start gap-3 text-[13px] ${
              data.pasta_entrega_existe
                ? 'border-emerald-200 bg-emerald-50/60 text-emerald-900'
                : 'border-amber-200 bg-amber-50/70 text-amber-900'
            }`}
          >
            <FolderOpen className="h-4.5 w-4.5 shrink-0 mt-0.5" />
            <div>
              <div className="font-semibold">
                {data.pasta_entrega_existe
                  ? `Pasta final de entrega encontrada: ${data.pasta_entrega_caminho}`
                  : `Pasta final de entrega ainda não criada em RELÁTORIOS PRONTOS PARA ENTREGA`}
              </div>
              <div className="text-xs opacity-85 mt-0.5">
                {data.pasta_entrega_existe
                  ? 'Os PDFs aprovados estão organizados na pasta de entrega da medição.'
                  : `Quando fechar os PDFs, crie a pasta "${data.pasta_entrega_caminho}" seguindo o mesmo padrão da 46º MP - MAI 26.`}
              </div>
            </div>
          </div>

          {/* Main Product Table */}
          <div className="rounded-2xl bg-white border border-slate-200/80 shadow-[0_1px_2px_rgba(15,23,42,0.03)] overflow-hidden">
            <div className="flex flex-wrap items-center justify-between gap-4 px-6 py-4 border-b border-slate-100">
              <div>
                <h3 className="text-[15px] font-semibold text-slate-900">
                  Raio-X dos Produtos — {data.medicao_num}ª Medição ({data.mes_label})
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Monitoramento direto de <code className="text-slate-700">09 - RELATÓRIO MENSAL - ATM</code> • {faltamTotal} pendência(s) restante(s)
                </p>
              </div>
              <div className="w-52">
                <div className="flex justify-between text-[11.5px] font-semibold text-slate-600 mb-1">
                  <span>Conclusão</span>
                  <span>{data.pct_conclusao}%</span>
                </div>
                <div className="h-2 w-full rounded-full bg-slate-100 overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all ${
                      data.pct_conclusao >= 100 ? 'bg-emerald-500' : 'bg-slate-900'
                    }`}
                    style={{ width: `${data.pct_conclusao}%` }}
                  />
                </div>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-[13px]">
                <thead>
                  <tr className="border-b border-slate-100 bg-slate-50/70 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                    <th className="px-4 py-3">Produto</th>
                    <th className="px-4 py-3 text-right">Valor PI</th>
                    <th className="px-4 py-3">DOCX (Edição)</th>
                    <th className="px-4 py-3">PDF (Entrega)</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3">Próxima Ação / Alertas</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {data.itens.map((it) => (
                    <tr key={it.codigo} className="hover:bg-slate-50/60 align-top">
                      <td className="px-4 py-3.5">
                        <div className="font-semibold text-slate-900">{it.codigo}</div>
                        <div className="text-xs text-slate-500 max-w-[260px] mt-0.5">{it.descricao}</div>
                        <div className="text-[11px] text-slate-400 mt-0.5">
                          {it.qtd_mes} {it.unidade} • {it.tipo}
                        </div>
                      </td>
                      <td className="px-4 py-3.5 text-right font-semibold tabular-nums whitespace-nowrap text-slate-900">
                        {fmtBRL(it.valor_mes_pi)}
                      </td>
                      <td className="px-4 py-3.5">
                        {it.docx.length > 0 ? (
                          it.docx.map((f) => (
                            <div key={f.nome} className="mb-1">
                              <div className="inline-flex items-center gap-1 text-xs font-medium text-slate-800">
                                <FileText className="h-3.5 w-3.5 text-blue-600 shrink-0" />
                                <span className="break-all">{f.nome}</span>
                              </div>
                              <div className="text-[11px] text-slate-400 pl-4">
                                {f.tamanho_mb} MB • {f.modificado}
                              </div>
                            </div>
                          ))
                        ) : (
                          <span className="text-xs text-slate-400">—</span>
                        )}
                      </td>
                      <td className="px-4 py-3.5">
                        {it.entrega.length > 0 ? (
                          it.entrega.map((f) => (
                            <div key={f.nome} className="mb-1">
                              <div className="text-xs font-semibold text-emerald-700 break-all">{f.nome}</div>
                              <div className="text-[11px] text-emerald-600/80">Na pasta final ({f.tamanho_mb} MB)</div>
                            </div>
                          ))
                        ) : it.pdf.length > 0 ? (
                          it.pdf.map((f) => (
                            <div key={f.nome} className="mb-1">
                              <div className="text-xs font-semibold text-emerald-700 break-all">{f.nome}</div>
                              <div className="text-[11px] text-slate-400">
                                {f.tamanho_mb} MB • {f.modificado}
                              </div>
                            </div>
                          ))
                        ) : (
                          <span className="text-xs text-rose-500 font-medium">Sem PDF</span>
                        )}
                      </td>
                      <td className="px-4 py-3.5">
                        <DossieBadge status={it.status} />
                      </td>
                      <td className="px-4 py-3.5 max-w-[340px]">
                        <div className="text-xs text-slate-700 leading-relaxed">{it.acao}</div>
                        {it.alerta_planilha && (
                          <div className="mt-1.5 rounded-lg bg-amber-50 border border-amber-200/80 px-2.5 py-1.5 text-[11.5px] text-amber-800">
                            <b>Atenção Planilha:</b> {it.alerta_planilha}
                          </div>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
