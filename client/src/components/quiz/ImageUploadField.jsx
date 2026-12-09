import { useRef, useState } from 'react';
import { ImagePlus, Loader2, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { quizzesApi } from '../../api/quizzes.js';

export default function ImageUploadField({
  label = 'Image',
  hint,
  value,
  onChange,
  className,
}) {
  const inputRef = useRef(null);
  const [busy, setBusy] = useState(false);

  const handleFile = async (event) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      toast.error('Choose a PNG, JPG, WEBP or GIF image.');
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      toast.error('Images must be 5 MB or smaller.');
      return;
    }

    setBusy(true);
    try {
      const data = await quizzesApi.uploadImage(file);
      onChange(data.url);
      toast.success('Image uploaded.');
    } catch (error) {
      toast.error(error.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className={className}>
      {label ? <span className="label">{label}</span> : null}

      {value ? (
        <div className="relative overflow-hidden rounded-xl border border-line">
          <img src={value} alt="" className="h-36 w-full object-cover" />
          <div className="absolute right-2 top-2 flex gap-1.5">
            <button
              type="button"
              onClick={() => inputRef.current?.click()}
              className="rounded-lg bg-white/95 px-2.5 py-1.5 text-xs font-semibold text-ink shadow-sm transition hover:bg-white"
            >
              Replace
            </button>
            <button
              type="button"
              onClick={() => onChange('')}
              className="grid h-8 w-8 place-items-center rounded-lg bg-white/95 text-answer-red shadow-sm transition hover:bg-white"
              aria-label="Remove image"
            >
              <Trash2 className="h-4 w-4" />
            </button>
          </div>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          disabled={busy}
          className="flex h-28 w-full flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed border-line text-sm font-medium text-muted transition hover:border-brand/40 hover:bg-brand-soft/30 hover:text-brand disabled:opacity-60"
        >
          {busy ? (
            <Loader2 className="h-5 w-5 animate-spin" />
          ) : (
            <ImagePlus className="h-5 w-5" />
          )}
          {busy ? 'Uploading…' : 'Upload image'}
        </button>
      )}

      <input
        ref={inputRef}
        type="file"
        accept="image/png,image/jpeg,image/webp,image/gif"
        className="hidden"
        onChange={handleFile}
      />
      {hint ? <p className="hint">{hint}</p> : null}
    </div>
  );
}
