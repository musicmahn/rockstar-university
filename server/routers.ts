import { z } from "zod";
import { COOKIE_NAME } from "../shared/const.js";
import { getSessionCookieOptions } from "./_core/cookies";
import { systemRouter } from "./_core/systemRouter";
import { publicProcedure, router } from "./_core/trpc";
import { processYouTubeTrack, getJobProgress, extractVideoId, searchYouTube } from "./audioProcessor";

export const appRouter = router({
  system: systemRouter,
  auth: router({
    me: publicProcedure.query((opts) => opts.ctx.user),
    logout: publicProcedure.mutation(({ ctx }) => {
      const cookieOptions = getSessionCookieOptions(ctx.req);
      ctx.res.clearCookie(COOKIE_NAME, { ...cookieOptions, maxAge: -1 });
      return { success: true } as const;
    }),
  }),

  audio: router({
    /**
     * Process a YouTube URL: download audio, separate vocals.
     * Returns URLs for the vocals and instrumental stems.
     */
    processYouTube: publicProcedure
      .input(
        z.object({
          url: z.string().url("Please enter a valid URL"),
        }),
      )
      .mutation(async ({ input }) => {
        const track = await processYouTubeTrack(input.url);
        return track;
      }),

    /**
     * Search YouTube for songs. Appends "lyrics" automatically so results
     * favour scrolling karaoke/lyrics videos.
     */
    searchYouTube: publicProcedure
      .input(z.object({ query: z.string().min(1) }))
      .query(async ({ input }) => {
        return searchYouTube(input.query);
      }),

    /**
     * Poll processing progress for a given YouTube URL.
     * Returns step, message, and percent (0-100).
     */
    getProgress: publicProcedure
      .input(z.object({ url: z.string() }))
      .query(({ input }) => {
        const videoId = extractVideoId(input.url);
        if (!videoId) return null;
        return getJobProgress(videoId);
      }),
  }),
});

export type AppRouter = typeof appRouter;
