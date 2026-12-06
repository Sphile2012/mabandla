import { useEffect, useRef, useState } from 'react';
import { Camera, ImagePlus, Trash2, X } from 'lucide-react';

const ACCEPTED_TYPES = ['image/jpeg', 'image/png', 'image/webp'];

async function normalizePhotoFile(file) {
  if (ACCEPTED_TYPES.includes(file.type)) return file;
  if (!file.type.startsWith('image/') || typeof createImageBitmap !== 'function') {
    throw new Error('This image format is not supported here. Choose a JPEG, PNG, or WebP photo instead.');
  }

  let bitmap;
  try {
    bitmap = await createImageBitmap(file);
    const scale = Math.min(1, 1920 / bitmap.width, 1920 / bitmap.height);
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    const context = canvas.getContext('2d');
    if (!context) throw new Error('Could not prepare this image for upload.');
    context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.9));
    if (!blob) throw new Error('Could not prepare this image for upload.');
    return new File([blob], `profile-${Date.now()}.jpg`, { type: 'image/jpeg' });
  } catch {
    throw new Error('This image format could not be opened by your browser. Use the camera or choose a JPEG, PNG, or WebP photo.');
  } finally {
    bitmap?.close();
  }
}

export default function ProfilePhotoField({ label, slot, value, onUpload, onRemove, shape = 'wide' }) {
  const fileInput = useRef(null);
  const videoRef = useRef(null);
  const streamRef = useRef(null);
  const [cameraOpen, setCameraOpen] = useState(false);
  const [facingMode, setFacingMode] = useState('user');
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (videoRef.current && streamRef.current) videoRef.current.srcObject = streamRef.current;
  }, [cameraOpen]);

  useEffect(() => () => {
    streamRef.current?.getTracks().forEach((track) => track.stop());
  }, []);

  const stopCamera = () => {
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
    setCameraOpen(false);
  };

  const uploadFile = async (file) => {
    setError('');
    setUploading(true);
    try {
      await onUpload(slot, await normalizePhotoFile(file));
    } catch (uploadError) {
      setError(uploadError.message || 'The photo could not be uploaded. Please try again.');
    } finally {
      setUploading(false);
    }
  };

  const handleFileChange = (event) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (file) uploadFile(file);
  };

  const startCamera = async (mode = facingMode) => {
    setError('');
    if (!navigator.mediaDevices?.getUserMedia) {
      setError('Camera access is not available in this browser. Choose a photo instead.');
      return;
    }
    stopCamera();
    try {
      streamRef.current = await navigator.mediaDevices.getUserMedia({
        audio: false,
        video: { facingMode: { ideal: mode }, width: { ideal: 1920 }, height: { ideal: 1080 } },
      });
      setFacingMode(mode);
      setCameraOpen(true);
    } catch (cameraError) {
      setError(cameraError.name === 'NotAllowedError'
        ? 'Allow camera access in your browser settings, then try again.'
        : 'Could not open the camera. Choose a photo or check your camera connection.');
    }
  };

  const takePhoto = async () => {
    const video = videoRef.current;
    if (!video?.videoWidth || !video.videoHeight) {
      setError('The camera is still starting. Please try again in a moment.');
      return;
    }
    const scale = Math.min(1, 1920 / video.videoWidth, 1920 / video.videoHeight);
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(video.videoWidth * scale);
    canvas.height = Math.round(video.videoHeight * scale);
    const context = canvas.getContext('2d');
    if (!context) {
      setError('The photo could not be captured. Please try again.');
      return;
    }
    context.drawImage(video, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.9));
    if (!blob) {
      setError('The photo could not be captured. Please try again.');
      return;
    }
    stopCamera();
    await uploadFile(new File([blob], `profile-${Date.now()}.jpg`, { type: 'image/jpeg' }));
  };

  const removePhoto = async () => {
    setError('');
    setUploading(true);
    try {
      await onRemove(slot);
    } catch (removeError) {
      setError(removeError.message || 'The photo could not be removed. Please try again.');
    } finally {
      setUploading(false);
    }
  };

  const previewShape = shape === 'avatar' ? 'aspect-square w-28 rounded-full' : 'aspect-[16/6] w-full rounded-xl';

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-3">
        <p className="text-sm font-semibold text-slate-200">{label}</p>
        {value && (
          <button type="button" onClick={removePhoto} disabled={uploading} className="inline-flex items-center gap-1 text-xs font-medium text-red-300 hover:text-red-200 disabled:opacity-50">
            <Trash2 className="h-3.5 w-3.5" /> Remove
          </button>
        )}
      </div>
      <div className={`relative overflow-hidden border border-white/10 bg-white/5 ${previewShape}`}>
        {value ? (
          <img src={value} alt={`${label} preview`} className="h-full w-full object-cover" />
        ) : (
          <div className="flex h-full items-center justify-center text-xs text-slate-500">No photo selected</div>
        )}
        {uploading && (
          <div className="absolute inset-0 flex items-center justify-center bg-slate-950/70 text-sm font-medium text-white" role="status">
            Uploading photo...
          </div>
        )}
      </div>

      {cameraOpen && (
        <div className="space-y-2">
          <video ref={videoRef} autoPlay playsInline muted className="max-h-72 w-full rounded-xl bg-black object-contain" aria-label="Live camera preview" />
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={takePhoto} disabled={uploading} className="rounded-lg bg-violet-600 px-3 py-2 text-sm font-semibold text-white hover:bg-violet-500 disabled:opacity-50">
              Take photo
            </button>
            <button type="button" onClick={() => startCamera(facingMode === 'user' ? 'environment' : 'user')} className="rounded-lg border border-white/15 px-3 py-2 text-sm text-slate-200 hover:bg-white/5">
              Switch camera
            </button>
            <button type="button" onClick={stopCamera} className="inline-flex items-center gap-1 rounded-lg border border-white/15 px-3 py-2 text-sm text-slate-200 hover:bg-white/5">
              <X className="h-4 w-4" /> Close
            </button>
          </div>
        </div>
      )}

      <div className="flex flex-wrap gap-2">
        <input ref={fileInput} type="file" accept="image/*" onChange={handleFileChange} className="sr-only" aria-label={`Choose ${label.toLowerCase()}`} />
        <button type="button" onClick={() => { stopCamera(); fileInput.current?.click(); }} disabled={uploading} className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 px-3 py-2 text-sm text-slate-200 hover:bg-white/5 disabled:opacity-50">
          <ImagePlus className="h-4 w-4" /> Choose photo
        </button>
        {!cameraOpen && (
          <button type="button" onClick={() => startCamera()} disabled={uploading} className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 px-3 py-2 text-sm text-slate-200 hover:bg-white/5 disabled:opacity-50">
            <Camera className="h-4 w-4" /> Use camera
          </button>
        )}
      </div>
      <p className="text-xs text-slate-500">JPEG, PNG, or WebP; other image formats are converted when your browser supports them. Up to 20 MB. Camera access requires HTTPS and your permission.</p>
      {error && <p role="alert" className="text-sm text-red-300">{error}</p>}
    </div>
  );
}
