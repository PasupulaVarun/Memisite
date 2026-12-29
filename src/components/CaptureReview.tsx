import { useEffect, useRef, useState } from 'react';
import { Download, RefreshCw, Share2 } from 'lucide-react';
import { canShareCapture, shareCapture } from '../../captureImage';

interface Props {
  src: string;
  blob: Blob;
  filename: string;
  error: string | null;
  onDownload: () => Promise<boolean>;
  onEdit:()=>void;
  onRetake: () => void;
  onReturn: () => void;
}

export function CaptureReview({ src, blob, filename, error, onDownload,onEdit, onRetake, onReturn }: Props) {
  const [notice, setNotice] = useState('');
  const primary = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    window.scrollTo(0, 0);
    primary.current?.focus({ preventScroll: true });
  }, []);
  return (
    <section className="capture-review" aria-label="Captured photo">
      <div className="capture-review__actions">
        <button
          ref={primary}
          className="pill primary"
          onClick={async () => {
            setNotice(
              (await onDownload())
                ? 'Download requested. If your browser opens the photo, press and hold it to save.'
                : '',
            );
          }}
        >
          <Download size={19} />
          Download PNG
        </button>
        <button className="pill secondary" onClick={onEdit}>Edit in Meme Lab</button>
        {canShareCapture(blob, filename) && (
          <button
            className="pill secondary"
            onClick={async () => {
              setNotice('');
              try {
                await shareCapture(blob, filename);
              } catch {
                setNotice('Sharing is unavailable. Use Download PNG.');
              }
            }}
          >
            <Share2 size={17} />
            Share
          </button>
        )}
        <button className="pill secondary" onClick={onRetake}>
          <RefreshCw size={17} />
          Retake
        </button>
        <button className="text-link" onClick={onReturn}>
          Back to Studio
        </button>
      </div>
      {error && (
        <p className="capture-review__error" role="alert">
          {error}
        </p>
      )}
      {notice && (
        <p className="capture-review__privacy" role="status">
          {notice}
        </p>
      )}
      <div className="capture-review__image-wrap">
        <img
          className="capture-review__image"
          src={src}
          alt="Your captured Memisite photo with applied effects"
        />
      </div>
      <p className="capture-review__privacy">
        Save before leaving Studio. This preview stays in your browser.
      </p>
    </section>
  );
}
