import {
  adaptiveThemePreferences,
  normalizeThemePreference,
  type LiveSnapshot,
  type PairingPollResult,
  type PairingRequest,
  type ResolvedTheme,
  type Story,
  type ThemePreference,
} from "@harborline/contracts";
import { HarborlineApiError, requestHarborlineApi } from "@harborline/api-client";
import Constants from "expo-constants";
import * as SecureStore from "expo-secure-store";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import {
  ActivityIndicator,
  BackHandler,
  Image,
  Linking,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  useColorScheme,
  View,
} from "react-native";

const darkColors = {
  navy: "#031C2E",
  blue: "#2F6654",
  sky: "#DDECF4",
  yellow: "#C49545",
  red: "#A5382F",
  white: "#FFFFFF",
  muted: "#AAC0CE",
  surface: "#0B3551",
  onMedia: "#FFFFFF",
};
type TvColors = typeof darkColors;
const lightColors: TvColors = {
  navy: "#EDF3F6",
  blue: "#2F6654",
  sky: "#DDECF4",
  yellow: "#D99612",
  red: "#C92435",
  white: "#173E32",
  muted: "#536976",
  surface: "#FFFFFF",
  onMedia: "#FFFFFF",
};
const configuredUrl =
  process.env.EXPO_PUBLIC_TV_API_URL ?? Constants.expoConfig?.extra?.apiUrl;
const apiUrl =
  typeof configuredUrl === "string"
    ? configuredUrl.replace(/\/$/, "")
    : "http://localhost:3000";
const tvAudiencePlatform = Platform.isTVOS ? "tvos" : "androidtv";
const tvPairingTarget = Platform.isTVOS ? "tv" : "androidtv";
const tvDeviceName = Platform.isTVOS ? "Apple TV" : "Android TV";
const tokenKey = "harborline:tv:device-token";
const installationKey = "harborline:tv:installation";
const themeKey = "harborline:tv:theme";

function createAudienceEventId() {
  return `presence_${Date.now().toString(36)}${Array.from(
    { length: 5 },
    () => Math.random().toString(36).slice(2),
  ).join("")}`.slice(0, 80);
}

type Account = { name: string; platform: string; expiresAt?: string };
type PairingPhase = "waiting" | "processing" | "success";
/** Codes shown before the screen rests, so an unattended TV stops asking for new ones. */
const pairingCodesBeforeRest = 10;
type ThemeContextValue = {
  colors: TvColors;
  styles: ReturnType<typeof createStyles>;
  preference: ThemePreference;
  systemTheme: ResolvedTheme;
  setPreference: (preference: ThemePreference) => Promise<void>;
};
const ThemeContext = createContext<ThemeContextValue | null>(null);

function TvThemeProvider({ children }: { children: ReactNode }) {
  const systemTheme = useColorScheme();
  const resolvedSystemTheme: ResolvedTheme =
    systemTheme === "light" ? "light" : "dark";
  const [preference, setPreferenceState] = useState<ThemePreference>("system");
  useEffect(() => {
    let active = true;
    void SecureStore.getItemAsync(themeKey).then((value) => {
      if (
        active &&
        (value === "system" || value === "light" || value === "dark")
      ) {
        const normalized = normalizeThemePreference(
          value,
          resolvedSystemTheme,
        );
        setPreferenceState(normalized);
        if (normalized !== value) {
          void SecureStore.setItemAsync(themeKey, normalized);
        }
      }
    });
    return () => {
      active = false;
    };
  }, [resolvedSystemTheme]);
  const resolved = preference === "system" ? resolvedSystemTheme : preference;
  const colors = resolved === "dark" ? darkColors : lightColors;
  const styles = useMemo(() => createStyles(colors), [colors]);
  const setPreference = useCallback(
    async (next: ThemePreference) => {
      const normalized = normalizeThemePreference(next, resolvedSystemTheme);
      setPreferenceState(normalized);
      await SecureStore.setItemAsync(themeKey, normalized);
    },
    [resolvedSystemTheme],
  );
  const value = useMemo(
    () => ({
      colors,
      styles,
      preference,
      systemTheme: resolvedSystemTheme,
      setPreference,
    }),
    [colors, preference, resolvedSystemTheme, setPreference, styles],
  );
  return (
    <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>
  );
}

function useTvTheme() {
  const context = useContext(ThemeContext);
  if (!context)
    throw new Error("useTvTheme must be used within TvThemeProvider");
  return context;
}

async function api<T>(path: string, init?: RequestInit) {
  const headers = new Headers(init?.headers);
  headers.set("X-NJC-Client", tvAudiencePlatform);
  headers.set("X-NJC-Capabilities", "structured-story-notes-v1");
  return requestHarborlineApi<T>(path, { baseUrl: apiUrl }, { ...init, headers });
}

async function reportPresence(token?: string) {
  let installationId = await SecureStore.getItemAsync(installationKey);
  if (!installationId) {
    installationId =
      `${Date.now().toString(36)}${Array.from({ length: 5 }, () => Math.random().toString(36).slice(2)).join("")}`.slice(
        0,
        64,
      );
    await SecureStore.setItemAsync(installationKey, installationId);
  }
  await fetch(`${apiUrl}/api/v1/audience/presence`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: JSON.stringify({
      eventId: createAudienceEventId(),
      installationId,
      platform: tvAudiencePlatform,
      source: "tv-app",
      product: "reader-tv",
      appVersion: Constants.expoConfig?.version ?? "1.0.0",
      buildNumber: Platform.isTVOS
        ? Constants.expoConfig?.ios?.buildNumber ?? "unknown"
        : String(Constants.expoConfig?.android?.versionCode ?? "unknown"),
      releaseChannel: "production",
      osVersion: String(Platform.Version),
      deviceClass: "tv",
      occurredAt: new Date().toISOString(),
    }),
  }).catch(() => undefined);
}

export default function App() {
  return (
    <TvThemeProvider>
      <TvApp />
    </TvThemeProvider>
  );
}

function TvApp() {
  const [account, setAccount] = useState<Account | null>(null);
  const [guestMode, setGuestMode] = useState(false);
  const [pairing, setPairing] = useState<PairingRequest | null>(null);
  const [pairingPhase, setPairingPhase] = useState<PairingPhase>("waiting");
  const [pairingSeconds, setPairingSeconds] = useState(60);
  const [successSeconds, setSuccessSeconds] = useState(5);
  const [pendingAccount, setPendingAccount] = useState<Account | null>(null);
  const [stories, setStories] = useState<Story[]>([]);
  const [live, setLive] = useState<LiveSnapshot | null>(null);
  const [notice, setNotice] = useState("");
  const [loading, setLoading] = useState(true);

  const codesShown = useRef(0);
  const beginPairing = useCallback(async (rotating = false) => {
    if (!rotating) codesShown.current = 0;
    codesShown.current += 1;
    if (codesShown.current > pairingCodesBeforeRest) {
      setPairing(null);
      setNotice("Codes stop refreshing after a while. Select Try again when you’re ready.");
      return;
    }
    setNotice("");
    setPairing(null);
    setPairingPhase("waiting");
    setSuccessSeconds(5);
    setLoading(true);
    try {
      const request = await api<PairingRequest>("/api/v1/device-pairing", {
        method: "POST",
        body: JSON.stringify({
          target: tvPairingTarget,
          deviceName: tvDeviceName,
        }),
      });
      setPairing(request);
      setPairingSeconds(
        Math.max(
          0,
          Math.ceil((new Date(request.expiresAt).getTime() - Date.now()) / 1_000),
        ),
      );
    } catch (error) {
      setNotice(
        error instanceof Error
          ? error.message
          : "Could not create a television sign-in code.",
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    void Promise.all([
      api<Story[]>("/api/v1/stories?limit=12").catch(() => []),
      api<LiveSnapshot>("/api/v1/live").catch(() => null),
      SecureStore.getItemAsync(tokenKey),
      reportPresence(),
    ]).then(async ([storyRows, liveSnapshot, token]) => {
      if (!active) return;
      setStories(storyRows);
      setLive(liveSnapshot);
      if (token) {
        try {
          const identity = await api<Account>("/api/v1/device-session", {
            headers: { Authorization: `Bearer ${token}` },
          });
          if (active) setAccount(identity);
          await reportPresence(token);
        } catch (error) {
          // Only the server's refusal signs this TV out. A lost connection keeps
          // the account and lets each request be checked again.
          if (error instanceof HarborlineApiError && error.status === 401)
            await SecureStore.deleteItemAsync(tokenKey);
          else if (active) setAccount({ name: "Your account", platform: tvAudiencePlatform });
        }
      }
      if (active) setLoading(false);
    });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (loading || account || pairing || notice || guestMode) return;
    const timer = setTimeout(() => void beginPairing(), 0);
    return () => clearTimeout(timer);
  }, [account, beginPairing, guestMode, loading, notice, pairing]);
  useEffect(() => {
    if (!pairing || pairingPhase === "success") return;
    const update = () => {
      const seconds = Math.max(
        0,
        Math.ceil((new Date(pairing.expiresAt).getTime() - Date.now()) / 1_000),
      );
      setPairingSeconds(seconds);
      if (seconds === 0 && pairingPhase === "waiting") void beginPairing(true);
    };
    update();
    const timer = setInterval(update, 1_000);
    return () => clearInterval(timer);
  }, [beginPairing, pairing, pairingPhase]);
  const pairingId = pairing?.id;
  const pairingSecret = pairing?.deviceSecret;
  const pairingInterval = pairing?.pollIntervalSeconds ?? 2;
  const pairingFinished = pairingPhase === "success";
  useEffect(() => {
    if (!pairingId || !pairingSecret || account || pairingFinished) return;
    let active = true;
    let checking = false;
    let misses = 0;
    const poll = async () => {
      if (checking) return;
      checking = true;
      try {
        const result = await api<PairingPollResult>(
          `/api/v1/device-pairing/${pairingId}/poll`,
          {
            method: "POST",
            body: JSON.stringify({ deviceSecret: pairingSecret }),
          },
        );
        if (!active) return;
        misses = 0;
        setNotice("");
        if (result.status === "processing") {
          setPairingPhase("processing");
          setPairing((current) =>
            current ? { ...current, expiresAt: result.expiresAt } : current,
          );
          return;
        }
        if (result.status === "approved" && "accessToken" in result) {
          await SecureStore.setItemAsync(tokenKey, result.accessToken);
          setPendingAccount({ ...result.account, expiresAt: result.expiresAt });
          setPairingPhase("success");
          await reportPresence(result.accessToken);
        } else if (result.status === "expired") {
          void beginPairing(true);
        } else if (result.status === "denied") {
          setPairing(null);
          setNotice("The request was declined on the phone. This TV was not signed in.");
        } else if (result.status === "consumed") {
          setPairing(null);
          setNotice("That code was already used. Select Try again for a new one.");
        }
      } catch {
        misses += 1;
        if (active && misses > 1)
          setNotice("Connection lost. Still checking for your approval.");
      } finally {
        checking = false;
      }
    };
    const timer = setInterval(
      () => void poll(),
      pairingInterval * 1000,
    );
    void poll();
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, [account, beginPairing, pairingFinished, pairingId, pairingInterval, pairingSecret]);
  useEffect(() => {
    if (pairingPhase !== "success" || !pendingAccount) return;
    const interval = setInterval(
      () => setSuccessSeconds((current) => Math.max(0, current - 1)),
      1_000,
    );
    const finish = setTimeout(() => {
      setAccount(pendingAccount);
      setPendingAccount(null);
      setPairing(null);
      setPairingPhase("waiting");
    }, 5_000);
    return () => {
      clearInterval(interval);
      clearTimeout(finish);
    };
  }, [pairingPhase, pendingAccount]);

  async function signOut() {
    const token = await SecureStore.getItemAsync(tokenKey);
    if (token)
      await fetch(`${apiUrl}/api/v1/device-session`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${token}` },
      }).catch(() => undefined);
    await SecureStore.deleteItemAsync(tokenKey);
    setAccount(null);
    setGuestMode(true);
    setNotice("");
    setPairing(null);
  }

  if (!account && !guestMode)
    return (
      <PairingScreen
        pairing={pairing}
        phase={pairingPhase}
        secondsRemaining={pairingSeconds}
        successSeconds={successSeconds}
        accountName={pendingAccount?.name}
        loading={loading}
        notice={notice}
        retry={() => beginPairing()}
        continueWithoutAccount={() => {
          if (pairing)
            void api(`/api/v1/device-pairing/${pairing.id}/cancel`, {
              method: "POST",
              body: JSON.stringify({ deviceSecret: pairing.deviceSecret }),
            }).catch(() => undefined);
          setPairing(null);
          setNotice("");
          setGuestMode(true);
        }}
      />
    );
  return (
    <HomeScreen
      account={account}
      stories={stories}
      live={live}
      signOut={signOut}
      connectAccount={() => {
        setGuestMode(false);
        void beginPairing();
      }}
    />
  );
}

function PairingScreen({
  pairing,
  phase,
  secondsRemaining,
  successSeconds,
  accountName,
  loading,
  notice,
  retry,
  continueWithoutAccount,
}: {
  pairing: PairingRequest | null;
  phase: PairingPhase;
  secondsRemaining: number;
  successSeconds: number;
  accountName?: string;
  loading: boolean;
  notice: string;
  retry: () => Promise<void>;
  continueWithoutAccount: () => void;
}) {
  const { colors, styles } = useTvTheme();
  if (phase === "success")
    return (
      <View style={styles.successPage}>
        <View style={styles.successMark}>
          <Text style={styles.successCheck}>✓</Text>
        </View>
        <Text style={styles.successTitle}>
          {accountName ? `Connected as ${accountName}` : "This TV is connected"}
        </Text>
        <Text style={styles.successCopy}>
          Opening the Courier in {successSeconds}. You can sign this TV out from
          your account page.
        </Text>
      </View>
    );
  return (
    <View style={styles.pairingPage}>
      <View style={styles.topBar}>
        <View style={styles.brand}>
          <View style={styles.brandLine} />
          <Text style={styles.brandName}>NJ COURIER</Text>
          <Text style={styles.brandLocal}>LOCAL TV</Text>
        </View>
        <ThemeControls />
      </View>
      <View style={styles.pairingContent}>
        <View style={styles.pairingCopy}>
          <Text style={styles.pairingTitle}>
            {phase === "processing"
              ? "Finish on your phone"
              : `Connect this ${tvDeviceName}`}
          </Text>
          <Text style={styles.body}>
            Point your phone’s camera at the code, or enter it at
          </Text>
          <Text style={styles.address}>
            {pairing?.verificationUri ?? `${apiUrl}/login/tv`}
          </Text>
          <Text style={styles.security}>
            Your phone will show this same code and the account this TV will
            use. Approve it only if both match.
          </Text>
          <FocusButton
            label="Continue without an account"
            onPress={continueWithoutAccount}
          />
        </View>
        <View style={styles.qrCard}>
          {pairing ? (
            <>
              <View style={styles.qrFrame}>
                <Image
                  source={{ uri: pairing.qrImageUrl }}
                  style={[styles.qr, phase === "processing" && styles.qrProcessing]}
                  alt={`QR code to connect this ${tvDeviceName}`}
                  accessibilityLabel={`QR code to connect this ${tvDeviceName}`}
                />
                {phase === "processing" ? (
                  <View style={styles.qrProcessingOverlay}>
                    <ActivityIndicator size="large" color={colors.blue} />
                  </View>
                ) : null}
              </View>
              <Text style={styles.codeLabel}>Your code</Text>
              <Text style={styles.code}>{pairing.userCode}</Text>
              <View style={styles.waiting}>
                <ActivityIndicator color={colors.blue} />
                <Text style={styles.waitingText}>
                  {notice ||
                    (phase === "processing"
                      ? "Scanned. Waiting for your approval"
                      : "Waiting for a scan")}
                </Text>
              </View>
              <Text style={styles.countdown}>
                {phase === "processing"
                  ? "Take your time. This code stays while you confirm."
                  : `New code in ${secondsRemaining} seconds`}
              </Text>
            </>
          ) : (
            <View style={styles.cardCenter}>
              {loading ? (
                <ActivityIndicator size="large" color={colors.blue} />
              ) : (
                <>
                  <Text style={styles.error}>
                    {notice || "Sign-in code unavailable"}
                  </Text>
                  <FocusButton label="Try again" onPress={() => void retry()} />
                </>
              )}
            </View>
          )}
        </View>
      </View>
    </View>
  );
}

function HomeScreen({
  account,
  stories,
  live,
  signOut,
  connectAccount,
}: {
  account: Account | null;
  stories: Story[];
  live: LiveSnapshot | null;
  signOut: () => Promise<void>;
  connectAccount: () => void;
}) {
  const { styles } = useTvTheme();
  const [selectedStory, setSelectedStory] = useState<Story | null>(null);
  const lead = stories[0];
  useEffect(() => {
    if (!selectedStory) return;
    const subscription = BackHandler.addEventListener(
      "hardwareBackPress",
      () => {
        setSelectedStory(null);
        return true;
      },
    );
    return () => subscription.remove();
  }, [selectedStory]);
  if (selectedStory)
    return (
      <StoryDetail
        story={selectedStory}
        onBack={() => setSelectedStory(null)}
      />
    );
  return (
    <View style={styles.home}>
      <View style={styles.nav}>
        <View style={styles.brandCompact}>
          <View style={styles.brandLine} />
          <Text style={styles.brandName}>NJ COURIER</Text>
          <Text style={styles.brandLocal}>TV</Text>
        </View>
        <View style={styles.navItems}>
          <Text style={styles.navActive}>Home</Text>
          <Text style={styles.navItem}>Latest</Text>
          <Text style={styles.navItem}>Watch</Text>
          <Text style={styles.navItem}>Weather</Text>
        </View>
        <View style={styles.account}>
          <Text style={styles.accountName}>
            {account?.name ?? "Public access"}
          </Text>
          <ThemeControls />
          {account ? (
            <FocusButton
              label="Sign out"
              onPress={() => void signOut()}
              compact
            />
          ) : (
            <FocusButton
              label="Connect"
              onPress={connectAccount}
              compact
            />
          )}
        </View>
      </View>
      <ScrollView contentContainerStyle={styles.homeContent}>
        {live?.isLive ? (
          <View style={styles.liveBanner}>
            <Text style={styles.livePill}>LIVE</Text>
            <Text style={styles.liveTitle}>{live.title}</Text>
            <FocusButton
              label="Watch now"
              onPress={() => {
                if (live.streamUrl)
                  void Linking.openURL(live.streamUrl).catch(() => undefined);
              }}
              compact
            />
          </View>
        ) : null}
        {lead ? (
          <View style={styles.hero}>
            <Image
              source={{ uri: lead.image }}
              style={styles.heroImage}
              alt={lead.imageAlt}
            />
            <View style={styles.heroShade} />
            <View style={styles.heroCopy}>
              <Text style={styles.heroCategory}>
                {lead.categoryLabel.toUpperCase()}
              </Text>
              <Text style={styles.heroHeadline}>{lead.headline}</Text>
              <Text numberOfLines={2} style={styles.heroDek}>
                {lead.dek}
              </Text>
              <FocusButton
                label="Read story"
                onPress={() => setSelectedStory(lead)}
              />
            </View>
          </View>
        ) : null}
        <Text style={styles.sectionTitle}>Latest from Middlesex County</Text>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.rail}
        >
          {stories.slice(1).map((story) => (
            <StoryTile
              key={story.id}
              story={story}
              onPress={() => setSelectedStory(story)}
            />
          ))}
        </ScrollView>
      </ScrollView>
    </View>
  );
}

function StoryDetail({
  story,
  onBack,
}: {
  story: Story;
  onBack: () => void;
}) {
  const { styles } = useTvTheme();
  return (
    <View style={styles.storyPage}>
      <View style={styles.storyHeader}>
        <View style={styles.brandCompact}>
          <View style={styles.brandLine} />
          <Text style={styles.brandName}>NJ COURIER</Text>
          <Text style={styles.brandLocal}>TV</Text>
        </View>
        <FocusButton label="Back to latest" onPress={onBack} compact />
      </View>
      <ScrollView contentContainerStyle={styles.storyContent}>
        <Text style={styles.storyCategory}>
          {story.categoryLabel.toUpperCase()} · {story.location.toUpperCase()}
        </Text>
        <Text style={styles.storyHeadline}>{story.headline}</Text>
        <Text style={styles.storyDek}>{story.dek}</Text>
        <Text style={styles.storyByline}>
          By {story.author.name} · {story.readingMinutes} MIN READ
        </Text>
        {story.publicNoteType && story.publicNote ? (
          <View style={styles.storyPublicNote}>
            <Text style={styles.storyPublicNoteLabel}>{storyNoteLabel(story.publicNoteType)}</Text>
            <Text style={styles.storyPublicNoteBody}>{story.publicNote}</Text>
          </View>
        ) : null}
        {story.whyItMatters ? (
          <View style={styles.storyWhyItMatters}>
            <Text style={styles.storyWhyItMattersLabel}>WHY IT MATTERS</Text>
            <Text style={styles.storyWhyItMattersBody}>{story.whyItMatters}</Text>
          </View>
        ) : null}
        {story.body.map((paragraph, index) => (
          <Text key={`${story.id}-${index}`} style={styles.storyParagraph}>
            {paragraph}
          </Text>
        ))}
      </ScrollView>
    </View>
  );
}

function storyNoteLabel(type: NonNullable<Story["publicNoteType"]>) {
  if (type === "reporting_note") return "REPORTING NOTE";
  if (type === "update_note") return "UPDATE NOTE";
  return "EDITOR’S NOTE";
}

function StoryTile({
  story,
  onPress,
}: {
  story: Story;
  onPress: () => void;
}) {
  const { styles } = useTvTheme();
  const [focused, setFocused] = useState(false);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Read ${story.headline}`}
      onPress={onPress}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
      style={[styles.tile, focused && styles.tileFocused]}
    >
      <Image
        source={{ uri: story.image }}
        style={styles.tileImage}
        alt={story.imageAlt}
      />
      <View style={styles.tileCopy}>
        <Text style={styles.tileCategory}>
          {story.categoryLabel.toUpperCase()}
        </Text>
        <Text numberOfLines={3} style={styles.tileHeadline}>
          {story.headline}
        </Text>
      </View>
    </Pressable>
  );
}

function FocusButton({
  label,
  onPress,
  compact = false,
  selected = false,
}: {
  label: string;
  onPress: () => void;
  compact?: boolean;
  selected?: boolean;
}) {
  const { styles } = useTvTheme();
  const [focused, setFocused] = useState(false);
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
      style={[
        styles.button,
        compact && styles.buttonCompact,
        selected && styles.buttonSelected,
        focused && styles.buttonFocused,
      ]}
    >
      <Text
        style={[
          styles.buttonText,
          (focused || selected) && styles.buttonTextFocused,
        ]}
      >
        {label}
      </Text>
    </Pressable>
  );
}

function ThemeControls() {
  const { preference, systemTheme, setPreference, styles } = useTvTheme();
  const choices: { value: ThemePreference; label: string }[] =
    adaptiveThemePreferences(systemTheme).map((value) => ({
      value,
      label:
        value === "system"
          ? `System · ${systemTheme === "dark" ? "Dark" : "Light"}`
          : value === "dark"
            ? "Dark"
            : "Light",
    }));
  return (
    <View style={styles.themeControls}>
      <Text style={styles.themeLabel}>APPEARANCE</Text>
      {choices.map((choice) => (
        <FocusButton
          key={choice.value}
          label={choice.label}
          compact
          selected={preference === choice.value}
          onPress={() => void setPreference(choice.value)}
        />
      ))}
    </View>
  );
}

const createStyles = (colors: TvColors) =>
  StyleSheet.create({
    successPage: {
      flex: 1,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: colors.navy,
    },
    successMark: {
      width: 116,
      height: 116,
      borderRadius: 58,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: "#2F665433",
      borderWidth: 3,
      borderColor: colors.blue,
    },
    successCheck: { color: colors.white, fontSize: 66, fontWeight: "900" },
    successTitle: {
      color: colors.white,
      fontSize: 58,
      fontWeight: "900",
      marginTop: 28,
    },
    successCopy: { color: colors.muted, fontSize: 23, marginTop: 14 },
    pairingPage: {
      flex: 1,
      backgroundColor: colors.navy,
      paddingHorizontal: 76,
      paddingVertical: 44,
    },
    topBar: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
    },
    brand: { flexDirection: "row", alignItems: "center", gap: 12 },
    brandCompact: { flexDirection: "row", alignItems: "center", gap: 9 },
    brandLine: { width: 7, height: 36, backgroundColor: colors.yellow },
    brandName: {
      color: colors.white,
      fontSize: 25,
      fontWeight: "900",
      letterSpacing: 1,
    },
    brandLocal: {
      color: colors.yellow,
      fontSize: 15,
      fontWeight: "900",
      letterSpacing: 2,
    },
    pairingContent: {
      flex: 1,
      flexDirection: "row",
      alignItems: "center",
      gap: 72,
    },
    pairingCopy: { flex: 1 },
    eyebrow: {
      color: colors.yellow,
      fontSize: 16,
      fontWeight: "900",
      letterSpacing: 3,
    },
    pairingTitle: {
      color: colors.white,
      fontSize: 52,
      lineHeight: 60,
      fontWeight: "900",
      marginTop: 16,
      maxWidth: 680,
    },
    body: { color: colors.muted, fontSize: 23, marginTop: 28 },
    address: {
      color: colors.white,
      fontSize: 25,
      fontWeight: "800",
      marginTop: 8,
    },
    security: {
      color: colors.muted,
      fontSize: 17,
      lineHeight: 27,
      marginTop: 30,
      maxWidth: 650,
    },
    qrCard: {
      width: 390,
      minHeight: 520,
      backgroundColor: "#FFFFFF",
      padding: 28,
      alignItems: "center",
      justifyContent: "center",
    },
    qrFrame: { width: 300, height: 300 },
    qr: { width: 300, height: 300 },
    qrProcessing: { opacity: 0.25 },
    qrProcessingOverlay: {
      position: "absolute",
      top: 0,
      right: 0,
      bottom: 0,
      left: 0,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: "#FFFFFF99",
    },
    codeLabel: {
      color: "#4B5C54",
      fontSize: 18,
      fontWeight: "600",
      marginTop: 12,
    },
    code: {
      color: "#173E32",
      fontSize: 41,
      fontWeight: "900",
      letterSpacing: 7,
      marginTop: 7,
    },
    waiting: {
      flexDirection: "row",
      alignItems: "center",
      gap: 10,
      marginTop: 18,
    },
    waitingText: { color: "#173E32", fontSize: 18, fontWeight: "700", flexShrink: 1 },
    countdown: {
      color: "#4B5C54",
      fontSize: 16,
      fontWeight: "500",
      marginTop: 10,
      textAlign: "center",
    },
    cardCenter: { alignItems: "center", gap: 20 },
    error: { color: colors.red, fontSize: 17, textAlign: "center" },
    button: {
      marginTop: 20,
      minWidth: 170,
      minHeight: 58,
      paddingHorizontal: 28,
      borderRadius: 9,
      backgroundColor: colors.white,
      borderWidth: 3,
      borderColor: colors.white,
      alignItems: "center",
      justifyContent: "center",
    },
    buttonCompact: {
      minWidth: 110,
      minHeight: 44,
      marginTop: 0,
      paddingHorizontal: 18,
    },
    buttonFocused: {
      backgroundColor: colors.yellow,
      borderColor: colors.yellow,
      transform: [{ scale: 1.06 }],
    },
    buttonSelected: { borderColor: colors.yellow },
    buttonText: { color: colors.navy, fontSize: 17, fontWeight: "900" },
    buttonTextFocused: { color: "#173E32" },
    home: { flex: 1, backgroundColor: colors.navy },
    nav: {
      height: 92,
      paddingHorizontal: 54,
      flexDirection: "row",
      alignItems: "center",
      borderBottomWidth: 1,
      borderBottomColor: "#FFFFFF22",
    },
    navItems: { marginLeft: 70, flexDirection: "row", gap: 38 },
    navItem: { color: colors.muted, fontSize: 17, fontWeight: "700" },
    navActive: {
      color: colors.white,
      fontSize: 17,
      fontWeight: "900",
      borderBottomWidth: 3,
      borderBottomColor: colors.yellow,
      paddingBottom: 8,
    },
    account: {
      marginLeft: "auto",
      flexDirection: "row",
      alignItems: "center",
      gap: 18,
    },
    accountName: { color: colors.muted, fontSize: 14 },
    storyPage: { flex: 1, backgroundColor: colors.navy },
    storyHeader: {
      height: 92,
      paddingHorizontal: 54,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      borderBottomWidth: 1,
      borderBottomColor: "#FFFFFF22",
    },
    storyContent: {
      width: "78%",
      maxWidth: 1200,
      alignSelf: "center",
      paddingVertical: 58,
      paddingBottom: 120,
    },
    storyCategory: {
      color: colors.yellow,
      fontSize: 15,
      fontWeight: "900",
      letterSpacing: 2,
    },
    storyHeadline: {
      color: colors.white,
      fontSize: 50,
      lineHeight: 58,
      fontWeight: "900",
      marginTop: 15,
    },
    storyDek: {
      color: colors.muted,
      fontSize: 24,
      lineHeight: 35,
      marginTop: 24,
    },
    storyByline: {
      color: colors.yellow,
      fontSize: 15,
      fontWeight: "800",
      marginTop: 28,
      marginBottom: 36,
    },
    storyPublicNote: {
      backgroundColor: colors.blue,
      borderLeftWidth: 5,
      borderLeftColor: colors.yellow,
      paddingHorizontal: 28,
      paddingVertical: 24,
      marginBottom: 36,
    },
    storyPublicNoteLabel: {
      color: colors.yellow,
      fontSize: 14,
      fontWeight: "900",
      letterSpacing: 2.4,
    },
    storyPublicNoteBody: {
      color: colors.onMedia,
      fontSize: 20,
      lineHeight: 31,
      marginTop: 13,
    },
    storyWhyItMatters: {
      backgroundColor: colors.blue,
      borderTopWidth: 5,
      borderTopColor: colors.yellow,
      paddingHorizontal: 28,
      paddingVertical: 24,
      marginBottom: 36,
    },
    storyWhyItMattersLabel: {
      color: colors.yellow,
      fontSize: 14,
      fontWeight: "900",
      letterSpacing: 2.4,
    },
    storyWhyItMattersBody: {
      color: colors.onMedia,
      fontSize: 20,
      lineHeight: 31,
      marginTop: 13,
    },
    storyParagraph: {
      color: colors.white,
      fontSize: 22,
      lineHeight: 36,
      marginBottom: 24,
    },
    homeContent: { padding: 48, paddingBottom: 80 },
    liveBanner: {
      borderRadius: 12,
      backgroundColor: colors.red,
      paddingHorizontal: 24,
      height: 68,
      flexDirection: "row",
      alignItems: "center",
      gap: 18,
      marginBottom: 28,
    },
    livePill: {
      color: colors.red,
      backgroundColor: "#FFFFFF",
      fontSize: 13,
      fontWeight: "900",
      paddingHorizontal: 10,
      paddingVertical: 5,
    },
    liveTitle: {
      color: colors.white,
      fontSize: 22,
      fontWeight: "900",
      flex: 1,
    },
    hero: {
      height: 470,
      borderRadius: 18,
      overflow: "hidden",
      justifyContent: "flex-end",
    },
    heroImage: {
      position: "absolute",
      inset: 0,
      width: "100%",
      height: "100%",
    },
    heroShade: { position: "absolute", inset: 0, backgroundColor: "#031C2E88" },
    heroCopy: { width: "62%", padding: 46 },
    heroCategory: {
      color: colors.yellow,
      fontSize: 15,
      fontWeight: "900",
      letterSpacing: 2,
    },
    heroHeadline: {
      color: colors.onMedia,
      fontSize: 46,
      lineHeight: 52,
      fontWeight: "900",
      marginTop: 9,
    },
    heroDek: { color: "#E6EFF4", fontSize: 20, lineHeight: 29, marginTop: 14 },
    sectionTitle: {
      color: colors.white,
      fontSize: 29,
      fontWeight: "900",
      marginTop: 44,
      marginBottom: 20,
    },
    rail: { gap: 24, padding: 8 },
    tile: {
      width: 330,
      borderRadius: 14,
      overflow: "hidden",
      backgroundColor: colors.surface,
      borderWidth: 4,
      borderColor: "transparent",
    },
    tileFocused: { borderColor: colors.yellow, transform: [{ scale: 1.04 }] },
    tileImage: { width: "100%", height: 180 },
    tileCopy: { padding: 18 },
    tileCategory: {
      color: colors.yellow,
      fontSize: 11,
      fontWeight: "900",
      letterSpacing: 1.5,
    },
    tileHeadline: {
      color: colors.white,
      fontSize: 20,
      lineHeight: 26,
      fontWeight: "800",
      marginTop: 7,
    },
    themeControls: { flexDirection: "row", alignItems: "center", gap: 9 },
    themeLabel: {
      color: colors.muted,
      fontSize: 11,
      fontWeight: "900",
      letterSpacing: 1.2,
    },
  });
