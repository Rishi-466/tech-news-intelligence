import { createContext, useContext, type ReactNode } from "react";
import { View, type StyleProp, type ViewStyle } from "react-native";

// The website's sticker palette. ink and cream never change: they are the text on bright blocks.
const bright = { ink: "#17141a", cream: "#fff4dc", sun: "#ffc531", tomato: "#ff5436", coral: "#ff9b85", azure: "#6db3ff", mint: "#2fd6ae", lilac: "#cdbcff" };
export const light = { ...bright, dark: false, paper: "#fff4dc", card: "#fffbf0", text: "#17141a", edge: "#17141a" };
export const dark = { ...bright, dark: true, paper: "#131017", card: "#231f2b", text: "#fff4dc", edge: "#fff4dc", sun: "#f5b921", coral: "#ff8d75" };
export type Theme = typeof light;

export const ThemeContext = createContext<Theme>(light);
export const useTheme = () => useContext(ThemeContext);
export const TILES = ["sun", "mint", "lilac", "azure", "coral"] as const;

// A colour block with a thick outline and a hard offset shadow, like a sticker on a board.
export function Sticker({ color, radius = 18, drop = 4, style, children }: { color: string; radius?: number; drop?: number; style?: StyleProp<ViewStyle>; children: ReactNode }) {
  const t = useTheme();
  return (
    <View style={[{ marginRight: drop, marginBottom: drop }, style]}>
      <View style={{ position: "absolute", left: drop, top: drop, right: -drop, bottom: -drop, backgroundColor: t.edge, borderRadius: radius }} />
      <View style={{ backgroundColor: color, borderWidth: 2.5, borderColor: t.edge, borderRadius: radius, overflow: "hidden" }}>{children}</View>
    </View>
  );
}
