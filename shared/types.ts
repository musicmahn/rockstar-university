/**
 * Unified type exports
 * Import shared types from this single entry point.
 */

export type * from "../drizzle/schema";
export * from "./_core/errors";

export interface ProcessedTrack {
  videoId: string;
  title: string;
  artist: string;
  thumbnail: string;
  duration: number;
  vocalsUrl: string;
  instrumentalUrl: string;
}

export interface RecentTrack {
  videoId: string;
  title: string;
  artist: string;
  thumbnail: string;
  duration: number;
  youtubeUrl: string;
  processedAt: number;
}
