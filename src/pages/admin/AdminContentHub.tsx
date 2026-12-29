import React, { useEffect, useState } from 'react';
import {
  BookOpen,
  Calendar,
  FileText,
  Globe,
  History,
  Image as ImageIcon,
  Megaphone,
  Users,
} from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';
import type {
  ChurchEvent,
  GalleryItem,
  HistoryMilestone,
  LibraryDocument,
  Ministry,
  Sermon,
  SiteSettings,
} from '../../types/church';
import { SaasSegmentedTabs, type SaasSegmentItem } from '../../components/ui/SaasPrimitives';
import { AdminAnnouncementsTab } from './AdminAnnouncementsTab';
import {
  AdminEventsTab,
  AdminGeneralSettingsTab,
  AdminHistoryTab,
  AdminMinistriesTab,
  AdminSermonsTab,
} from './AdminContentTabs';
import { AdminLibraryTab } from './AdminLibraryTab';
import { AdminGalleryTab } from './AdminGalleryTab';

export type ContentSubTab =
  | 'announcements'
  | 'events'
  | 'sermons'
  | 'gallery'
  | 'library'
  | 'general'
  | 'history'
  | 'ministries';

interface AdminContentHubProps {
  initialSubTab?: ContentSubTab;
  autoOpenGalleryUpload?: boolean;
  onConsumedAutoOpen?: () => void;
  settings: SiteSettings;
  historyMilestones: HistoryMilestone[];
  ministries: Ministry[];
  events: ChurchEvent[];
  sermons: Sermon[];
  libraryDocs: LibraryDocument[];
  galleryItems: GalleryItem[];
  onRefresh: () => Promise<void>;
}

export function AdminContentHub({
  initialSubTab = 'announcements',
  autoOpenGalleryUpload = false,
  onConsumedAutoOpen,
  settings,
  historyMilestones,
  ministries,
  events,
  sermons,
  libraryDocs,
  galleryItems,
  onRefresh,
}: AdminContentHubProps) {
  const { lang } = useLanguage();
  const [subTab, setSubTab] = useState<ContentSubTab>(initialSubTab);

  useEffect(() => {
    if (autoOpenGalleryUpload) {
      setSubTab('gallery');
    }
  }, [autoOpenGalleryUpload]);

  useEffect(() => {
    setSubTab(initialSubTab);
  }, [initialSubTab]);

  const items: SaasSegmentItem<ContentSubTab>[] = [
    { id: 'announcements', label: lang === 'en' ? 'Notices' : 'Avisos', icon: Megaphone },
    { id: 'events', label: lang === 'en' ? 'Events' : 'Eventos', icon: Calendar, count: events.length },
    { id: 'sermons', label: lang === 'en' ? 'Sermons' : 'Pregações', icon: BookOpen, count: sermons.length },
    { id: 'gallery', label: lang === 'en' ? 'Gallery' : 'Galeria', icon: ImageIcon, count: galleryItems.length },
    { id: 'library', label: lang === 'en' ? 'Library' : 'Biblioteca', icon: FileText, count: libraryDocs.length },
    { id: 'general', label: lang === 'en' ? 'Homepage' : 'Página Inicial', icon: Globe },
    { id: 'history', label: lang === 'en' ? 'History' : 'História', icon: History },
    { id: 'ministries', label: lang === 'en' ? 'Leadership' : 'Liderança', icon: Users },
  ];

  return (
    <div className="space-y-3">
      <SaasSegmentedTabs items={items} activeId={subTab} onChange={setSubTab} />

      {subTab === 'announcements' && <AdminAnnouncementsTab />}
      {subTab === 'events' && <AdminEventsTab events={events} onRefresh={onRefresh} />}
      {subTab === 'sermons' && <AdminSermonsTab sermons={sermons} onRefresh={onRefresh} />}
      {subTab === 'gallery' && (
        <AdminGalleryTab
          items={galleryItems}
          onRefresh={onRefresh}
          autoOpenUpload={autoOpenGalleryUpload}
          onConsumedAutoOpen={onConsumedAutoOpen}
        />
      )}
      {subTab === 'library' && <AdminLibraryTab docs={libraryDocs} onRefresh={onRefresh} />}
      {subTab === 'general' && <AdminGeneralSettingsTab settings={settings} onRefresh={onRefresh} />}
      {subTab === 'history' && (
        <AdminHistoryTab
          settings={settings}
          milestones={historyMilestones}
          onRefresh={onRefresh}
        />
      )}
      {subTab === 'ministries' && <AdminMinistriesTab ministries={ministries} onRefresh={onRefresh} />}
    </div>
  );
}
