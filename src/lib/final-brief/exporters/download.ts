export function buildSafeFilename(title: string, version: string, ext: string): string {
  const slug = title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60);
  const safeBase = slug || 'briefready-project-brief';
  const safeVersion = version.replace(/[^0-9.a-zA-Z-]/g, '');
  return `${safeBase}-v${safeVersion}.${ext}`;
}

export interface DownloadResult {
  ok: boolean;
  filename: string;
  error?: string;
}

export function triggerBlobDownload(blob: Blob, filename: string): DownloadResult {
  if (typeof document === 'undefined' || typeof URL === 'undefined') {
    return {
      ok: false,
      filename,
      error: 'Browser download APIs are unavailable in this environment.',
    };
  }

  try {
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    link.style.display = 'none';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    return { ok: true, filename };
  } catch (err) {
    return {
      ok: false,
      filename,
      error: err instanceof Error ? err.message : 'Unable to start file download.',
    };
  }
}
