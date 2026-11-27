import React, { useEffect, useRef, useState } from 'react';
import { UploadCloud, ShieldCheck, Loader2, CheckCircle2, AlertTriangle, XCircle } from 'lucide-react';
import { StatusBadge, btnPrimary } from '../components/UI';
import { apiFetch, fmtBRL } from '../lib/api';

export default function AuditorView({ onToast }) {
  const [history, setHistory] = useState([]);
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);
  const [dragOver, setDragOver] = useState(false);
  const fileRef = useRef(null);

  const loadHistory = async () => {
    const data = await apiFetch('/api/auditorias');
    setHistory(data);
    if (!result && data.length > 0 && data[0].resultado?.checks) {
      setResult(data[0].resultado);
    }
  };

  useEffect(() => { loadHistory(); }, []);

  const runPreset47 = async () => {
    setLoading(true);
    try {
      const res = await apiFetch('/api/auditar', {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ preset: '47' }),
      });
      setResult(res);
      onToast('Auditoria da 47ª Medição concluída e salva em 03_AUDITORIAS/', 'success');
      loadHistory();
    } catch (e) {
      onToast(e.message, 'error');
    } finally {
      setLoading(false);
    }
  };

  const runFile = async (file) => {
    if (!file) return;
    setLoading(true);
    try {
      const fd = new FormData();
      fd.append('file', file);
      const res = await apiFetch('/api/auditar', { method: 'POST', body: fd });
      setResult(res);
      onToast(`Auditoria de ${file.name} concluída!`, 'success');
      loadHistory();
    } catch (e) {
      onToast(e.message, 'error');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="rounded-2xl bg-white border border-slate-200/80 p-6 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
          <h3 className="text-[15px] font-semibold text-slate-900">Auditoria Automática Pré-Envio DNIT</h3>
          <p className="text-xs text-slate-500 mt-1 mb-4">
            Verifica 10 regras de conformidade: nº medição, período, #REF!, extenso, resíduos de contratos antigos, continuidade e memórias de cálculo.
          </p>

          <div
            onClick={() => fileRef.current?.click()}
            onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
            onDragLeave={() => setDragOver(false)}
            onDrop={(e) => { e.preventDefault(); setDragOver(false); runFile(e.dataTransfer.files?.[0]); }}
            className={`flex flex-col items-center justify-center rounded-xl border-2 border-dashed p-8 text-center transition-all cursor-pointer ${
              dragOver ? 'border-slate-900 bg-slate-50' : 'border-slate-200 bg-slate-50/50 hover:border-slate-400'
            }`}
          >
            <UploadCloud className="h-9 w-9 text-slate-400 mb-2.5" />
            <div className="text-sm font-semibold text-slate-900">Arraste uma planilha Excel (.xlsx) aqui</div>
            <div className="text-xs text-slate-500 mt-0.5">ou clique para selecionar do computador</div>
            <input ref={fileRef} type="file" accept=".xlsx" hidden onChange={(e) => { runFile(e.target.files?.[0]); e.target.value = ''; }} />
          </div>

          <div className="mt-4 flex justify-center">
            <button onClick={runPreset47} disabled={loading} className={btnPrimary}>
              {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <ShieldCheck className="h-4 w-4" />}
              Auditar 47ª Medição (Jun/2026) Agora
            </button>
          </div>
        </div>

        <div className="rounded-2xl bg-white border border-slate-200/80 p-6 shadow-[0_1px_2px_rgba(15,23,42,0.03)] flex flex-col">
          <h3 className="text-[15px] font-semibold text-slate-900">Histórico de Auditorias</h3>
          <p className="text-xs text-slate-500 mt-1 mb-4">Relatórios salvos automaticamente na pasta <code className="rounded bg-slate-100 px-1.5 py-0.5 text-[11px]">03_AUDITORIAS/</code></p>
          <div className="space-y-2 overflow-y-auto max-h-60 flex-1">
            {history.map((a) => (
              <div
                key={a.id}
                onClick={() => setResult(a.resultado)}
                className="flex items-center justify-between gap-3 rounded-xl border border-slate-100 bg-slate-50/70 px-3.5 py-2.5 hover:bg-slate-100/80 transition-colors cursor-pointer"
              >
                <div className="min-w-0">
                  <div className="truncate text-[13px] font-semibold text-slate-900">{a.arquivo_nome}</div>
                  <div className="text-[11px] text-slate-500">{a.criado_em} • {a.medicao_detectada}</div>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  {a.total_erros_criticos > 0 && <span className="rounded-full bg-rose-50 px-2 py-0.5 text-[11px] font-semibold text-rose-700">{a.total_erros_criticos} Crít.</span>}
                  {a.total_alertas > 0 && <span className="rounded-full bg-amber-50 px-2 py-0.5 text-[11px] font-semibold text-amber-700">{a.total_alertas} Alerta</span>}
                  <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-700">{a.total_ok} OK</span>
                </div>
              </div>
            ))}
            {!history.length && <div className="text-xs text-slate-400 py-8 text-center">Nenhuma auditoria registrada ainda.</div>}
          </div>
        </div>
      </div>

      {result?.checks && (
        <div className="rounded-2xl bg-white border border-slate-200/80 shadow-[0_1px_2px_rgba(15,23,42,0.03)] overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-4 px-6 py-4 border-b border-slate-100">
            <div>
              <h3 className="text-[15px] font-semibold text-slate-900">{result.arquivo_nome}</h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Valor PI: <b className="text-slate-800">{fmtBRL(result.valor_mes_pi)}</b> • {result.data_auditoria} • {result.total_erros_criticos} Crítico(s), {result.total_alertas} Alerta(s), {result.total_ok} OK
              </p>
            </div>
            <StatusBadge status={result.status_geral} />
          </div>

          <div className="divide-y divide-slate-100">
            {result.checks.map((c) => {
              const Icon = c.severidade === 'CRITICO' ? XCircle : c.severidade === 'ALERTA' ? AlertTriangle : CheckCircle2;
              const col = c.severidade === 'CRITICO' ? 'text-rose-500' : c.severidade === 'ALERTA' ? 'text-amber-500' : 'text-emerald-500';
              return (
                <div key={c.codigo} className="flex items-start gap-4 px-6 py-4 hover:bg-slate-50/40">
                  <Icon className={`h-5 w-5 shrink-0 mt-0.5 ${col}`} />
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-[11.5px] font-semibold text-slate-400">{c.codigo}</span>
                      <span className="text-[13.5px] font-semibold text-slate-900">{c.titulo}</span>
                      <StatusBadge status={c.severidade} />
                    </div>
                    <p className="mt-1 text-[13px] text-slate-600 leading-relaxed">{c.detalhes}</p>
                    {c.acao && (
                      <p className="mt-1.5 text-xs text-slate-800 bg-slate-50 rounded-lg px-3 py-1.5 border border-slate-100">
                        <span className="font-semibold">Ação recomendada:</span> {c.acao}
                      </p>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
