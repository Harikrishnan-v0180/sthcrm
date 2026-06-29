'use client';

import { rolePlayApi } from '@/lib/api/client';

/** Module-level reference so callers can stop playback from outside. */
let _activeAudio: HTMLAudioElement | null = null;

/** Stop and discard any currently-playing TTS audio. Safe to call when nothing is playing. */
export function abortCurrentTts(): void {
  if (_activeAudio) {
    _activeAudio.pause();
    _activeAudio.src = '';
    _activeAudio = null;
  }
}

export interface DebriefTtsOptions {
  debriefId: string;
  turnId: string;
  onPlayStart?: () => void;
}

/**
 * Fetch the stored COACH turn from the backend and play it using the session's
 * Sarvam voice profile.  Reuses the same audio pipeline as roleplay TTS.
 *
 * Resolves when playback ends.  Rejects on network failure or audio error.
 */
export async function playDebriefTts(opts: DebriefTtsOptions): Promise<void> {
  const { debriefId, turnId } = opts;

  if (process.env.NODE_ENV === 'development') {
    console.log('[COACH-TTS] requestStarted', { debriefId, turnId });
  }

  abortCurrentTts();

  const response = await rolePlayApi.debriefTtsFetch(debriefId, turnId);

  if (!response.ok) {
    throw new Error(`Coach TTS request failed: ${response.status}`);
  }

  const contentType = response.headers.get('content-type') ?? '';
  const buffer = await response.arrayBuffer();

  if (!buffer || buffer.byteLength <= 44) {
    throw new Error('Coach TTS returned an empty or invalid audio response.');
  }

  if (process.env.NODE_ENV === 'development') {
    console.log('[COACH-TTS] byteLength', buffer.byteLength, 'contentType', contentType);
  }

  return playBufferedAudio(buffer, contentType, opts.onPlayStart);
}

export interface BackendTtsOptions {
  sessionId: string;
  /** The persisted AI customer turn whose text the backend will synthesise. */
  turnId: string;
  /**
   * Called exactly once when the audio element fires its `playing` event —
   * i.e. when sound is actually being rendered to the speakers.
   * Use this to synchronise transcript text with speech onset.
   */
  onPlayStart?: () => void;
}

/**
 * Call the session-scoped TTS endpoint and play the returned audio.
 *
 * OpenAI TTS returns audio/mpeg (MP3) — uses MediaSource streaming so playback
 * starts as the first bytes arrive.  Gemini TTS returns audio/wav — uses buffered
 * blob playback (Gemini is fast for short replies).
 *
 * Resolves when playback ends.  Rejects on network failure, empty audio, or playback error.
 */
export async function playBackendTts(opts: BackendTtsOptions): Promise<void> {
  const { sessionId, turnId } = opts;

  if (process.env.NODE_ENV === 'development') {
    console.log('[ROLEPLAY-TTS] requestStarted', { sessionId, turnId });
  }

  const response = await rolePlayApi.sessionTtsFetch(sessionId, turnId);

  if (!response.ok) {
    throw new Error(`TTS request failed: ${response.status}`);
  }

  const contentType = response.headers.get('content-type') ?? '';

  if (process.env.NODE_ENV === 'development') {
    console.log('[ROLEPLAY-TTS] responseStatus', response.status, 'contentType', contentType);
  }

  if (contentType.includes('audio/mpeg') && typeof MediaSource !== 'undefined' && response.body) {
    try {
      return await playStreamingMp3(response.body, opts);
    } catch (err) {
      if ((err as Error)?.message === 'MEDIA_SOURCE_UNSUPPORTED') {
        // Browser doesn't support audio/mpeg in MediaSource — re-fetch and play buffered
        const retry = await rolePlayApi.sessionTtsFetch(sessionId, turnId);
        if (!retry.ok) throw new Error(`TTS request failed: ${retry.status}`);
        const buf = await retry.arrayBuffer();
        return playBufferedAudio(buf, contentType, opts.onPlayStart);
      }
      throw err;
    }
  }

  // Buffered path: WAV or browser without MediaSource
  const buffer = await response.arrayBuffer();

  if (process.env.NODE_ENV === 'development') {
    console.log('[ROLEPLAY-TTS] byteLength', buffer?.byteLength ?? 0);
  }

  if (!buffer || buffer.byteLength <= 44) {
    throw new Error('TTS returned an empty or invalid audio response.');
  }

  return playBufferedAudio(buffer, contentType, opts.onPlayStart);
}

/** Stream MP3 via MediaSource — playback starts as the first chunk arrives. */
async function playStreamingMp3(
  stream: ReadableStream<Uint8Array>,
  opts: BackendTtsOptions,
): Promise<void> {
  return new Promise<void>((resolve, reject) => {
    const mediaSource = new MediaSource();
    const objectUrl = URL.createObjectURL(mediaSource);
    const audio = new Audio(objectUrl);
    _activeAudio = audio;

    let sourceBuffer: SourceBuffer;
    const pendingChunks: Uint8Array[] = [];
    let streamDone = false;
    let appendInProgress = false;

    // Fire onPlayStart exactly once when audio is actually rendering
    audio.addEventListener('playing', () => { opts.onPlayStart?.(); }, { once: true });

    function flushPending() {
      if (appendInProgress || pendingChunks.length === 0 || sourceBuffer.updating) return;
      appendInProgress = true;
      try {
        const chunk = pendingChunks.shift()!;
        sourceBuffer.appendBuffer(chunk.buffer as ArrayBuffer);
      } catch {
        appendInProgress = false;
      }
    }

    mediaSource.addEventListener('sourceopen', () => {
      try {
        sourceBuffer = mediaSource.addSourceBuffer('audio/mpeg');
      } catch {
        URL.revokeObjectURL(objectUrl);
        reject(new Error('MEDIA_SOURCE_UNSUPPORTED'));
        return;
      }

      sourceBuffer.addEventListener('updateend', () => {
        appendInProgress = false;
        if (pendingChunks.length > 0) {
          flushPending();
        } else if (streamDone) {
          try { mediaSource.endOfStream(); } catch { /* already ended */ }
        }
      });

      const reader = stream.getReader();
      (async () => {
        try {
          while (true) {
            const { done, value } = await reader.read();
            if (done) { streamDone = true; flushPending(); break; }
            if (value) { pendingChunks.push(value); flushPending(); }
          }
        } catch {
          streamDone = true;
          try { mediaSource.endOfStream('network'); } catch { /* ignore */ }
        }
      })();

      audio.play().catch((err) => { URL.revokeObjectURL(objectUrl); reject(err); });
    });

    const timeoutId = setTimeout(() => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error('TTS playback timed out after 60 s'));
    }, 60_000);

    audio.onended = () => {
      if (_activeAudio === audio) _activeAudio = null;
      clearTimeout(timeoutId);
      URL.revokeObjectURL(objectUrl);
      if (process.env.NODE_ENV === 'development') {
        console.log('[ROLEPLAY-TTS] playbackEnded (streaming)');
      }
      resolve();
    };

    audio.onerror = () => {
      if (_activeAudio === audio) _activeAudio = null;
      clearTimeout(timeoutId);
      URL.revokeObjectURL(objectUrl);
      reject(new Error('Audio playback error'));
    };
  });
}

/** Play audio from a complete ArrayBuffer (WAV or MP3). */
function playBufferedAudio(
  buffer: ArrayBuffer,
  contentType: string,
  onPlayStart?: () => void,
): Promise<void> {
  return new Promise((resolve, reject) => {
    try {
      const mimeType = contentType.includes('mpeg') ? 'audio/mpeg' : 'audio/wav';
      const blob = new Blob([buffer], { type: mimeType });
      const url = URL.createObjectURL(blob);
      const audio = new Audio(url);
      _activeAudio = audio;

      // Fire onPlayStart exactly once when audio is actually rendering
      audio.addEventListener('playing', () => { onPlayStart?.(); }, { once: true });

      const timeoutId = setTimeout(() => {
        URL.revokeObjectURL(url);
        reject(new Error('TTS playback timed out after 60 s'));
      }, 60_000);

      audio.onended = () => {
        if (_activeAudio === audio) _activeAudio = null;
        clearTimeout(timeoutId);
        URL.revokeObjectURL(url);
        if (process.env.NODE_ENV === 'development') {
          console.log('[ROLEPLAY-TTS] playbackEnded (buffered)');
        }
        resolve();
      };

      audio.onerror = () => {
        if (_activeAudio === audio) _activeAudio = null;
        clearTimeout(timeoutId);
        URL.revokeObjectURL(url);
        reject(new Error('Audio playback error'));
      };

      audio.play().catch((err) => {
        clearTimeout(timeoutId);
        URL.revokeObjectURL(url);
        reject(err);
      });
    } catch (err) {
      reject(err);
    }
  });
}
