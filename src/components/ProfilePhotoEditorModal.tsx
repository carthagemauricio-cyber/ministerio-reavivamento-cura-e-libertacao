import React, { useEffect, useRef, useState } from 'react';
import {
  Camera,
  Check,
  ImagePlus,
  Loader2,
  RotateCcw,
  Trash2,
  Upload,
  X,
  ZoomIn,
} from 'lucide-react';
import type { UploadTask } from 'firebase/storage';
import { useLanguage } from '../context/LanguageContext';
import { useToast } from './Toast';
import {
  computeSquareCropRect,
  cropAndCompressProfileImage,
  mapStorageError,
  removeMemberProfilePhoto,
  uploadMemberProfilePhoto,
  validateAndSanitizeProfilePhoto,
  validateProfilePhotoFile,
  type PhotoCropState,
  type ProfilePhotoMetadata,
  type UploadStage,
} from '../services/profilePhotoService';
import {
  formatBytesCompact,
  IMAGE_ACCEPT_ATTR,
} from '../utils/imageProcessing';
import { MemberAvatar } from './MemberAvatar';

interface ProfilePhotoEditorModalProps {
  open: boolean;
  uid: string;
  currentPhotoURL?: string;
  currentPhotoUpdatedAt?: number;
  displayName?: string;
  email?: string;
  preferredLanguage?: 'pt' | 'en';
  onClose: () => void;
  onSuccess: (meta: ProfilePhotoMetadata, action: 'uploaded' | 'removed') => void;
}

const PREVIEW_SIZE = 220;

export function ProfilePhotoEditorModal({
  open,
  uid,
  currentPhotoURL,
  currentPhotoUpdatedAt,
  displayName,
  email,
  preferredLanguage,
  onClose,
  onSuccess,
}: ProfilePhotoEditorModalProps) {
  const { lang } = useLanguage();
  const { showToast } = useToast();

  const galleryInputRef = useRef<HTMLInputElement | null>(null);
  const cameraInputRef = useRef<HTMLInputElement | null>(null);
  const uploadTaskRef = useRef<UploadTask | null>(null);
  const uploadInFlightRef = useRef(false);
  const removeInFlightRef = useRef(false);
  const dragStartRef = useRef<{ x: number; y: number; ox: number; oy: number } | null>(null);

  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string>('');
  const [naturalSize, setNaturalSize] = useState<{ w: number; h: number } | null>(null);
  const [crop, setCrop] = useState<PhotoCropState>({ zoom: 1, offsetX: 0, offsetY: 0 });

  const [uploading, setUploading] = useState(false);
  const [uploadStage, setUploadStage] = useState<UploadStage>('preparing');
  const [progress, setProgress] = useState(0);
  const [removing, setRemoving] = useState(false);
  const [confirmRemove, setConfirmRemove] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) {
      if (uploadTaskRef.current) {
        uploadTaskRef.current.cancel();
        uploadTaskRef.current = null;
      }
      uploadInFlightRef.current = false;
      removeInFlightRef.current = false;
      if (previewUrl) URL.revokeObjectURL(previewUrl);
      setSelectedFile(null);
      setPreviewUrl('');
      setNaturalSize(null);
      setCrop({ zoom: 1, offsetX: 0, offsetY: 0 });
      setUploading(false);
      setUploadStage('preparing');
      setProgress(0);
      setRemoving(false);
      setConfirmRemove(false);
      setError(null);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  if (!open) return null;

  const handleFilePicked = async (file: File | null | undefined) => {
    if (!file || uploadInFlightRef.current || removeInFlightRef.current) return;
    setError(null);
    setConfirmRemove(false);

    const validationError = validateProfilePhotoFile(file, lang);
    if (validationError) {
      setError(validationError);
      return;
    }

    try {
      const checked = await validateAndSanitizeProfilePhoto(file, lang);
      if (previewUrl) URL.revokeObjectURL(previewUrl);
      const url = URL.createObjectURL(checked.file);
      setSelectedFile(checked.file);
      setPreviewUrl(url);
      setNaturalSize(null);
      setCrop({ zoom: 1, offsetX: 0, offsetY: 0 });
    } catch (err) {
      setError(mapStorageError(err, lang));
    }
  };

  const handleResetCrop = () => {
    setCrop({ zoom: 1, offsetX: 0, offsetY: 0 });
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!selectedFile || uploading) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    dragStartRef.current = {
      x: e.clientX,
      y: e.clientY,
      ox: crop.offsetX,
      oy: crop.offsetY,
    };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const start = dragStartRef.current;
    if (!start || !naturalSize) return;
    const baseScale = Math.max(PREVIEW_SIZE / naturalSize.w, PREVIEW_SIZE / naturalSize.h);
    const scale = baseScale * crop.zoom;
    const maxOffsetX = Math.max(1, (naturalSize.w * scale - PREVIEW_SIZE) / 2);
    const maxOffsetY = Math.max(1, (naturalSize.h * scale - PREVIEW_SIZE) / 2);

    const deltaX = e.clientX - start.x;
    const deltaY = e.clientY - start.y;
    const nextX = Math.max(-1, Math.min(1, start.ox + deltaX / maxOffsetX));
    const nextY = Math.max(-1, Math.min(1, start.oy + deltaY / maxOffsetY));
    setCrop((prev) => ({ ...prev, offsetX: nextX, offsetY: nextY }));
  };

  const handlePointerUp = () => {
    dragStartRef.current = null;
  };

  const handleUpload = async () => {
    if (!selectedFile || uploadInFlightRef.current || removeInFlightRef.current) return;
    uploadInFlightRef.current = true;
    setUploading(true);
    setUploadStage('preparing');
    setProgress(2);
    setError(null);

    try {
      const compressedBlob = await cropAndCompressProfileImage(selectedFile, crop);
      const meta = await uploadMemberProfilePhoto({
        uid,
        blob: compressedBlob,
        displayName,
        email,
        preferredLanguage,
        onStageChange: (stage) => setUploadStage(stage),
        onProgress: (pct) => setProgress(pct),
        onTaskCreated: (task) => {
          uploadTaskRef.current = task;
        },
      });
      uploadTaskRef.current = null;
      showToast(
        lang === 'en'
          ? 'Profile photograph updated successfully.'
          : 'Fotografia de perfil actualizada com sucesso.',
        'success'
      );
      onSuccess(meta, 'uploaded');
      onClose();
    } catch (err) {
      uploadTaskRef.current = null;
      const msg = mapStorageError(err, lang);
      setError(msg);
      showToast(msg, 'error');
    } finally {
      uploadInFlightRef.current = false;
      setUploading(false);
    }
  };

  const handleCancelUpload = () => {
    if (uploadTaskRef.current) {
      uploadTaskRef.current.cancel();
      uploadTaskRef.current = null;
    }
    uploadInFlightRef.current = false;
    setUploading(false);
    setUploadStage('preparing');
    setProgress(0);
  };

  const handleRemovePhoto = async () => {
    if (removeInFlightRef.current || uploadInFlightRef.current) return;
    removeInFlightRef.current = true;
    setRemoving(true);
    setError(null);
    try {
      const meta = await removeMemberProfilePhoto({
        uid,
        displayName,
        email,
        preferredLanguage,
      });
      showToast(
        lang === 'en'
          ? 'Profile photograph removed.'
          : 'Fotografia de perfil removida.',
        'success'
      );
      onSuccess(meta, 'removed');
      onClose();
    } catch (err) {
      const msg = mapStorageError(err, lang);
      setError(msg);
      showToast(msg, 'error');
    } finally {
      removeInFlightRef.current = false;
      setRemoving(false);
      setConfirmRemove(false);
    }
  };

  const stageLabel =
    uploadStage === 'preparing'
      ? lang === 'en'
        ? 'Preparing image...'
        : 'A preparar imagem...'
      : uploadStage === 'saving_profile'
      ? lang === 'en'
        ? 'Updating profile...'
        : 'A actualizar perfil...'
      : lang === 'en'
      ? 'Uploading photograph...'
      : 'A enviar fotografia...';

  const previewRect =
    naturalSize && previewUrl
      ? computeSquareCropRect(naturalSize.w, naturalSize.h, PREVIEW_SIZE, crop)
      : null;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/55 backdrop-blur-[1px] flex items-center justify-center p-3 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label={lang === 'en' ? 'Manage profile photograph' : 'Gerir fotografia de perfil'}
    >
      <div className="bg-white border border-[#E8E1D2] rounded-2xl w-full max-w-md max-h-[92vh] overflow-y-auto shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-[#E8E1D2]">
          <div>
            <h3 className="font-serif text-xl font-semibold text-[#1F1B16]">
              {lang === 'en' ? 'Profile Photograph' : 'Fotografia de Perfil'}
            </h3>
            <p className="text-[11px] text-[#5E5649] mt-0.5">
              {lang === 'en'
                ? 'JPG, PNG, WebP, GIF, SVG, BMP, AVIF, HEIC, TIFF · Max 15 MB · Auto-resized'
                : 'JPG, PNG, WebP, GIF, SVG, BMP, AVIF, HEIC, TIFF · Máx. 15 MB · Redimensionada'}
            </p>
          </div>
          <button
            type="button"
            disabled={uploading || removing}
            onClick={onClose}
            aria-label={lang === 'en' ? 'Close' : 'Fechar'}
            className="p-2 rounded-lg text-[#5E5649] hover:bg-[#FAF8F4] disabled:opacity-50"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          {/* Hidden file inputs: gallery & camera capture */}
          <input
            ref={galleryInputRef}
            type="file"
            accept={IMAGE_ACCEPT_ATTR}
            className="hidden"
            onChange={(e) => {
              void handleFilePicked(e.target.files?.[0]);
              e.target.value = '';
            }}
          />
          <input
            ref={cameraInputRef}
            type="file"
            accept="image/*"
            capture="user"
            className="hidden"
            onChange={(e) => {
              void handleFilePicked(e.target.files?.[0]);
              e.target.value = '';
            }}
          />

          {/* Preview / Interactive Circular Crop Frame */}
          <div className="flex flex-col items-center gap-3">
            {previewUrl ? (
              <>
                <div
                  onPointerDown={handlePointerDown}
                  onPointerMove={handlePointerMove}
                  onPointerUp={handlePointerUp}
                  onPointerCancel={handlePointerUp}
                  style={{ width: PREVIEW_SIZE, height: PREVIEW_SIZE }}
                  className="relative rounded-full overflow-hidden border-2 border-[#C69736] bg-[#FAF8F4] shadow-md touch-none cursor-grab active:cursor-grabbing select-none"
                >
                  <img
                    src={previewUrl}
                    alt={lang === 'en' ? 'Crop preview' : 'Pré-visualização'}
                    draggable={false}
                    onLoad={(e) => {
                      const img = e.currentTarget;
                      setNaturalSize({ w: img.naturalWidth, h: img.naturalHeight });
                    }}
                    style={
                      previewRect
                        ? {
                            position: 'absolute',
                            left: `${previewRect.dx}px`,
                            top: `${previewRect.dy}px`,
                            width: `${previewRect.dw}px`,
                            height: `${previewRect.dh}px`,
                            maxWidth: 'none',
                            maxHeight: 'none',
                          }
                        : { width: '100%', height: '100%', objectFit: 'cover' }
                    }
                  />
                </div>
                <p className="text-[11px] text-[#5E5649] text-center">
                  {lang === 'en'
                    ? 'Drag to reposition inside the circle.'
                    : 'Arraste para posicionar dentro do círculo.'}
                  {naturalSize && selectedFile && (
                    <span className="block font-mono text-[10px] text-[#9A6F18] mt-0.5">
                      {naturalSize.w}×{naturalSize.h}px · {formatBytesCompact(selectedFile.size)}
                    </span>
                  )}
                </p>

                {/* Zoom control */}
                <div className="w-full flex items-center gap-2.5 px-1">
                  <ZoomIn className="w-4 h-4 text-[#9A6F18] shrink-0" />
                  <input
                    type="range"
                    min={1}
                    max={3}
                    step={0.05}
                    value={crop.zoom}
                    disabled={uploading}
                    onChange={(e) =>
                      setCrop((prev) => ({ ...prev, zoom: Number(e.target.value) }))
                    }
                    aria-label={lang === 'en' ? 'Zoom' : 'Ampliação'}
                    className="flex-1 accent-[#9A6F18]"
                  />
                  <span className="font-mono text-xs text-[#5E5649] w-10 text-right tabular-nums">
                    {crop.zoom.toFixed(1)}×
                  </span>
                  <button
                    type="button"
                    disabled={uploading}
                    onClick={handleResetCrop}
                    title={lang === 'en' ? 'Reset position' : 'Repor posição'}
                    className="p-1.5 rounded-lg border border-[#E8E1D2] text-[#5E5649] hover:bg-[#FAF8F4]"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                  </button>
                </div>
              </>
            ) : (
              <div className="py-2 flex flex-col items-center gap-2.5">
                <MemberAvatar
                  src={currentPhotoURL}
                  updatedAt={currentPhotoUpdatedAt}
                  name={displayName}
                  email={email}
                  size="2xl"
                />
                <p className="text-xs text-[#5E5649] text-center max-w-xs">
                  {lang === 'en'
                    ? 'Choose a photograph from your gallery or take a new selfie using your camera.'
                    : 'Escolha uma fotografia da galeria ou tire uma nova foto com a câmara.'}
                </p>
              </div>
            )}
          </div>

          {/* Gallery & Camera Picker Buttons */}
          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              disabled={uploading || removing}
              onClick={() => galleryInputRef.current?.click()}
              className="min-h-[44px] inline-flex items-center justify-center gap-2 px-3 rounded-lg border border-[#E5D4AC] bg-[#FBF7EE] hover:bg-[#F3E9D2] text-[#1F1B16] text-xs font-semibold transition-colors disabled:opacity-50"
            >
              <ImagePlus className="w-4 h-4 text-[#9A6F18] shrink-0" />
              <span className="truncate">{lang === 'en' ? 'Gallery' : 'Galeria'}</span>
            </button>
            <button
              type="button"
              disabled={uploading || removing}
              onClick={() => cameraInputRef.current?.click()}
              className="min-h-[44px] inline-flex items-center justify-center gap-2 px-3 rounded-lg border border-[#E8E1D2] bg-white hover:bg-[#FAF8F4] text-[#1F1B16] text-xs font-semibold transition-colors disabled:opacity-50"
            >
              <Camera className="w-4 h-4 text-[#9A6F18] shrink-0" />
              <span className="truncate">{lang === 'en' ? 'Camera' : 'Câmara'}</span>
            </button>
          </div>

          {/* Upload progress indicator */}
          {uploading && (
            <div className="space-y-1.5 rounded-lg bg-[#FBF7EE] border border-[#E5D4AC] p-3">
              <div className="flex items-center justify-between text-xs font-semibold text-[#1F1B16]">
                <span className="inline-flex items-center gap-1.5">
                  <Loader2 className="w-3.5 h-3.5 animate-spin text-[#9A6F18]" />
                  {stageLabel}
                </span>
                <span className="font-mono tabular-nums text-[#9A6F18]">{progress}%</span>
              </div>
              <div className="w-full h-2 rounded-full bg-[#E8E1D2] overflow-hidden">
                <div
                  className="h-full bg-[#9A6F18] transition-all duration-150"
                  style={{ width: `${Math.min(100, Math.max(4, progress))}%` }}
                />
              </div>
              {uploadStage === 'uploading' && (
                <button
                  type="button"
                  onClick={handleCancelUpload}
                  className="text-[11px] font-semibold text-[#B91C1C] hover:underline"
                >
                  {lang === 'en' ? 'Cancel upload' : 'Cancelar carregamento'}
                </button>
              )}
            </div>
          )}

          {/* Error banner */}
          {error && (
            <div
              role="alert"
              className="rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-800 leading-relaxed flex flex-col gap-2"
            >
              <span>{error}</span>
              {selectedFile && !uploading && (
                <button
                  type="button"
                  onClick={() => void handleUpload()}
                  className="self-start text-[11px] font-semibold text-red-900 underline hover:opacity-80"
                >
                  {lang === 'en' ? 'Retry upload' : 'Tentar novamente'}
                </button>
              )}
            </div>
          )}

          {/* Actions footer */}
          <div className="flex flex-col-reverse sm:flex-row sm:items-center justify-between gap-2 pt-3 border-t border-[#E8E1D2]">
            {currentPhotoURL && !selectedFile ? (
              confirmRemove ? (
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={removing}
                    onClick={() => void handleRemovePhoto()}
                    className="min-h-[42px] inline-flex items-center justify-center gap-1.5 px-3.5 rounded-lg bg-[#B91C1C] hover:bg-red-800 text-white text-xs font-semibold disabled:opacity-60"
                  >
                    {removing && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                    {lang === 'en' ? 'Confirm Remove' : 'Confirmar Remoção'}
                  </button>
                  <button
                    type="button"
                    disabled={removing}
                    onClick={() => setConfirmRemove(false)}
                    className="min-h-[42px] px-3 rounded-lg border border-[#E8E1D2] text-xs font-medium text-[#5E5649]"
                  >
                    {lang === 'en' ? 'Cancel' : 'Cancelar'}
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  disabled={uploading || removing}
                  onClick={() => setConfirmRemove(true)}
                  className="min-h-[42px] inline-flex items-center justify-center gap-1.5 px-3.5 rounded-lg border border-red-200 text-[#B91C1C] hover:bg-red-50 text-xs font-semibold disabled:opacity-50"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  {lang === 'en' ? 'Remove Photo' : 'Remover Foto'}
                </button>
              )
            ) : (
              <span />
            )}

            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={uploading || removing}
                onClick={onClose}
                className="min-h-[42px] flex-1 sm:flex-none px-4 rounded-lg border border-[#E8E1D2] text-xs font-semibold text-[#1F1B16] hover:bg-[#FAF8F4] disabled:opacity-50"
              >
                {lang === 'en' ? 'Close' : 'Fechar'}
              </button>
              {selectedFile && (
                <button
                  type="button"
                  disabled={uploading}
                  onClick={() => void handleUpload()}
                  className="min-h-[42px] flex-1 sm:flex-none inline-flex items-center justify-center gap-1.5 px-5 rounded-lg bg-[#9A6F18] hover:bg-[#7F5A10] text-white text-xs font-semibold disabled:opacity-60 shadow-xs"
                >
                  {uploading ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : progress === 100 ? (
                    <Check className="w-3.5 h-3.5" />
                  ) : (
                    <Upload className="w-3.5 h-3.5" />
                  )}
                  {uploading
                    ? lang === 'en'
                      ? 'Saving...'
                      : 'A guardar...'
                    : lang === 'en'
                    ? 'Save Photo'
                    : 'Guardar Foto'}
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
