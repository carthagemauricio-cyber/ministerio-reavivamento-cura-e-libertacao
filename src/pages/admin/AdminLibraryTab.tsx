import React, { useState } from 'react';
import {
  Edit2,
  Eye,
  FileText,
  Globe,
  Lock,
  Plus,
  RefreshCw,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { LIBRARY_CATEGORIES } from '../../data/defaults';
import {
  deleteBackendFile,
  deleteLibraryDocument,
  fetchProtectedFileBlobUrl,
  formatDisplayDatePt,
  formatFileSize,
  saveLibraryDocument,
  updateBackendFileVisibility,
  uploadFileToBackend,
} from '../../services/firestoreService';
import type { LibraryCategory, LibraryDocument } from '../../types/church';
import { VALIDATION_LIMITS } from '../../types/church';
import { useToast } from '../../components/Toast';

interface AdminLibraryTabProps {
  docs: LibraryDocument[];
  onRefresh: () => Promise<void>;
}

const ACCEPTED_EXTENSIONS =
  '.pdf,.doc,.docx,.ppt,.pptx,.xls,.xlsx,.mp3,.mp4,.webm,.jpg,.jpeg,.png,.webp,.gif,.svg,.bmp,.ico,.avif,.heic,.heif,.tiff,.tif';

export function AdminLibraryTab({ docs, onRefresh }: AdminLibraryTabProps) {
  const { showToast } = useToast();

  const [editingDoc, setEditingDoc] = useState<LibraryDocument | null>(null);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState<LibraryCategory>('Estudos Bíblicos');
  const [visibility, setVisibility] = useState<'public' | 'members' | 'private'>('public');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [saving, setSaving] = useState(false);
  const [previewDoc, setPreviewDoc] = useState<LibraryDocument | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [previewLoading, setPreviewLoading] = useState(false);

  const resetForm = () => {
    setEditingDoc(null);
    setTitle('');
    setDescription('');
    setCategory('Estudos Bíblicos');
    setVisibility('public');
    setSelectedFile(null);
  };

  const startEdit = (docItem: LibraryDocument) => {
    setEditingDoc(docItem);
    setTitle(docItem.title);
    setDescription(docItem.description);
    setCategory(docItem.category);
    setVisibility(docItem.visibility);
    setSelectedFile(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !description.trim()) {
      showToast('Preencha o título e a descrição do documento.', 'error');
      return;
    }
    if (!editingDoc && !selectedFile) {
      showToast('Seleccione um ficheiro para carregar na biblioteca.', 'error');
      return;
    }

    setSaving(true);
    try {
      if (editingDoc) {
        let fileData = {
          fileId: editingDoc.fileId,
          fileName: editingDoc.fileName,
          fileType: editingDoc.fileType,
          mimeType: editingDoc.mimeType,
          fileSize: editingDoc.fileSize,
          fileUrl: editingDoc.fileUrl,
          visibility,
        };

        if (selectedFile) {
          const uploaded = await uploadFileToBackend(selectedFile, visibility);
          await deleteBackendFile(editingDoc.fileId);
          fileData = {
            fileId: uploaded.fileId,
            fileName: uploaded.fileName,
            fileType: uploaded.fileType,
            mimeType: uploaded.mimeType,
            fileSize: uploaded.fileSize,
            fileUrl: uploaded.fileUrl,
            visibility,
          };
        } else if (editingDoc.visibility !== visibility) {
          await updateBackendFileVisibility(editingDoc.fileId, visibility);
        }

        await saveLibraryDocument(
          {
            title,
            description,
            category,
            ...fileData,
            uploadedBy: editingDoc.uploadedBy,
          },
          editingDoc.id
        );
        showToast('Documento actualizado com sucesso.');
      } else if (selectedFile) {
        const uploaded = await uploadFileToBackend(selectedFile, visibility);
        await saveLibraryDocument({
          title,
          description,
          category,
          fileId: uploaded.fileId,
          fileName: uploaded.fileName,
          fileType: uploaded.fileType,
          mimeType: uploaded.mimeType,
          fileSize: uploaded.fileSize,
          fileUrl: uploaded.fileUrl,
          visibility,
          uploadedBy: 'admin',
        });
        showToast('Documento carregado e publicado na Biblioteca Digital!');
      }

      resetForm();
      await onRefresh();
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Erro ao guardar documento.';
      showToast(msg, 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleVisibility = async (docItem: LibraryDocument) => {
    const nextVis: 'public' | 'members' | 'private' =
      docItem.visibility === 'public'
        ? 'members'
        : docItem.visibility === 'members'
          ? 'private'
          : 'public';
    try {
      await updateBackendFileVisibility(docItem.fileId, nextVis);
      await saveLibraryDocument(
        {
          ...docItem,
          visibility: nextVis,
        },
        docItem.id
      );
      showToast(
        nextVis === 'public'
          ? `"${docItem.title}" está agora público.`
          : nextVis === 'members'
            ? `"${docItem.title}" está agora visível apenas para membros.`
            : `"${docItem.title}" foi definido como privado.`
      );
      await onRefresh();
    } catch {
      showToast('Não foi possível alterar a visibilidade do documento.', 'error');
    }
  };

  const handleDelete = async (docItem: LibraryDocument) => {
    try {
      await deleteLibraryDocument(docItem);
      showToast('Documento eliminado permanentemente.');
      if (editingDoc?.id === docItem.id) resetForm();
      await onRefresh();
    } catch {
      showToast('Erro ao eliminar documento.', 'error');
    }
  };

  const handlePreview = async (docItem: LibraryDocument) => {
    setPreviewDoc(docItem);
    setPreviewUrl(null);
    setPreviewLoading(true);
    try {
      const url = await fetchProtectedFileBlobUrl(docItem.fileUrl, true);
      setPreviewUrl(url);
    } catch {
      showToast('Não foi possível abrir o ficheiro.', 'error');
      setPreviewDoc(null);
    } finally {
      setPreviewLoading(false);
    }
  };

  const closePreview = () => {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setPreviewUrl(null);
    setPreviewDoc(null);
  };

  return (
    <div className="space-y-4">
      {/* Upload / Edit Form */}
      <form
        onSubmit={(e) => void handleSubmit(e)}
        className="bg-white border border-[#E8E1D2] rounded-xl p-3.5 sm:p-4 space-y-3"
      >
        <div className="flex items-center justify-between gap-3">
          <h2 className="font-serif text-lg sm:text-xl font-semibold text-[#1F1B16]">
            {editingDoc ? 'Editar Documento da Biblioteca' : 'Carregar Novo Documento'}
          </h2>
          {editingDoc && (
            <button
              type="button"
              onClick={resetForm}
              className="text-xs font-semibold text-[#5E5649] hover:text-[#1F1B16]"
            >
              Cancelar edição
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-[#1F1B16] mb-1.5">
              Título do Documento *
            </label>
            <input
              type="text"
              required
              maxLength={VALIDATION_LIMITS.LIBRARY.title}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Ex.: Guia de Estudo sobre Oração"
              className="w-full px-3.5 py-2.5 bg-[#FAF8F4]/60 border border-[#E8E1D2] rounded-lg text-sm"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-[#1F1B16] mb-1.5">
                Categoria *
              </label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as LibraryCategory)}
                className="w-full px-3.5 py-2.5 bg-[#FAF8F4]/60 border border-[#E8E1D2] rounded-lg text-sm"
              >
                {LIBRARY_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#1F1B16] mb-1.5">
                Visibilidade *
              </label>
              <select
                value={visibility}
                onChange={(e) => setVisibility(e.target.value as 'public' | 'members' | 'private')}
                className="w-full px-3.5 py-2.5 bg-church-cream/60 border border-church-beige rounded-lg text-sm"
              >
                <option value="public">Público (visível a todos)</option>
                <option value="members">Apenas Membros (Área dos Membros)</option>
                <option value="private">Privado (apenas administradores)</option>
              </select>
            </div>
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold text-[#1F1B16] mb-1.5">
            Descrição Breve *
          </label>
          <textarea
            required
            rows={3}
            maxLength={VALIDATION_LIMITS.LIBRARY.description}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Descreva o conteúdo e objectivo deste documento..."
            className="w-full px-3.5 py-2.5 bg-[#FAF8F4]/60 border border-[#E8E1D2] rounded-lg text-sm"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-[#1F1B16] mb-1.5">
            {editingDoc
              ? `Substituir Ficheiro (actual: ${editingDoc.fileName})`
              : 'Seleccionar Ficheiro * (PDF, DOC, DOCX, PPT, PPTX, XLS, XLSX, MP3, MP4, JPG, PNG · Máx. 50 MB)'}
          </label>
          <div className="flex flex-col sm:flex-row sm:items-center gap-3 p-4 rounded-lg border border-dashed border-[#9A6F18] bg-[#FAF8F4]/40">
            <Upload className="w-5 h-5 text-[#9A6F18] shrink-0" />
            <input
              type="file"
              accept={ACCEPTED_EXTENSIONS}
              onChange={(e) => setSelectedFile(e.target.files?.[0] || null)}
              className="text-sm text-[#1F1B16] file:mr-3 file:py-1.5 file:px-3 file:rounded-md file:border-0 file:text-xs file:font-semibold file:bg-[#1F1B16] file:text-white hover:file:bg-[#9A6F18]"
            />
            {selectedFile && (
              <span className="text-xs font-mono tabular-nums text-[#5E5649]">
                {selectedFile.name} ({formatFileSize(selectedFile.size)})
              </span>
            )}
          </div>
        </div>

        <button
          type="submit"
          disabled={saving}
          className="inline-flex items-center gap-2 px-6 py-3 bg-[#9A6F18] hover:bg-[#7F5A10] disabled:opacity-60 text-white text-xs font-bold uppercase tracking-wider rounded-lg min-h-[44px]"
        >
          {saving ? (
            <>
              <RefreshCw className="w-4 h-4 animate-spin" />
              A carregar e guardar...
            </>
          ) : (
            <>
              <Plus className="w-4 h-4" />
              {editingDoc ? 'Guardar Alterações' : 'Publicar na Biblioteca Digital'}
            </>
          )}
        </button>
      </form>

      {/* Documents List */}
      <div className="bg-white border border-[#E8E1D2] rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-[#E8E1D2] flex items-center justify-between">
          <h3 className="font-serif text-xl font-semibold text-[#1F1B16]">
            Documentos Carregados ({docs.length})
          </h3>
        </div>

        {docs.length === 0 ? (
          <div className="p-10 text-center text-sm text-[#5E5649]">
            <FileText className="w-8 h-8 text-[#9A6F18] mx-auto mb-2" />
            Ainda não foram carregados documentos na Biblioteca Digital.
          </div>
        ) : (
          <div className="divide-y divide-[#E8E1D2]">
            {docs.map((docItem) => (
              <div
                key={docItem.id}
                className="p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
              >
                <div className="min-w-0">
                  <div className="text-xs text-[#5E5649] font-mono tabular-nums flex flex-wrap items-center gap-1.5 mb-1">
                    <span className="font-sans font-semibold text-[#9A6F18]">
                      {docItem.category}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{docItem.fileType}</span>
                    <span aria-hidden="true">·</span>
                    <span>{formatFileSize(docItem.fileSize)}</span>
                    <span aria-hidden="true">·</span>
                    <span>{formatDisplayDatePt(docItem.createdAt)}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-sans font-semibold text-church-brown">
                      {docItem.visibility === 'public'
                        ? 'Público'
                        : docItem.visibility === 'members'
                          ? 'Apenas Membros'
                          : 'Privado'}
                    </span>
                  </div>
                  <p className="font-serif text-lg font-semibold text-[#1F1B16] truncate">
                    {docItem.title}
                  </p>
                  <p className="text-xs text-[#5E5649] truncate">{docItem.fileName}</p>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => void handlePreview(docItem)}
                    className="inline-flex items-center gap-1.5 px-3 py-2 border border-[#E8E1D2] rounded-lg text-xs font-medium text-[#1F1B16] hover:bg-[#FAF8F4]"
                  >
                    <Eye className="w-3.5 h-3.5" />
                    Abrir
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleToggleVisibility(docItem)}
                    className="inline-flex items-center gap-1.5 px-3 py-2 border border-[#E8E1D2] rounded-lg text-xs font-medium text-[#1F1B16] hover:bg-[#FAF8F4]"
                  >
                    {docItem.visibility === 'public' ? (
                      <>
                        <Lock className="w-3.5 h-3.5" />
                        Só Membros
                      </>
                    ) : docItem.visibility === 'members' ? (
                      <>
                        <Lock className="w-3.5 h-3.5" />
                        Tornar Privado
                      </>
                    ) : (
                      <>
                        <Globe className="w-3.5 h-3.5" />
                        Tornar Público
                      </>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => startEdit(docItem)}
                    className="inline-flex items-center gap-1.5 px-3 py-2 border border-[#E8E1D2] rounded-lg text-xs font-medium text-[#1F1B16] hover:bg-[#FAF8F4]"
                  >
                    <Edit2 className="w-3.5 h-3.5" />
                    Editar
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleDelete(docItem)}
                    className="inline-flex items-center gap-1.5 px-3 py-2 border border-red-200 rounded-lg text-xs font-medium text-red-700 hover:bg-red-50"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    Eliminar
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {previewDoc && (
        <div
          className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white border border-[#E8E1D2] rounded-xl max-w-4xl w-full h-[85vh] flex flex-col overflow-hidden">
            <div className="px-5 py-4 border-b border-[#E8E1D2] flex items-center justify-between gap-4">
              <div className="min-w-0">
                <p className="text-xs text-[#9A6F18] font-medium">
                  {previewDoc.category} · {previewDoc.fileType} ·{' '}
                  {previewDoc.visibility === 'public'
                    ? 'Público'
                    : previewDoc.visibility === 'members'
                      ? 'Apenas Membros'
                      : 'Privado'}
                </p>
                <h3 className="font-serif text-xl font-semibold text-[#1F1B16] truncate">
                  {previewDoc.title}
                </h3>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                {previewUrl && (
                  <a
                    href={previewUrl}
                    download={previewDoc.fileName}
                    className="px-3.5 py-2 bg-[#9A6F18] text-white text-xs font-bold uppercase tracking-wider rounded-lg"
                  >
                    Descarregar
                  </a>
                )}
                <button
                  type="button"
                  onClick={closePreview}
                  aria-label="Fechar pré-visualização"
                  className="w-9 h-9 rounded-lg border border-[#E8E1D2] flex items-center justify-center text-[#1F1B16]"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>
            <div className="flex-1 bg-[#FAF8F4] flex items-center justify-center overflow-auto p-4">
              {previewLoading ? (
                <p className="text-sm text-[#5E5649]">A carregar documento...</p>
              ) : previewUrl ? (
                previewDoc.fileType === 'PDF' ? (
                  <iframe
                    src={previewUrl}
                    title={previewDoc.title}
                    className="w-full h-full rounded-lg border border-[#E8E1D2] bg-white"
                  />
                ) : previewDoc.fileType === 'JPG' || previewDoc.fileType === 'PNG' ? (
                  <img
                    src={previewUrl}
                    alt={previewDoc.title}
                    className="max-h-full max-w-full object-contain rounded-lg"
                  />
                ) : previewDoc.fileType === 'MP3' ? (
                  <audio controls src={previewUrl} className="w-full max-w-md" />
                ) : previewDoc.fileType === 'MP4' ? (
                  <video controls src={previewUrl} className="max-h-full max-w-full rounded-lg" />
                ) : (
                  <div className="text-center space-y-3">
                    <FileText className="w-10 h-10 text-[#9A6F18] mx-auto" />
                    <p className="text-sm text-[#1F1B16]">
                      Pré-visualização directa não disponível para formato {previewDoc.fileType}.
                    </p>
                    <a
                      href={previewUrl}
                      download={previewDoc.fileName}
                      className="inline-block px-5 py-2.5 bg-[#1F1B16] text-white text-xs font-bold uppercase tracking-wider rounded-lg"
                    >
                      Descarregar Ficheiro
                    </a>
                  </div>
                )
              ) : null}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
