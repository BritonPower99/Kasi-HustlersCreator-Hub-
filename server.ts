import 'dotenv/config';
import express from 'express';
import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === 'production';

function getStandardAi() {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) return null;
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

function getMediaBetaAi() {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) return null;
  return new GoogleGenAI({
    apiKey,
    apiVersion: 'v1beta',
    httpOptions: {
      timeout: 300_000,
      headers: { 'User-Agent': 'aistudio-build' },
    },
  });
}

// Bounded in-memory binary media cache so WAV/MP3/MP4 files stream as binary URLs rather than huge base64 data URIs
const mediaCache = new Map<string, { buffer: Buffer; mimeType: string; createdAt: number }>();
const MAX_MEDIA_ITEMS = 24;

function storeMedia(buffer: Buffer, mimeType: string): string {
  if (mediaCache.size >= MAX_MEDIA_ITEMS) {
    const oldestKey = mediaCache.keys().next().value;
    if (oldestKey) mediaCache.delete(oldestKey);
  }
  const id = crypto.randomUUID();
  mediaCache.set(id, { buffer, mimeType, createdAt: Date.now() });
  return id;
}

function normalizeAudioMimeType(raw: string): 'audio/mpeg' | 'audio/wav' | null {
  const lower = raw.trim().toLowerCase();
  if (lower === 'audio/mpeg' || lower === 'audio/mp3') return 'audio/mpeg';
  if (lower === 'audio/wav' || lower === 'audio/x-wav' || lower === 'audio/wave') return 'audio/wav';
  return null;
}

function extractErrorMessage(err: unknown): { status: number; message: string } {
  const msg = err instanceof Error ? err.message : String(err);
  if (msg.includes('API_KEY_INVALID') || msg.includes('PERMISSION_DENIED') || msg.includes('403')) {
    return {
      status: 403,
      message: 'API key missing or unauthorized. Please check Settings > Secrets or select a paid API key for studio media models.',
    };
  }
  if (msg.includes('RESOURCE_EXHAUSTED') || msg.includes('429')) {
    return {
      status: 429,
      message: 'Studio AI quota reached or paid API key required. Please select a billing-enabled API key in Settings > Secrets.',
    };
  }
  if (msg.includes('PROHIBITED_CONTENT')) {
    return {
      status: 400,
      message: 'Audio reference rejected: instrumental-only MP3/WAV clips without vocals are required for Lyria arrangement.',
    };
  }
  return { status: 500, message: msg || 'Upstream AI generation error.' };
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '20mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({
      ok: true,
      aiConfigured: Boolean(process.env.GEMINI_API_KEY),
    });
  });

  app.get('/api/media/audio/:id', (req, res) => {
    const item = mediaCache.get(req.params.id);
    if (!item) {
      res.status(404).json({ error: 'Audio clip expired or not found.' });
      return;
    }
    res.setHeader('Content-Type', item.mimeType);
    res.setHeader('Content-Length', String(item.buffer.length));
    res.setHeader('Accept-Ranges', 'bytes');
    res.send(item.buffer);
  });

  app.get('/api/media/video/:id', (req, res) => {
    const item = mediaCache.get(req.params.id);
    if (!item) {
      res.status(404).json({ error: 'Video clip expired or not found.' });
      return;
    }
    res.setHeader('Content-Type', item.mimeType);
    res.setHeader('Content-Length', String(item.buffer.length));
    res.send(item.buffer);
  });

  app.post('/api/music/generate', async (req, res) => {
    const mediaBetaAi = getMediaBetaAi();
    if (!mediaBetaAi) {
      res.status(503).json({
        error: 'GEMINI_API_KEY is not configured. Add a valid key in Settings > Secrets to generate studio music.',
      });
      return;
    }

    try {
      const {
        prompt,
        model = 'lyria-4',
        outputFormat = 'audio/mpeg',
        previousInteractionId,
        imageBase64,
        imageMimeType,
        referenceAudioBase64,
        referenceAudioMimeType,
      } = req.body ?? {};

      if (!prompt || typeof prompt !== 'string' || prompt.trim().length < 4) {
        res.status(400).json({ error: 'Please provide a descriptive music prompt (at least 4 characters).' });
        return;
      }

      const allowedModels = ['lyria-4', 'lyria-3.5', 'lyria-3-clip-preview'] as const;
      const selectedModel = allowedModels.includes(model) ? model : 'lyria-4';

      let inputPayload: unknown = prompt.trim();

      if (selectedModel === 'lyria-3.5' || (selectedModel === 'lyria-3-clip-preview' && imageBase64)) {
        if (imageBase64 && typeof imageBase64 === 'string') {
          inputPayload = [
            { type: 'text', text: prompt.trim() },
            {
              type: 'image',
              data: imageBase64,
              mime_type: typeof imageMimeType === 'string' ? imageMimeType : 'image/jpeg',
            },
          ];
        }
      } else if (selectedModel === 'lyria-4' && referenceAudioBase64 && typeof referenceAudioBase64 === 'string') {
        const normalizedMime = normalizeAudioMimeType(String(referenceAudioMimeType || 'audio/mpeg'));
        if (!normalizedMime) {
          res.status(400).json({ error: 'Unsupported audio reference format. Upload MP3 or WAV.' });
          return;
        }
        const rawBuf = Buffer.from(referenceAudioBase64, 'base64');
        const audioRef = await mediaBetaAi.files.upload({
          file: new Blob([new Uint8Array(rawBuf)], { type: normalizedMime }),
          config: { mimeType: normalizedMime },
        });
        if (!audioRef.uri) {
          res.status(502).json({ error: 'Audio reference upload failed: missing URI.' });
          return;
        }
        const refMime =
          audioRef.mimeType === 'audio/mpeg' || audioRef.mimeType === 'audio/wav'
            ? audioRef.mimeType
            : normalizedMime;
        inputPayload = [
          { type: 'text', text: prompt.trim() },
          { type: 'audio', uri: audioRef.uri, mime_type: refMime },
        ];
      }

      const interaction = await mediaBetaAi.interactions.create({
        model: selectedModel,
        input: inputPayload as string,
        stream: false,
        ...(selectedModel === 'lyria-4' && typeof previousInteractionId === 'string' && previousInteractionId.trim()
          ? { previous_interaction_id: previousInteractionId.trim() }
          : {}),
        ...(selectedModel !== 'lyria-4' ? { store: false } : {}),
        ...(selectedModel === 'lyria-4' && outputFormat === 'audio/wav'
          ? { response_format: { type: 'audio', mime_type: 'audio/wav' } as const }
          : {}),
      });

      const generatedAudio = interaction.output_audio;
      if (!generatedAudio?.data) {
        res.status(502).json({ error: `No audio returned from model (${interaction.status ?? 'unknown'}).` });
        return;
      }

      const mimeType = generatedAudio.mime_type || (outputFormat === 'audio/wav' ? 'audio/wav' : 'audio/mpeg');
      const audioBuffer = Buffer.from(generatedAudio.data, 'base64');
      const mediaId = storeMedia(audioBuffer, mimeType);

      res.json({
        audioUrl: `/api/media/audio/${mediaId}`,
        mimeType,
        model: selectedModel,
        interactionId: interaction.id,
        lyrics: interaction.output_text ?? '',
      });
    } catch (err) {
      const parsed = extractErrorMessage(err);
      res.status(parsed.status).json({ error: parsed.message });
    }
  });

  app.post('/api/writers/generate', async (req, res) => {
    const ai = getStandardAi();
    if (!ai) {
      res.status(503).json({
        error: 'GEMINI_API_KEY is not configured. Add a valid key in Settings > Secrets to run the AI Writers Room.',
      });
      return;
    }

    try {
      const { mode = 'songwriting', prompt, genre = 'Amapiano', language = 'English / isiZulu / Sepedi blend' } = req.body ?? {};
      if (!prompt || typeof prompt !== 'string' || prompt.trim().length < 4) {
        res.status(400).json({ error: 'Enter a topic, vibe, or brief (at least 4 characters).' });
        return;
      }

      const systemInstruction =
        'You are a veteran South African music songwriter, scriptwriter, and creative director in Johannesburg and Soweto. ' +
        'Write authentic, rhythmic, culturally grounded material without cliches. Include structure headers, vocal ad-libs, and production/cinematography cues where relevant.';

      const structuredPrompt = `Department Mode: ${String(mode)}\nGenre/Context: ${String(genre)}\nLanguage Style: ${String(language)}\n\nCreator Brief:\n${prompt.trim()}`;

      const interaction = await ai.interactions.create({
        model: 'gemini-helium',
        input: structuredPrompt,
        system_instruction: systemInstruction,
        store: false,
      });

      res.json({
        text: interaction.output_text ?? '',
        model: 'gemini-helium',
      });
    } catch (err) {
      const parsed = extractErrorMessage(err);
      res.status(parsed.status).json({ error: parsed.message });
    }
  });

  app.post('/api/agent/chat', async (req, res) => {
    const ai = getStandardAi();
    if (!ai) {
      res.status(503).json({
        error: 'GEMINI_API_KEY is not configured. Using local studio preview mode until a key is added in Settings > Secrets.',
        offlineFallback: true,
      });
      return;
    }

    try {
      const {
        message,
        agentName = 'PowerAI',
        systemInstruction = '',
        adaptiveContext = '',
      } = req.body ?? {};
      if (!message || typeof message !== 'string' || message.trim().length < 2) {
        res.status(400).json({ error: 'Enter a message for your agent (at least 2 characters).' });
        return;
      }

      const baseInstruction =
        typeof systemInstruction === 'string' && systemInstruction.trim().length > 0
          ? systemInstruction.trim().slice(0, 1200)
          : `You are ${String(agentName).slice(0, 60)}, the main in-app AI assistant across PowerDev Music & Entertainment Hub.`;
      const extraContext =
        typeof adaptiveContext === 'string' && adaptiveContext.trim().length > 0
          ? `\n\nAdaptive User & Workflow Context:\n${adaptiveContext.trim().slice(0, 1000)}`
          : '';
      const instruction = `${baseInstruction}${extraContext}`;

      const interaction = await ai.interactions.create({
        model: 'gemini-helium',
        input: message.trim().slice(0, 1500),
        system_instruction: instruction,
        store: false,
      });

      res.json({
        reply: interaction.output_text ?? '',
        model: 'gemini-helium',
      });
    } catch (err) {
      const parsed = extractErrorMessage(err);
      res.status(parsed.status).json({ error: parsed.message });
    }
  });

  app.post('/api/graphics/generate', async (req, res) => {
    const ai = getStandardAi();
    if (!ai) {
      res.status(503).json({
        error: 'GEMINI_API_KEY is not configured. Add a valid key in Settings > Secrets to generate studio artwork.',
      });
      return;
    }

    try {
      const { prompt, aspectRatio = '1:1', referenceImageBase64, referenceImageMimeType } = req.body ?? {};
      if (!prompt || typeof prompt !== 'string' || prompt.trim().length < 4) {
        res.status(400).json({ error: 'Enter an art direction prompt (at least 4 characters).' });
        return;
      }

      const validRatios = ['1:1', '4:3', '16:9', '3:4', '9:16'];
      const ratio = validRatios.includes(aspectRatio) ? aspectRatio : '1:1';

      const input =
        referenceImageBase64 && typeof referenceImageBase64 === 'string'
          ? [
              {
                type: 'image' as const,
                data: referenceImageBase64,
                mime_type: typeof referenceImageMimeType === 'string' ? referenceImageMimeType : 'image/jpeg',
              },
              { type: 'text' as const, text: prompt.trim() },
            ]
          : prompt.trim();

      const interaction = await ai.interactions.create({
        model: 'gemini-3.1-flash-lite-image',
        input,
        response_format: {
          type: 'image',
          aspect_ratio: ratio,
        },
        store: false,
      });

      const img = interaction.output_image;
      if (!img?.data) {
        res.status(502).json({ error: 'No image returned by model.' });
        return;
      }
      const mimeType = img.mime_type || 'image/png';
      res.json({
        imageUrl: `data:${mimeType};base64,${img.data}`,
        mimeType,
      });
    } catch (err) {
      const parsed = extractErrorMessage(err);
      res.status(parsed.status).json({ error: parsed.message });
    }
  });

  app.post('/api/video/generate', async (req, res) => {
    const mediaBetaAi = getMediaBetaAi();
    if (!mediaBetaAi) {
      res.status(503).json({
        error: 'GEMINI_API_KEY is not configured. Add a valid key in Settings > Secrets to generate studio video.',
      });
      return;
    }

    try {
      const { prompt, aspectRatio = '16:9', duration = '8s', imageBase64, imageMimeType } = req.body ?? {};
      if (!prompt || typeof prompt !== 'string' || prompt.trim().length < 4) {
        res.status(400).json({ error: 'Enter a scene or music video prompt (at least 4 characters).' });
        return;
      }

      const input =
        imageBase64 && typeof imageBase64 === 'string'
          ? [
              {
                type: 'image' as const,
                data: imageBase64,
                mime_type: typeof imageMimeType === 'string' ? imageMimeType : 'image/jpeg',
              },
              { type: 'text' as const, text: prompt.trim() },
            ]
          : prompt.trim();

      const interaction = await mediaBetaAi.interactions.create(
        {
          model: 'gemini-omni-1.2-flash',
          input,
          background: false,
          store: false,
          stream: false,
          response_format: {
            type: 'video',
            aspect_ratio: aspectRatio === '9:16' ? '9:16' : '16:9',
            duration: typeof duration === 'string' ? duration : '8s',
            resolution: '720p',
          },
        },
        { timeout: 300_000 },
      );

      const videoPart = interaction.output_video;
      let videoBuffer: Buffer;
      if (videoPart?.data) {
        videoBuffer = Buffer.from(videoPart.data, 'base64');
      } else if (videoPart?.uri) {
        const parsedUri = new URL(videoPart.uri);
        if (parsedUri.protocol !== 'https:' || parsedUri.hostname !== 'generativelanguage.googleapis.com') {
          res.status(502).json({ error: `Unexpected video output host: ${parsedUri.origin}` });
          return;
        }
        const upstream = await fetch(parsedUri, {
          headers: { 'x-goog-api-key': process.env.GEMINI_API_KEY ?? '' },
        });
        if (!upstream.ok) {
          res.status(502).json({ error: `Video download failed: HTTP ${upstream.status}` });
          return;
        }
        videoBuffer = Buffer.from(await upstream.arrayBuffer());
      } else {
        res.status(502).json({ error: `No video output returned (${interaction.status ?? 'unknown'}).` });
        return;
      }

      const id = storeMedia(videoBuffer, videoPart?.mime_type || 'video/mp4');
      res.json({
        videoUrl: `/api/media/video/${id}`,
        mimeType: videoPart?.mime_type || 'video/mp4',
      });
    } catch (err) {
      const parsed = extractErrorMessage(err);
      res.status(parsed.status).json({ error: parsed.message });
    }
  });

  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`PowerDev Music & Entertainment Hub listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
