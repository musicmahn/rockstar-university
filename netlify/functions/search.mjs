import { YouTube } from "youtube-sr";

export const handler = async (event) => {
  const q = event.queryStringParameters?.q || "";
  if (!q.trim()) {
    return { statusCode: 400, body: JSON.stringify({ error: "Missing query" }) };
  }

  try {
    const results = await YouTube.search(`${q} lyrics`, { limit: 8, type: "video" });
    const items = results.map((v) => ({
      videoId: v.id,
      title: v.title,
      thumbnail: v.thumbnail?.url || `https://img.youtube.com/vi/${v.id}/mqdefault.jpg`,
      duration: v.duration ? Math.floor(v.duration / 1000) : 0,
      channel: v.channel?.name || "",
      url: `https://www.youtube.com/watch?v=${v.id}`,
    }));
    return {
      statusCode: 200,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(items),
    };
  } catch (err) {
    return { statusCode: 500, body: JSON.stringify({ error: String(err) }) };
  }
};
