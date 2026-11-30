import { useEffect } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';

interface Props {
  src: string | null;
  alt: string;
  onClose: () => void;
}

/**
 * Full-viewport image. The policy card used to open in a bottom sheet that
 * stopped at 85% height, and the enlarge hint only appeared on hover.
 */
export default function ImageViewer({ src, alt, onClose }: Props) {
  useEffect(() => {
    if (!src) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = previous;
      window.removeEventListener('keydown', onKey);
    };
  }, [src, onClose]);

  if (!src) return null;

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label={alt}
      className="fixed inset-0 z-[80] bg-black"
      style={{ height: '100dvh', touchAction: 'pinch-zoom' }}
      onClick={onClose}
    >
      <button
        type="button"
        onClick={onClose}
        aria-label="Close image"
        className="absolute z-10 flex h-11 w-11 items-center justify-center rounded-full bg-white/15 text-white"
        style={{
          top: 'max(0.75rem, env(safe-area-inset-top))',
          right: 'max(0.75rem, env(safe-area-inset-right))',
        }}
      >
        <X size={22} />
      </button>
      <div
        className="flex h-full w-full items-center justify-center p-4"
        style={{
          paddingTop: 'max(3.5rem, calc(env(safe-area-inset-top) + 3rem))',
          paddingBottom: 'max(1rem, env(safe-area-inset-bottom))',
          touchAction: 'pinch-zoom',
        }}
      >
        <img
          src={src}
          alt={alt}
          className="max-h-full max-w-full object-contain"
          style={{ touchAction: 'pinch-zoom' }}
          onClick={event => event.stopPropagation()}
        />
      </div>
    </div>,
    document.body,
  );
}
