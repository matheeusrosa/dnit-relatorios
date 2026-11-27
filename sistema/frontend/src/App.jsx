import React, { useCallback, useEffect, useState } from 'react';
import { Download, Database, RefreshCw } from 'lucide-react';
import Sidebar from './components/Sidebar';
import { btnOutline, btnPrimary } from './components/UI';
import { apiFetch } from './lib/api';

import DashboardView from './views/DashboardView';
import DossieView from './views/DossieView';
import MedicoesView from './views/MedicoesView';
import SaldosView from './views/SaldosView';
import PrateleiraView from './views/PrateleiraView';
import EmpenhosView from './views/EmpenhosView';
import RelatoriosView from './views/RelatoriosView';
import AuditorView from './views/AuditorView';

const META = {
  dashboard: ['Visão Executiva', 'Contrato 393/2022 – Lote 02 • BR-230/PA • Unidade Local de Altamira'],
  dossie: ['Fechamento de Produtos (OneDrive)', 'Leitura ao vivo de 09 - RELATÓRIO MENSAL - ATM cruzada com o Boletim da Medição'],
  medicoes: ['Gestão de Medições', 'Histórico completo (01ª–47ª+), acompanhamento SEI/NF e importação Excel'],
  saldos: ['Saldos Contratuais por Produto', 'Acompanhamento por bloco contratual (Etapa Inicial, 4ª/5ª Etapas e 2ª Adequação)'],
  prateleira: ['Prateleira & Simulador de Empenho', 'Controle do passivo represado e simulação instantânea de cobertura orçamentária'],
  empenhos: ['Empenhos (NE)', 'Gestão de Notas de Empenho, liquidações e saldo disponível'],
  relatorios: ['Relatórios & Obras', 'Checklist de entregáveis mensais e carteira de contratos supervisionados'],
  auditor: ['Auditor de Planilha DNIT', 'Verificação automática pré-envio com 10 checagens técnicas e matemáticas'],
};

export default function App() {
  const [view, setView] = useState('dashboard');
  const [dashboard, setDashboard] = useState(null);
  const [toasts, setToasts] = useState([]);

  const addToast = useCallback((msg, type = 'info') => {
    const id = Date.now() + Math.random();
    setToasts((prev) => [...prev, { id, msg, type }]);
    setTimeout(() => setToasts((prev) => prev.filter((t) => t.id !== id)), 4200);
  }, []);

  const loadDashboard = useCallback(async () => {
    try {
      const data = await apiFetch('/api/dashboard');
      setDashboard(data);
    } catch (e) {
      addToast('Erro ao carregar dados: ' + e.message, 'error');
    }
  }, [addToast]);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  const handleExport = () => {
    addToast('Gerando Planilha Mestre Consolidada (6 abas)...', 'info');
    window.location.href = '/api/exportar-excel?download=1';
    setTimeout(() => addToast('Planilha salva em 02_CONSOLIDADOS_EXCEL/ e baixada!', 'success'), 900);
  };

  const handleBackup = async () => {
    try {
      await apiFetch('/api/backup', { method: 'POST' });
      addToast('Backup salvo com segurança em sistema/data/backups/', 'success');
    } catch (e) {
      addToast(e.message, 'error');
    }
  };

  const [title, subtitle] = META[view] || ['SGM-DNIT', ''];

  return (
    <div className="min-h-screen bg-[#FAFAFB] text-slate-900">
      <Sidebar currentView={view} onSelect={setView} kpis={dashboard?.kpis} />

      <div className="pl-[264px] flex flex-col min-h-screen">
        {/* Clean Minimalist Topbar */}
        <header className="sticky top-0 z-20 flex items-center justify-between gap-4 border-b border-slate-200/80 bg-white/85 backdrop-blur-md px-8 py-4">
          <div>
            <h1 className="text-[18px] font-semibold tracking-tight text-slate-900">{title}</h1>
            <p className="text-xs text-slate-500 mt-0.5">{subtitle}</p>
          </div>
          <div className="flex items-center gap-2.5">
            <button onClick={loadDashboard} className={btnOutline} title="Atualizar dados">
              <RefreshCw className="h-3.5 w-3.5" />
            </button>
            <button onClick={handleBackup} className={btnOutline}>
              <Database className="h-3.5 w-3.5" /> Backup
            </button>
            <button onClick={handleExport} className={btnPrimary}>
              <Download className="h-3.5 w-3.5" /> Exportar Excel Mestre
            </button>
          </div>
        </header>

        {/* Main View Canvas */}
        <main className="flex-1 px-8 py-6 max-w-[1560px] w-full mx-auto">
          {view === 'dashboard' && <DashboardView data={dashboard} onNavigate={setView} />}
          {view === 'dossie' && <DossieView onToast={addToast} />}
          {view === 'medicoes' && <MedicoesView onToast={addToast} onDataChanged={loadDashboard} />}
          {view === 'saldos' && <SaldosView />}
          {view === 'prateleira' && <PrateleiraView onToast={addToast} onDataChanged={loadDashboard} />}
          {view === 'empenhos' && <EmpenhosView onToast={addToast} onDataChanged={loadDashboard} />}
          {view === 'relatorios' && <RelatoriosView onToast={addToast} />}
          {view === 'auditor' && <AuditorView onToast={addToast} />}
        </main>
      </div>

      {/* Minimalist Toasts */}
      <div className="fixed bottom-5 right-5 z-50 flex flex-col gap-2">
        {toasts.map((t) => {
          const border =
            t.type === 'success' ? 'border-l-emerald-500' :
            t.type === 'error' ? 'border-l-rose-500' : 'border-l-slate-900';
          return (
            <div
              key={t.id}
              className={`rounded-xl border border-slate-200 border-l-4 ${border} bg-white px-4 py-3 text-[13px] font-medium text-slate-800 shadow-lg`}
            >
              {t.msg}
            </div>
          );
        })}
      </div>
    </div>
  );
}
