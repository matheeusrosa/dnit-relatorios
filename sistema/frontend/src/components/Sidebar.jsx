import React from 'react';
import {
  LayoutDashboard,
  FileSpreadsheet,
  BarChart3,
  Package,
  CreditCard,
  ClipboardCheck,
  ShieldCheck,
  Building2,
  FolderCheck,
} from 'lucide-react';

const NAV_GROUPS = [
  {
    label: 'Governança',
    items: [
      { id: 'dashboard', label: 'Visão Executiva', icon: LayoutDashboard },
      { id: 'dossie', label: 'Fechamento 47ª (OneDrive)', icon: FolderCheck },
      { id: 'medicoes', label: 'Medições (01ª–47ª+)', icon: FileSpreadsheet },
      { id: 'saldos', label: 'Saldos por Produto', icon: BarChart3 },
    ],
  },
  {
    label: 'Financeiro & Passivo',
    items: [
      { id: 'prateleira', label: 'Prateleira & Simulador', icon: Package },
      { id: 'empenhos', label: 'Empenhos (NE)', icon: CreditCard },
    ],
  },
  {
    label: 'Operação & Qualidade',
    items: [
      { id: 'relatorios', label: 'Relatórios & Obras', icon: ClipboardCheck },
      { id: 'auditor', label: 'Auditor de Planilha', icon: ShieldCheck },
    ],
  },
];

export default function Sidebar({ currentView, onSelect, kpis }) {
  const empenhoZero = kpis && kpis.empenho_saldo <= 0;

  return (
    <aside className="fixed inset-y-0 left-0 z-30 flex w-[264px] flex-col border-r border-slate-200/80 bg-white">
      {/* Brand */}
      <div className="flex items-center gap-3 px-5 pt-5 pb-4">
        <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-slate-900 text-white shadow-sm">
          <Building2 className="h-4.5 w-4.5" />
        </div>
        <div>
          <div className="text-[15px] font-semibold tracking-tight text-slate-900 leading-tight">
            SGM-DNIT
          </div>
          <div className="text-[11px] font-medium text-slate-400">
            UL Altamira • BR-230/PA
          </div>
        </div>
      </div>

      {/* Active Contract Card */}
      <div className="mx-4 mb-3 rounded-xl border border-slate-200/80 bg-slate-50/70 px-3.5 py-2.5">
        <div className="flex items-center justify-between">
          <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
            Contrato Ativo
          </span>
          <span className="inline-flex h-2 w-2 rounded-full bg-emerald-500" title="Vigente" />
        </div>
        <div className="mt-0.5 text-[13.5px] font-semibold text-slate-900">
          393/2022 – Lote 02
        </div>
        <div className="text-[11.5px] text-slate-500">Consórcio Magna/Enecon</div>
      </div>

      {/* Navigation */}
      <nav className="flex-1 overflow-y-auto px-3 py-2 space-y-5">
        {NAV_GROUPS.map((group) => (
          <div key={group.label}>
            <div className="px-3 pb-1.5 text-[10.5px] font-semibold uppercase tracking-wider text-slate-400">
              {group.label}
            </div>
            <div className="space-y-0.5">
              {group.items.map((item) => {
                const Icon = item.icon;
                const active = currentView === item.id;
                return (
                  <button
                    key={item.id}
                    onClick={() => onSelect(item.id)}
                    className={`group relative flex w-full items-center justify-between rounded-xl px-3 py-2 text-[13.5px] transition-all cursor-pointer ${
                      active
                        ? 'bg-slate-100/90 font-semibold text-slate-900'
                        : 'font-medium text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                    }`}
                  >
                    {active && (
                      <span className="absolute left-0 top-2 bottom-2 w-[3px] rounded-r-full bg-slate-900" />
                    )}
                    <span className="flex items-center gap-2.5">
                      <Icon
                        className={`h-[17px] w-[17px] transition-colors ${
                          active ? 'text-slate-900' : 'text-slate-400 group-hover:text-slate-600'
                        }`}
                      />
                      <span>{item.label}</span>
                    </span>
                    {item.id === 'empenhos' && empenhoZero && (
                      <span className="h-2 w-2 rounded-full bg-rose-500" title="Sem saldo de empenho" />
                    )}
                    {item.id === 'prateleira' && kpis?.prateleira_qtd > 0 && (
                      <span className="rounded-full bg-rose-50 px-1.5 py-0.5 text-[10.5px] font-semibold text-rose-600 tabular-nums">
                        {kpis.prateleira_qtd}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </nav>

      {/* Footer Profile */}
      <div className="border-t border-slate-100 p-4">
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-slate-100 text-xs font-semibold text-slate-700 border border-slate-200">
            MR
          </div>
          <div className="min-w-0">
            <div className="truncate text-[13px] font-semibold text-slate-900">
              Matheus N. Rosa
            </div>
            <div className="truncate text-[11px] text-slate-500">
              Gestão de Relatórios
            </div>
          </div>
        </div>
      </div>
    </aside>
  );
}
