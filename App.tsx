import React, { useState } from "react";
import {
  Alert,
  SafeAreaView,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TouchableOpacity,
  View
} from "react-native";
import { Video, ResizeMode } from "expo-av";
import * as ImagePicker from "expo-image-picker";

type Clip = {
  uri: string;
  name: string;
  duration?: number;
};

const tools = ["Trim", "Split", "Speed", "Audio", "Text", "Filters", "Crop", "Adjust"];

export default function App() {
  const [clip, setClip] = useState<Clip | null>(null);
  const [playing, setPlaying] = useState(false);

  async function importVideo() {
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      Alert.alert("Permission needed", "Allow VIDCUT to access your videos before importing.");
      return;
    }

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Videos,
      allowsEditing: false,
      quality: 1
    });

    if (!result.canceled && result.assets?.[0]) {
      const asset = result.assets[0];
      setClip({
        uri: asset.uri,
        name: asset.fileName || "My video",
        duration: asset.duration || undefined
      });
      setPlaying(false);
    }
  }

  function comingSoon(tool: string) {
    Alert.alert(tool, "This editing tool is part of the VIDCUT roadmap and is not active yet.");
  }

  return (
    <SafeAreaView style={styles.safe}>
      <StatusBar barStyle="light-content" backgroundColor="#050505" />
      <View style={styles.header}>
        <View style={styles.brandRow}>
          <View style={styles.brandMark}><Text style={styles.brandV}>V</Text></View>
          <Text style={styles.brand}>VIDCUT</Text>
        </View>
        <TouchableOpacity style={styles.exportButton} onPress={() => Alert.alert("Export", "Export rendering is not implemented yet.")}>
          <Text style={styles.exportText}>Export</Text>
        </TouchableOpacity>
      </View>

      {!clip ? (
        <ScrollView contentContainerStyle={styles.home}>
          <Text style={styles.eyebrow}>CREATE WITHOUT LIMITS</Text>
          <Text style={styles.headline}>Your story.{ "\n" }Your cut.</Text>
          <Text style={styles.subhead}>A creative video studio, built for your phone.</Text>
          <TouchableOpacity style={styles.importCard} onPress={importVideo} activeOpacity={0.85}>
            <View style={styles.plusCircle}><Text style={styles.plus}>＋</Text></View>
            <Text style={styles.importTitle}>New project</Text>
            <Text style={styles.importHint}>Choose a video from your device</Text>
          </TouchableOpacity>
          <View style={styles.sectionRow}>
            <Text style={styles.sectionTitle}>Recent projects</Text>
            <Text style={styles.muted}>ON THIS DEVICE</Text>
          </View>
          <View style={styles.emptyRecent}>
            <Text style={styles.emptyIcon}>▧</Text>
            <Text style={styles.emptyTitle}>Nothing here yet</Text>
            <Text style={styles.muted}>Your projects will appear here.</Text>
          </View>
          <View style={styles.footer}><Text style={styles.footerText}>VIDCUT STUDIO  •  VERSION 0.1</Text></View>
        </ScrollView>
      ) : (
        <View style={styles.editor}>
          <View style={styles.preview}>
            <Video
              source={{ uri: clip.uri }}
              style={styles.video}
              useNativeControls
              resizeMode={ResizeMode.CONTAIN}
              shouldPlay={playing}
              onPlaybackStatusUpdate={(status) => {
                if (status.isLoaded && status.didJustFinish) setPlaying(false);
              }}
            />
          </View>
          <View style={styles.clipHeader}>
            <View style={{ flex: 1 }}>
              <Text style={styles.sectionTitle}>Editing project</Text>
              <Text style={styles.muted} numberOfLines={1}>{clip.name}</Text>
            </View>
            <TouchableOpacity onPress={importVideo}><Text style={styles.changeText}>Replace</Text></TouchableOpacity>
          </View>
          <View style={styles.timelinePanel}>
            <View style={styles.timelineTop}>
              <Text style={styles.sectionTitle}>Timeline</Text>
              <Text style={styles.muted}>01 TRACK</Text>
            </View>
            <View style={styles.ruler}>
              <Text style={styles.rulerText}>00:00</Text><Text style={styles.rulerText}>00:05</Text><Text style={styles.rulerText}>00:10</Text><Text style={styles.rulerText}>00:15</Text>
            </View>
            <View style={styles.track}>
              <View style={styles.trackThumb}><Text style={styles.trackGlyph}>▶</Text></View>
              <View style={styles.trackInfo}>
                <Text style={styles.trackName} numberOfLines={1}>{clip.name}</Text>
                <Text style={styles.trackSub}>VIDEO CLIP</Text>
              </View>
            </View>
            <Text style={styles.timelineNote}>Imported media is ready for the editing engine.</Text>
          </View>
          <Text style={styles.toolsTitle}>TOOLS</Text>
          <View style={styles.toolsGrid}>
            {tools.map((tool) => (
              <TouchableOpacity key={tool} style={styles.tool} onPress={() => comingSoon(tool)}>
                <View style={styles.toolIcon}><Text style={styles.toolGlyph}>{tool === "Audio" ? "♫" : tool === "Text" ? "T" : tool === "Crop" ? "⌗" : tool === "Speed" ? "↗" : tool === "Filters" ? "◐" : tool === "Adjust" ? "☷" : "✂"}</Text></View>
                <Text style={styles.toolLabel}>{tool}</Text>
              </TouchableOpacity>
            ))}
          </View>
          <TouchableOpacity style={styles.backButton} onPress={() => setClip(null)}><Text style={styles.backText}>← All projects</Text></TouchableOpacity>
        </View>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: "#050505" },
  header: { height: 64, paddingHorizontal: 20, flexDirection: "row", alignItems: "center", justifyContent: "space-between", borderBottomWidth: 1, borderBottomColor: "#1d1d1f" },
  brandRow: { flexDirection: "row", alignItems: "center", gap: 9 },
  brandMark: { width: 30, height: 30, borderRadius: 9, borderWidth: 1, borderColor: "#bfc4cc", alignItems: "center", justifyContent: "center" },
  brandV: { color: "#f4f5f7", fontSize: 20, fontWeight: "900" },
  brand: { color: "#f5f5f5", fontSize: 18, fontWeight: "900", letterSpacing: 3 },
  exportButton: { paddingHorizontal: 18, paddingVertical: 9, borderRadius: 20, backgroundColor: "#e8e9eb" },
  exportText: { color: "#080808", fontSize: 12, fontWeight: "800" },
  home: { padding: 22, paddingTop: 42, flexGrow: 1 },
  eyebrow: { color: "#9ca3ad", fontSize: 10, fontWeight: "800", letterSpacing: 3 },
  headline: { color: "#f7f7f8", fontSize: 46, lineHeight: 51, fontWeight: "900", marginTop: 14, letterSpacing: -1.5 },
  subhead: { color: "#92959b", fontSize: 14, marginTop: 12, marginBottom: 34 },
  importCard: { minHeight: 190, borderRadius: 22, borderWidth: 1, borderColor: "#555b64", borderStyle: "dashed", backgroundColor: "#101113", alignItems: "center", justifyContent: "center" },
  plusCircle: { width: 52, height: 52, borderRadius: 26, backgroundColor: "#e9eaec", alignItems: "center", justifyContent: "center", marginBottom: 13 },
  plus: { color: "#080808", fontSize: 31, lineHeight: 34, fontWeight: "300" },
  importTitle: { color: "#f5f5f5", fontSize: 17, fontWeight: "800" },
  importHint: { color: "#8d929a", fontSize: 12, marginTop: 6 },
  sectionRow: { marginTop: 34, flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  sectionTitle: { color: "#f1f2f3", fontSize: 15, fontWeight: "800" },
  muted: { color: "#777d86", fontSize: 9, letterSpacing: 1.3 },
  emptyRecent: { marginTop: 14, minHeight: 125, borderRadius: 16, backgroundColor: "#0d0e10", alignItems: "center", justifyContent: "center" },
  emptyIcon: { color: "#737983", fontSize: 26, marginBottom: 6 },
  emptyTitle: { color: "#c9cbd0", fontSize: 13, fontWeight: "700", marginBottom: 5 },
  footer: { marginTop: 28, alignItems: "center" },
  footerText: { color: "#4f545c", fontSize: 9, letterSpacing: 2 },
  editor: { flex: 1, padding: 14 },
  preview: { height: 245, backgroundColor: "#111214", borderRadius: 16, overflow: "hidden", justifyContent: "center" },
  video: { width: "100%", height: "100%" },
  clipHeader: { flexDirection: "row", alignItems: "center", paddingVertical: 17 },
  changeText: { color: "#e6e8eb", fontSize: 12, fontWeight: "800" },
  timelinePanel: { backgroundColor: "#111214", borderRadius: 14, padding: 13, borderWidth: 1, borderColor: "#25272b" },
  timelineTop: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  ruler: { flexDirection: "row", justifyContent: "space-between", marginTop: 17, marginBottom: 7 },
  rulerText: { color: "#6f747d", fontSize: 9 },
  track: { height: 54, backgroundColor: "#202328", borderRadius: 8, flexDirection: "row", overflow: "hidden", borderWidth: 1, borderColor: "#6d737d" },
  trackThumb: { width: 44, backgroundColor: "#d9dce1", alignItems: "center", justifyContent: "center" },
  trackGlyph: { color: "#15171a", fontSize: 17 },
  trackInfo: { paddingHorizontal: 10, justifyContent: "center", flex: 1 },
  trackName: { color: "#f0f1f2", fontSize: 11, fontWeight: "700" },
  trackSub: { color: "#9399a2", fontSize: 8, letterSpacing: 1.5, marginTop: 4 },
  timelineNote: { color: "#777d86", fontSize: 10, marginTop: 9 },
  toolsTitle: { color: "#777d86", fontSize: 10, letterSpacing: 2, fontWeight: "800", marginTop: 20, marginBottom: 10 },
  toolsGrid: { flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between" },
  tool: { width: "23%", alignItems: "center", paddingVertical: 9 },
  toolIcon: { width: 48, height: 44, borderRadius: 12, backgroundColor: "#17191c", borderWidth: 1, borderColor: "#30343a", alignItems: "center", justifyContent: "center" },
  toolGlyph: { color: "#e4e6e9", fontSize: 20, fontWeight: "700" },
  toolLabel: { color: "#aeb3bb", fontSize: 10, marginTop: 6 },
  backButton: { marginTop: "auto", paddingVertical: 14 },
  backText: { color: "#aeb3bb", fontSize: 12, fontWeight: "700" }
});