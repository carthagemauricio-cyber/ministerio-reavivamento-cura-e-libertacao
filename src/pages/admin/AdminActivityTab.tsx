import React, { useCallback, useEffect, useState } from 'react';
import { History, RefreshCw } from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';
import { listActivityLogs } from '../../services/firestoreService';
import type { ActivityLog } from '../../types/church';

export function AdminActivityTab() {
  const { t, lang, formatDisplayDate, translateRole } = useLanguage();
  const [logs, setLogs] = useState<ActivityLog[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const data = await listActivityLogs(120);
      setLogs(data);
    } catch {
      setLogs([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h2 className="font-serif text-2xl sm:text-3xl font-semibold text-church-brown">
            {t('admin.tab.activity')}
          </h2>
          <p className="text-sm text-church-muted mt-1">
            {lang === 'en'
              ? 'Immutable audit log of recent administrative actions.'
              : 'Registo imutável de auditoria das acções administrativas recentes.'}
          </p>
        </div>
        <button
          onClick={() => void load()}
          className="min-h-[44px] inline-flex items-center justify-center gap-2 px-4 rounded-lg border border-church-beige bg-white text-sm text-church-brown"
        >
          <RefreshCw className="w-4 h-4" />
          {t('common.refresh')}
        </button>
      </div>

      <div className="bg-white border border-church-beige rounded-xl divide-y divide-church-beige/60 overflow-hidden">
        {loading ? (
          <div className="p-8 text-center text-sm text-church-muted">{t('common.loading')}</div>
        ) : logs.length === 0 ? (
          <div className="p-10 text-center space-y-2">
            <History className="w-8 h-8 text-church-muted mx-auto" />
            <p className="text-sm text-church-muted">{t('common.noResults')}</p>
          </div>
        ) : (
          logs.map((log) => (
            <div key={log.id} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div className="min-w-0">
                <p className="text-sm font-medium text-church-ink">{log.summary}</p>
                <p className="text-xs text-church-muted mt-0.5">
                  {log.actorEmail} · {translateRole(log.actorRole)} · {log.action}
                </p>
              </div>
              <span className="text-xs text-church-muted whitespace-nowrap">
                {formatDisplayDate(log.createdAt)}
              </span>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
