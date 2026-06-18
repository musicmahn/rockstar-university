import React, { useState, useRef, useEffect, useCallback } from "react";
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  ScrollView,
  Image,
  StyleSheet,
  ActivityIndicator,
  Switch,
  Alert,
  Platform,
  Animated,
} from "react-native";
import Slider from "@react-native-community/slider";
import {
  createAudioPlayer,
  setAudioModeAsync,
  useAudioPlayerStatus,
} from "expo-audio";
import type { AudioPlayer } from "expo-audio";
import * as Haptics from "expo-haptics";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { ScreenContainer } from "@/components/screen-container";
import { trpc } from "@/lib/trpc";
import { useColors } from "@/hooks/use-colors";
import type { RecentTrack } from "@/shared/types";

const RECENT_TRACKS_KEY = "rss_recent_tracks";
const MAX_RECENT = 5;

function formatTime(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return `${m}:${s.toString().padStart(2, "0")}`;
}

// ─── Flashing Load Button ─────────────────────────────────────────────────────
function FlashButton({
  onPress,
  disabled,
  loading,
  label,
  colors,
}: {
  onPress: () => void;
  disabled: boolean;
  loading: boolean;
  label: string;
  colors: ReturnType<typeof useColors>;
}) {
  const flash = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    if (!disabled && !loading) {
      const loop = Animated.loop(
        Animated.sequence([
          Animated.timing(flash, { toValue: 0.4, duration: 550, useNativeDriver: true }),
          Animated.timing(flash, { toValue: 1, duration: 550, useNativeDriver: true }),
        ])
      );
      loop.start();
      return () => loop.stop();
    } else {
      flash.setValue(1);
    }
  }, [disabled, loading]);

  return (
    <Animated.View style={{ opacity: disabled || loading ? 1 : flash }}>
      <TouchableOpacity
        style={[
          styles.loadButton,
          { backgroundColor: disabled || loading ? colors.border : "#FF2D78" },
        ]}
        onPress={onPress}
        disabled={disabled}
        activeOpacity={0.8}
      >
        {loading ? (
          <ActivityIndicator color="#FFE600" size="small" />
        ) : (
          <Text style={styles.loadButtonText}>{label}</Text>
        )}
      </TouchableOpacity>
    </Animated.View>
  );
}

// ─── Progress Bar ─────────────────────────────────────────────────────────────
function LoadingProgressBar({
  percent,
  message,
  colors,
}: {
  percent: number;
  message: string;
  colors: ReturnType<typeof useColors>;
}) {
  const animWidth = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.timing(animWidth, {
      toValue: percent,
      duration: 400,
      useNativeDriver: false,
    }).start();
  }, [percent]);

  const steps = [
    { label: "🔍 Find", threshold: 5 },
    { label: "⬇️ Download", threshold: 20 },
    { label: "✂️ Split", threshold: 40 },
    { label: "🎉 Ready!", threshold: 100 },
  ];

  return (
    <View style={styles.progressContainer}>
      <View style={styles.stepsRow}>
        {steps.map((step, i) => {
          const done = percent >= step.threshold;
          const active = percent >= (steps[i - 1]?.threshold ?? 0) && percent < step.threshold;
          return (
            <View key={step.label} style={styles.stepItem}>
              <View
                style={[
                  styles.stepDot,
                  {
                    backgroundColor: done ? colors.success : active ? colors.warning : colors.border,
                    borderColor: done ? colors.success : active ? colors.warning : colors.border,
                  },
                ]}
              >
                {done && <Text style={styles.stepCheck}>✓</Text>}
                {active && <ActivityIndicator size="small" color={colors.warning} style={{ transform: [{ scale: 0.5 }] }} />}
              </View>
              <Text style={[styles.stepLabel, { color: done ? colors.success : active ? colors.warning : colors.muted, fontWeight: active ? "700" : "400" }]}>
                {step.label}
              </Text>
            </View>
          );
        })}
      </View>
      <View style={[styles.progressTrack, { backgroundColor: colors.border }]}>
        <Animated.View
          style={[
            styles.progressFill,
            {
              backgroundColor: percent === 100 ? colors.success : colors.warning,
              width: animWidth.interpolate({ inputRange: [0, 100], outputRange: ["0%", "100%"] }),
            },
          ]}
        />
      </View>
      <Text style={[styles.progressMessage, { color: colors.warning }]}>{message}</Text>
    </View>
  );
}

// ─── Big Pulsing Play Button ──────────────────────────────────────────────────
function BigPlayButton({
  isPlaying,
  onPress,
}: {
  isPlaying: boolean;
  onPress: () => void;
}) {
  const pulse = useRef(new Animated.Value(1)).current;
  const ringOpacity = useRef(new Animated.Value(0.7)).current;

  useEffect(() => {
    if (isPlaying) {
      const loop = Animated.loop(
        Animated.sequence([
          Animated.parallel([
            Animated.timing(pulse, { toValue: 1.1, duration: 650, useNativeDriver: true }),
            Animated.timing(ringOpacity, { toValue: 1, duration: 650, useNativeDriver: true }),
          ]),
          Animated.parallel([
            Animated.timing(pulse, { toValue: 1, duration: 650, useNativeDriver: true }),
            Animated.timing(ringOpacity, { toValue: 0.3, duration: 650, useNativeDriver: true }),
          ]),
        ])
      );
      loop.start();
      return () => loop.stop();
    } else {
      Animated.spring(pulse, { toValue: 1, useNativeDriver: true }).start();
      ringOpacity.setValue(0.7);
    }
  }, [isPlaying]);

  const color = isPlaying ? "#00F5A0" : "#FF2D78";

  return (
    <TouchableOpacity onPress={onPress} activeOpacity={0.85} style={styles.playButtonWrapper}>
      {/* Glowing ring */}
      <Animated.View
        style={[
          styles.playRing,
          { borderColor: color, opacity: ringOpacity, transform: [{ scale: pulse }] },
        ]}
      />
      {/* Button */}
      <Animated.View
        style={[
          styles.bigPlayButton,
          { backgroundColor: color, shadowColor: color, transform: [{ scale: pulse }] },
        ]}
      >
        <Text style={[styles.bigPlayIcon, isPlaying && { marginLeft: 0 }]}>
          {isPlaying ? "⏸" : "▶"}
        </Text>
      </Animated.View>
    </TouchableOpacity>
  );
}

// ─── Music Player Controls ────────────────────────────────────────────────────
function MusicPlayerControls({
  vocalsPlayer,
  instrumentalPlayer,
  duration,
  onSeek,
  colors,
}: {
  vocalsPlayer: AudioPlayer;
  instrumentalPlayer: AudioPlayer;
  vocalsEnabled: boolean;
  vocalVolume: number;
  speed: number;
  duration: number;
  onSeek: (seconds: number) => void;
  colors: ReturnType<typeof useColors>;
}) {
  const iStatus = useAudioPlayerStatus(instrumentalPlayer);
  const currentTime = iStatus.currentTime ?? 0;
  const isPlaying = iStatus.playing;
  const totalDuration = duration || iStatus.duration || 1;
  const progress = totalDuration > 0 ? currentTime / totalDuration : 0;

  const handlePlayPause = () => {
    if (Platform.OS !== "web") Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    if (isPlaying) {
      vocalsPlayer.pause();
      instrumentalPlayer.pause();
    } else {
      vocalsPlayer.play();
      instrumentalPlayer.play();
    }
  };

  return (
    <View style={styles.musicPlayerSection}>
      <View style={styles.seekBarContainer}>
        <Slider
          style={styles.seekSlider}
          minimumValue={0}
          maximumValue={1}
          value={progress}
          onSlidingComplete={(v) => onSeek(v * totalDuration)}
          minimumTrackTintColor="#FF2D78"
          maximumTrackTintColor={colors.border}
          thumbTintColor="#FFE600"
        />
        <View style={styles.timeRow}>
          <Text style={[styles.timeText, { color: colors.muted }]}>{formatTime(currentTime)}</Text>
          <Text style={[styles.timeText, { color: colors.muted }]}>{formatTime(totalDuration)}</Text>
        </View>
      </View>
      <BigPlayButton isPlaying={isPlaying} onPress={handlePlayPause} />
    </View>
  );
}

// ─── Search Result Item ────────────────────────────────────────────────────────
function SearchResultItem({
  item,
  onPress,
  disabled,
}: {
  item: { videoId: string; title: string; thumbnail: string; duration: number; channel: string };
  onPress: () => void;
  disabled: boolean;
}) {
  return (
    <TouchableOpacity
      style={styles.searchResultItem}
      onPress={onPress}
      disabled={disabled}
      activeOpacity={0.7}
    >
      {item.thumbnail ? (
        <Image source={{ uri: item.thumbnail }} style={styles.searchThumb} />
      ) : (
        <View style={[styles.searchThumb, { backgroundColor: "#3D2D6E", alignItems: "center", justifyContent: "center" }]}>
          <Text style={{ fontSize: 20 }}>🎵</Text>
        </View>
      )}
      <View style={styles.searchResultMeta}>
        <Text style={styles.searchResultTitle} numberOfLines={2}>{item.title}</Text>
        <Text style={styles.searchResultChannel} numberOfLines={1}>{item.channel}</Text>
      </View>
      <Text style={styles.searchResultDuration}>{formatTime(item.duration)}</Text>
    </TouchableOpacity>
  );
}

// ─── Main Screen ──────────────────────────────────────────────────────────────
export default function PlayerScreen() {
  const colors = useColors();

  const [searchQuery, setSearchQuery] = useState("");
  const [pendingUrl, setPendingUrl] = useState("");
  const [recentTracks, setRecentTracks] = useState<RecentTrack[]>([]);
  const [currentTrack, setCurrentTrack] = useState<{
    videoId: string; title: string; artist: string;
    thumbnail: string; duration: number; vocalsUrl: string; instrumentalUrl: string;
  } | null>(null);

  const [vocalsEnabled, setVocalsEnabled] = useState(true);
  const [vocalVolume, setVocalVolume] = useState(1.0);
  const [speed, setSpeed] = useState(1.0);

  const [searchEnabled, setSearchEnabled] = useState(false);
  const [activeSearchQuery, setActiveSearchQuery] = useState("");
  const [webVideoId, setWebVideoId] = useState<string | null>(null);
  const [webVideoTitle, setWebVideoTitle] = useState<string>("");

  const vocalsPlayerRef = useRef<AudioPlayer | null>(null);
  const instrumentalPlayerRef = useRef<AudioPlayer | null>(null);
  const [playersReady, setPlayersReady] = useState(false);

  const processMutation = trpc.audio.processYouTube.useMutation();
  const progressQuery = trpc.audio.getProgress.useQuery(
    { url: pendingUrl },
    { enabled: !!pendingUrl && processMutation.isPending, refetchInterval: 1500 },
  );

  const searchQuery2 = trpc.audio.searchYouTube.useQuery(
    { query: activeSearchQuery },
    {
      enabled: !!activeSearchQuery && searchEnabled && Platform.OS !== "web",
    },
  );

  const [webSearchResults, setWebSearchResults] = useState<Array<{
    videoId: string; title: string; thumbnail: string; duration: number; channel: string; url: string;
  }> | null>(null);
  const [webSearchLoading, setWebSearchLoading] = useState(false);

  const searchResults = Platform.OS === "web" ? webSearchResults : (searchQuery2.data ?? null);
  const searchLoading = Platform.OS === "web" ? webSearchLoading : searchQuery2.isFetching;

  const progress = progressQuery.data;
  const isProcessing = processMutation.isPending;

  useEffect(() => {
    loadRecentTracks();
    setAudioModeAsync({ playsInSilentMode: true });
    return () => {
      vocalsPlayerRef.current?.remove();
      instrumentalPlayerRef.current?.remove();
    };
  }, []);

  const handleSearch = async () => {
    if (!searchQuery.trim()) return;
    if (Platform.OS !== "web") Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    if (Platform.OS === "web") {
      setWebSearchLoading(true);
      setWebSearchResults(null);
      try {
        const res = await fetch(`/api/search?q=${encodeURIComponent(searchQuery.trim())}`);
        const data = await res.json();
        setWebSearchResults(Array.isArray(data) ? data : []);
      } catch {
        setWebSearchResults([]);
      } finally {
        setWebSearchLoading(false);
      }
    } else {
      setSearchEnabled(true);
      setActiveSearchQuery(searchQuery.trim());
    }
  };

  const loadRecentTracks = async () => {
    try {
      const stored = await AsyncStorage.getItem(RECENT_TRACKS_KEY);
      if (stored) setRecentTracks(JSON.parse(stored));
    } catch {}
  };

  const saveRecentTrack = async (track: RecentTrack) => {
    try {
      const updated = [track, ...recentTracks.filter((t) => t.videoId !== track.videoId)].slice(0, MAX_RECENT);
      setRecentTracks(updated);
      await AsyncStorage.setItem(RECENT_TRACKS_KEY, JSON.stringify(updated));
    } catch {}
  };

  const getApiBase = () => {
    if (Platform.OS === "web") return "";
    return process.env.EXPO_PUBLIC_API_BASE_URL || "http://localhost:3000";
  };

  const loadTrack = useCallback(async (url: string, title?: string) => {
    if (!url.trim()) return;
    // Close search results when a track is selected
    setSearchEnabled(false);
    setActiveSearchQuery("");
    setWebSearchResults(null);

    // On web: just embed the YouTube video directly (no backend needed)
    if (Platform.OS === "web") {
      const match = url.match(/[?&]v=([a-zA-Z0-9_-]{11})/);
      if (match) {
        setWebVideoId(match[1]);
        setWebVideoTitle(title || "");
      }
      return;
    }

    try {
      if (Platform.OS !== "web") Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
      setPendingUrl(url.trim());
      const result = await processMutation.mutateAsync({ url: url.trim() });

      vocalsPlayerRef.current?.remove();
      instrumentalPlayerRef.current?.remove();
      setPlayersReady(false);

      const apiBase = getApiBase();
      const vPlayer = createAudioPlayer({ uri: `${apiBase}${result.vocalsUrl}` });
      const iPlayer = createAudioPlayer({ uri: `${apiBase}${result.instrumentalUrl}` });

      vPlayer.volume = vocalsEnabled ? vocalVolume : 0;
      iPlayer.volume = 1.0;
      vPlayer.setPlaybackRate(speed, "high");
      iPlayer.setPlaybackRate(speed, "high");

      vocalsPlayerRef.current = vPlayer;
      instrumentalPlayerRef.current = iPlayer;
      setCurrentTrack(result);
      setPlayersReady(true);
      setPendingUrl("");

      await saveRecentTrack({
        videoId: result.videoId, title: result.title, artist: result.artist,
        thumbnail: result.thumbnail, duration: result.duration,
        youtubeUrl: url.trim(), processedAt: Date.now(),
      });

      if (Platform.OS !== "web") Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    } catch (error: unknown) {
      setPendingUrl("");
      const msg = error instanceof Error ? error.message : "Couldn't load that song 😢";
      Alert.alert("Uh oh!", msg);
    }
  }, [processMutation, vocalsEnabled, vocalVolume, speed, recentTracks]);

  useEffect(() => {
    if (vocalsPlayerRef.current) vocalsPlayerRef.current.volume = vocalsEnabled ? vocalVolume : 0;
  }, [vocalsEnabled, vocalVolume]);

  useEffect(() => {
    if (vocalsPlayerRef.current) vocalsPlayerRef.current.setPlaybackRate(speed, "high");
    if (instrumentalPlayerRef.current) instrumentalPlayerRef.current.setPlaybackRate(speed, "high");
  }, [speed]);

  const handleSeek = async (seconds: number) => {
    await vocalsPlayerRef.current?.seekTo(seconds);
    await instrumentalPlayerRef.current?.seekTo(seconds);
  };

  return (
    <ScreenContainer containerClassName="bg-background">
      <ScrollView
        contentContainerStyle={{ paddingBottom: 60 }}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        {/* ── Header ── */}
        <View style={styles.header}>
          <Text style={styles.starRow}>⭐ 🌟 ✨ 🌟 ⭐</Text>
          <Text style={styles.appTitle}>🎤 Rockstar University</Text>
          <Text style={styles.appSubtitle}>YOUR SINGING TRAINING STUDIO</Text>
          <Text style={styles.starRow}>🎸 🎵 🎶 🎵 🎸</Text>
        </View>

        {/* ── Search ── */}
        <View style={[styles.card, { borderColor: "#FF2D78" }]}>
          <Text style={styles.sectionLabel}>🔍 SEARCH FOR A SONG</Text>
          <View style={styles.searchRow}>
            <TextInput
              style={[styles.urlInput, styles.searchInput, {
                borderColor: isProcessing ? "#FFE600" : "#FF2D78",
              }]}
              placeholder="Type a song or artist name…"
              placeholderTextColor="#6B5B9E"
              value={searchQuery}
              onChangeText={setSearchQuery}
              autoCapitalize="none"
              autoCorrect={false}
              returnKeyType="search"
              onSubmitEditing={handleSearch}
              editable={!isProcessing}
            />
            <TouchableOpacity
              style={[styles.searchButton, { backgroundColor: isProcessing ? colors.border : "#FF2D78" }]}
              onPress={handleSearch}
              disabled={isProcessing || !searchQuery.trim()}
              activeOpacity={0.8}
            >
              {searchQuery2.isFetching ? (
                <ActivityIndicator color="#FFE600" size="small" />
              ) : (
                <Text style={styles.searchButtonText}>🔍</Text>
              )}
            </TouchableOpacity>
          </View>

          {/* Search results */}
          {(searchEnabled || webSearchResults !== null || webSearchLoading) && (
            <View style={styles.searchResults}>
              {searchLoading && (
                <View style={styles.searchLoading}>
                  <ActivityIndicator color="#FF2D78" />
                  <Text style={[styles.searchLoadingText, { color: colors.muted }]}>Searching YouTube…</Text>
                </View>
              )}
              {!searchLoading && searchResults !== null && searchResults.length === 0 && (
                <Text style={[styles.searchLoadingText, { color: colors.muted }]}>No results found. Try a different search.</Text>
              )}
              {searchResults?.map((item) => (
                <SearchResultItem
                  key={item.videoId}
                  item={item}
                  onPress={() => loadTrack(item.url, item.title)}
                  disabled={isProcessing}
                />
              ))}
            </View>
          )}

          {isProcessing && (
            <LoadingProgressBar
              percent={progress?.percent ?? 2}
              message={progress?.message ?? "Starting…"}
              colors={colors}
            />
          )}
        </View>

        {/* ── Web: YouTube embed player ── */}
        {Platform.OS === "web" && webVideoId && (
          <View style={[styles.card, { borderColor: "#00F5A0", gap: 10 }]}>
            <Text style={styles.sectionLabel}>🎸 NOW PLAYING</Text>
            {webVideoTitle ? <Text style={styles.trackTitle} numberOfLines={2}>{webVideoTitle}</Text> : null}
            {/* @ts-ignore – iframe is valid on web */}
            <iframe
              src={`https://www.youtube.com/embed/${webVideoId}?rel=0&modestbranding=1`}
              style={{ width: "100%", height: 400, border: "none", borderRadius: 12, display: "block" }}
              allow="fullscreen; encrypted-media; picture-in-picture"
              allowFullScreen
            />
          </View>
        )}

        {/* ── Now Playing (native only) ── */}
        {Platform.OS !== "web" && currentTrack && (
          <View style={[styles.card, { borderColor: "#00F5A0" }]}>
            <Text style={styles.sectionLabel}>🎸 NOW PLAYING</Text>
            <Text style={styles.trackTitle} numberOfLines={2}>{currentTrack.title}</Text>
            <Text style={styles.trackArtist} numberOfLines={1}>{currentTrack.artist}</Text>
          </View>
        )}

        {/* ── Player (native only) ── */}
        {Platform.OS !== "web" && (
          <View style={[styles.playerCard, { borderColor: "#9B59B6" }]}>
            <Text style={styles.sectionLabel}>
              {playersReady ? "🎧 PLAY YOUR SONG" : "🎧 PLAYER"}
            </Text>
            {playersReady && vocalsPlayerRef.current && instrumentalPlayerRef.current ? (
              <MusicPlayerControls
                vocalsPlayer={vocalsPlayerRef.current}
                instrumentalPlayer={instrumentalPlayerRef.current}
                vocalsEnabled={vocalsEnabled}
                vocalVolume={vocalVolume}
                speed={speed}
                duration={currentTrack?.duration ?? 0}
                onSeek={handleSeek}
                colors={colors}
              />
            ) : (
              <View style={styles.musicPlayerSection}>
                <View style={styles.seekBarContainer}>
                  <View style={[styles.seekTrackPlaceholder, { backgroundColor: colors.border }]} />
                  <View style={styles.timeRow}>
                    <Text style={[styles.timeText, { color: colors.muted }]}>0:00</Text>
                    <Text style={[styles.timeText, { color: colors.muted }]}>0:00</Text>
                  </View>
                </View>
                <View style={[styles.bigPlayButton, { backgroundColor: colors.border, shadowOpacity: 0 }]}>
                  <Text style={styles.bigPlayIcon}>▶</Text>
                </View>
              </View>
            )}
          </View>
        )}

        {/* ── Vocal Controls ── */}
        <View style={[styles.card, { borderColor: "#FF2D78" }]}>
          <Text style={styles.sectionLabel}>🎤 VOCAL CONTROLS</Text>
          <View style={styles.controlRow}>
            <View style={{ flex: 1 }}>
              <Text style={styles.controlLabel}>
                {vocalsEnabled ? "🎤 Vocals ON" : "🎧 Karaoke Mode!"}
              </Text>
              <Text style={styles.controlHint}>
                {vocalsEnabled ? "You can hear the singer" : "Sing it yourself! 🌟"}
              </Text>
            </View>
            <Switch
              value={vocalsEnabled}
              onValueChange={(v) => {
                if (Platform.OS !== "web") Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
                setVocalsEnabled(v);
              }}
              trackColor={{ false: colors.border, true: "#FF2D78" }}
              thumbColor="#FFE600"
              style={{ transform: [{ scaleX: 1.3 }, { scaleY: 1.3 }] }}
            />
          </View>

          <View style={styles.sliderSection}>
            <View style={styles.sliderLabelRow}>
              <Text style={styles.controlLabel}>🔊 Vocal Volume</Text>
              <Text style={[styles.sliderValue, { color: "#FF2D78" }]}>
                {Math.round(vocalVolume * 100)}%
              </Text>
            </View>
            <Slider
              style={styles.slider}
              minimumValue={0}
              maximumValue={1}
              value={vocalVolume}
              onValueChange={setVocalVolume}
              minimumTrackTintColor={vocalsEnabled ? "#FF2D78" : colors.border}
              maximumTrackTintColor={colors.border}
              thumbTintColor={vocalsEnabled ? "#FFE600" : colors.muted}
              disabled={!vocalsEnabled}
            />
            <View style={styles.sliderEndLabels}>
              <Text style={styles.sliderEndLabel}>Quiet 🤫</Text>
              <Text style={styles.sliderEndLabel}>Loud 📢</Text>
            </View>
          </View>
        </View>

        {/* ── Speed Control ── */}
        <View style={[styles.card, { borderColor: "#FFE600" }]}>
          <Text style={styles.sectionLabel}>⚡ SPEED CONTROL</Text>
          <View style={styles.sliderSection}>
            <View style={styles.sliderLabelRow}>
              <Text style={styles.controlLabel}>
                {speed < 0.75 ? "🐢 Super Slow!" : speed < 0.9 ? "🚶 Slow Mode" : "🚀 Full Speed!"}
              </Text>
              <Text style={[styles.sliderValue, { color: "#FFE600" }]}>
                {Math.round(speed * 100)}%
              </Text>
            </View>
            <Slider
              style={styles.slider}
              minimumValue={0.5}
              maximumValue={1.0}
              step={0.05}
              value={speed}
              onValueChange={setSpeed}
              minimumTrackTintColor="#FFE600"
              maximumTrackTintColor={colors.border}
              thumbTintColor="#FFE600"
            />
            <View style={styles.sliderEndLabels}>
              <Text style={styles.sliderEndLabel}>🐢 Slow</Text>
              <Text style={styles.sliderEndLabel}>🚀 Fast</Text>
            </View>
            <Text style={styles.pitchNote}>✅ Pitch stays the same when you slow down!</Text>
          </View>
        </View>

        {/* ── Recent Tracks ── */}
        {recentTracks.length > 0 && (
          <View style={[styles.card, { borderColor: "#9B59B6" }]}>
            <Text style={styles.sectionLabel}>🕐 RECENTLY PLAYED</Text>
            {recentTracks.map((track, idx) => (
              <TouchableOpacity
                key={track.videoId}
                style={[styles.recentItem, {
                  borderBottomColor: "#3D2D6E",
                  borderBottomWidth: idx < recentTracks.length - 1 ? StyleSheet.hairlineWidth : 0,
                }]}
                onPress={() => loadTrack(track.youtubeUrl)}
                disabled={isProcessing}
                activeOpacity={0.7}
              >
                {track.thumbnail ? (
                  <Image source={{ uri: track.thumbnail }} style={styles.recentThumb} />
                ) : (
                  <View style={[styles.recentThumb, { backgroundColor: "#3D2D6E", alignItems: "center", justifyContent: "center" }]}>
                    <Text style={{ fontSize: 22 }}>🎵</Text>
                  </View>
                )}
                <View style={styles.recentMeta}>
                  <Text style={styles.recentTitle} numberOfLines={1}>{track.title}</Text>
                  <Text style={styles.recentArtist} numberOfLines={1}>{track.artist}</Text>
                </View>
                <Text style={styles.recentDuration}>{formatTime(track.duration)}</Text>
              </TouchableOpacity>
            ))}
          </View>
        )}
      </ScrollView>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  header: {
    paddingHorizontal: 16,
    paddingTop: 24,
    paddingBottom: 16,
    alignItems: "center",
    gap: 8,
  },
  starRow: {
    fontSize: 22,
    letterSpacing: 4,
  },
  appTitle: {
    fontSize: 30,
    fontWeight: "900",
    color: "#FF2D78",
    letterSpacing: 0.5,
  },
  appSubtitle: {
    fontSize: 11,
    fontWeight: "800",
    color: "#FFE600",
    letterSpacing: 2,
  },
  card: {
    marginHorizontal: 12,
    marginBottom: 12,
    borderRadius: 20,
    padding: 16,
    gap: 12,
    backgroundColor: "#1A1040",
    borderWidth: 2,
  },
  sectionLabel: {
    fontSize: 13,
    fontWeight: "800",
    color: "#C4B5FD",
    letterSpacing: 1.2,
    textTransform: "uppercase",
  },
  urlInput: {
    height: 52,
    borderRadius: 14,
    paddingHorizontal: 16,
    fontSize: 15,
    borderWidth: 2,
    backgroundColor: "#0A0A1A",
    color: "#FFFFFF",
  },
  loadButton: {
    height: 68,
    borderRadius: 18,
    justifyContent: "center",
    alignItems: "center",
  },
  loadButtonText: {
    fontSize: 22,
    fontWeight: "900",
    color: "#FFFFFF",
    letterSpacing: 0.5,
  },
  progressContainer: {
    gap: 10,
  },
  stepsRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
  },
  stepItem: {
    alignItems: "center",
    gap: 4,
    flex: 1,
  },
  stepDot: {
    width: 28,
    height: 28,
    borderRadius: 14,
    borderWidth: 2,
    alignItems: "center",
    justifyContent: "center",
  },
  stepCheck: {
    fontSize: 14,
    color: "#fff",
    fontWeight: "800",
  },
  stepLabel: {
    fontSize: 9,
    textAlign: "center",
    lineHeight: 13,
  },
  progressTrack: {
    height: 8,
    borderRadius: 4,
    overflow: "hidden",
  },
  progressFill: {
    height: "100%",
    borderRadius: 4,
  },
  progressMessage: {
    fontSize: 13,
    textAlign: "center",
    fontWeight: "700",
  },
  trackTitle: {
    fontSize: 18,
    fontWeight: "800",
    color: "#FFFFFF",
    lineHeight: 24,
  },
  trackArtist: {
    fontSize: 14,
    fontWeight: "600",
    color: "#C4B5FD",
  },
  playerCard: {
    marginHorizontal: 12,
    marginBottom: 12,
    borderRadius: 20,
    padding: 20,
    alignItems: "center",
    gap: 16,
    backgroundColor: "#1A1040",
    borderWidth: 2,
  },
  musicPlayerSection: {
    width: "100%",
    alignItems: "center",
    gap: 24,
  },
  seekBarContainer: {
    width: "100%",
    gap: 2,
  },
  seekSlider: {
    width: "100%",
    height: 44,
  },
  seekTrackPlaceholder: {
    height: 6,
    borderRadius: 3,
    marginHorizontal: 10,
    marginVertical: 18,
  },
  timeRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    paddingHorizontal: 10,
  },
  timeText: {
    fontSize: 13,
    fontVariant: ["tabular-nums"],
  },
  playButtonWrapper: {
    width: 100,
    height: 100,
    alignItems: "center",
    justifyContent: "center",
  },
  playRing: {
    position: "absolute",
    width: 112,
    height: 112,
    borderRadius: 56,
    borderWidth: 3,
  },
  bigPlayButton: {
    width: 100,
    height: 100,
    borderRadius: 50,
    alignItems: "center",
    justifyContent: "center",
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.85,
    shadowRadius: 24,
    elevation: 16,
  },
  bigPlayIcon: {
    fontSize: 40,
    color: "#FFFFFF",
    marginLeft: 6,
  },
  controlRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 12,
  },
  controlLabel: {
    fontSize: 16,
    fontWeight: "700",
    color: "#FFFFFF",
  },
  controlHint: {
    fontSize: 13,
    marginTop: 2,
    color: "#C4B5FD",
  },
  sliderSection: {
    gap: 4,
  },
  sliderLabelRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 4,
  },
  sliderValue: {
    fontSize: 22,
    fontWeight: "900",
    fontVariant: ["tabular-nums"],
  },
  slider: {
    width: "100%",
    height: 50,
  },
  sliderEndLabels: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginTop: -6,
  },
  sliderEndLabel: {
    fontSize: 13,
    fontWeight: "600",
    color: "#C4B5FD",
  },
  pitchNote: {
    fontSize: 13,
    marginTop: 4,
    fontWeight: "700",
    color: "#00F5A0",
  },
  recentItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingVertical: 12,
  },
  recentThumb: {
    width: 50,
    height: 50,
    borderRadius: 10,
  },
  recentMeta: {
    flex: 1,
  },
  recentTitle: {
    fontSize: 15,
    fontWeight: "700",
    color: "#FFFFFF",
  },
  recentArtist: {
    fontSize: 13,
    marginTop: 2,
    color: "#C4B5FD",
  },
  recentDuration: {
    fontSize: 13,
    fontVariant: ["tabular-nums"],
    color: "#C4B5FD",
  },
  searchRow: {
    flexDirection: "row",
    gap: 8,
    alignItems: "center",
  },
  searchInput: {
    flex: 1,
  },
  searchButton: {
    width: 52,
    height: 52,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
  },
  searchButtonText: {
    fontSize: 22,
  },
  searchResults: {
    gap: 2,
  },
  searchLoading: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingVertical: 12,
  },
  searchLoadingText: {
    fontSize: 14,
    fontWeight: "600",
  },
  searchResultItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingVertical: 10,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: "#3D2D6E",
  },
  searchThumb: {
    width: 80,
    height: 45,
    borderRadius: 8,
  },
  searchResultMeta: {
    flex: 1,
  },
  searchResultTitle: {
    fontSize: 14,
    fontWeight: "700",
    color: "#FFFFFF",
    lineHeight: 18,
  },
  searchResultChannel: {
    fontSize: 12,
    marginTop: 2,
    color: "#C4B5FD",
  },
  searchResultDuration: {
    fontSize: 12,
    fontVariant: ["tabular-nums"],
    color: "#C4B5FD",
  },
});
