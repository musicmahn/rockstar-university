import React, { useState } from "react";
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Alert,
  ScrollView,
  Platform,
} from "react-native";
import * as Haptics from "expo-haptics";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { ScreenContainer } from "@/components/screen-container";
import { useColors } from "@/hooks/use-colors";

const RECENT_TRACKS_KEY = "rss_recent_tracks";

export default function SettingsScreen() {
  const colors = useColors();
  const [cleared, setCleared] = useState(false);

  const handleClearHistory = async () => {
    Alert.alert(
      "Clear History",
      "Are you sure you want to clear all recent tracks?",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Clear",
          style: "destructive",
          onPress: async () => {
            try {
              await AsyncStorage.removeItem(RECENT_TRACKS_KEY);
              setCleared(true);
              if (Platform.OS !== "web") {
                Haptics.notificationAsync(
                  Haptics.NotificationFeedbackType.Success,
                );
              }
              setTimeout(() => setCleared(false), 2000);
            } catch {}
          },
        },
      ],
    );
  };

  return (
    <ScreenContainer containerClassName="bg-background">
      <ScrollView contentContainerStyle={{ paddingBottom: 32 }}>
        {/* Header */}
        <View style={styles.header}>
          <Text style={[styles.title, { color: colors.foreground }]}>
            Settings
          </Text>
        </View>

        {/* About Section */}
        <View
          style={[
            styles.card,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}
        >
          <Text style={[styles.sectionLabel, { color: colors.muted }]}>
            ABOUT
          </Text>
          <View style={styles.infoRow}>
            <Text style={[styles.infoLabel, { color: colors.foreground }]}>
              App
            </Text>
            <Text style={[styles.infoValue, { color: colors.muted }]}>
              Rockstar University
            </Text>
          </View>
          <View style={styles.infoRow}>
            <Text style={[styles.infoLabel, { color: colors.foreground }]}>
              Version
            </Text>
            <Text style={[styles.infoValue, { color: colors.muted }]}>
              1.0.0
            </Text>
          </View>
          <View style={[styles.infoRow, { borderBottomWidth: 0 }]}>
            <Text style={[styles.infoLabel, { color: colors.foreground }]}>
              Purpose
            </Text>
            <Text
              style={[styles.infoValue, { color: colors.muted, flex: 1, textAlign: "right" }]}
              numberOfLines={2}
            >
              Vocal training with YouTube tracks
            </Text>
          </View>
        </View>

        {/* How It Works */}
        <View
          style={[
            styles.card,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}
        >
          <Text style={[styles.sectionLabel, { color: colors.muted }]}>
            HOW IT WORKS
          </Text>
          <Text style={[styles.howItWorksText, { color: colors.foreground }]}>
            1. Paste a YouTube URL and tap Load.
          </Text>
          <Text style={[styles.howItWorksText, { color: colors.foreground }]}>
            2. The app downloads the audio and uses AI to separate the vocals
            from the music.
          </Text>
          <Text style={[styles.howItWorksText, { color: colors.foreground }]}>
            3. Use the Vocals toggle to switch between karaoke mode (no vocals)
            and full mix.
          </Text>
          <Text style={[styles.howItWorksText, { color: colors.foreground }]}>
            4. Use the Vocal Level slider to blend how much of the original
            vocals you hear.
          </Text>
          <Text style={[styles.howItWorksText, { color: colors.foreground }]}>
            5. Use the Speed slider to slow down the song without changing the
            pitch — perfect for learning difficult passages.
          </Text>
          <Text style={[styles.noteText, { color: colors.muted }]}>
            Note: Processing a new track takes 1–3 minutes. Once processed, it
            loads instantly from cache.
          </Text>
        </View>

        {/* Data Section */}
        <View
          style={[
            styles.card,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}
        >
          <Text style={[styles.sectionLabel, { color: colors.muted }]}>
            DATA
          </Text>
          <TouchableOpacity
            style={[
              styles.dangerButton,
              { borderColor: colors.error },
            ]}
            onPress={handleClearHistory}
            activeOpacity={0.7}
          >
            <Text style={[styles.dangerButtonText, { color: colors.error }]}>
              {cleared ? "✓ History Cleared" : "Clear Recent Tracks"}
            </Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  header: {
    paddingHorizontal: 20,
    paddingTop: 20,
    paddingBottom: 12,
  },
  title: {
    fontSize: 28,
    fontWeight: "800",
  },
  card: {
    marginHorizontal: 16,
    marginBottom: 14,
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
  },
  sectionLabel: {
    fontSize: 11,
    fontWeight: "700",
    letterSpacing: 1.5,
    marginBottom: 12,
    textTransform: "uppercase",
  },
  infoRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: "rgba(255,255,255,0.08)",
  },
  infoLabel: {
    fontSize: 15,
    fontWeight: "500",
  },
  infoValue: {
    fontSize: 15,
  },
  howItWorksText: {
    fontSize: 14,
    lineHeight: 22,
    marginBottom: 8,
  },
  noteText: {
    fontSize: 12,
    lineHeight: 18,
    marginTop: 8,
    fontStyle: "italic",
  },
  dangerButton: {
    borderWidth: 1,
    borderRadius: 10,
    paddingVertical: 12,
    alignItems: "center",
  },
  dangerButtonText: {
    fontSize: 15,
    fontWeight: "600",
  },
});
