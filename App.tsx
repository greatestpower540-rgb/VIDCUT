import React, { useMemo, useState } from "react";
import {
  Alert,
  Image,
  SafeAreaView,
  ScrollView,
  StatusBar,
  StyleSheet,
  TextInput,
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
  const [templateMode, setTemplateMode] = useState(true);
  const [templateCategory, setTemplateCategory] = useState("For You");
  const [templateSearch, setTemplateSearch] = useState("");
  const [selectedTemplateName, setSelectedTemplateName] = useState("");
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
      <StatusBar barStyle={templateMode ? "dark-content" : "light-content"} backgroundColor={templateMode ? "#ffffff" : "#050505"} />
      {!templateMode && <View style={styles.header}>
        <View style={styles.brandRow}>
          <View style={styles.brandMark}><Text style={styles.brandV}>V</Text></View>
          <Text style={styles.brand}>VIDCUT</Text>
        </View>
        {templateMode ? <TouchableOpacity style={styles.exportButton} onPress={() => { setSelectedTemplateName("AutoCut"); chooseTemplatePhotos(); }}><Text style={styles.exportText}>AutoCut</Text></TouchableOpacity> : <TouchableOpacity style={styles.exportButton} onPress={() => Alert.alert("Export not ready", "A native video renderer is still required before VIDCUT can export an edited movie.")}><Text style={styles.exportText}>Export</Text></TouchableOpacity>}
      </View>}

      {templateMode ? (
        <ScrollView contentContainerStyle={styles.templatePage} showsVerticalScrollIndicator={false}>
          <View style={styles.templateSearchRow}>
            <View style={styles.searchBox}><Text style={styles.searchGlyph}>⌕</Text><TextInput value={templateSearch} onChangeText={setTemplateSearch} placeholder="Search VIDCUT templates" placeholderTextColor="#8a8d93" style={styles.searchInput}/></View>
            <TouchableOpacity style={styles.autoCut} onPress={() => { setSelectedTemplateName("AutoCut"); chooseTemplatePhotos(); }}><Text style={styles.autoCutGlyph}>▣</Text><Text style={styles.autoCutText}>AutoCut</Text></TouchableOpacity>
          </View>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.categoryRow}>
            {["Following","For You","Trending","Photo","Slowmo","Beat","Effects","Pro"].map(category => (
              <TouchableOpacity key={category} onPress={() => setTemplateCategory(category)} style={[styles.categoryChip, templateCategory === category && styles.categoryChipActive]}><Text style={[styles.categoryText, templateCategory === category && styles.categoryTextActive]}>{category}</Text></TouchableOpacity>
            ))}
          </ScrollView>
          <View style={styles.templateGrid}>
            {[
              {name:"Viral slowmo edit",creator:"VIDCUT Studio",uses:"61.5K",duration:"00:16",kind:"slow",tag:"SLOW MOTION"},
              {name:"I love you too",creator:"motion lab",uses:"48.2K",duration:"00:12",kind:"love",tag:"ROMANTIC"},
              {name:"Try this photo edit",creator:"SOFT EDITZ",uses:"199K",duration:"00:09",kind:"photo",tag:"PHOTO STORY"},
              {name:"Dark mentality",creator:"SPAROW edit",uses:"68.3K",duration:"00:18",kind:"dark",tag:"CINEMATIC"},
              {name:"Beat flash transition",creator:"VFX HOUSE",uses:"32K",duration:"00:11",kind:"beat",tag:"BEAT SYNC"},
              {name:"Golden hour memories",creator:"VIDCUT creators",uses:"25K",duration:"00:14",kind:"gold",tag:"AESTHETIC"}
            ].filter(item => (templateCategory === "For You" || templateCategory === "Following" || templateCategory === "Trending" || templateCategory === "Effects" || templateCategory === "Pro" || (templateCategory === "Photo" && item.kind === "photo") || (templateCategory === "Slowmo" && item.kind === "slow") || (templateCategory === "Beat" && item.kind === "beat")) && (item.name.toLowerCase().includes(templateSearch.toLowerCase()) || item.creator.toLowerCase().includes(templateSearch.toLowerCase()))).map((item,index) => (
              <TouchableOpacity key={item.name} style={styles.templateCard} activeOpacity={0.88} onPress={() => { setSelectedTemplateName(item.name); chooseTemplatePhotos(); }}>
                <View style={[styles.templateThumb, item.kind === "slow" ? styles.thumbSlow : item.kind === "love" ? styles.thumbLove : item.kind === "photo" ? styles.thumbPhoto : item.kind === "dark" ? styles.thumbDark : item.kind === "beat" ? styles.thumbBeat : styles.thumbGold]}>
                  <View style={styles.thumbTop}><Text style={styles.thumbTag}>{item.tag}</Text><Text style={styles.thumbDuration}>◷ {item.duration}</Text></View>
                  {item.kind === "photo" ? <View style={styles.photoLayout}><View style={styles.photoTile}><Text style={styles.photoSymbol}>✦</Text></View><View style={styles.photoTile}><Text style={styles.photoSymbol}>✧</Text></View></View> : item.kind === "love" ? <View style={styles.thumbCenter}><Text style={styles.heartSymbol}>♡</Text><Text style={styles.thumbBigText}>LOVE</Text></View> : item.kind === "dark" ? <View style={styles.thumbCenter}><Text style={styles.darkTitle}>NO LIMITS</Text><Text style={styles.darkSub}>MENTALITY</Text></View> : item.kind === "beat" ? <View style={styles.waveBars}>{[20,38,28,52,34,62,26,44,18].map((h,i)=><View key={i} style={[styles.waveBar,{height:h}]}/>)}</View> : <View style={styles.thumbCenter}><Text style={styles.thumbBigText}>{item.kind === "gold" ? "GOLDEN" : "SLOW"}</Text><Text style={styles.thumbSubText}>{item.kind === "gold" ? "HOUR" : "MOTION"}</Text></View>}
                  <View style={styles.thumbPlay}><Text style={styles.playGlyph}>▶</Text></View>
                </View>
                <Text style={styles.templateName} numberOfLines={1}>{item.name}</Text>
                <View style={styles.creatorRow}><View style={styles.creatorAvatar}><Text style={styles.creatorInitial}>{item.creator.slice(0,1)}</Text></View><Text style={styles.creatorName} numberOfLines={1}>{item.creator}</Text><Text style={styles.templateUses}>✂ {item.uses}</Text></View>
              </TouchableOpacity>
            ))}
          </View>
          <Text style={styles.templateFooter}>NEW STYLES ADDED REGULARLY</Text>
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
      <View style={styles.bottomNav}>
        {[{label:"Edit",glyph:"✂"},{label:"Templates",glyph:"▣"},{label:"AI Lab",glyph:"✥"},{label:"Projects",glyph:"▱"},{label:"Me",glyph:"♙"}].map(item => (
          <TouchableOpacity key={item.label} style={styles.navItem} onPress={() => { if (item.label === "Templates") setTemplateMode(true); else if (item.label === "Edit") { setTemplateMode(false); } else Alert.alert(item.label, item.label + " workspace is being built."); }}>
            <Text style={[styles.navGlyph, (item.label === "Templates" && templateMode) && styles.navActive]}>{item.glyph}</Text>
            <Text style={[styles.navLabel, (item.label === "Templates" && templateMode) && styles.navActive]}>{item.label}</Text>
          </TouchableOpacity>
        ))}
      </View>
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
  templatePage: { paddingHorizontal: 12, paddingTop: 12, paddingBottom: 18, flexGrow: 1, backgroundColor: "#fff" },
  templateSearchRow: { flexDirection: "row", alignItems: "center", gap: 10 },
  searchBox: { flex: 1, height: 48, borderRadius: 12, backgroundColor: "#f0f1f3", flexDirection: "row", alignItems: "center", paddingHorizontal: 12 },
  searchGlyph: { color: "#15171a", fontSize: 27, marginRight: 8 },
  searchInput: { flex: 1, color: "#16181b", fontSize: 14, paddingVertical: 0 },
  autoCut: { width: 56, alignItems: "center", justifyContent: "center" },
  autoCutGlyph: { color: "#101216", fontSize: 24, fontWeight: "900" },
  autoCutText: { color: "#17191d", fontSize: 10, fontWeight: "700", marginTop: 2 },
  categoryRow: { gap: 8, paddingVertical: 14 },
  categoryChip: { borderWidth: 1, borderColor: "#d9dadd", borderRadius: 12, paddingHorizontal: 13, height: 36, justifyContent: "center", backgroundColor: "#fff" },
  categoryChipActive: { borderColor: "#17191d", borderWidth: 1.5 },
  categoryText: { color: "#646970", fontWeight: "700", fontSize: 12 },
  categoryTextActive: { color: "#111318" },
  templateGrid: { flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between", rowGap: 18 },
  templateCard: { width: "49%", marginBottom: 2 },
  templateThumb: { height: 225, borderRadius: 11, overflow: "hidden", justifyContent: "space-between", padding: 9 },
  thumbSlow: { backgroundColor: "#555448" }, thumbLove: { backgroundColor: "#7d9b83" }, thumbPhoto: { backgroundColor: "#d4c8ae" }, thumbDark: { backgroundColor: "#101114" }, thumbBeat: { backgroundColor: "#34394d" }, thumbGold: { backgroundColor: "#8d7652" },
  thumbTop: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  thumbTag: { color: "#fff", fontSize: 8, fontWeight: "900", letterSpacing: 1, backgroundColor: "#0008", paddingHorizontal: 6, paddingVertical: 4, borderRadius: 5 },
  thumbDuration: { color: "#fff", fontSize: 9, fontWeight: "700", backgroundColor: "#0008", padding: 4, borderRadius: 5 },
  thumbCenter: { flex: 1, alignItems: "center", justifyContent: "center" },
  thumbBigText: { color: "#fff", fontSize: 30, fontWeight: "900", letterSpacing: 2 },
  thumbSubText: { color: "#fff", fontSize: 12, fontWeight: "800", letterSpacing: 4 },
  heartSymbol: { color: "#fff", fontSize: 66, lineHeight: 76 },
  darkTitle: { color: "#f4f4f4", fontSize: 22, fontWeight: "900", letterSpacing: 2 }, darkSub: { color: "#c3c5ca", fontSize: 11, letterSpacing: 4, marginTop: 5 },
  photoLayout: { flex: 1, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 7, paddingHorizontal: 2 },
  photoTile: { flex: 1, height: "76%", backgroundColor: "#887d70", borderRadius: 5, alignItems: "center", justifyContent: "center", borderWidth: 3, borderColor: "#f2e8d6" },
  photoSymbol: { color: "#f8f1e4", fontSize: 36 },
  waveBars: { flex: 1, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 5 },
  waveBar: { width: 7, borderRadius: 5, backgroundColor: "#e5e9f8" },
  thumbPlay: { alignSelf: "flex-end", width: 26, height: 26, borderRadius: 13, backgroundColor: "#0008", alignItems: "center", justifyContent: "center" },
  playGlyph: { color: "#fff", fontSize: 10, marginLeft: 2 },
  templateName: { color: "#15171b", fontSize: 13, fontWeight: "700", marginTop: 7 },
  creatorRow: { flexDirection: "row", alignItems: "center", marginTop: 5, gap: 5 },
  creatorAvatar: { width: 17, height: 17, borderRadius: 9, backgroundColor: "#272a30", alignItems: "center", justifyContent: "center" },
  creatorInitial: { color: "#fff", fontSize: 9, fontWeight: "900" },
  creatorName: { color: "#73777e", fontSize: 10, flex: 1 },
  templateUses: { color: "#73777e", fontSize: 9 },
  templateFooter: { textAlign: "center", color: "#969ba2", fontSize: 9, letterSpacing: 2, marginTop: 22, marginBottom: 8 },
  bottomNav: { height: 66, backgroundColor: "#fff", borderTopWidth: 1, borderTopColor: "#e4e5e7", flexDirection: "row", justifyContent: "space-around", alignItems: "center", paddingBottom: 4 },
  navItem: { flex: 1, alignItems: "center", justifyContent: "center", gap: 2 },
  navGlyph: { color: "#9ba0a8", fontSize: 23, fontWeight: "700" },
  navLabel: { color: "#9ba0a8", fontSize: 10, fontWeight: "600" },
  navActive: { color: "#14171b", fontWeight: "900" },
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
