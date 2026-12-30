import { useRef, useState, type ComponentRef } from "react";
import { KeyboardAvoidingView, Linking, Modal, Platform, Pressable, ScrollView, Text, TextInput, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { ask, clock, type Story, type Turn } from "./data";
import { useTheme } from "./theme";

const QUICK = ["What happened?", "Cross-check the reports", "What is still unclear?"];
const PROBLEMS = {
  quota: "Today's free answers are used up. They come back at 5:30 am India time.",
  failed: "No answer came back. Try again.",
};

// One story: what the reports themselves show, who reported it, and a chat that reads only those headlines.
export function Ask({ story, stories, lang, onClose }: { story: Story; stories: Story[]; lang: string; onClose: () => void }) {
  const t = useTheme();
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);
  const [turns, setTurns] = useState<Turn[]>([]);
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState("");

  const send = async (text: string) => {
    const question = text.trim();
    if (!question || busy) return;
    const next: Turn[] = [...turns, { role: "user", content: question }];
    setTurns(next); setDraft(""); setProblem(""); setBusy(true);
    const answer = await ask(lang, story, stories, next);
    if (answer.kind === "ok") setTurns([...next, { role: "assistant", content: answer.reply }]);
    else setProblem(PROBLEMS[answer.kind]);
    setBusy(false);
  };

  const wordings = new Set(story.sources.map((src) => (src.t ?? story.title).toLowerCase())).size;
  const first = story.sources[0];
  const facts = [
    story.n > 1 ? `${story.n} outlets carry this story.` : "Only one outlet has reported this so far. Treat it as unconfirmed.",
    `First report: ${first.o}, ${clock(first.ts)}.`,
    ...(story.sources.length > 1 ? [`${wordings} different headlines among the ${story.sources.length} reports shown.`] : []),
  ];
  const tag = { alignSelf: "flex-start" as const, marginTop: 20, marginBottom: 8, paddingHorizontal: 12, paddingVertical: 2, backgroundColor: t.text, color: t.card, borderRadius: 999, overflow: "hidden" as const, fontWeight: "800" as const, fontSize: 14 };
  const bubble = { maxWidth: "88%" as const, paddingHorizontal: 14, paddingVertical: 10, borderWidth: 2.5, borderColor: t.edge, borderRadius: 18 };

  return (
    <Modal visible animationType="slide" onRequestClose={onClose}>
      <SafeAreaView style={{ flex: 1, backgroundColor: t.card }}>
        <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
          <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingLeft: 18, paddingRight: 10, paddingVertical: 10, backgroundColor: t.lilac, borderBottomWidth: 2.5, borderColor: t.edge }}>
            <Text style={{ color: t.ink, fontWeight: "800", fontSize: 18 }}>Ask about this story</Text>
            <Pressable accessibilityRole="button" accessibilityLabel="Close" onPress={onClose} style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: t.ink, alignItems: "center", justifyContent: "center" }}>
              <Text style={{ color: t.cream, fontSize: 20, fontWeight: "800", lineHeight: 22 }}>✕</Text>
            </Pressable>
          </View>

          <ScrollView ref={scroll} style={{ flex: 1 }} contentContainerStyle={{ padding: 18 }} onContentSizeChange={() => turns.length && scroll.current?.scrollToEnd({ animated: true })}>
            <Text style={{ color: t.text, fontSize: 24, fontWeight: "800", lineHeight: 29 }}>{story.title}</Text>

            <Text style={tag}>Cross-check</Text>
            <View style={{ padding: 14, gap: 6, backgroundColor: t.mint, borderWidth: 2.5, borderColor: t.edge, borderRadius: 16 }}>
              {facts.map((f) => <Text key={f} style={{ color: t.ink, fontWeight: "600", fontSize: 15 }}>●  {f}</Text>)}
            </View>

            <Text style={tag}>Who reported it</Text>
            {story.sources.map((src) => (
              <Pressable key={src.u} accessibilityRole="link" onPress={() => Linking.openURL(src.u)} style={{ paddingVertical: 7 }}>
                <Text style={{ color: t.text, fontSize: 15, lineHeight: 21 }}>
                  <Text style={{ fontWeight: "800" }}>{src.o}  </Text>
                  <Text style={{ textDecorationLine: "underline" }}>{src.t ?? story.title}</Text>
                  <Text style={{ fontSize: 13, fontWeight: "600" }}>  {clock(src.ts)}</Text>
                </Text>
              </Pressable>
            ))}

            <View style={{ gap: 10, marginTop: 18 }} accessibilityLiveRegion="polite">
              {turns.map((turn, i) => (
                <Text key={i} style={[bubble, turn.role === "user"
                  ? { alignSelf: "flex-end", backgroundColor: t.sun, color: t.ink, fontWeight: "600", borderBottomRightRadius: 4 }
                  : { alignSelf: "flex-start", backgroundColor: t.paper, color: t.text, borderBottomLeftRadius: 4 }]}>{turn.content}</Text>
              ))}
              {busy && <Text style={[bubble, { alignSelf: "flex-start", backgroundColor: t.paper, color: t.text, opacity: 0.6 }]}>Reading the headlines…</Text>}
              {!!problem && <Text accessibilityRole="alert" style={[bubble, { alignSelf: "flex-start", backgroundColor: t.coral, color: t.ink, fontWeight: "600" }]}>{problem}</Text>}
            </View>
          </ScrollView>

          <View style={{ paddingHorizontal: 14, paddingTop: 10, paddingBottom: 12, backgroundColor: t.paper, borderTopWidth: 2.5, borderColor: t.edge }}>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }} keyboardShouldPersistTaps="handled">
              {QUICK.map((q) => (
                <Pressable key={q} disabled={busy} onPress={() => send(q)} style={{ paddingHorizontal: 14, height: 38, justifyContent: "center", backgroundColor: t.card, borderWidth: 2, borderColor: t.edge, borderRadius: 999, opacity: busy ? 0.5 : 1 }}>
                  <Text style={{ color: t.text, fontWeight: "700" }}>{q}</Text>
                </Pressable>
              ))}
            </ScrollView>
            <View style={{ flexDirection: "row", gap: 8, marginTop: 8 }}>
              <TextInput
                value={draft} onChangeText={setDraft} onSubmitEditing={() => send(draft)} maxLength={500} returnKeyType="send"
                placeholder="Ask a question about this story" placeholderTextColor={t.dark ? "#a59f97" : "#7a7269"} accessibilityLabel="Ask a question about this story"
                style={{ flex: 1, minHeight: 46, paddingHorizontal: 16, backgroundColor: t.card, color: t.text, borderWidth: 2.5, borderColor: t.edge, borderRadius: 999, fontWeight: "600", fontSize: 16 }}
              />
              <Pressable accessibilityRole="button" disabled={busy || !draft.trim()} onPress={() => send(draft)} style={{ paddingHorizontal: 18, justifyContent: "center", backgroundColor: t.tomato, borderWidth: 2.5, borderColor: t.edge, borderRadius: 999, opacity: busy || !draft.trim() ? 0.5 : 1 }}>
                <Text style={{ color: t.ink, fontWeight: "800", fontSize: 16 }}>Send</Text>
              </Pressable>
            </View>
            <Text style={{ marginTop: 8, color: t.text, opacity: 0.8, fontSize: 12, fontWeight: "600" }}>
              Answers come from a free AI model that reads only the headlines above. It can be wrong, and it cannot verify anything beyond what the outlets wrote.
            </Text>
          </View>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </Modal>
  );
}
