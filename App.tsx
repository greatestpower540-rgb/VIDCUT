import React, { useMemo, useState } from "react";
import {
  Alert,
  Image,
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
import {
  addMediaClip,
  clipDuration,
  createEmptyProject,
  projectDuration,
  setClipSpeed,
  splitClip,
  trimClip,
  type EditProject,
  type TimelineClip
} from "./src/engine";

const initialProject = createEmptyProject("My first VIDCUT project");

function clock(ms: number): string {
  const total = Math.max(0, Math.floor(ms / 1000));
  return `${String(Math.floor(total / 60)).padStart(2, "0")}:${String(total % 60).padStart(2, "0")}`;
}

export default function App() {
  const [project, setProject] = useState<EditProject>(initialProject);
  const [selectedClipId, setSelectedClipId] = useState<string | null>(null);
  const [previewUri, setPreviewUri] = useState<string | null>(null);
  const [previewName, setPreviewName] = useState("");
  const [playing, setPlaying] = useState(false);
  const [templateMode, setTemplateMode] = useState(false);
  const [templateImages, setTemplateImages] = useState<string[]>([]);
  const [templateIndex, setTemplateIndex] = useState(0);

  const videoTrack = project.tracks.find(track => track.kind === "video");
  const clips = videoTrack?.clips ?? [];
  const selectedClip = clips.find(clip => clip.id === selectedClipId) ?? clips[0] ?? null;
  const duration = useMemo(() => projectDuration(project), [project]);

  function applyResult(result: { ok: true; project: EditProject } | { ok: false; error: string }) {
    if (!result.ok) {
      Alert.alert("Cannot apply edit", result.error);
      return;
    }
    setProject(result.project);
  }


  async function chooseTemplatePhotos() {
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) { Alert.alert("Photo access needed", "Allow VIDCUT to access your photos."); return; }
    const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ImagePicker.MediaTypeOptions.Images, allowsMultipleSelection: true, orderedSelection: true, selectionLimit: 2, quality: 1 });
    if (result.canceled || !result.assets?.length) return;
    setTemplateImages(result.assets.slice(0, 2).map(asset => asset.uri));
    setTemplateIndex(0);
  }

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

    if (result.canceled || !result.assets?.[0]) return;
    const asset = result.assets[0];
    const mediaDuration = asset.duration ?? 0;
    if (mediaDuration <= 0) {
      Alert.alert("Video duration unavailable", "VIDCUT could not read this video's duration. Please choose another video.");
      return;
    }

    const name = asset.fileName || "Video clip";
    const next = addMediaClip(project, {
      id: `clip-${Date.now()}`,
      uri: asset.uri,
      name,
      durationMs: mediaDuration,
      kind: "video"
    });
    if (!next.ok) {
      Alert.alert("Import failed", next.error);
      return;
    }
    setProject(next.project);
    setPreviewUri(asset.uri);
    setPreviewName(name);
    setSelectedClipId(next.project.tracks.find(t => t.kind === "video")?.clips.slice(-1)[0]?.id ?? null);
    setPlaying(false);
  }

  function trimStart() {
    if (!selectedClip) return;
    const nextIn = selectedClip.sourceInMs + 500;
    if (selectedClip.sourceOutMs - nextIn < 500) {
      Alert.alert("Trim limit", "A clip must keep at least half a second.");
      return;
    }
    applyResult(trimClip(project, selectedClip.id, nextIn, selectedClip.sourceOutMs));
  }

  function trimEnd() {
    if (!selectedClip) return;
    const nextOut = selectedClip.sourceOutMs - 500;
    if (nextOut - selectedClip.sourceInMs < 500) {
      Alert.alert("Trim limit", "A clip must keep at least half a second.");
      return;
    }
    applyResult(trimClip(project, selectedClip.id, selectedClip.sourceInMs, nextOut));
  }

  function splitSelected() {
    if (!selectedClip) return;
    const midpoint = selectedClip.timelineStartMs + clipDuration(selectedClip) / 2;
    const result = splitClip(project, selectedClip.id, midpoint);
    if (result.ok) {
      setProject(result.project);
      Alert.alert("Clip split", "The timeline now contains two editable segments. The source video remains unchanged.");
    } else {
      Alert.alert("Split failed", result.error);
    }
  }

  function changeSpeed() {
    if (!selectedClip) return;
    const speeds = [1, 1.25, 1.5, 2, 0.5, 0.75];
    const currentIndex = speeds.findIndex(speed => speed === selectedClip.playbackRate);
    const nextSpeed = speeds[(currentIndex + 1) % speeds.length];
    applyResult(setClipSpeed(project, selectedClip.id, nextSpeed));
  }

  function resetProject() {
    Alert.alert("Start a new project?", "This clears the current timeline from this session.", [
      { text: "Cancel", style: "cancel" },
      { text: "New project", style: "destructive", onPress: () => {
        setProject(createEmptyProject("New VIDCUT project"));
        setSelectedClipId(null);
        setPreviewUri(null);
        setPreviewName("");
        setPlaying(false);
      }}
    ]);
  }

  function selectClip(clip: TimelineClip) {
    setSelectedClipId(clip.id);
    setPreviewUri(clip.sourceUri);
    setPreviewName(clip.sourceName);
    setPlaying(false);
  }

  return (
    <SafeAreaView style={styles.safe}>
      <StatusBar barStyle="light-content" backgroundColor="#050505" />
      <View style={styles.header}>
        <View style={styles.brandRow}>
          <View style={styles.brandMark}><Text style={styles.brandV}>V</Text></View>
          <Text style={styles.brand}>VIDCUT</Text>
        </View>
        <TouchableOpacity style={styles.exportButton} onPress={() => Alert.alert("Export not ready", "The timeline edits are now connected to the editor. A native video renderer is still required before VIDCUT can export an edited movie.")}>
          <Text style={styles.exportText}>Export</Text>
        </TouchableOpacity>
      </View>

      {templateMode ? (
        <ScrollView contentContainerStyle={styles.home}>
          <TouchableOpacity onPress={() => setTemplateMode(false)} style={styles.templateBack}><Text style={styles.changeText}>‹  Back to VIDCUT</Text></TouchableOpacity>
          <Text style={styles.eyebrow}>VIDCUT PHOTO STUDIO</Text>
          <Text style={styles.headline}>Photo{"\n"}Templates.</Text>
          <Text style={styles.subhead}>Create a clean two-photo story with your own pictures.</Text>
          <View style={styles.templatePreview}>
            {templateImages.length ? <Image source={{ uri: templateImages[templateIndex] }} style={styles.templatePhoto} resizeMode="cover" /> : <View style={styles.templatePlaceholder}><Text style={styles.templatePlaceholderIcon}>▧</Text><Text style={styles.emptyTitle}>Your photos will appear here</Text></View>}
            <View style={styles.templateOverlay}><Text style={styles.templateCounter}>{templateImages.length ? "PHOTO " + (templateIndex + 1) + " / " + templateImages.length : "TWO-PHOTO TEMPLATE"}</Text><Text style={styles.templateCaption}>YOUR MOMENT. YOUR STORY.</Text></View>
          </View>
          {templateImages.length > 1 ? <View style={styles.templateSwitch}><TouchableOpacity style={styles.secondaryButton} onPress={() => setTemplateIndex((templateIndex + templateImages.length - 1) % templateImages.length)}><Text style={styles.backText}>‹ Previous</Text></TouchableOpacity><TouchableOpacity style={styles.secondaryButton} onPress={() => setTemplateIndex((templateIndex + 1) % templateImages.length)}><Text style={styles.backText}>Next ›</Text></TouchableOpacity></View> : null}
          <TouchableOpacity style={styles.importCard} onPress={chooseTemplatePhotos} activeOpacity={0.85}>
            <View style={styles.plusCircle}><Text style={styles.plus}>＋</Text></View>
            <Text style={styles.importTitle}>{templateImages.length ? "Change photos" : "Choose 2 photos"}</Text>
            <Text style={styles.importHint}>Select your pictures from your phone gallery</Text>
          </TouchableOpacity>
          <View style={styles.templateInfo}><Text style={styles.sectionTitle}>Two-photo story</Text><Text style={styles.muted}>Portrait layout • black & silver styling • preview controls</Text><Text style={styles.timelineNote}>This build includes the photo-template preview. Video rendering, music mixing and MP4 export are not yet connected.</Text></View>
        </ScrollView>
      ) : !clips.length ? (
        <ScrollView contentContainerStyle={styles.home}>
          <Text style={styles.eyebrow}>CREATE WITHOUT LIMITS</Text>
          <Text style={styles.headline}>Your story.{"\n"}Your cut.</Text>
          <Text style={styles.subhead}>A creative video studio, built for your phone.</Text>
          <TouchableOpacity style={styles.importCard} onPress={importVideo} activeOpacity={0.85}>
            <View style={styles.plusCircle}><Text style={styles.plus}>＋</Text></View>
            <Text style={styles.importTitle}>New project</Text>
            <Text style={styles.importHint}>Choose a video from your device</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.templateEntry} onPress={() => setTemplateMode(true)}>
            <View style={styles.templateEntryIcon}><Text style={styles.templateEntryGlyph}>▧</Text></View>
            <View style={{ flex: 1 }}><Text style={styles.importTitle}>Photo templates</Text><Text style={styles.importHint}>Make a two-photo story</Text></View>
            <Text style={styles.changeText}>OPEN  ›</Text>
          </TouchableOpacity>
          <View style={styles.sectionRow}>
            <Text style={styles.sectionTitle}>Recent projects</Text>
            <Text style={styles.muted}>ON THIS DEVICE</Text>
          </View>
          <View style={styles.emptyRecent}>
            <Text style={styles.emptyIcon}>▧</Text>
            <Text style={styles.emptyTitle}>Nothing here yet</Text>
            <Text style={styles.muted}>Import a video to begin editing.</Text>
          </View>
          <View style={styles.footer}><Text style={styles.footerText}>VIDCUT STUDIO • VERSION 0.2</Text></View>
        </ScrollView>
      ) : (
        <ScrollView style={styles.editorScroll} contentContainerStyle={styles.editor}>
          <View style={styles.preview}>
            {previewUri ? (
              <Video
                source={{ uri: previewUri }}
                style={styles.video}
                useNativeControls
                resizeMode={ResizeMode.CONTAIN}
                shouldPlay={playing}
                onPlaybackStatusUpdate={status => {
                  if (status.isLoaded && status.didJustFinish) setPlaying(false);
                }}
              />
            ) : <Text style={styles.previewEmpty}>Select a clip to preview</Text>}
          </View>
          <View style={styles.clipHeader}>
            <View style={{ flex: 1 }}>
              <Text style={styles.sectionTitle}>Editing project</Text>
              <Text style={styles.muted} numberOfLines={1}>{previewName || project.name}</Text>
            </View>
            <TouchableOpacity onPress={importVideo}><Text style={styles.changeText}>＋ Add video</Text></TouchableOpacity>
          </View>

          <View style={styles.timelinePanel}>
            <View style={styles.timelineTop}>
              <Text style={styles.sectionTitle}>Timeline</Text>
              <Text style={styles.muted}>{clips.length} CLIP{clips.length === 1 ? "" : "S"} • {clock(duration)}</Text>
            </View>
            <View style={styles.ruler}>
              <Text style={styles.rulerText}>00:00</Text>
              <Text style={styles.rulerText}>{clock(duration / 3)}</Text>
              <Text style={styles.rulerText}>{clock(duration * 2 / 3)}</Text>
              <Text style={styles.rulerText}>{clock(duration)}</Text>
            </View>
            <View style={styles.trackList}>
              {clips.map((clip, index) => (
                <TouchableOpacity
                  key={clip.id}
                  style={[styles.track, selectedClip?.id === clip.id && styles.trackSelected]}
                  onPress={() => selectClip(clip)}
                >
                  <View style={styles.trackThumb}><Text style={styles.trackGlyph}>▶</Text></View>
                  <View style={styles.trackInfo}>
                    <Text style={styles.trackName} numberOfLines={1}>{clip.sourceName}</Text>
                    <Text style={styles.trackSub}>{clock(clipDuration(clip))} • {clip.playbackRate}× • SEGMENT {index + 1}</Text>
                  </View>
                </TouchableOpacity>
              ))}
            </View>
            <Text style={styles.timelineNote}>Tap a segment to select it. Edits are stored non-destructively.</Text>
          </View>

          <Text style={styles.toolsTitle}>CLIP EDITING</Text>
          {selectedClip ? (
            <View style={styles.selectedPanel}>
              <Text style={styles.selectedName} numberOfLines={1}>{selectedClip.sourceName}</Text>
              <Text style={styles.selectedMeta}>IN {clock(selectedClip.sourceInMs)}  •  OUT {clock(selectedClip.sourceOutMs)}  •  {clock(clipDuration(selectedClip))} LENGTH</Text>
              <View style={styles.actionRow}>
                <TouchableOpacity style={styles.actionButton} onPress={trimStart}><Text style={styles.actionGlyph}>◁</Text><Text style={styles.actionLabel}>Trim start</Text></TouchableOpacity>
                <TouchableOpacity style={styles.actionButton} onPress={trimEnd}><Text style={styles.actionGlyph}>▷</Text><Text style={styles.actionLabel}>Trim end</Text></TouchableOpacity>
                <TouchableOpacity style={styles.actionButton} onPress={splitSelected}><Text style={styles.actionGlyph}>✂</Text><Text style={styles.actionLabel}>Split</Text></TouchableOpacity>
                <TouchableOpacity style={styles.actionButton} onPress={changeSpeed}><Text style={styles.actionGlyph}>↗</Text><Text style={styles.actionLabel}>Speed</Text></TouchableOpacity>
              </View>
            </View>
          ) : null}

          <View style={styles.bottomActions}>
            <TouchableOpacity style={styles.secondaryButton} onPress={resetProject}><Text style={styles.backText}>New project</Text></TouchableOpacity>
            <TouchableOpacity style={styles.secondaryButton} onPress={importVideo}><Text style={styles.backText}>＋ Add media</Text></TouchableOpacity>
          </View>
          <Text style={styles.disclaimer}>Timeline editing is active. Preview still plays the original source; rendered trim, split and speed effects will arrive with the native export pipeline.</Text>
        </ScrollView>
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
  home: { padding: 22, paddingTop: 28, flexGrow: 1 },
  templateBack: { marginBottom: 28 },
  templateEntry: { marginTop: 14, minHeight: 78, borderRadius: 16, backgroundColor: "#111214", borderWidth: 1, borderColor: "#34383f", padding: 13, flexDirection: "row", alignItems: "center", gap: 12 },
  templateEntryIcon: { width: 48, height: 48, borderRadius: 12, backgroundColor: "#e7e9ec", alignItems: "center", justifyContent: "center" },
  templateEntryGlyph: { color: "#090a0b", fontSize: 27 },
  templatePreview: { height: 430, width: "100%", borderRadius: 20, overflow: "hidden", backgroundColor: "#141619", position: "relative", justifyContent: "center", alignItems: "center", borderWidth: 1, borderColor: "#41464e" },
  templatePhoto: { width: "100%", height: "100%" },
  templatePlaceholder: { alignItems: "center", justifyContent: "center" },
  templatePlaceholderIcon: { color: "#777d86", fontSize: 48, marginBottom: 10 },
  templateOverlay: { position: "absolute", left: 0, right: 0, bottom: 0, padding: 18, backgroundColor: "rgba(0,0,0,0.55)" },
  templateCounter: { color: "#d7dbe1", fontSize: 10, letterSpacing: 2, fontWeight: "800" },
  templateCaption: { color: "#fff", fontSize: 17, fontWeight: "900", letterSpacing: 2, marginTop: 7 },
  templateSwitch: { flexDirection: "row", gap: 10, marginTop: 12 },
  templateInfo: { marginTop: 20, padding: 16, borderRadius: 14, backgroundColor: "#111214", gap: 8 },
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
  muted: { color: "#777d86", fontSize: 9, letterSpacing: 1.1 },
  emptyRecent: { marginTop: 14, minHeight: 125, borderRadius: 16, backgroundColor: "#0d0e10", alignItems: "center", justifyContent: "center" },
  emptyIcon: { color: "#737983", fontSize: 26, marginBottom: 6 },
  emptyTitle: { color: "#c9cbd0", fontSize: 13, fontWeight: "700", marginBottom: 5 },
  footer: { marginTop: 28, alignItems: "center" },
  footerText: { color: "#4f545c", fontSize: 9, letterSpacing: 2 },
  editorScroll: { flex: 1 },
  editor: { padding: 14, paddingBottom: 32 },
  preview: { height: 235, backgroundColor: "#111214", borderRadius: 16, overflow: "hidden", justifyContent: "center", alignItems: "center" },
  video: { width: "100%", height: "100%" },
  previewEmpty: { color: "#858b94", fontSize: 12 },
  clipHeader: { flexDirection: "row", alignItems: "center", paddingVertical: 17 },
  changeText: { color: "#e6e8eb", fontSize: 12, fontWeight: "800" },
  timelinePanel: { backgroundColor: "#111214", borderRadius: 14, padding: 13, borderWidth: 1, borderColor: "#25272b" },
  timelineTop: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  ruler: { flexDirection: "row", justifyContent: "space-between", marginTop: 17, marginBottom: 7 },
  rulerText: { color: "#6f747d", fontSize: 9 },
  trackList: { gap: 7 },
  track: { height: 58, backgroundColor: "#202328", borderRadius: 8, flexDirection: "row", overflow: "hidden", borderWidth: 1, borderColor: "#333840" },
  trackSelected: { borderColor: "#f0f1f3", backgroundColor: "#292d33" },
  trackThumb: { width: 44, backgroundColor: "#d9dce1", alignItems: "center", justifyContent: "center" },
  trackGlyph: { color: "#15171a", fontSize: 17 },
  trackInfo: { paddingHorizontal: 10, justifyContent: "center", flex: 1 },
  trackName: { color: "#f0f1f2", fontSize: 11, fontWeight: "700" },
  trackSub: { color: "#9399a2", fontSize: 8, letterSpacing: 1.1, marginTop: 4 },
  timelineNote: { color: "#777d86", fontSize: 10, marginTop: 9 },
  toolsTitle: { color: "#777d86", fontSize: 10, letterSpacing: 2, fontWeight: "800", marginTop: 18, marginBottom: 9 },
  selectedPanel: { padding: 13, borderRadius: 14, backgroundColor: "#111214", borderWidth: 1, borderColor: "#292c31" },
  selectedName: { color: "#f0f1f2", fontSize: 13, fontWeight: "800" },
  selectedMeta: { color: "#858b94", fontSize: 9, marginTop: 6, letterSpacing: .7 },
  actionRow: { flexDirection: "row", justifyContent: "space-between", marginTop: 14, gap: 7 },
  actionButton: { flex: 1, minHeight: 68, borderRadius: 10, backgroundColor: "#202328", alignItems: "center", justifyContent: "center", paddingHorizontal: 3 },
  actionGlyph: { color: "#f1f2f3", fontSize: 20, fontWeight: "700" },
  actionLabel: { color: "#b8bdc5", fontSize: 9, marginTop: 5 },
  bottomActions: { flexDirection: "row", gap: 10, marginTop: 14 },
  secondaryButton: { flex: 1, backgroundColor: "#17191c", borderRadius: 12, padding: 14, alignItems: "center", borderWidth: 1, borderColor: "#30343a" },
  backText: { color: "#c7cbd1", fontSize: 11, fontWeight: "700" },
  disclaimer: { color: "#656b74", fontSize: 9, lineHeight: 14, marginTop: 14 }
});
