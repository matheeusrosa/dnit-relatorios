import React from 'react';
import { X } from 'lucide-react';

export function StatusBadge({ status }) {
  const s = (status || '').toLowerCase();
  let cls = 'bg-slate-100 text-slate-600 ring-slate-200/80';
  let dot = 'bg-slate-400';

  if (s.includes('aprovad') || s.includes('entregue') || s.includes('ativo') || s === 'medido' || s === 'ok') {
    cls = 'bg-emerald-50 text-emerald-700 ring-emerald-200/80';
    dot = 'bg-emerald-500';
  } else if (s.includes('pendente') || s.includes('esgotad') || s.includes('crític') || s.includes('critic') || s.includes('reprovad')) {
    cls = 'bg-rose-50 text-rose-700 ring-rose-200/80';
    dot = 'bg-rose-500';
  } else if (s.includes('zerad') || s.includes('revis') || s.includes('solicitad') || s.includes('alerta') || s.includes('analise') || s.includes('análise')) {
    cls = 'bg-amber-50 text-amber-700 ring-amber-200/80';
    dot = 'bg-amber-500';
  } else if (s.includes('elabora') || s.includes('pronto') || s.includes('inclu')) {
    cls = 'bg-blue-50 text-blue-700 ring-blue-200/80';
    dot = 'bg-blue-500';
  }

  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11.5px] font-medium ring-1 ring-inset whitespace-nowrap ${cls}`}>
      <span className={`h-1.5 w-1.5 rounded-full ${dot}`} />
      {status}
    </span>
  );
}

export function KpiCard({ label, value, foot, icon: Icon, tone = 'default' }) {
  const valueTone =
    tone === 'danger' ? 'text-rose-600' :
    tone === 'success' ? 'text-emerald-700' :
    tone === 'warning' ? 'text-amber-700' : 'text-slate-900';

  const iconWrap =
    tone === 'danger' ? 'bg-rose-50 text-rose-600' :
    tone === 'success' ? 'bg-emerald-50 text-emerald-600' :
    tone === 'warning' ? 'bg-amber-50 text-amber-600' : 'bg-slate-100 text-slate-600';

  return (
    <div className="rounded-2xl bg-white p-5 border border-slate-200/80 shadow-[0_1px_2px_rgba(15,23,42,0.03)] hover:border-slate-300/90 transition-colors">
      <div className="flex items-start justify-between gap-3">
        <span className="text-[12px] font-medium text-slate-500 leading-snug">{label}</span>
        {Icon && (
          <div className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${iconWrap}`}>
            <Icon className="h-4 w-4" />
          </div>
        )}
      </div>
      <div className={`mt-3 text-[22px] font-semibold tracking-tight tabular-nums ${valueTone}`}>
        {value}
      </div>
      {foot && <div className="mt-1.5 text-[12px] text-slate-500 leading-relaxed">{foot}</div>}
    </div>
  );
}

export function Modal({ open, title, subtitle, onClose, children, maxWidth = 'max-w-xl' }) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/30 backdrop-blur-[2px] p-4" onClick={onClose}>
      <div
        className={`w-full ${maxWidth} max-h-[90vh] flex flex-col rounded-2xl bg-white border border-slate-200 shadow-2xl`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4 border-b border-slate-100 px-6 py-4">
          <div>
            <h3 className="text-[15.5px] font-semibold text-slate-900">{title}</h3>
            {subtitle && <p className="mt-0.5 text-xs text-slate-500">{subtitle}</p>}
          </div>
          <button onClick={onClose} className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 transition-colors">
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="overflow-y-auto px-6 py-5">{children}</div>
      </div>
    </div>
  );
}

export function Drawer({ open, title, subtitle, onClose, children }) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-slate-900/25 backdrop-blur-[2px]" onClick={onClose}>
      <aside
        className="w-full max-w-2xl bg-white h-full border-l border-slate-200 shadow-2xl flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4 border-b border-slate-100 px-6 py-5">
          <div>
            <h2 className="text-[17px] font-semibold text-slate-900">{title}</h2>
            {subtitle && <p className="mt-0.5 text-xs text-slate-500">{subtitle}</p>}
          </div>
          <button onClick={onClose} className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 transition-colors">
            <X className="h-5 w-5" />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto px-6 py-5">{children}</div>
      </aside>
    </div>
  );
}

export const inputCls =
  'w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-[13px] text-slate-900 placeholder:text-slate-400 focus:border-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900/10 transition-all';

export const btnPrimary =
  'inline-flex items-center justify-center gap-2 rounded-lg bg-slate-900 px-3.5 py-2 text-[13px] font-medium text-white hover:bg-slate-800 active:scale-[0.99] transition-all cursor-pointer';

export const btnOutline =
  'inline-flex items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-[13px] font-medium text-slate-700 hover:bg-slate-50 hover:border-slate-300 active:scale-[0.99] transition-all cursor-pointer';
