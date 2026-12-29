export type MinistryCategory =
  | 'lideranca'
  | 'pastoral'
  | 'oracao'
  | 'evangelismo'
  | 'louvor'
  | 'jovens'
  | 'mulheres'
  | 'homens'
  | 'outros';

export type EventType =
  | 'culto_semanal'
  | 'oracao'
  | 'estudo_biblico'
  | 'culto_especial'
  | 'conferencia'
  | 'evangelismo'
  | 'retiro'
  | 'celebracao';

export type EventStatus = 'agendado' | 'em_curso' | 'concluido' | 'cancelado';

export type SermonCategory =
  | 'video'
  | 'audio'
  | 'mensagem_escrita'
  | 'estudo_biblico'
  | 'devocional'
  | 'ensino';

export type LibraryCategory =
  | 'Estudos Bíblicos'
  | 'Livros Cristãos'
  | 'Materiais de Ensino'
  | 'Pregações'
  | 'Documentos da Igreja'
  | 'Devocionais'
  | 'Outros Recursos';

export type LibraryFileType =
  | 'PDF'
  | 'DOC'
  | 'DOCX'
  | 'PPT'
  | 'PPTX'
  | 'XLS'
  | 'XLSX'
  | 'MP3'
  | 'MP4'
  | 'WEBM'
  | 'JPG'
  | 'JPEG'
  | 'PNG'
  | 'WEBP'
  | 'GIF'
  | 'SVG'
  | 'BMP'
  | 'ICO'
  | 'AVIF'
  | 'HEIC'
  | 'HEIF'
  | 'TIFF'
  | 'TIF';

export type GalleryCategory =
  | 'Cultos e Adoração'
  | 'Conferências'
  | 'Momentos de Oração'
  | 'Evangelismo'
  | 'Baptismos'
  | 'Actividades da Igreja'
  | 'Liderança'
  | 'Eventos Especiais'
  | 'Outros Momentos';

export type GalleryFileFormat =
  | 'JPG'
  | 'JPEG'
  | 'PNG'
  | 'WEBP'
  | 'GIF'
  | 'SVG'
  | 'BMP'
  | 'ICO'
  | 'AVIF'
  | 'HEIC'
  | 'HEIF'
  | 'TIFF'
  | 'TIF'
  | 'MP4'
  | 'WEBM';

export type GalleryStatus = 'published' | 'draft';

export type TestimonialCategory =
  | 'Transformação Espiritual'
  | 'Cura'
  | 'Libertação'
  | 'Restauração'
  | 'Fé e Esperança'
  | 'Bênçãos de Deus';

export interface SiteSettings {
  id: string;
  churchName: string;
  slogan: string;
  primaryMission: string;
  heroHeadline: string;
  heroSubheadline: string;
  heroImageUrl: string;
  logoUrl: string;
  missionTitle: string;
  missionText: string;
  verseText: string;
  verseReference: string;
  aboutSummary: string;
  whoWeAre: string;
  visionText: string;
  valuesText: string;
  beliefsText: string;
  gospelCommitment: string;
  historyIntro: string;
  historyFutureVision: string;
  ctaHeadline: string;
  ctaText: string;
  address: string;
  phone: string;
  whatsapp: string;
  email: string;
  mapsLocation: string;
  facebookUrl: string;
  instagramUrl: string;
  youtubeUrl: string;
  privacyPolicy: string;
  updatedAt?: string;
  updatedBy: string;
}

export interface HistoryMilestone {
  id: string;
  yearOrDate: string;
  title: string;
  description: string;
  imageUrl?: string;
  order: number;
  isPlaceholder: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export interface Ministry {
  id: string;
  name: string;
  category: MinistryCategory;
  description: string;
  leaderName?: string;
  contactInfo?: string;
  imageUrl?: string;
  order: number;
  isPlaceholder: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export interface ChurchEvent {
  id: string;
  title: string;
  eventType: EventType;
  date: string;
  startTime: string;
  location: string;
  description: string;
  bannerUrl?: string;
  registrationInfo?: string;
  status: EventStatus;
  isFeatured: boolean;
  isPlaceholder: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export interface Sermon {
  id: string;
  title: string;
  preacher: string;
  date: string;
  bibleReference: string;
  category: SermonCategory;
  description: string;
  contentText?: string;
  thumbnailUrl?: string;
  mediaUrl?: string;
  downloadUrl?: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface LibraryDocument {
  id: string;
  title: string;
  description: string;
  category: LibraryCategory;
  fileId: string;
  fileName: string;
  fileType: LibraryFileType;
  mimeType: string;
  fileSize: number;
  fileUrl: string;
  visibility: 'public' | 'members' | 'private';
  uploadedBy: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface GalleryItem {
  id: string;
  title: string;
  description?: string;
  category: GalleryCategory;
  mediaType: 'image' | 'video';
  fileFormat?: GalleryFileFormat;
  fileId?: string;
  mediaUrl: string;
  thumbnailUrl?: string;
  date?: string;
  adminId?: string;
  albumId?: string;
  visibility?: 'public' | 'members';
  status: GalleryStatus;
  createdAt?: string;
  updatedAt?: string;
}

export interface GalleryAlbum {
  id: string;
  name: string;
  description?: string;
  coverUrl?: string;
  visibility: 'public' | 'members';
  order: number;
  createdAt?: string;
  updatedAt?: string;
}

export type AnnouncementCategory = 'geral' | 'urgente' | 'evento' | 'culto' | 'comunicado';
export type AnnouncementAudience = 'all' | 'members';
export type AnnouncementStatus = 'draft' | 'published' | 'scheduled';

export interface Announcement {
  id: string;
  title: string;
  body: string;
  category: AnnouncementCategory;
  audience: AnnouncementAudience;
  status: AnnouncementStatus;
  publishAt?: string;
  isPinned: boolean;
  imageUrl?: string;
  createdBy: string;
  createdAt?: string;
  updatedAt?: string;
}

export type FinanceType = 'income' | 'expense';
export type BuiltInFinanceCategory =
  | 'dizimo'
  | 'oferta'
  | 'doacao'
  | 'outra_receita'
  | 'despesa_operacional'
  | 'accao_social'
  | 'construcao'
  | 'outra_despesa';
export type FinanceCategory = BuiltInFinanceCategory | (string & {});
export type FinanceCurrency = 'MZN' | 'USD';
export type FinancePaymentMethod =
  | 'dinheiro'
  | 'transferencia'
  | 'mpesa'
  | 'emola'
  | 'mkesh'
  | 'deposito'
  | 'cheque'
  | 'cartao'
  | 'outro';

export interface FinanceCategoryRecord {
  id: string;
  name: string;
  type: FinanceType;
  color?: string;
  isBuiltIn?: boolean;
  createdBy?: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface FinanceVisibilitySettings {
  viewTotalBalance: boolean;
  viewTotalIncome: boolean;
  viewTotalExpenses: boolean;
  viewMonthlyReports: boolean;
  viewAnnualReports: boolean;
  viewCharts: boolean;
  viewExpenseCategories: boolean;
  viewIncomeCategories: boolean;
  viewTransactions: boolean;
  viewSummaries: boolean;
  viewDocuments: boolean;
  updatedBy?: string;
  updatedAt?: string;
}

export interface FinanceTransaction {
  id: string;
  type: FinanceType;
  category: FinanceCategory;
  amount: number;
  currency: FinanceCurrency;
  date: string;
  description: string;
  reference?: string;
  paymentMethod?: FinancePaymentMethod;
  attachmentUrl?: string;
  attachmentName?: string;
  attachmentMime?: string;
  attachmentPath?: string;
  monthKey: string;
  recordedBy: string;
  recordedByUid?: string;
  recordedByName?: string;
  dedupKey?: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface FinanceSummary {
  id: string;
  periodLabel: string;
  monthKey: string;
  totalIncome: number;
  totalExpense: number;
  netBalance: number;
  tithesTotal: number;
  offeringsTotal: number;
  donationsTotal: number;
  currency: FinanceCurrency;
  goalAmount?: number;
  goalLabel?: string;
  notes?: string;
  isPublished: boolean;
  updatedBy: string;
  updatedAt?: string;
}

export interface ActivityLog {
  id: string;
  actorUid: string;
  actorEmail: string;
  actorName?: string;
  actorRole: string;
  action: string;
  module?: string;
  targetType: string;
  targetId: string;
  summary: string;
  previousValue?: string;
  newValue?: string;
  createdAt?: string;
}

export interface Testimonial {
  id: string;
  authorName: string;
  authorLocation?: string;
  category: TestimonialCategory;
  title: string;
  content: string;
  status: 'pending' | 'approved' | 'rejected';
  createdAt?: string;
  updatedAt?: string;
}

export interface PrayerRequest {
  id: string;
  fullName?: string;
  phone?: string;
  email?: string;
  requestText: string;
  isConfidential: boolean;
  status: 'new' | 'praying' | 'answered';
  adminNotes?: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface ContactMessage {
  id: string;
  name: string;
  email: string;
  phone?: string;
  subject: string;
  message: string;
  status: 'unread' | 'read' | 'replied';
  createdAt?: string;
  updatedAt?: string;
}

export type StaffRole =
  | 'super_admin'
  | 'full_admin'
  | 'admin'
  | 'content_manager'
  | 'financial_admin'
  | 'editor';
export type MemberStatus = 'active' | 'inactive' | 'pending' | 'suspended';

export type PermissionAction = 'view' | 'create' | 'edit' | 'delete' | 'manage';
export type PermissionModule =
  | 'dashboard'
  | 'finance'
  | 'members'
  | 'admins'
  | 'prayers'
  | 'testimonials'
  | 'messages'
  | 'content'
  | 'reports'
  | 'activity'
  | 'settings';

export type ModulePermissions = Partial<Record<PermissionAction, boolean>>;
export type AdminPermissionMatrix = Partial<Record<PermissionModule, ModulePermissions>>;

export interface PermissionGroup {
  id: string;
  name: string;
  description?: string;
  baseRole: StaffRole;
  permissions: AdminPermissionMatrix;
  createdBy?: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface AdminUserRecord {
  uid: string;
  email: string;
  name: string;
  role: StaffRole;
  isActive?: boolean;
  permissions?: AdminPermissionMatrix;
  permissionGroupId?: string;
  addedBy: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface MemberProfile {
  uid: string;
  displayName: string;
  email: string;
  phone?: string;
  photoURL?: string;
  photoPath?: string;
  photoUpdatedAt?: number;
  preferredLanguage: 'pt' | 'en';
  status?: MemberStatus;
  role?: 'member';
  membershipNotes?: string;
  joinedAt?: string;
  createdAt?: string;
  updatedAt?: string;
}

export type InboxCategory =
  | 'Pedidos de Oração'
  | 'Assistência Espiritual'
  | 'Mensagens Gerais'
  | 'Testemunhos'
  | 'Outros Pedidos';

export type MessageStatus =
  | 'nova'
  | 'pendente'
  | 'em_atendimento'
  | 'respondida'
  | 'resolvida'
  | 'arquivada';

export interface ConversationThread {
  id: string;
  memberUid: string;
  senderName: string;
  senderPhone?: string;
  senderEmail?: string;
  category: InboxCategory;
  assistanceType?: string;
  subject: string;
  message: string;
  isConfidential: boolean;
  status: MessageStatus;
  unreadByAdmin: boolean;
  unreadByMember: boolean;
  replyCount: number;
  lastReplyPreview?: string;
  linkedTestimonialId?: string;
  createdAt?: string;
  updatedAt?: string;
  lastMessageAt?: string;
}

export interface ConversationReply {
  id: string;
  senderRole: 'admin' | 'member';
  senderUid: string;
  senderName: string;
  message: string;
  createdAt?: string;
}

export interface PortalNotification {
  id: string;
  targetRole: 'admin' | 'member';
  targetUid: string;
  threadId: string;
  kind?: 'conversation' | 'announcement' | 'system';
  category: string;
  title: string;
  preview: string;
  isRead: boolean;
  createdAt?: string;
}

/**
 * Validation constants synchronized with firebase-blueprint.json & firestore.rules
 */
export const VALIDATION_LIMITS = {
  ID_PATTERN: /^[a-zA-Z0-9_\-]+$/,
  SITE_SETTINGS: {
    churchName: 160,
    slogan: 160,
    primaryMission: 400,
    heroHeadline: 240,
    heroSubheadline: 600,
    heroImageUrl: 600,
    logoUrl: 600,
    missionTitle: 120,
    missionText: 1000,
    verseText: 600,
    verseReference: 100,
    aboutSummary: 1500,
    whoWeAre: 4000,
    visionText: 2000,
    valuesText: 3000,
    beliefsText: 4000,
    gospelCommitment: 2000,
    historyIntro: 3000,
    historyFutureVision: 2000,
    ctaHeadline: 240,
    ctaText: 600,
    address: 400,
    phone: 60,
    whatsapp: 60,
    email: 160,
    mapsLocation: 800,
    facebookUrl: 400,
    instagramUrl: 400,
    youtubeUrl: 400,
    privacyPolicy: 5000,
  },
  MILESTONE: { yearOrDate: 80, title: 180, description: 4000, imageUrl: 600 },
  MINISTRY: { name: 160, description: 2500, leaderName: 160, contactInfo: 240, imageUrl: 600 },
  EVENT: { title: 180, date: 60, startTime: 60, location: 240, description: 3000, bannerUrl: 600, registrationInfo: 600 },
  SERMON: { title: 200, preacher: 140, date: 60, bibleReference: 140, description: 2500, contentText: 15000, thumbnailUrl: 600, mediaUrl: 600, downloadUrl: 600 },
  LIBRARY: { title: 200, description: 1500, fileName: 260, fileUrl: 600, maxFileSizeBytes: 50 * 1024 * 1024 },
  GALLERY: {
    title: 180,
    description: 1000,
    mediaUrl: 600,
    thumbnailUrl: 600,
    date: 60,
    maxFileSizeBytes: 100 * 1024 * 1024,
  },
  TESTIMONIAL: { authorName: 120, authorLocation: 120, title: 180, contentMin: 10, contentMax: 4000 },
  PRAYER: { fullName: 140, phone: 60, email: 160, requestMin: 5, requestMax: 4000, adminNotes: 2000 },
  CONTACT: { name: 140, email: 160, phone: 60, subject: 200, messageMin: 5, messageMax: 4000 },
  MEMBER: { displayName: 120, email: 160, phone: 60 },
  CONVERSATION: {
    senderName: 140,
    senderPhone: 60,
    senderEmail: 160,
    assistanceType: 120,
    subject: 200,
    messageMin: 5,
    messageMax: 4000,
    replyMax: 4000,
    lastReplyPreview: 300,
  },
  NOTIFICATION: { category: 80, title: 180, preview: 300 },
  ANNOUNCEMENT: { title: 200, body: 6000, imageUrl: 600 },
  ALBUM: { name: 140, description: 600, coverUrl: 600 },
  FINANCE: { description: 600, reference: 120, periodLabel: 120, goalLabel: 160, notes: 1500 },
} as const;
