import type {
  ChurchEvent,
  GalleryCategory,
  HistoryMilestone,
  Ministry,
  Sermon,
  SiteSettings,
  Testimonial,
} from '../types/church';

export const GENERATED_IMAGES = {
  hero: '/src/assets/images/hero_worship_sanctuary_1797228477638.jpg',
  prayer: '/src/assets/images/ministry_prayer_bible_1797228478279.jpg',
  worship: '/src/assets/images/ministry_worship_praise_1797228478739.jpg',
  fellowship: '/src/assets/images/ministry_bible_fellowship_1797228479629.jpg',
  ctaSunrise: '/src/assets/images/cta_sunrise_hope_1797228480865.jpg',
} as const;

export const DEFAULT_SITE_SETTINGS: SiteSettings = {
  id: 'main',
  churchName: 'Ministério Reavivamento, Cura e Libertação',
  slogan: 'REAVIVAMENTO • CURA • LIBERTAÇÃO',
  primaryMission: 'Aproximar pessoas de Deus através de Jesus Cristo.',
  heroHeadline: 'UM LUGAR ONDE VIDAS SÃO TRANSFORMADAS PELO PODER DE DEUS.',
  heroSubheadline:
    'A nossa missão é aproximar pessoas de Deus através de Jesus Cristo, anunciando a Palavra, promovendo a fé e testemunhando o poder transformador do Evangelho.',
  heroImageUrl: GENERATED_IMAGES.hero,
  logoUrl: '',
  missionTitle: 'A NOSSA MISSÃO',
  missionText:
    'Levar pessoas a um relacionamento verdadeiro com Deus através de Jesus Cristo, anunciando o Evangelho, promovendo o amor, a fé, o reavivamento espiritual, a cura e a libertação.',
  verseText: 'Vinde a mim, todos os que estais cansados e oprimidos, e eu vos aliviarei.',
  verseReference: 'Mateus 11:28',
  aboutSummary:
    'O Ministério Reavivamento, Cura e Libertação é uma comunidade cristã dedicada à adoração a Deus, ao ensino fiel das Escrituras Sagradas e ao cuidado espiritual de cada família. Os detalhes institucionais completos podem ser actualizados directamente pelo administrador.',
  whoWeAre:
    '[Conteúdo editável pelo administrador] Somos uma igreja cristã centrada em Cristo Jesus, comprometida com o anúncio do Evangelho, a oração intercessora, o discipulado bíblico e o serviço amoroso à comunidade.',
  visionText:
    '[Conteúdo editável pelo administrador] Ser uma igreja avivada pela presença de Deus, onde pessoas encontrem cura interior, libertação espiritual e propósito em Jesus Cristo.',
  valuesText:
    'Fidelidade às Escrituras Sagradas · Vida de Oração e Santidade · Amor Fraternal e Acolhimento · Compaixão e Serviço ao Próximo · Dependência do Espírito Santo.',
  beliefsText:
    '[Conteúdo editável pelo administrador] Cremos num só Deus eternamente subsistente em três pessoas: Pai, Filho e Espírito Santo. Cremos na inspiração divina da Bíblia Sagrada, na salvação pela graça mediante a fé em Jesus Cristo e no poder actual de Deus para salvar, curar e libertar.',
  gospelCommitment:
    'O nosso compromisso inabalável é aproximar pessoas de Deus através de Jesus Cristo, proclamando a mensagem da cruz com integridade, amor e esperança.',
  historyIntro:
    '[Secção editável pelo administrador] Este espaço é dedicado a preservar e partilhar a história real do Ministério Reavivamento, Cura e Libertação — desde a visão inicial até aos marcos de fé que Deus tem edificado.',
  historyFutureVision:
    '[Visão futura editável pelo administrador] Continuar a expandir o alcance do Evangelho, formar discípulos firmes na Palavra e acolher todas as famílias que buscam restauração em Cristo.',
  ctaHeadline: 'JESUS CRISTO PODE TRANSFORMAR A SUA VIDA.',
  ctaText:
    'Independentemente da sua situação, existe esperança em Cristo. Estamos aqui para caminhar consigo na fé.',
  address: '[Endereço da igreja a definir no Painel Administrativo]',
  phone: '[Telefone a definir]',
  whatsapp: '',
  email: '[E-mail oficial a definir]',
  mapsLocation: '',
  facebookUrl: '',
  instagramUrl: '',
  youtubeUrl: '',
  privacyPolicy:
    'Respeitamos integralmente a sua privacidade. Os dados pessoais partilhados nos formulários de pedido de oração e contacto são tratados com estrita confidencialidade pela equipa pastoral e administrativa do Ministério Reavivamento, Cura e Libertação, nunca sendo partilhados ou comercializados com terceiros.',
  updatedBy: 'sistema',
};

export const PLACEHOLDER_HISTORY_MILESTONES: HistoryMilestone[] = [
  {
    id: 'marco_placeholder_1',
    yearOrDate: '[Data a definir]',
    title: 'Início e Visão Fundadora do Ministério',
    description:
      'Registo reservado para o administrador descrever como o ministério começou, a visão dada por Deus e os primeiros passos de fé. Nenhuma data ou nome é inventado automaticamente.',
    imageUrl: GENERATED_IMAGES.prayer,
    order: 1,
    isPlaceholder: true,
  },
  {
    id: 'marco_placeholder_2',
    yearOrDate: '[Marco a definir]',
    title: 'Liderança Fundadora e Primeiros Cultos',
    description:
      'Espaço editável para apresentar os membros fundadores, a liderança pastoral inicial e os primeiros momentos marcantes da congregação.',
    imageUrl: GENERATED_IMAGES.fellowship,
    order: 2,
    isPlaceholder: true,
  },
  {
    id: 'marco_placeholder_3',
    yearOrDate: '[Etapa a definir]',
    title: 'Crescimento Espiritual e Consolidação',
    description:
      'Adicione no Painel Administrativo as conquistas, inaugurações, campanhas de evangelismo e testemunhos do crescimento do ministério.',
    imageUrl: GENERATED_IMAGES.worship,
    order: 3,
    isPlaceholder: true,
  },
];

export const PLACEHOLDER_MINISTRIES: Ministry[] = [
  {
    id: 'min_lideranca',
    name: 'Liderança da Igreja',
    category: 'lideranca',
    description:
      'Equipa de liderança responsável pela direcção espiritual, cuidado da congregação e fidelidade à visão do ministério. [Detalhes do responsável editáveis no painel]',
    leaderName: '[Nome do responsável a definir]',
    contactInfo: '',
    imageUrl: GENERATED_IMAGES.hero,
    order: 1,
    isPlaceholder: true,
  },
  {
    id: 'min_pastoral',
    name: 'Ministério Pastoral',
    category: 'pastoral',
    description:
      'Aconselhamento bíblico, visitação, acompanhamento espiritual das famílias e ministração da Palavra de Deus.',
    leaderName: '[Pastor responsável a definir]',
    contactInfo: '',
    imageUrl: GENERATED_IMAGES.prayer,
    order: 2,
    isPlaceholder: true,
  },
  {
    id: 'min_oracao',
    name: 'Ministério de Oração',
    category: 'oracao',
    description:
      'Intercessão contínua pela igreja, pelas famílias, pelos enfermos e pelos pedidos de oração recebidos.',
    leaderName: '[Responsável a definir]',
    contactInfo: '',
    imageUrl: GENERATED_IMAGES.prayer,
    order: 3,
    isPlaceholder: true,
  },
  {
    id: 'min_evangelismo',
    name: 'Ministério de Evangelismo',
    category: 'evangelismo',
    description:
      'Proclamação do Evangelho de Jesus Cristo nas comunidades, acções solidárias e acompanhamento de novos convertidos.',
    leaderName: '[Responsável a definir]',
    contactInfo: '',
    imageUrl: GENERATED_IMAGES.ctaSunrise,
    order: 4,
    isPlaceholder: true,
  },
  {
    id: 'min_louvor',
    name: 'Ministério de Louvor e Adoração',
    category: 'louvor',
    description:
      'Condução da igreja em adoração sincera a Deus através da música e do cântico espiritual.',
    leaderName: '[Responsável a definir]',
    contactInfo: '',
    imageUrl: GENERATED_IMAGES.worship,
    order: 5,
    isPlaceholder: true,
  },
  {
    id: 'min_jovens',
    name: 'Ministério de Jovens',
    category: 'jovens',
    description:
      'Discipulado, comunhão e fortalecimento espiritual da juventude cristã na Palavra e no serviço.',
    leaderName: '[Responsável a definir]',
    contactInfo: '',
    imageUrl: GENERATED_IMAGES.fellowship,
    order: 6,
    isPlaceholder: true,
  },
  {
    id: 'min_mulheres',
    name: 'Ministério de Mulheres',
    category: 'mulheres',
    description:
      'Encontros de edificação, oração e apoio mútuo para mulheres de fé.',
    leaderName: '[Responsável a definir]',
    contactInfo: '',
    imageUrl: GENERATED_IMAGES.fellowship,
    order: 7,
    isPlaceholder: true,
  },
  {
    id: 'min_homens',
    name: 'Ministério de Homens',
    category: 'homens',
    description:
      'Formação espiritual, integridade familiar e serviço cristão entre os homens da congregação.',
    leaderName: '[Responsável a definir]',
    contactInfo: '',
    imageUrl: GENERATED_IMAGES.prayer,
    order: 8,
    isPlaceholder: true,
  },
];

export const PLACEHOLDER_EVENTS: ChurchEvent[] = [
  {
    id: 'evento_placeholder_1',
    title: 'Culto Semanal da Família (Horário Editável)',
    eventType: 'culto_semanal',
    date: '[Dia da semana a definir]',
    startTime: '[Horário a definir]',
    location: '[Local / Sede a definir pelo administrador]',
    description:
      'Registo de exemplo. O administrador deve actualizar os dias, horários oficiais e local dos cultos semanais no Painel Administrativo.',
    bannerUrl: GENERATED_IMAGES.worship,
    registrationInfo: 'Entrada livre para toda a família.',
    status: 'agendado',
    isFeatured: true,
    isPlaceholder: true,
  },
  {
    id: 'evento_placeholder_2',
    title: 'Reunião de Oração e Intercessão (Horário Editável)',
    eventType: 'oracao',
    date: '[Dia a definir]',
    startTime: '[Horário a definir]',
    location: '[Local a definir pelo administrador]',
    description:
      'Encontro dedicado à busca pela presença de Deus, oração por cura, libertação e fortalecimento espiritual.',
    bannerUrl: GENERATED_IMAGES.prayer,
    registrationInfo: 'Aberto a todos os que desejam orar.',
    status: 'agendado',
    isFeatured: true,
    isPlaceholder: true,
  },
  {
    id: 'evento_placeholder_3',
    title: 'Estudo Bíblico Semanal (Horário Editável)',
    eventType: 'estudo_biblico',
    date: '[Dia a definir]',
    startTime: '[Horário a definir]',
    location: '[Local a definir pelo administrador]',
    description:
      'Aprofundamento sistemático nas Escrituras Sagradas para crescimento na fé e na sã doutrina.',
    bannerUrl: GENERATED_IMAGES.fellowship,
    registrationInfo: 'Traga a sua Bíblia e caderno de anotações.',
    status: 'agendado',
    isFeatured: true,
    isPlaceholder: true,
  },
];

export const PLACEHOLDER_SERMONS: Sermon[] = [
  {
    id: 'pregacao_exemplo_1',
    title: 'Aproximar-se de Deus pela Fé em Jesus Cristo',
    preacher: '[Pregador a definir no painel]',
    date: '[Data a definir]',
    bibleReference: 'Hebreus 10:19-23',
    category: 'mensagem_escrita',
    description:
      'Mensagem de exemplo editável pelo administrador. Publique pregações reais em vídeo, áudio ou texto através do Painel Administrativo.',
    contentText:
      'Este é um conteúdo de exemplo para demonstrar a biblioteca de pregações e ensinos espirituais. No Painel Administrativo, o administrador pode editar ou substituir esta mensagem por pregações em vídeo, ficheiros de áudio MP3, estudos bíblicos ou devocionais completos.',
    thumbnailUrl: GENERATED_IMAGES.prayer,
  },
];


export const PLACEHOLDER_TESTIMONIALS: Testimonial[] = [
  {
    id: 'testemunho_exemplo_1',
    authorName: '[Testemunho de Exemplo]',
    authorLocation: 'Congregação',
    category: 'Transformação Espiritual',
    title: 'Paz e Renovação Espiritual através da Oração',
    content:
      'Os testemunhos reais submetidos por membros e visitantes ficam guardados com segurança e só são publicados após aprovação do administrador no painel de gestão.',
    status: 'approved',
  },
];

export const LIBRARY_CATEGORIES = [
  'Estudos Bíblicos',
  'Livros Cristãos',
  'Materiais de Ensino',
  'Pregações',
  'Documentos da Igreja',
  'Devocionais',
  'Outros Recursos',
] as const;

export const GALLERY_CATEGORIES: readonly GalleryCategory[] = [
  'Cultos e Adoração',
  'Conferências',
  'Momentos de Oração',
  'Evangelismo',
  'Baptismos',
  'Actividades da Igreja',
  'Liderança',
  'Eventos Especiais',
  'Outros Momentos',
] as const;

export const GALLERY_CATEGORY_EN_MAP: Record<GalleryCategory, string> = {
  'Cultos e Adoração': 'Services & Worship',
  'Conferências': 'Conferences',
  'Momentos de Oração': 'Prayer Moments',
  Evangelismo: 'Evangelism',
  Baptismos: 'Baptisms',
  'Actividades da Igreja': 'Church Activities',
  'Liderança': 'Leadership',
  'Eventos Especiais': 'Special Events',
  'Outros Momentos': 'Other Moments',
};

export const TESTIMONIAL_CATEGORIES = [
  'Transformação Espiritual',
  'Cura',
  'Libertação',
  'Restauração',
  'Fé e Esperança',
  'Bênçãos de Deus',
] as const;

export const MINISTRY_CATEGORY_LABELS: Record<string, string> = {
  lideranca: 'Liderança',
  pastoral: 'Ministério Pastoral',
  oracao: 'Ministério de Oração',
  evangelismo: 'Evangelismo',
  louvor: 'Ministério de Louvor',
  jovens: 'Ministério de Jovens',
  mulheres: 'Ministério de Mulheres',
  homens: 'Ministério de Homens',
  outros: 'Outros Ministérios',
};

export const EVENT_TYPE_LABELS: Record<string, string> = {
  culto_semanal: 'Culto Semanal',
  oracao: 'Reunião de Oração',
  estudo_biblico: 'Estudo Bíblico',
  culto_especial: 'Culto Especial',
  conferencia: 'Conferência',
  evangelismo: 'Campanha de Evangelismo',
  retiro: 'Retiro Espiritual',
  celebracao: 'Celebração',
};

export const EVENT_STATUS_LABELS: Record<string, string> = {
  agendado: 'Agendado',
  em_curso: 'A Decorrer',
  concluido: 'Concluído',
  cancelado: 'Cancelado',
};

export const SERMON_CATEGORY_LABELS: Record<string, string> = {
  video: 'Pregação em Vídeo',
  audio: 'Pregação em Áudio',
  mensagem_escrita: 'Mensagem Escrita',
  estudo_biblico: 'Estudo Bíblico',
  devocional: 'Devocional',
  ensino: 'Ensino Cristão',
};

export const INBOX_CATEGORIES = [
  'Pedidos de Oração',
  'Assistência Espiritual',
  'Mensagens Gerais',
  'Testemunhos',
  'Outros Pedidos',
] as const;

export const INBOX_CATEGORY_EN_MAP: Record<string, string> = {
  'Pedidos de Oração': 'Prayer Requests',
  'Assistência Espiritual': 'Spiritual Assistance',
  'Mensagens Gerais': 'General Messages',
  Testemunhos: 'Testimonials',
  'Outros Pedidos': 'Other Requests',
};

export const MESSAGE_STATUS_LABELS: Record<string, { pt: string; en: string }> = {
  nova: { pt: 'Nova', en: 'New' },
  pendente: { pt: 'Pendente', en: 'Pending' },
  em_atendimento: { pt: 'Em Atendimento', en: 'In Progress' },
  respondida: { pt: 'Respondida', en: 'Responded' },
  resolvida: { pt: 'Resolvida', en: 'Resolved' },
  arquivada: { pt: 'Arquivada', en: 'Archived' },
};

export const TESTIMONIAL_CATEGORY_EN_MAP: Record<string, string> = {
  'Transformação Espiritual': 'Spiritual Transformation',
  Cura: 'Healing',
  'Libertação': 'Deliverance',
  'Restauração': 'Restoration',
  'Fé e Esperança': 'Faith & Hope',
  'Bênçãos de Deus': "God's Blessings",
};

export const SPIRITUAL_ASSISTANCE_TYPES = [
  { pt: 'Aconselhamento Pastoral', en: 'Pastoral Counselling' },
  { pt: 'Visita Pastoral / Familiar', en: 'Pastoral / Family Visit' },
  { pt: 'Acompanhamento de Novo Convertido', en: 'New Believer Follow-up' },
  { pt: 'Apoio Espiritual em Enfermidade', en: 'Spiritual Support in Illness' },
  { pt: 'Aconselhamento Matrimonial / Familiar', en: 'Marriage & Family Guidance' },
  { pt: 'Outro Apoio Espiritual', en: 'Other Spiritual Support' },
] as const;
