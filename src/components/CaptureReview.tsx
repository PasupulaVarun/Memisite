interface Props {
  src: string;
  filename: string;
  error: string | null;
  onDownload: () => void;
  onRetake: () => void;
  onReturn: () => void;
}

export function CaptureReview({ src, filename, error, onDownload, onRetake, onReturn }: Props) {
  return (
    <section className="capture-review" aria-labelledby="capture-review-title">
      <div className="capture-review__header">
        <div>
          <p className="capture-review__eyebrow">PHOTO READY</p>
          <h2 id="capture-review-title">Review your capture</h2>
          <p>Check the camera frame and every active visual layer before saving.</p>
        </div>
        <span className="badge badge--live">Stored on this device</span>
      </div>
      <div className="capture-review__image-wrap">
        <img className="capture-review__image" src={src} alt="Your captured Memisite photo with applied effects" />
      </div>
      <p className="capture-review__filename">{filename}</p>
      {error && <p className="capture-review__error" role="alert">{error}</p>}
      <div className="capture-review__actions">
        <button className="btn btn--primary" onClick={onDownload}>Download photo</button>
        <button className="btn btn--secondary" onClick={onRetake}>Retake</button>
        <button className="btn btn--secondary" onClick={onReturn}>Return to Studio</button>
      </div>
      <p className="capture-review__privacy">This PNG is held locally in this browser session. Memisite does not upload it.</p>
    </section>
  );
}
