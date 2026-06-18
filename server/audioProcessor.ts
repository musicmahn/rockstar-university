/**
 * Audio processing utilities for the Rockstar University app.
 * Handles YouTube audio download (yt-dlp) and vocal separation (Demucs).
 */

import { execFile } from "child_process";
import { spawn } from "child_process";
import type { SpawnOptionsWithoutStdio } from "child_process";
import fs from "fs";
import path from "path";
import { promisify } from "util";

// Clean environment for Python-based tools (avoids PYTHONPATH conflicts from the sandbox)
// We spread process.env but clear PYTHONPATH/PYTHONHOME to prevent the sandbox's Python 3.13
// venv from shadowing the yt_dlp / demucs packages installed for Python 3.11.
const CLEAN_ENV: NodeJS.ProcessEnv = {
  ...process.env,
  PYTHONPATH: "",
  PYTHONHOME: "",
  PATH: `${process.env.PATH}:/Users/jamie/Library/Python/3.9/bin:/usr/local/bin:/opt/homebrew/bin`,
};

// Resolve yt-dlp binary — prefer the pip-installed one explicitly
function findYtDlp(): string {
  const candidates = [
    "/Users/jamie/Library/Python/3.9/bin/yt-dlp",
    "/opt/homebrew/bin/yt-dlp",
    "/usr/local/bin/yt-dlp",
  ];
  for (const p of candidates) {
    if (fs.existsSync(p)) return p;
  }
  return "yt-dlp";
}
const YT_DLP = findYtDlp();

const execFileAsync = promisify(execFile);

// Temp directory for processed audio files
// IMPORTANT: Must be OUTSIDE the project directory so tsx watch doesn't restart
// the server when audio files are created/modified during processing.
const AUDIO_CACHE_DIR = path.join("/tmp", "rockstar-audio-cache");

// Ensure cache directory exists
if (!fs.existsSync(AUDIO_CACHE_DIR)) {
  fs.mkdirSync(AUDIO_CACHE_DIR, { recursive: true });
}

// ─── Progress Tracking ───────────────────────────────────────────────────────

export type ProcessingStep =
  | "queued"
  | "fetching_info"
  | "downloading"
  | "separating"
  | "done"
  | "error";

export interface JobProgress {
  step: ProcessingStep;
  message: string;
  percent: number; // 0-100
  error?: string;
}

// In-memory job store keyed by videoId
const jobStore = new Map<string, JobProgress>();

export function getJobProgress(videoId: string): JobProgress | null {
  return jobStore.get(videoId) ?? null;
}

function setProgress(videoId: string, progress: JobProgress) {
  jobStore.set(videoId, progress);
}

// ─── Helpers ─────────────────────────────────────────────────────────────────

export interface ProcessedTrack {
  videoId: string;
  title: string;
  artist: string;
  thumbnail: string;
  duration: number;
  vocalsUrl: string;
  instrumentalUrl: string;
}

/**
 * Extract YouTube video ID from various URL formats
 */
export function extractVideoId(url: string): string | null {
  const patterns = [
    /(?:youtube\.com\/watch\?v=|youtu\.be\/|youtube\.com\/embed\/)([a-zA-Z0-9_-]{11})/,
    /youtube\.com\/shorts\/([a-zA-Z0-9_-]{11})/,
  ];
  for (const pattern of patterns) {
    const match = url.match(pattern);
    if (match) return match[1];
  }
  return null;
}

/**
 * Get YouTube video metadata (title, thumbnail, duration)
 */
export async function getVideoMetadata(url: string): Promise<{
  title: string;
  artist: string;
  thumbnail: string;
  duration: number;
}> {
  const { stdout } = await execFileAsync(
    YT_DLP,
    ["--dump-json", "--no-playlist", "--no-warnings", url],
    { env: CLEAN_ENV, timeout: 30000 },
  );

  const info = JSON.parse(stdout);
  return {
    title: info.track || info.title || "Unknown Title",
    artist: info.artist || info.uploader || "Unknown Artist",
    thumbnail: info.thumbnail || "",
    duration: Math.floor(info.duration || 0),
  };
}

/**
 * Download audio from YouTube as MP3
 */
export async function downloadAudio(
  url: string,
  outputPath: string,
): Promise<void> {
  await execFileAsync(
    YT_DLP,
    [
      "--extract-audio",
      "--audio-format",
      "mp3",
      "--audio-quality",
      "0",
      "--no-playlist",
      "--output",
      outputPath,
      url,
    ],
    { env: CLEAN_ENV, maxBuffer: 100 * 1024 * 1024, timeout: 300000 },
  );
}

/**
 * Run Demucs vocal separation on an audio file.
 * Returns paths to the vocals and instrumental (no_vocals) stems.
 */
export async function separateVocals(
  inputPath: string,
  outputDir: string,
  onProgress?: (msg: string) => void,
): Promise<{ vocalsPath: string; instrumentalPath: string }> {
  return new Promise((resolve, reject) => {
    const args = [
      "-m",
      "demucs",
      "--two-stems=vocals",
      "-n",
      "htdemucs",
      "--out",
      outputDir,
      inputPath,
    ];

    const spawnOpts: SpawnOptionsWithoutStdio = { env: CLEAN_ENV };
    const proc = spawn("python3", args, spawnOpts);
    let stderr = "";

    proc.stderr.on("data", (data: Buffer) => {
      const line = data.toString().trim();
      stderr += line + "\n";
      console.log("[demucs]", line);
      if (onProgress && line.includes("%")) {
        onProgress(line);
      }
    });

    proc.on("close", (code: number | null) => {
      if (code !== 0) {
        reject(new Error(`Demucs failed with code ${code}: ${stderr.slice(-500)}`));
        return;
      }

      // Demucs outputs to: outputDir/htdemucs/<basename>/vocals.wav and no_vocals.wav
      const basename = path.basename(inputPath, path.extname(inputPath));
      const stemDir = path.join(outputDir, "htdemucs", basename);
      const vocalsPath = path.join(stemDir, "vocals.wav");
      const instrumentalPath = path.join(stemDir, "no_vocals.wav");

      if (!fs.existsSync(vocalsPath) || !fs.existsSync(instrumentalPath)) {
        reject(
          new Error(
            `Demucs output files not found at ${stemDir}. Contents: ${
              fs.existsSync(stemDir)
                ? fs.readdirSync(stemDir).join(", ")
                : "directory missing"
            }`,
          ),
        );
        return;
      }

      resolve({ vocalsPath, instrumentalPath });
    });

    proc.on("error", reject);
  });
}

/**
 * Process a YouTube URL: download audio, separate vocals, return file paths.
 * Results are cached by video ID. Progress is tracked in jobStore.
 */
export async function processYouTubeTrack(
  url: string,
): Promise<ProcessedTrack> {
  const videoId = extractVideoId(url);
  if (!videoId) {
    throw new Error("Invalid YouTube URL. Please provide a valid YouTube link.");
  }

  const trackDir = path.join(AUDIO_CACHE_DIR, videoId);
  const vocalsFile = path.join(trackDir, "vocals.wav");
  const instrumentalFile = path.join(trackDir, "no_vocals.wav");
  const metaFile = path.join(trackDir, "meta.json");

  // Return cached result if available
  if (
    fs.existsSync(vocalsFile) &&
    fs.existsSync(instrumentalFile) &&
    fs.existsSync(metaFile)
  ) {
    const meta = JSON.parse(fs.readFileSync(metaFile, "utf-8"));
    setProgress(videoId, {
      step: "done",
      message: "Ready to play!",
      percent: 100,
    });
    return {
      videoId,
      ...meta,
      vocalsUrl: `/api/audio/${videoId}/vocals.wav`,
      instrumentalUrl: `/api/audio/${videoId}/no_vocals.wav`,
    };
  }

  // Create track directory
  fs.mkdirSync(trackDir, { recursive: true });

  try {
    // Step 1: Get metadata
    setProgress(videoId, {
      step: "fetching_info",
      message: "Fetching track info…",
      percent: 5,
    });
    const meta = await getVideoMetadata(url);
    fs.writeFileSync(metaFile, JSON.stringify(meta));

    // Step 2: Download audio
    setProgress(videoId, {
      step: "downloading",
      message: "Downloading audio from YouTube…",
      percent: 20,
    });
    const rawAudioPath = path.join(trackDir, "raw.mp3");
    await downloadAudio(url, rawAudioPath);

    // Step 3: Separate vocals
    setProgress(videoId, {
      step: "separating",
      message: "Separating vocals with AI (this takes 1–3 min)…",
      percent: 40,
    });

    await separateVocals(rawAudioPath, trackDir, (progressLine) => {
      // Parse percentage from demucs output like "67%|..."
      const match = progressLine.match(/(\d+)%/);
      if (match) {
        const demucsPercent = parseInt(match[1], 10);
        // Map demucs 0-100% to overall 40-95%
        const overall = 40 + Math.floor(demucsPercent * 0.55);
        setProgress(videoId, {
          step: "separating",
          message: `Separating vocals… ${demucsPercent}%`,
          percent: overall,
        });
      }
    });

    // Move stems to trackDir root for easier access
    const stemDir = path.join(trackDir, "htdemucs", "raw");
    if (fs.existsSync(path.join(stemDir, "vocals.wav"))) {
      fs.renameSync(path.join(stemDir, "vocals.wav"), vocalsFile);
      fs.renameSync(path.join(stemDir, "no_vocals.wav"), instrumentalFile);
    }

    setProgress(videoId, {
      step: "done",
      message: "Ready to play!",
      percent: 100,
    });

    return {
      videoId,
      ...meta,
      vocalsUrl: `/api/audio/${videoId}/vocals.wav`,
      instrumentalUrl: `/api/audio/${videoId}/no_vocals.wav`,
    };
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    setProgress(videoId, {
      step: "error",
      message: "Processing failed",
      percent: 0,
      error: msg,
    });
    throw err;
  }
}

// ─── YouTube Search ───────────────────────────────────────────────────────────

export interface YouTubeSearchResult {
  videoId: string;
  title: string;
  thumbnail: string;
  duration: number;
  channel: string;
  url: string;
}

/**
 * Search YouTube using yt-dlp, appending "lyrics" to the query so students
 * get scrolling karaoke/lyrics videos. Returns up to 8 results.
 */
export async function searchYouTube(query: string): Promise<YouTubeSearchResult[]> {
  const searchQuery = `ytsearch8:${query} lyrics`;
  const { stdout } = await execFileAsync(
    YT_DLP,
    [
      "--dump-json",
      "--flat-playlist",
      "--no-warnings",
      "--no-playlist",
      searchQuery,
    ],
    { env: CLEAN_ENV, timeout: 30000, maxBuffer: 10 * 1024 * 1024 },
  );

  const results: YouTubeSearchResult[] = [];
  for (const line of stdout.trim().split("\n")) {
    if (!line.trim()) continue;
    try {
      const item = JSON.parse(line);
      const id = item.id || item.url?.match(/[?&]v=([a-zA-Z0-9_-]{11})/)?.[1];
      if (!id) continue;
      results.push({
        videoId: id,
        title: item.title || "Unknown",
        thumbnail: item.thumbnail || `https://img.youtube.com/vi/${id}/mqdefault.jpg`,
        duration: Math.floor(item.duration || 0),
        channel: item.uploader || item.channel || "",
        url: `https://www.youtube.com/watch?v=${id}`,
      });
    } catch {
      // skip malformed lines
    }
  }
  return results;
}

export { AUDIO_CACHE_DIR };
