import React, { useEffect, useMemo, useState } from 'react';
import { Loader2, Search } from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';
import { subscribeToActivityLogs } from '../../services/firestoreService';
import type { ActivityLog } from '../../types/church';

export function AdminActivityTab() {
  const { lang, t, formatDisplayDate } = useLanguage();
  const [logs, setLogs] = useState<ActivityLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [moduleFilter, setModuleFilter] = useState('all');

  useEffect(() => {
    const unsub = subscribeToActivityLogs(
      (rows) => {
        setLogs(rows);
        setLoading(false);
      },
      () => {
        setLoading(false);
      },
      200
    );
    return () => unsub();
  }, []);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return logs.filter((l) => {
      const modKey = l.module || l.targetType;
      if (moduleFilter !== 'all' && modKey !== moduleFilter) return false;
      if (!q) return true;
      return (
        l.summary.toLowerCase().includes(q) ||
        l.actorEmail.toLowerCase().includes(q) ||
        (l.actorName || '').toLowerCase().includes(q) ||
        l.action.toLowerCase().includes(q)
      );
    });
  }, [logs, search, moduleFilter]);

  return (
    <div className="space-y-3">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div>
          <h2 className="font-serif text-lg sm:text-xl font-semibold text-church-brown leading-tight">
            {t('admin.tab.activity')}
          </h2>
          <p className="text-xs text-church-muted">
            {lang === 'en'
              ? 'Real-time audit history of administrative actions and value changes.'
              : 'Histórico em tempo real de acções administrativas e alterações de valores.'}
          </p>
        </div>
      </div>

      <div className="bg-white border border-church-beige rounded-xl p-2.5 flex flex-col sm:flex-row gap-2">
        <div className="relative flex-1">
          <Search className="w-3.5 h-3.5 text-church-muted absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={
              lang === 'en'
                ? 'Search administrator, action, or summary...'
                : 'Pesquisar administrador, acção ou resumo...'
            }
            className="w-full pl-8 pr-3 py-1.5 text-xs border border-church-beige rounded-lg bg-church-cream/50"
          />
        </div>
        <select
          value={moduleFilter}
          onChange={(e) => setModuleFilter(e.target.value)}
          className="text-xs border border-church-beige rounded-lg px-2.5 py-1.5 bg-church-cream/50"
        >
          <option value="all">{lang === 'en' ? 'All modules' : 'Todos os módulos'}</option>
          <option value="finance">{lang === 'en' ? 'Finance' : 'Finanças'}</option>
          <option value="admins">{lang === 'en' ? 'Administrators' : 'Administradores'}</option>
          <option value="members">{lang === 'en' ? 'Members' : 'Membros'}</option>
          <option value="content">{lang === 'en' ? 'Content' : 'Conteúdo'}</option>
          <option value="finance_transactions">{lang === 'en' ? 'Transactions' : 'Transacções'}</option>
        </select>
      </div>

      {loading ? (
        <div className="bg-white border border-church-beige rounded-xl p-8 flex items-center justify-center">
          <Loader2 className="w-5 h-5 animate-spin text-church-gold" />
        </div>
      ) : filtered.length === 0 ? (
        <div className="bg-white border border-church-beige rounded-xl p-8 text-center text-xs text-church-muted">
          {t('common.noResults')}
        </div>
      ) : (
        <div className="bg-white border border-church-beige rounded-xl divide-y divide-church-beige/60 overflow-hidden">
          {filtered.map((l) => (
            <div key={l.id} className="p-3 space-y-1.5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1">
                <div className="min-w-0">
                  <p className="text-[12.5px] font-medium text-church-ink">{l.summary}</p>
                  <p className="text-[11px] text-church-muted">
                    {l.actorName || l.actorEmail} ({l.actorRole}) ·{' '}
                    <span className="font-mono">{l.module || l.targetType}</span> ·{' '}
                    <span className="font-mono">{l.action}</span>
                  </p>
                </div>
                <span className="text-[11px] text-church-muted whitespace-nowrap">
                  {formatDisplayDate(l.createdAt)}
                </span>
              </div>

              {(l.previousValue || l.newValue) && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-2 text-[11px]">
                  {l.previousValue && (
                    <div className="rounded-lg bg-rose-50/70 border border-rose-200 px-2.5 py-1.5 text-rose-900 break-all">
                      <span className="font-bold uppercase text-[10px] block">
                        {lang === 'en' ? 'Previous Value' : 'Valor Anterior'}
                      </span>
                      {l.previousValue}
                    </div>
                  )}
                  {l.newValue && (
                    <div className="rounded-lg bg-emerald-50/70 border border-emerald-200 px-2.5 py-1.5 text-emerald-900 break-all">
                      <span className="font-bold uppercase text-[10px] block">
                        {lang === 'en' ? 'New Value' : 'Novo Valor'}
                      </span>
                      {l.newValue}
                    </div>
                  )}
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
