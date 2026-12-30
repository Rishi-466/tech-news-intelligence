import { useEffect, useMemo, useState } from "react";
import { FlatList, Linking, Pressable, RefreshControl, ScrollView, Text, TextInput, useColorScheme, View } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { StatusBar } from "expo-status-bar";
import { SafeAreaProvider, SafeAreaView } from "react-native-safe-area-context";
import { Ask } from "./src/Ask";
import { clock, getJson, label, LANG_NAMES, relevance, type Days, type Meta, type Story } from "./src/data";
import { dark, light, Sticker, ThemeContext, TILES, useTheme } from "./src/theme";

const CHIPS = 14; // topics shown under the search box
const DAY_MS = 24 * 3_600_000;
const noon = (day: string) => new Date(`${day}T12:00:00`); // midday, so no timezone can move the date

// A round-ended button. `on` is the pressed look: pushed down, filled.
function Pill({ text, count, on, color, onPress }: { text: string; count?: number; on?: boolean; color?: string; onPress: () => void }) {
  const t = useTheme();
  const fill = on ? color ?? t.ink : t.card;
  const ink = on ? (color ? t.ink : t.cream) : t.text;
  return (
    <Pressable accessibilityRole="button" accessibilityState={{ selected: !!on }} onPress={onPress}
      style={{ flexDirection: "row", alignItems: "center", gap: 6, height: 44, paddingHorizontal: 16, backgroundColor: fill, borderWidth: 2.5, borderColor: t.edge, borderRadius: 999 }}>
      <Text style={{ color: ink, fontWeight: "700", fontSize: 15 }}>{text}</Text>
      {count !== undefined && (
        <Text style={{ paddingHorizontal: 7, backgroundColor: on ? t.ink : t.text, color: on ? t.cream : t.paper, borderRadius: 999, overflow: "hidden", fontWeight: "700", fontSize: 13 }}>{count}</Text>
      )}
    </Pressable>
  );
}

function Card({ story, lead, onTag, onAsk }: { story: Story; lead?: boolean; onTag: (kind: "topic" | "region", value: string) => void; onAsk: (story: Story) => void }) {
  const t = useTheme();
  const many = story.n > 1;
  // a story several outlets carry gets a colour block; a single report stays plain
  const color = lead ? t.coral : many ? t[TILES[parseInt(story.id.slice(0, 4), 16) % 5]] : t.card;
  const ink = many || lead ? t.ink : t.text;
  const tags = [...story.topics.map((v) => ["topic", v] as const), ...story.regions.filter((r) => !story.topics.includes(r)).map((v) => ["region", v] as const)];
  return (
    <Sticker color={color} radius={lead ? 24 : 18} drop={lead ? 6 : 4} style={{ marginHorizontal: 14, marginTop: 14 }}>
      <View style={{ padding: lead ? 18 : 14 }}>
        <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 6, flexShrink: 1 }}>
            {many && Array.from({ length: Math.min(story.n, 8) }, (_, i) => <View key={i} style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: ink }} />)}
            <Text numberOfLines={1} style={{ color: ink, fontWeight: "700", fontSize: 13, flexShrink: 1 }}>{many ? `${story.n} outlets` : story.sources[0].o}</Text>
          </View>
          <Text style={{ paddingHorizontal: 9, paddingVertical: 1, backgroundColor: ink, color: many || lead ? t.cream : t.paper, borderRadius: 999, overflow: "hidden", fontWeight: "700", fontSize: 12 }}>{clock(story.time)}</Text>
        </View>
        <Pressable accessibilityRole="link" onPress={() => Linking.openURL(story.sources[0].u)}>
          <Text style={{ marginTop: 10, color: ink, fontWeight: "800", fontSize: lead ? 27 : many ? 21 : 18, lineHeight: lead ? 32 : many ? 26 : 24 }}>{story.title}</Text>
        </Pressable>
        <View style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "center", columnGap: 14, marginTop: 8 }}>
          {tags.map(([kind, v]) => (
            <Pressable key={kind + v} hitSlop={8} onPress={() => onTag(kind, v)} style={{ paddingVertical: 8 }}>
              <Text style={{ color: ink, fontWeight: "700", fontSize: 13, textDecorationLine: "underline" }}>{label(v)}</Text>
            </Pressable>
          ))}
          <Pressable accessibilityRole="button" onPress={() => onAsk(story)}
            style={{ marginLeft: "auto", marginVertical: 4, paddingHorizontal: 14, height: 34, justifyContent: "center", backgroundColor: many || lead ? t.cream : t.paper, borderWidth: 2, borderColor: ink, borderRadius: 999 }}>
            <Text style={{ color: many || lead ? t.ink : t.text, fontWeight: "800", fontSize: 14 }}>Ask</Text>
          </Pressable>
        </View>
      </View>
    </Sticker>
  );
}

function Board({ flip }: { flip: () => void }) {
  const t = useTheme();
  const [lang, setLang] = useState("en");
  const [day, setDay] = useState(""); // "" is the live page, else a saved day
  const [days, setDays] = useState<Days>({});
  const [data, setData] = useState<{ key: string; meta: Meta; stories: Story[] } | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [topic, setTopic] = useState("");
  const [region, setRegion] = useState("");
  const [query, setQuery] = useState("");
  const [asking, setAsking] = useState<Story | null>(null);
  const [reload, setReload] = useState(0);

  useEffect(() => { AsyncStorage.getItem("lang").then((v) => v && LANG_NAMES[v] && setLang(v)).catch(() => {}); }, []);
  useEffect(() => { getJson<{ days: Days }>("data/archive/index.json").then((x) => setDays(x.days)).catch(() => {}); }, [reload]);
  useEffect(() => {
    let stale = false;
    setLoading(true);
    // a day with no edition in this language is an empty page, not an error
    const file = day ? getJson<{ stories: Story[] }>(`data/archive/${day}/${lang}.json`).catch(() => ({ stories: [] })) : getJson<{ stories: Story[] }>(`data/${lang}.json`);
    Promise.all([getJson<Meta>("data/meta.json"), file])
      .then(([meta, f]) => { if (!stale) { setData({ key: lang + day, meta, stories: f.stories }); setError(""); } })
      .catch((e: Error) => { if (!stale) setError(e.message); }) // a failed refresh keeps the stories already on screen
      .finally(() => { if (!stale) setLoading(false); });
    return () => { stale = true; };
  }, [lang, day, reload]);

  const ready = data?.key === lang + day ? data : null;
  const all = ready?.stories ?? [];
  const words = useMemo(() => query.trim().toLowerCase().split(/\s+/).filter(Boolean), [query]);
  const { found, lead, topics } = useMemo(() => {
    const inRegion = region ? all.filter((x) => x.regions.includes(region)) : all;
    const tally = new Map<string, number>();
    for (const x of inRegion) for (const v of x.topics) tally.set(v, (tally.get(v) ?? 0) + 1);
    const inTopic = topic ? inRegion.filter((x) => x.topics.includes(topic)) : inRegion;
    if (words.length) {
      const hits = inTopic.map((x) => [relevance(x, words), x] as const).filter(([r]) => r > 0)
        .sort((a, b) => b[0] - a[0] || b[1].time.localeCompare(a[1].time)).map(([, x]) => x);
      return { found: hits, lead: undefined, topics: [...tally].sort((a, b) => b[1] - a[1]) };
    }
    // the lead is the story the most outlets carried in the last day (or on that saved day)
    const top = inTopic.filter((x) => x.n > 1 && (day || Date.now() - new Date(x.time).getTime() < DAY_MS)).sort((a, b) => b.n - a.n || b.time.localeCompare(a.time))[0] ?? inTopic[0];
    return { found: inTopic.filter((x) => x !== top), lead: top, topics: [...tally].sort((a, b) => b[1] - a[1]) };
  }, [all, topic, region, words, day]);

  const pickLang = (code: string) => { setLang(code); setTopic(""); setRegion(""); setQuery(""); AsyncStorage.setItem("lang", code).catch(() => {}); };
  const pickDay = (d: string) => { setDay(d); setTopic(""); setRegion(""); setQuery(""); };
  const onTag = (kind: "topic" | "region", v: string) => (kind === "topic" ? setTopic(v) : setRegion(v));
  const age = ready ? Math.round((Date.now() - new Date(ready.meta.generated).getTime()) / 60_000) : 0;
  const row = { gap: 8, paddingHorizontal: 14, paddingVertical: 4 };
  const heading = { alignSelf: "flex-start" as const, marginLeft: 14, marginTop: 22, paddingHorizontal: 14, paddingVertical: 2, backgroundColor: t.text, color: t.paper, borderRadius: 999, overflow: "hidden" as const, fontWeight: "800" as const, fontSize: 16 };

  const header = (
    <View>
      <Sticker color={t.sun} radius={24} drop={5} style={{ marginHorizontal: 14, marginTop: 10 }}>
        <View style={{ padding: 18 }}>
          <Text style={{ color: t.ink, fontSize: 38, fontWeight: "900", letterSpacing: -1, lineHeight: 40 }}>News{"\n"}Intelligence</Text>
          <View style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: 10, marginTop: 12 }}>
            <Text style={{ color: t.ink, fontWeight: "600" }}>{(day ? noon(day) : new Date()).toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "long" })}</Text>
            <Text style={{ paddingHorizontal: 12, paddingVertical: 2, backgroundColor: day ? t.cream : t.mint, color: t.ink, borderWidth: 2.5, borderColor: t.ink, borderRadius: 999, overflow: "hidden", fontWeight: "700" }}>
              {day ? "Saved edition" : ready ? `Updated ${age < 90 ? `${age} min` : `${Math.round(age / 60)} h`} ago` : "Loading…"}
            </Text>
            <Pressable accessibilityRole="switch" accessibilityLabel="Dark theme" accessibilityState={{ checked: t.dark }} onPress={flip}
              style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: t.ink, alignItems: "center", justifyContent: "center" }}>
              <Text style={{ color: t.sun, fontSize: 20 }}>{t.dark ? "☾" : "☀"}</Text>
            </Pressable>
          </View>
        </View>
      </Sticker>

      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={[row, { marginTop: 14 }]}>
        {Object.entries(LANG_NAMES).filter(([code]) => !ready || ready.meta.langs[code]).map(([code, name]) => <Pill key={code} text={name} on={code === lang} onPress={() => pickLang(code)} />)}
      </ScrollView>

      {/* one leaf per saved day: the live page first, then yesterday and back */}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={[row, { marginTop: 10, alignItems: "stretch" }]}>
        {["", ...Object.keys(days).sort().reverse()].map((d, i) => {
          const on = d === day;
          const ink = on || !d ? t.ink : t.text;
          return (
            <Pressable key={d || "today"} accessibilityRole="button" accessibilityState={{ selected: on }} onPress={() => pickDay(d)}
              style={{ minWidth: d ? 62 : 84, paddingHorizontal: 10, paddingVertical: 7, alignItems: "center", justifyContent: "center", backgroundColor: on ? t.tomato : d ? t.card : t.mint, borderWidth: 2.5, borderColor: t.edge, borderRadius: 14, transform: [{ rotate: on ? "0deg" : i % 2 ? "1.5deg" : "-1.5deg" }] }}>
              <Text style={{ color: ink, fontSize: 11, fontWeight: "800" }}>{d ? noon(d).toLocaleDateString("en-IN", { weekday: "short" }).toUpperCase() : "LIVE"}</Text>
              <Text style={{ color: ink, fontSize: d ? 25 : 19, fontWeight: "800", lineHeight: 28 }}>{d ? noon(d).getDate() : "Today"}</Text>
              {!!d && <Text style={{ color: ink, fontSize: 11, fontWeight: "800" }}>{noon(d).toLocaleDateString("en-IN", { month: "short" }).toUpperCase()}</Text>}
            </Pressable>
          );
        })}
        {Object.keys(days).length === 0 && <Text style={{ alignSelf: "center", maxWidth: 220, color: t.text, fontSize: 13, fontWeight: "600" }}>No earlier editions yet. One is saved each night.</Text>}
      </ScrollView>

      <View style={{ marginHorizontal: 14, marginTop: 12 }}>
        <TextInput value={query} onChangeText={setQuery} placeholder="Search headlines, outlets and topics" placeholderTextColor={t.dark ? "#a59f97" : "#7a7269"} accessibilityLabel="Search headlines, outlets and topics"
          returnKeyType="search" clearButtonMode="while-editing" autoCorrect={false}
          style={{ height: 48, paddingHorizontal: 18, backgroundColor: t.card, color: t.text, borderWidth: 2.5, borderColor: t.edge, borderRadius: 999, fontWeight: "700", fontSize: 16 }} />
      </View>

      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={[row, { marginTop: 10 }]}>
        {!!region && <Pill text={`${label(region)}  ✕`} on color={t.azure} onPress={() => setRegion("")} />}
        <Pill text="All topics" on={!topic} color={t.tomato} onPress={() => setTopic("")} />
        {topics.filter(([v], i) => i < CHIPS || v === topic).map(([v, n]) => <Pill key={v} text={label(v)} count={n} on={v === topic} color={t.tomato} onPress={() => setTopic(v === topic ? "" : v)} />)}
      </ScrollView>

      {!!error && <Text accessibilityRole="alert" style={{ marginHorizontal: 14, marginTop: 12, color: t.text, fontWeight: "600" }}>Could not load the headlines: {error}. Pull down to try again.</Text>}
      {ready && !lead && found.length === 0 && (
        <Text style={{ marginHorizontal: 14, marginTop: 24, color: t.text, fontWeight: "700", fontSize: 16 }}>
          {day && all.length === 0 ? "No edition was saved in this language for that day." : "No headlines match these filters."}
        </Text>
      )}
      {lead && <Card story={lead} lead onTag={onTag} onAsk={setAsking} />}
      {found.length > 0 && <Text style={heading}>{words.length ? `${found.length} stories for “${query.trim()}”` : day ? "That day's stories" : "Latest"}</Text>}
    </View>
  );

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: t.paper }} edges={["top", "left", "right"]}>
      <StatusBar style={t.dark ? "light" : "dark"} />
      <FlatList
        data={found}
        keyExtractor={(x) => x.id}
        renderItem={({ item }) => <Card story={item} onTag={onTag} onAsk={setAsking} />}
        ListHeaderComponent={header}
        ListFooterComponent={ready ? (
          <Text style={{ margin: 14, marginTop: 26, color: t.text, opacity: 0.85, fontSize: 13, fontWeight: "600" }}>
            {ready.meta.feeds.ok} feeds from {ready.meta.outlets} outlets, checked every 20 minutes. Every headline belongs to its publisher and opens the original report. Reports are grouped into one story by matching headline words, so a group can be wrong.
          </Text>
        ) : undefined}
        refreshControl={<RefreshControl refreshing={loading} onRefresh={() => setReload((n) => n + 1)} tintColor={t.text} />}
        keyboardShouldPersistTaps="handled"
        initialNumToRender={8}
        windowSize={7}
        contentContainerStyle={{ paddingBottom: 30 }}
      />
      {asking && <Ask key={asking.id} story={asking} stories={all} lang={lang} onClose={() => setAsking(null)} />}
    </SafeAreaView>
  );
}

export default function App() {
  const system = useColorScheme();
  const [choice, setChoice] = useState<"light" | "dark" | null>(null); // null: follow the phone
  useEffect(() => { AsyncStorage.getItem("theme").then((v) => (v === "light" || v === "dark") && setChoice(v)).catch(() => {}); }, []);
  const isDark = (choice ?? system) === "dark";
  const flip = () => { const next = isDark ? "light" : "dark"; setChoice(next); AsyncStorage.setItem("theme", next).catch(() => {}); };
  return (
    <SafeAreaProvider>
      <ThemeContext.Provider value={isDark ? dark : light}>
        <Board flip={flip} />
      </ThemeContext.Provider>
    </SafeAreaProvider>
  );
}
