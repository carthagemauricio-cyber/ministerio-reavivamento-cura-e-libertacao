import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  Edit2,
  Eye,
  EyeOff,
  FileWarning,
  Film,
  Image as ImageIcon,
  Loader2,
  Plus,
  Search,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { ProtectedImage, ProtectedVideo } from '../../components/ProtectedMedia';
import { useToast } from '../../components/Toast';
import { useLanguage } from '../../context/LanguageContext';
import { GALLERY_CATEGORIES } from '../../data/defaults';
import {
  backfillLegacyGalleryVisibility,
  deleteBackendFile,
  deleteGalleryItem,
  saveGalleryItem,
  updateBackendFileVisibility,
  uploadFileWithProgress,
} from '../../services/firestoreService';
import type {
  GalleryCategory,
  GalleryFileFormat,
  GalleryItem,
  GalleryStatus,
} from '../../types/church';
import { VALIDATION_LIMITS } from '../../types/church';
import {
  formatBytesCompact,
  GALLERY_MEDIA_ACCEPT_ATTR,
  getFileExtension,
  IMAGE_EXTENSIONS,
  inspectImageDimensions,
  sanitizeSvgFile,
  sniffImageFormat,
  SUPPORTED_IMAGE_FORMATS_LABEL,
} from '../../utils/imageProcessing';

const ACCEPTED_MEDIA_ATTR = GALLERY_MEDIA_ACCEPT_ATTR;

const VIDEO_EXTENSIONS = new Set(['mp4', 'webm']);
const ALLOWED_EXTENSIONS = new Set([...IMAGE_EXTENSIONS, ...VIDEO_EXTENSIONS]);

interface StagedMediaFile {
  localId: string;
  file: File;
  previewUrl: string;
  mediaType: 'image' | 'video';
  fileFormat: GalleryFileFormat;
  dimensions?: { width: number; height: number } | null;
  title: string;
  description: string;
  category: GalleryCategory;
  date: string;
  progress: number;
  uploadState: 'idle' | 'uploading' | 'done' | 'error';
  errorMessage?: string;
}

function getFileExt(fileName: string): string {
  return getFileExtension(fileName);
}

function formatToGalleryFormat(ext: string): GalleryFileFormat {
  switch (ext.toLowerCase()) {
    case 'jpeg':
      return 'JPEG';
    case 'png':
      return 'PNG';
    case 'webp':
      return 'WEBP';
    case 'gif':
      return 'GIF';
    case 'svg':
      return 'SVG';
    case 'bmp':
      return 'BMP';
    case 'ico':
      return 'ICO';
    case 'avif':
      return 'AVIF';
    case 'heic':
      return 'HEIC';
    case 'heif':
      return 'HEIF';
    case 'tiff':
      return 'TIFF';
    case 'tif':
      return 'TIF';
    case 'mp4':
      return 'MP4';
    case 'webm':
      return 'WEBM';
    default:
      return 'JPG';
  }
}

function defaultTitleFromFilename(fileName: string): string {
  const withoutExt = fileName.replace(/\.[^/.]+$/, '');
  return withoutExt.replace(/[_-]+/g, ' ').trim().slice(0, 140) || 'Momento do Ministério';
}

interface AdminGalleryTabProps {
  items: GalleryItem[];
  onRefresh: () => Promise<void>;
  autoOpenUpload?: boolean;
  onConsumedAutoOpen?: () => void;
}

export function AdminGalleryTab({
  items,
  onRefresh,
  autoOpenUpload = false,
  onConsumedAutoOpen,
}: AdminGalleryTabProps) {
  const { showToast } = useToast();
  const { lang, translateGalleryCategory, formatDisplayDate } = useLanguage();

  // Filter & Search state
  const [statusFilter, setStatusFilter] = useState<'all' | GalleryStatus>('all');
  const [categoryFilter, setCategoryFilter] = useState<string>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [busyItemId, setBusyItemId] = useState<string | null>(null);

  // Upload Modal state
  const [uploadModalOpen, setUploadModalOpen] = useState(false);
  const [stagedFiles, setStagedFiles] = useState<StagedMediaFile[]>([]);
  const [batchCategory, setBatchCategory] = useState<GalleryCategory>('Cultos e Adoração');
  const [batchDate, setBatchDate] = useState('');
  const [isUploadingBatch, setIsUploadingBatch] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Edit Modal state
  const [editingItem, setEditingItem] = useState<GalleryItem | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editDescription, setEditDescription] = useState('');
  const [editCategory, setEditCategory] = useState<GalleryCategory>('Cultos e Adoração');
  const [editDate, setEditDate] = useState('');
  const [editStatus, setEditStatus] = useState<GalleryStatus>('published');
  const [editVisibility, setEditVisibility] = useState<'public' | 'members'>('public');
  const [editReplacementFile, setEditReplacementFile] = useState<File | null>(null);
  const [editReplacementPreview, setEditReplacementPreview] = useState<string>('');
  const [editProgress, setEditProgress] = useState<number>(0);
  const [savingEdit, setSavingEdit] = useState(false);

  const stagedUrlsRef = useRef<string[]>([]);

  useEffect(() => {
    let active = true;
    backfillLegacyGalleryVisibility()
      .then((count) => {
        if (active && count > 0) {
          void onRefresh();
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [onRefresh]);

  useEffect(() => {
    if (autoOpenUpload) {
      setUploadModalOpen(true);
      onConsumedAutoOpen?.();
    }
  }, [autoOpenUpload, onConsumedAutoOpen]);

  useEffect(() => {
    stagedUrlsRef.current = stagedFiles.map((s) => s.previewUrl);
  }, [stagedFiles]);

  useEffect(() => {
    return () => {
      stagedUrlsRef.current.forEach((url) => URL.revokeObjectURL(url));
    };
  }, []);

  useEffect(() => {
    return () => {
      if (editReplacementPreview) {
        URL.revokeObjectURL(editReplacementPreview);
      }
    };
  }, [editReplacementPreview]);

  const copy =
    lang === 'en'
      ? {
          addBtn: '+ UPLOAD PHOTOS AND VIDEOS',
          heading: 'Photo and Video Gallery Management',
          subheading:
            `Upload authentic church photos (${SUPPORTED_IMAGE_FORMATS_LABEL}) and videos (MP4, WEBM), manage drafts, and edit published media.`,
          totalCount: (n: number) => `${n} items`,
          publishedCount: (n: number) => `${n} published`,
          draftCount: (n: number) => `${n} drafts`,
          filterAll: 'All',
          filterPublished: 'Published',
          filterDrafts: 'Drafts',
          allCategories: 'All categories',
          searchPlaceholder: 'Search by title, description or date...',
          emptyList: 'No photos or videos in the gallery yet. Click "+ UPLOAD PHOTOS AND VIDEOS" to begin.',
          emptyFilter: 'No items matched your selected filters.',
          statusPublished: 'Published',
          statusDraft: 'Draft',
          photoLabel: 'Photo',
          videoLabel: 'Video',
          publishNow: 'Publish',
          moveToDraft: 'Move to Draft',
          editBtn: 'Edit',
          deleteBtn: 'Delete',
          confirmDelete: 'Confirm Delete',
          cancelBtn: 'Cancel',
          modalUploadTitle: 'Upload Photos and Videos',
          modalUploadSubtitle:
            `Select multiple photos and videos from your computer or Android phone gallery. Images: ${SUPPORTED_IMAGE_FORMATS_LABEL} (animated GIFs preserved, SVGs sanitized, oversized photos auto-optimized). Videos: MP4, WEBM.`,
          selectFilesBtn: 'Select Photos and Videos',
          selectHint: 'You can select multiple photos and videos at once.',
          batchCategoryLabel: 'Default category for new files',
          batchDateLabel: 'Event date',
          applyAllBtn: 'Apply to all staged items',
          titleLabel: 'Title *',
          descLabel: 'Description (optional)',
          catLabel: 'Category',
          dateLabel: 'Event date',
          removeFile: 'Remove file',
          saveDraftBtn: 'Save as Draft',
          publishAllBtn: 'Publish to Gallery',
          uploadingLabel: 'Uploading...',
          uploadedDone: 'Uploaded',
          unsupportedFile: (name: string) =>
            `Unsupported or invalid format for "${name}". Use ${SUPPORTED_IMAGE_FORMATS_LABEL}, MP4 or WEBM.`,
          fileTooLarge: (name: string) =>
            `File "${name}" exceeds the 100 MB maximum limit.`,
          missingTitleError: 'Every photo or video must have a title before saving.',
          uploadSuccessPublished: (n: number) =>
            `${n} ${n === 1 ? 'item uploaded and published' : 'items uploaded and published'} to the gallery!`,
          uploadSuccessDraft: (n: number) =>
            `${n} ${n === 1 ? 'item saved' : 'items saved'} as draft.`,
          uploadPartialError:
            'Some files could not be uploaded. Review the highlighted errors and try again.',
          editModalTitle: 'Edit Gallery Item',
          replaceFileLabel: 'Replace media file (optional)',
          statusLabel: 'Publication Status',
          saveChangesBtn: 'Save Changes',
          editSavedToast: 'Gallery item updated successfully.',
          editErrorToast: 'Could not update this gallery item.',
          deletedToast: 'Media item permanently deleted.',
          deleteErrorToast: 'Could not delete this item.',
          statusUpdatedToast: (st: GalleryStatus) =>
            st === 'published' ? 'Item published to the public gallery.' : 'Item moved to drafts.',
        }
      : {
          addBtn: '+ ADICIONAR FOTOGRAFIAS E VÍDEOS',
          heading: 'Gestão da Galeria de Fotografias e Vídeos',
          subheading:
            `Carregue fotografias autênticas da igreja (${SUPPORTED_IMAGE_FORMATS_LABEL}) e vídeos (MP4, WEBM), gira rascunhos e edite publicações.`,
          totalCount: (n: number) => `${n} registos`,
          publishedCount: (n: number) => `${n} publicados`,
          draftCount: (n: number) => `${n} rascunhos`,
          filterAll: 'Todos',
          filterPublished: 'Publicados',
          filterDrafts: 'Rascunhos',
          allCategories: 'Todas as categorias',
          searchPlaceholder: 'Pesquisar por título, descrição ou data...',
          emptyList:
            'Ainda não existem fotografias ou vídeos carregados. Clique em "+ ADICIONAR FOTOGRAFIAS E VÍDEOS" para começar.',
          emptyFilter: 'Nenhum registo encontrado com os filtros aplicados.',
          statusPublished: 'Publicado',
          statusDraft: 'Rascunho',
          photoLabel: 'Fotografia',
          videoLabel: 'Vídeo',
          publishNow: 'Publicar',
          moveToDraft: 'Mover para Rascunho',
          editBtn: 'Editar',
          deleteBtn: 'Eliminar',
          confirmDelete: 'Confirmar Eliminação',
          cancelBtn: 'Cancelar',
          modalUploadTitle: 'Adicionar Fotografias e Vídeos',
          modalUploadSubtitle:
            `Seleccione várias fotografias e vídeos a partir do computador ou da galeria do telemóvel Android. Imagens: ${SUPPORTED_IMAGE_FORMATS_LABEL} (GIFs animados preservados, SVGs sanitizados, fotos muito grandes optimizadas). Vídeos: MP4 e WEBM.`,
          selectFilesBtn: 'Seleccionar Fotografias e Vídeos',
          selectHint: 'Pode seleccionar várias fotografias e vídeos em simultâneo.',
          batchCategoryLabel: 'Categoria padrão',
          batchDateLabel: 'Data do evento',
          applyAllBtn: 'Aplicar a todos os ficheiros',
          titleLabel: 'Título *',
          descLabel: 'Descrição (opcional)',
          catLabel: 'Categoria',
          dateLabel: 'Data do evento',
          removeFile: 'Remover ficheiro',
          saveDraftBtn: 'Guardar como Rascunho',
          publishAllBtn: 'Publicar na Galeria',
          uploadingLabel: 'A carregar...',
          uploadedDone: 'Carregado',
          unsupportedFile: (name: string) =>
            `Formato não suportado ou inválido para "${name}". Utilize ${SUPPORTED_IMAGE_FORMATS_LABEL}, MP4 ou WEBM.`,
          fileTooLarge: (name: string) =>
            `O ficheiro "${name}" excede o limite máximo permitido de 100 MB.`,
          missingTitleError: 'Todos os ficheiros devem ter um título antes de guardar.',
          uploadSuccessPublished: (n: number) =>
            `${n} ${n === 1 ? 'item carregado e publicado' : 'itens carregados e publicados'} na galeria!`,
          uploadSuccessDraft: (n: number) =>
            `${n} ${n === 1 ? 'item guardado' : 'itens guardados'} como rascunho.`,
          uploadPartialError:
            'Alguns ficheiros não foram carregados. Verifique os erros assinalados e tente novamente.',
          editModalTitle: 'Editar Registo da Galeria',
          replaceFileLabel: 'Substituir ficheiro multimédia (opcional)',
          statusLabel: 'Estado de Publicação',
          saveChangesBtn: 'Guardar Alterações',
          editSavedToast: 'Registo da galeria actualizado com sucesso.',
          editErrorToast: 'Não foi possível actualizar este registo.',
          deletedToast: 'Fotografia/vídeo eliminado com sucesso.',
          deleteErrorToast: 'Não foi possível eliminar este registo.',
          statusUpdatedToast: (st: GalleryStatus) =>
            st === 'published'
              ? 'Item publicado na galeria pública.'
              : 'Item movido para rascunhos.',
        };

  const publishedTotal = useMemo(
    () => items.filter((i) => i.status === 'published').length,
    [items]
  );
  const draftTotal = useMemo(
    () => items.filter((i) => i.status === 'draft').length,
    [items]
  );

  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return items.filter((item) => {
      if (statusFilter !== 'all' && item.status !== statusFilter) return false;
      if (categoryFilter !== 'ALL' && item.category !== categoryFilter) return false;
      if (!q) return true;
      return (
        item.title.toLowerCase().includes(q) ||
        (item.description || '').toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q) ||
        (item.date || '').toLowerCase().includes(q)
      );
    });
  }, [items, statusFilter, categoryFilter, searchQuery]);

  const handleFilesSelected = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;

    const files = Array.from(fileList);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }

    const nextItems: StagedMediaFile[] = [];
    for (let i = 0; i < files.length; i += 1) {
      const file = files[i];
      const ext = getFileExt(file.name);
      const isVideo = VIDEO_EXTENSIONS.has(ext);
      const looksLikeImage = IMAGE_EXTENSIONS.has(ext) || file.type.startsWith('image/');

      if (!ALLOWED_EXTENSIONS.has(ext) && !looksLikeImage) {
        showToast(copy.unsupportedFile(file.name), 'error');
        continue;
      }
      if (file.size > VALIDATION_LIMITS.GALLERY.maxFileSizeBytes) {
        showToast(copy.fileTooLarge(file.name), 'error');
        continue;
      }

      let stagedFile = file;
      let detectedFormat: GalleryFileFormat = formatToGalleryFormat(ext);
      let dimensions: { width: number; height: number } | null = null;

      if (!isVideo) {
        const sig = await sniffImageFormat(file);
        if (!sig) {
          showToast(copy.unsupportedFile(file.name), 'error');
          continue;
        }
        detectedFormat = sig.format;
        if (sig.format === 'SVG') {
          try {
            stagedFile = await sanitizeSvgFile(file, lang);
          } catch (err) {
            showToast(err instanceof Error ? err.message : copy.unsupportedFile(file.name), 'error');
            continue;
          }
        } else {
          dimensions = await inspectImageDimensions(stagedFile);
        }
      }

      const previewUrl = URL.createObjectURL(stagedFile);
      nextItems.push({
        localId: `${Date.now()}_${i}_${Math.random().toString(36).slice(2, 7)}`,
        file: stagedFile,
        previewUrl,
        mediaType: isVideo ? 'video' : 'image',
        fileFormat: detectedFormat,
        dimensions,
        title: defaultTitleFromFilename(file.name),
        description: '',
        category: batchCategory,
        date: batchDate,
        progress: 0,
        uploadState: 'idle',
      });
    }

    if (nextItems.length > 0) {
      setStagedFiles((prev) => [...prev, ...nextItems]);
    }
  };

  const removeStagedFile = (localId: string) => {
    setStagedFiles((prev) => {
      const target = prev.find((p) => p.localId === localId);
      if (target) URL.revokeObjectURL(target.previewUrl);
      return prev.filter((p) => p.localId !== localId);
    });
  };

  const updateStagedFile = (localId: string, patch: Partial<StagedMediaFile>) => {
    setStagedFiles((prev) =>
      prev.map((item) => (item.localId === localId ? { ...item, ...patch } : item))
    );
  };

  const applyBatchDefaultsToAll = () => {
    setStagedFiles((prev) =>
      prev.map((item) => ({
        ...item,
        category: batchCategory,
        date: batchDate || item.date,
      }))
    );
  };

  const closeUploadModal = () => {
    if (isUploadingBatch) return;
    stagedFiles.forEach((s) => URL.revokeObjectURL(s.previewUrl));
    setStagedFiles([]);
    setUploadModalOpen(false);
  };

  const handleBatchSubmit = async (targetStatus: GalleryStatus) => {
    if (stagedFiles.length === 0) return;

    const missingTitle = stagedFiles.some((f) => !f.title.trim());
    if (missingTitle) {
      showToast(copy.missingTitleError, 'error');
      return;
    }

    setIsUploadingBatch(true);
    let successCount = 0;
    let errorCount = 0;
    const completedIds = new Set<string>();

    for (const staged of stagedFiles) {
      if (staged.uploadState === 'done') continue;

      updateStagedFile(staged.localId, {
        uploadState: 'uploading',
        progress: 5,
        errorMessage: undefined,
      });

      try {
        const uploaded = await uploadFileWithProgress<GalleryFileFormat>(
          staged.file,
          'public',
          (percent) => {
            updateStagedFile(staged.localId, { progress: percent });
          },
          VALIDATION_LIMITS.GALLERY.maxFileSizeBytes
        );

        const mediaUrl = uploaded.fileUrl.includes('firebasestorage')
          ? uploaded.fileUrl
          : `${uploaded.fileUrl}?mode=preview`;
        await saveGalleryItem({
          title: staged.title.trim(),
          description: staged.description.trim(),
          category: staged.category,
          mediaType: staged.mediaType,
          fileFormat: (uploaded.fileType || staged.fileFormat) as GalleryFileFormat,
          fileId: uploaded.fileId,
          mediaUrl,
          thumbnailUrl: uploaded.thumbnailUrl,
          date: staged.date.trim(),
          visibility: 'public',
          status: targetStatus,
        });

        updateStagedFile(staged.localId, { uploadState: 'done', progress: 100 });
        completedIds.add(staged.localId);
        successCount += 1;
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Erro no carregamento.';
        updateStagedFile(staged.localId, {
          uploadState: 'error',
          errorMessage: msg,
        });
        errorCount += 1;
      }
    }

    setIsUploadingBatch(false);

    if (successCount > 0) {
      await onRefresh();
    }

    if (errorCount === 0 && successCount > 0) {
      showToast(
        targetStatus === 'published'
          ? copy.uploadSuccessPublished(successCount)
          : copy.uploadSuccessDraft(successCount)
      );
      stagedFiles.forEach((s) => URL.revokeObjectURL(s.previewUrl));
      setStagedFiles([]);
      setUploadModalOpen(false);
    } else if (errorCount > 0) {
      // Remove completed ones so user only retries failed ones
      setStagedFiles((prev) => {
        prev.filter((p) => completedIds.has(p.localId)).forEach((p) => URL.revokeObjectURL(p.previewUrl));
        return prev.filter((p) => !completedIds.has(p.localId));
      });
      showToast(copy.uploadPartialError, 'error');
    }
  };

  const openEditModal = (item: GalleryItem) => {
    setEditingItem(item);
    setEditTitle(item.title);
    setEditDescription(item.description || '');
    setEditCategory(item.category);
    setEditDate(item.date || '');
    setEditStatus(item.status);
    setEditVisibility(item.visibility || 'public');
    setEditReplacementFile(null);
    if (editReplacementPreview) {
      URL.revokeObjectURL(editReplacementPreview);
    }
    setEditReplacementPreview('');
    setEditProgress(0);
  };

  const closeEditModal = () => {
    if (savingEdit) return;
    if (editReplacementPreview) {
      URL.revokeObjectURL(editReplacementPreview);
    }
    setEditReplacementPreview('');
    setEditReplacementFile(null);
    setEditingItem(null);
  };

  const handleEditSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingItem) return;
    if (!editTitle.trim()) {
      showToast(copy.missingTitleError, 'error');
      return;
    }

    setSavingEdit(true);
    try {
      let mediaUrl = editingItem.mediaUrl;
      let thumbnailUrl = editingItem.thumbnailUrl;
      let mediaType = editingItem.mediaType;
      let fileId = editingItem.fileId;
      let fileFormat = editingItem.fileFormat;

      if (editReplacementFile) {
        const ext = getFileExt(editReplacementFile.name);
        const uploaded = await uploadFileWithProgress<GalleryFileFormat>(
          editReplacementFile,
          editVisibility,
          setEditProgress,
          VALIDATION_LIMITS.GALLERY.maxFileSizeBytes
        );
        if (editingItem.fileId) {
          await deleteBackendFile(editingItem.fileId);
        }
        mediaUrl = uploaded.fileUrl.includes('firebasestorage')
          ? uploaded.fileUrl
          : `${uploaded.fileUrl}?mode=preview`;
        thumbnailUrl = uploaded.thumbnailUrl;
        mediaType = VIDEO_EXTENSIONS.has(ext) ? 'video' : 'image';
        fileId = uploaded.fileId;
        fileFormat = (uploaded.fileType || formatToGalleryFormat(ext)) as GalleryFileFormat;
      } else if (
        editingItem.fileId &&
        (editingItem.visibility || 'public') !== editVisibility
      ) {
        await updateBackendFileVisibility(editingItem.fileId, editVisibility);
      }

      await saveGalleryItem(
        {
          title: editTitle.trim(),
          description: editDescription.trim(),
          category: editCategory,
          mediaType,
          fileFormat,
          fileId,
          mediaUrl,
          thumbnailUrl,
          date: editDate.trim(),
          adminId: editingItem.adminId,
          visibility: editVisibility,
          albumId: editingItem.albumId,
          status: editStatus,
        },
        editingItem.id
      );

      showToast(copy.editSavedToast);
      closeEditModal();
      await onRefresh();
    } catch (err) {
      showToast(err instanceof Error ? err.message : copy.editErrorToast, 'error');
    } finally {
      setSavingEdit(false);
    }
  };

  const handleToggleStatus = async (item: GalleryItem) => {
    const nextStatus: GalleryStatus = item.status === 'published' ? 'draft' : 'published';
    setBusyItemId(item.id);
    try {
      await saveGalleryItem(
        {
          ...item,
          status: nextStatus,
        },
        item.id
      );
      showToast(copy.statusUpdatedToast(nextStatus));
      await onRefresh();
    } catch {
      showToast(copy.editErrorToast, 'error');
    } finally {
      setBusyItemId(null);
    }
  };

  const handleDelete = async (item: GalleryItem) => {
    setBusyItemId(item.id);
    try {
      await deleteGalleryItem(item);
      setConfirmDeleteId(null);
      showToast(copy.deletedToast);
      await onRefresh();
    } catch {
      showToast(copy.deleteErrorToast, 'error');
    } finally {
      setBusyItemId(null);
    }
  };

  return (
    <div className="space-y-3">
      {/* Header & Prominent Upload Button */}
      <div className="bg-white border border-[#E8E1D2] rounded-xl p-3.5 sm:p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="space-y-0.5">
          <h2 className="font-serif text-lg sm:text-xl font-semibold text-[#1F1B16] leading-tight">{copy.heading}</h2>
          <p className="text-xs text-[#5E5649] max-w-2xl">{copy.subheading}</p>
          <p className="text-[11px] font-mono text-[#9A6F18] pt-0.5">
            {copy.totalCount(items.length)} · {copy.publishedCount(publishedTotal)} ·{' '}
            {copy.draftCount(draftTotal)}
          </p>
        </div>

        <button
          type="button"
          onClick={() => setUploadModalOpen(true)}
          className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 bg-[#9A6F18] hover:bg-[#7F5A10] text-white text-[11.5px] font-bold uppercase tracking-wider rounded-lg transition-colors shadow-sm min-h-[36px] shrink-0"
        >
          <Plus className="w-3.5 h-3.5 stroke-[2.5]" />
          {copy.addBtn.replace(/^\+\s*/, '')}
        </button>
      </div>

      {/* Filters & Search */}
      <div className="bg-white border border-[#E8E1D2] rounded-xl p-2.5 sm:p-3 flex flex-col lg:flex-row lg:items-center justify-between gap-2.5">
        <div className="flex flex-wrap items-center gap-1.5">
          {(
            [
              { id: 'all', label: copy.filterAll },
              { id: 'published', label: copy.filterPublished },
              { id: 'draft', label: copy.filterDrafts },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setStatusFilter(tab.id)}
              className={`px-2.5 py-1.5 text-[11.5px] font-semibold rounded-lg transition-colors min-h-[32px] ${
                statusFilter === tab.id
                  ? 'bg-[#1F1B16] text-white'
                  : 'bg-[#FAF8F4] text-[#5E5649] hover:text-[#1F1B16]'
              }`}
            >
              {tab.label}
            </button>
          ))}

          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="px-3.5 py-2 bg-[#FAF8F4] border border-[#E8E1D2] rounded-lg text-xs font-medium text-[#1F1B16] min-h-[38px]"
          >
            <option value="ALL">{copy.allCategories}</option>
            {GALLERY_CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {translateGalleryCategory(c)}
              </option>
            ))}
          </select>
        </div>

        <div className="relative w-full lg:w-72">
          <Search className="w-4 h-4 text-[#9A6F18] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={copy.searchPlaceholder}
            className="w-full pl-9 pr-3 py-2 bg-[#FAF8F4]/60 border border-[#E8E1D2] rounded-lg text-xs text-[#1F1B16] min-h-[38px]"
          />
        </div>
      </div>

      {/* Gallery Items Management List */}
      {items.length === 0 ? (
        <div className="bg-white border border-[#E8E1D2] rounded-xl p-12 text-center">
          <ImageIcon className="w-10 h-10 text-[#9A6F18] mx-auto mb-3" />
          <p className="text-sm text-[#2B465F] max-w-md mx-auto">{copy.emptyList}</p>
        </div>
      ) : filteredItems.length === 0 ? (
        <div className="bg-white border border-[#E8E1D2] rounded-xl p-10 text-center">
          <p className="text-sm text-[#2B465F]">{copy.emptyFilter}</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filteredItems.map((item) => {
            const isBusy = busyItemId === item.id;

            return (
              <div
                key={item.id}
                className="bg-white border border-[#E8E1D2] rounded-xl overflow-hidden flex flex-col sm:flex-row"
              >
                <div className="sm:w-44 h-44 sm:h-auto bg-[#9A6F18] relative shrink-0 overflow-hidden">
                  {item.mediaType === 'video' && !item.thumbnailUrl ? (
                    <ProtectedVideo
                      src={item.mediaUrl}
                      visibility={item.visibility}
                      appendTimeFragment="#t=0.5"
                      preload="metadata"
                      muted
                      playsInline
                      className="w-full h-full object-contain"
                    />
                  ) : (
                    <ProtectedImage
                      src={item.thumbnailUrl || item.mediaUrl}
                      alt={item.title}
                      visibility={item.visibility}
                      loading="lazy"
                      className="w-full h-full object-contain"
                    />
                  )}
                  <div className="absolute top-2 left-2 px-2 py-0.5 rounded bg-black/70 text-[10px] font-mono text-white flex items-center gap-1">
                    {item.mediaType === 'video' ? (
                      <Film className="w-3 h-3 text-[#9A6F18]" />
                    ) : (
                      <ImageIcon className="w-3 h-3 text-[#9A6F18]" />
                    )}
                    {item.fileFormat || (item.mediaType === 'video' ? 'MP4' : 'JPG')}
                  </div>
                </div>

                <div className="flex-1 p-4 flex flex-col justify-between gap-3 min-w-0">
                  <div>
                    <div className="flex flex-wrap items-center justify-between gap-2 mb-1">
                      <span className="text-[11px] font-semibold text-[#9A6F18]">
                        {translateGalleryCategory(item.category)}
                        {item.date ? ` · ${formatDisplayDate(item.date)}` : ''}
                      </span>
                      <span
                        className={`text-[11px] font-semibold ${
                          item.status === 'published' ? 'text-emerald-700' : 'text-amber-700'
                        }`}
                      >
                        {item.status === 'published' ? copy.statusPublished : copy.statusDraft}
                      </span>
                    </div>
                    <h3 className="font-serif text-lg font-semibold text-[#1F1B16] truncate">
                      {item.title}
                    </h3>
                    {item.description && (
                      <p className="text-xs text-[#5E5649] mt-1 line-clamp-2">
                        {item.description}
                      </p>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-[#E8E1D2]/70">
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => void handleToggleStatus(item)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 border border-[#E8E1D2] hover:border-[#9A6F18] rounded-lg text-xs font-medium text-[#1F1B16]"
                    >
                      {item.status === 'published' ? (
                        <>
                          <EyeOff className="w-3.5 h-3.5" />
                          {copy.moveToDraft}
                        </>
                      ) : (
                        <>
                          <Eye className="w-3.5 h-3.5" />
                          {copy.publishNow}
                        </>
                      )}
                    </button>

                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => openEditModal(item)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 border border-[#E8E1D2] hover:border-[#9A6F18] rounded-lg text-xs font-medium text-[#1F1B16]"
                    >
                      <Edit2 className="w-3.5 h-3.5" />
                      {copy.editBtn}
                    </button>

                    {confirmDeleteId === item.id ? (
                      <div className="flex items-center gap-1.5 ml-auto">
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => void handleDelete(item)}
                          className="px-2.5 py-1.5 bg-red-700 text-white rounded-lg text-xs font-semibold"
                        >
                          {copy.confirmDelete}
                        </button>
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => setConfirmDeleteId(null)}
                          className="px-2.5 py-1.5 border border-[#E8E1D2] rounded-lg text-xs"
                        >
                          {copy.cancelBtn}
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => setConfirmDeleteId(item.id)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 border border-red-200 text-red-700 hover:bg-red-50 rounded-lg text-xs font-medium ml-auto"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        {copy.deleteBtn}
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* MULTI-FILE UPLOAD MODAL */}
      {uploadModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-3 sm:p-6"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white border border-[#E8E1D2] rounded-2xl max-w-4xl w-full max-h-[92vh] flex flex-col overflow-hidden shadow-2xl">
            {/* Modal Header */}
            <div className="px-5 py-3.5 bg-white border-b border-[#E8E1D2] flex items-start justify-between gap-4">
              <div>
                <h3 className="text-lg font-semibold text-[#1F1B16]">
                  {copy.modalUploadTitle}
                </h3>
                <p className="text-xs text-[#5E5649] mt-0.5">{copy.modalUploadSubtitle}</p>
              </div>
              <button
                type="button"
                disabled={isUploadingBatch}
                onClick={closeUploadModal}
                aria-label={copy.cancelBtn}
                className="p-1.5 rounded-lg text-[#5E5649] hover:text-[#1F1B16] hover:bg-[#FAF8F4]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Modal Body */}
            <div className="flex-1 overflow-y-auto p-5 sm:p-6 space-y-6 bg-[#FAF8F4]/50">
              {/* File Picker & Batch Defaults */}
              <div className="bg-white border border-dashed border-[#9A6F18] rounded-xl p-5 sm:p-6 space-y-5">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div>
                    <label
                      htmlFor="gallery-multi-upload-input"
                      className="inline-flex items-center justify-center gap-2 px-5 py-3 bg-[#1F1B16] hover:bg-[#9A6F18] text-white text-xs font-bold uppercase tracking-wider rounded-lg cursor-pointer transition-colors min-h-[44px]"
                    >
                      <Upload className="w-4 h-4 text-[#9A6F18]" />
                      {copy.selectFilesBtn}
                    </label>
                    <input
                      ref={fileInputRef}
                      id="gallery-multi-upload-input"
                      type="file"
                      multiple
                      accept={ACCEPTED_MEDIA_ATTR}
                      disabled={isUploadingBatch}
                      className="hidden"
                      onChange={(e) => void handleFilesSelected(e.target.files)}
                    />
                    <p className="text-xs text-[#5E5649] mt-2">{copy.selectHint}</p>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 w-full sm:w-auto">
                    <div>
                      <label className="block text-[11px] font-semibold text-[#1F1B16] mb-1">
                        {copy.batchCategoryLabel}
                      </label>
                      <select
                        value={batchCategory}
                        disabled={isUploadingBatch}
                        onChange={(e) => setBatchCategory(e.target.value as GalleryCategory)}
                        className="w-full px-3 py-2 bg-[#FAF8F4] border border-[#E8E1D2] rounded-lg text-xs text-[#1F1B16]"
                      >
                        {GALLERY_CATEGORIES.map((c) => (
                          <option key={c} value={c}>
                            {translateGalleryCategory(c)}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-[#1F1B16] mb-1">
                        {copy.batchDateLabel}
                      </label>
                      <input
                        type="date"
                        value={batchDate}
                        disabled={isUploadingBatch}
                        onChange={(e) => setBatchDate(e.target.value)}
                        className="w-full px-3 py-2 bg-[#FAF8F4] border border-[#E8E1D2] rounded-lg text-xs text-[#1F1B16]"
                      />
                    </div>
                  </div>
                </div>

                {stagedFiles.length > 1 && (
                  <div className="pt-2 border-t border-[#E8E1D2] flex justify-end">
                    <button
                      type="button"
                      disabled={isUploadingBatch}
                      onClick={applyBatchDefaultsToAll}
                      className="text-xs font-semibold text-[#9A6F18] hover:text-[#1F1B16] underline"
                    >
                      {copy.applyAllBtn}
                    </button>
                  </div>
                )}
              </div>

              {/* Staged Previews & Metadata Editors */}
              {stagedFiles.length > 0 && (
                <div className="space-y-4">
                  {stagedFiles.map((staged) => (
                    <div
                      key={staged.localId}
                      className={`bg-white border rounded-xl p-4 flex flex-col md:flex-row gap-4 ${
                        staged.uploadState === 'error' ? 'border-red-400' : 'border-[#E8E1D2]'
                      }`}
                    >
                      {/* Local Preview */}
                      <div className="md:w-48 aspect-[4/3] bg-[#9A6F18] rounded-lg overflow-hidden relative shrink-0">
                        {staged.mediaType === 'video' ? (
                          <video
                            src={staged.previewUrl}
                            controls
                            muted
                            playsInline
                            className="w-full h-full object-contain"
                          />
                        ) : (
                          <img
                            src={staged.previewUrl}
                            alt={staged.title}
                            className="w-full h-full object-contain"
                          />
                        )}
                        <span className="absolute top-2 left-2 px-2 py-0.5 bg-black/70 text-[10px] font-mono text-white rounded">
                          {staged.fileFormat}
                        </span>
                        <span className="absolute bottom-2 left-2 right-2 px-2 py-0.5 bg-black/65 text-[10px] font-mono text-white/95 rounded truncate">
                          {staged.dimensions
                            ? `${staged.dimensions.width}×${staged.dimensions.height} · ${formatBytesCompact(staged.file.size)}`
                            : formatBytesCompact(staged.file.size)}
                        </span>
                      </div>

                      {/* Metadata Form */}
                      <div className="flex-1 space-y-3 min-w-0">
                        <div className="flex items-start justify-between gap-2">
                          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 flex-1">
                            <div className="sm:col-span-1">
                              <label className="block text-[11px] font-semibold text-[#1F1B16] mb-1">
                                {copy.titleLabel}
                              </label>
                              <input
                                type="text"
                                required
                                disabled={isUploadingBatch}
                                value={staged.title}
                                maxLength={VALIDATION_LIMITS.GALLERY.title}
                                onChange={(e) =>
                                  updateStagedFile(staged.localId, { title: e.target.value })
                                }
                                className="w-full px-3 py-2 bg-[#FAF8F4]/60 border border-[#E8E1D2] rounded-lg text-xs text-[#1F1B16]"
                              />
                            </div>
                            <div>
                              <label className="block text-[11px] font-semibold text-[#1F1B16] mb-1">
                                {copy.catLabel}
                              </label>
                              <select
                                disabled={isUploadingBatch}
                                value={staged.category}
                                onChange={(e) =>
                                  updateStagedFile(staged.localId, {
                                    category: e.target.value as GalleryCategory,
                                  })
                                }
                                className="w-full px-3 py-2 bg-[#FAF8F4]/60 border border-[#E8E1D2] rounded-lg text-xs text-[#1F1B16]"
                              >
                                {GALLERY_CATEGORIES.map((c) => (
                                  <option key={c} value={c}>
                                    {translateGalleryCategory(c)}
                                  </option>
                                ))}
                              </select>
                            </div>
                            <div>
                              <label className="block text-[11px] font-semibold text-[#1F1B16] mb-1">
                                {copy.dateLabel}
                              </label>
                              <input
                                type="date"
                                disabled={isUploadingBatch}
                                value={staged.date}
                                onChange={(e) =>
                                  updateStagedFile(staged.localId, { date: e.target.value })
                                }
                                className="w-full px-3 py-2 bg-[#FAF8F4]/60 border border-[#E8E1D2] rounded-lg text-xs text-[#1F1B16]"
                              />
                            </div>
                          </div>

                          <button
                            type="button"
                            disabled={isUploadingBatch}
                            onClick={() => removeStagedFile(staged.localId)}
                            aria-label={copy.removeFile}
                            className="p-1.5 text-red-700 hover:bg-red-50 rounded-lg shrink-0 mt-4"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>

                        <div>
                          <label className="block text-[11px] font-semibold text-[#1F1B16] mb-1">
                            {copy.descLabel}
                          </label>
                          <textarea
                            rows={2}
                            disabled={isUploadingBatch}
                            value={staged.description}
                            maxLength={VALIDATION_LIMITS.GALLERY.description}
                            onChange={(e) =>
                              updateStagedFile(staged.localId, { description: e.target.value })
                            }
                            className="w-full px-3 py-2 bg-[#FAF8F4]/60 border border-[#E8E1D2] rounded-lg text-xs text-[#1F1B16]"
                          />
                        </div>

                        {/* Upload Progress Bar & Feedback */}
                        {staged.uploadState !== 'idle' && (
                          <div className="space-y-1.5 pt-1">
                            <div className="flex items-center justify-between text-[11px]">
                              <span className="flex items-center gap-1.5 font-medium">
                                {staged.uploadState === 'uploading' && (
                                  <>
                                    <Loader2 className="w-3.5 h-3.5 animate-spin text-[#9A6F18]" />
                                    {copy.uploadingLabel}
                                  </>
                                )}
                                {staged.uploadState === 'done' && (
                                  <>
                                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-700" />
                                    {copy.uploadedDone}
                                  </>
                                )}
                                {staged.uploadState === 'error' && (
                                  <span className="text-red-700 flex items-center gap-1.5 flex-wrap">
                                    <FileWarning className="w-3.5 h-3.5 shrink-0" />
                                    <span>{staged.errorMessage}</span>
                                    <button
                                      type="button"
                                      disabled={isUploadingBatch}
                                      onClick={() => void handleBatchSubmit('published')}
                                      className="underline font-semibold text-red-900 hover:opacity-80"
                                    >
                                      {lang === 'en' ? 'Retry' : 'Tentar novamente'}
                                    </button>
                                  </span>
                                )}
                              </span>
                              <span className="font-mono tabular-nums text-[#1F1B16]">
                                {staged.progress}%
                              </span>
                            </div>
                            <div className="w-full h-1.5 bg-[#E8E1D2] rounded-full overflow-hidden">
                              <div
                                className={`h-full transition-all duration-200 ${
                                  staged.uploadState === 'error'
                                    ? 'bg-red-600'
                                    : staged.uploadState === 'done'
                                    ? 'bg-emerald-600'
                                    : 'bg-[#9A6F18]'
                                }`}
                                style={{ width: `${staged.progress}%` }}
                              />
                            </div>
                          </div>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Modal Footer Actions */}
            <div className="px-6 py-4 bg-white border-t border-[#E8E1D2] flex flex-wrap items-center justify-between gap-3">
              <button
                type="button"
                disabled={isUploadingBatch}
                onClick={closeUploadModal}
                className="px-4 py-2.5 border border-[#E8E1D2] text-xs font-semibold text-[#5E5649] rounded-lg min-h-[42px]"
              >
                {copy.cancelBtn}
              </button>

              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  disabled={isUploadingBatch || stagedFiles.length === 0}
                  onClick={() => void handleBatchSubmit('draft')}
                  className="inline-flex items-center gap-2 px-5 py-2.5 border border-[#1F1B16] text-[#1F1B16] hover:bg-[#FAF8F4] disabled:opacity-50 text-xs font-bold uppercase tracking-wider rounded-lg min-h-[42px]"
                >
                  {isUploadingBatch && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  {copy.saveDraftBtn}
                </button>
                <button
                  type="button"
                  disabled={isUploadingBatch || stagedFiles.length === 0}
                  onClick={() => void handleBatchSubmit('published')}
                  className="inline-flex items-center gap-2 px-6 py-2.5 bg-[#9A6F18] hover:bg-[#7F5A10] text-white disabled:opacity-50 text-xs font-bold uppercase tracking-wider rounded-lg min-h-[42px]"
                >
                  {isUploadingBatch ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Upload className="w-3.5 h-3.5" />
                  )}
                  {copy.publishAllBtn} ({stagedFiles.length})
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* EDIT MEDIA MODAL */}
      {editingItem && (
        <div
          className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <form
            onSubmit={(e) => void handleEditSave(e)}
            className="bg-white border border-[#E8E1D2] rounded-2xl max-w-xl w-full overflow-hidden shadow-2xl"
          >
            <div className="px-5 py-3.5 bg-white border-b border-[#E8E1D2] flex items-center justify-between">
              <h3 className="text-lg font-semibold text-[#1F1B16]">
                {copy.editModalTitle}
              </h3>
              <button
                type="button"
                disabled={savingEdit}
                onClick={closeEditModal}
                aria-label={copy.cancelBtn}
                className="p-1.5 rounded-lg text-[#5E5649] hover:text-[#1F1B16] hover:bg-[#FAF8F4]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 space-y-4 max-h-[75vh] overflow-y-auto">
              <div>
                <label className="block text-xs font-semibold text-[#1F1B16] mb-1">
                  {copy.titleLabel}
                </label>
                <input
                  type="text"
                  required
                  value={editTitle}
                  maxLength={VALIDATION_LIMITS.GALLERY.title}
                  onChange={(e) => setEditTitle(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-[#FAF8F4]/60 border border-[#E8E1D2] rounded-lg text-sm"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-[#1F1B16] mb-1">
                    {copy.catLabel}
                  </label>
                  <select
                    value={editCategory}
                    onChange={(e) => setEditCategory(e.target.value as GalleryCategory)}
                    className="w-full px-3.5 py-2.5 bg-[#FAF8F4]/60 border border-[#E8E1D2] rounded-lg text-sm"
                  >
                    {GALLERY_CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {translateGalleryCategory(c)}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#1F1B16] mb-1">
                    {copy.dateLabel}
                  </label>
                  <input
                    type="date"
                    value={editDate}
                    onChange={(e) => setEditDate(e.target.value)}
                    className="w-full px-3.5 py-2.5 bg-[#FAF8F4]/60 border border-[#E8E1D2] rounded-lg text-sm"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-[#1F1B16] mb-1">
                    {copy.statusLabel}
                  </label>
                  <select
                    value={editStatus}
                    onChange={(e) => setEditStatus(e.target.value as GalleryStatus)}
                    className="w-full px-3.5 py-2.5 bg-[#FAF8F4]/60 border border-[#E8E1D2] rounded-lg text-sm"
                  >
                    <option value="published">{copy.statusPublished}</option>
                    <option value="draft">{copy.statusDraft}</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#1F1B16] mb-1">
                    {lang === 'en' ? 'Visibility' : 'Visibilidade'}
                  </label>
                  <select
                    value={editVisibility}
                    onChange={(e) => setEditVisibility(e.target.value as 'public' | 'members')}
                    className="w-full px-3.5 py-2.5 bg-[#FAF8F4]/60 border border-[#E8E1D2] rounded-lg text-sm"
                  >
                    <option value="public">{lang === 'en' ? 'Public' : 'Público'}</option>
                    <option value="members">{lang === 'en' ? 'Members Only' : 'Apenas Membros'}</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#1F1B16] mb-1">
                  {copy.descLabel}
                </label>
                <textarea
                  rows={3}
                  value={editDescription}
                  maxLength={VALIDATION_LIMITS.GALLERY.description}
                  onChange={(e) => setEditDescription(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-[#FAF8F4]/60 border border-[#E8E1D2] rounded-lg text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#1F1B16] mb-1">
                  {copy.replaceFileLabel}
                </label>
                <input
                  type="file"
                  accept={ACCEPTED_MEDIA_ATTR}
                  onChange={async (e) => {
                    const f = e.target.files?.[0] || null;
                    e.target.value = '';
                    if (!f) return;
                    const ext = getFileExt(f.name);
                    const isVideo = VIDEO_EXTENSIONS.has(ext);
                    const looksLikeImage = IMAGE_EXTENSIONS.has(ext) || f.type.startsWith('image/');
                    if (!ALLOWED_EXTENSIONS.has(ext) && !looksLikeImage) {
                      showToast(copy.unsupportedFile(f.name), 'error');
                      return;
                    }
                    if (f.size > VALIDATION_LIMITS.GALLERY.maxFileSizeBytes) {
                      showToast(copy.fileTooLarge(f.name), 'error');
                      return;
                    }
                    let nextFile = f;
                    if (!isVideo) {
                      const sig = await sniffImageFormat(f);
                      if (!sig) {
                        showToast(copy.unsupportedFile(f.name), 'error');
                        return;
                      }
                      if (sig.format === 'SVG') {
                        try {
                          nextFile = await sanitizeSvgFile(f, lang);
                        } catch (err) {
                          showToast(err instanceof Error ? err.message : copy.unsupportedFile(f.name), 'error');
                          return;
                        }
                      }
                    }
                    if (editReplacementPreview) URL.revokeObjectURL(editReplacementPreview);
                    setEditReplacementFile(nextFile);
                    setEditReplacementPreview(URL.createObjectURL(nextFile));
                  }}
                  className="w-full text-xs text-[#2B465F]"
                />
                {savingEdit && editReplacementFile && (
                  <div className="mt-2 w-full h-1.5 bg-[#E8E1D2] rounded-full overflow-hidden">
                    <div
                      className="h-full bg-[#9A6F18] transition-all"
                      style={{ width: `${editProgress}%` }}
                    />
                  </div>
                )}
              </div>
            </div>

            <div className="px-6 py-4 bg-[#FAF8F4] border-t border-[#E8E1D2] flex items-center justify-end gap-3">
              <button
                type="button"
                disabled={savingEdit}
                onClick={closeEditModal}
                className="px-4 py-2 border border-[#E8E1D2] bg-white rounded-lg text-xs font-semibold text-[#5E5649]"
              >
                {copy.cancelBtn}
              </button>
              <button
                type="submit"
                disabled={savingEdit}
                className="inline-flex items-center gap-2 px-5 py-2 bg-[#9A6F18] hover:bg-[#7F5A10] text-white text-xs font-bold uppercase tracking-wider rounded-lg"
              >
                {savingEdit && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                {copy.saveChangesBtn}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
