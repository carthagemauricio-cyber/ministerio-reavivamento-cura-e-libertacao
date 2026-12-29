import React, { useState } from 'react';
import { Inbox, Mail } from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';
import type {
  ContactMessage,
  ConversationThread,
  PortalNotification,
  SiteSettings,
  Testimonial,
} from '../../types/church';
import { SaasSegmentedTabs } from '../../components/ui/SaasPrimitives';
import { AdminInboxTab } from './AdminInboxTab';
import { AdminContactsTab } from './AdminEngagementTabs';

type MessagesSubTab = 'inbox' | 'contacts';

interface AdminMessagesHubProps {
  threads: ConversationThread[];
  notifications: PortalNotification[];
  testimonials: Testimonial[];
  contactMessages: ContactMessage[];
  settings: SiteSettings;
  onRefresh: () => Promise<void>;
}

export function AdminMessagesHub({
  threads,
  notifications,
  testimonials,
  contactMessages,
  settings,
  onRefresh,
}: AdminMessagesHubProps) {
  const { lang } = useLanguage();
  const [subTab, setSubTab] = useState<MessagesSubTab>('inbox');

  const unreadThreads = threads.filter((t) => t.unreadByAdmin).length;
  const unreadContacts = contactMessages.filter((c) => c.status === 'unread').length;

  return (
    <div className="space-y-3">
      <SaasSegmentedTabs<MessagesSubTab>
        activeId={subTab}
        onChange={setSubTab}
        items={[
          {
            id: 'inbox',
            label: lang === 'en' ? 'Conversations' : 'Conversas',
            icon: Inbox,
            count: unreadThreads,
          },
          {
            id: 'contacts',
            label: lang === 'en' ? 'Website Contacts' : 'Contactos do Site',
            icon: Mail,
            count: unreadContacts,
          },
        ]}
      />

      {subTab === 'inbox' ? (
        <AdminInboxTab
          threads={threads}
          notifications={notifications}
          testimonials={testimonials}
          onRefresh={onRefresh}
        />
      ) : (
        <AdminContactsTab
          settings={settings}
          messages={contactMessages}
          onRefresh={onRefresh}
        />
      )}
    </div>
  );
}
