import { useAuth, useUser } from "@clerk/expo";
import { CameraView, useCameraPermissions } from "expo-camera";
import { Link, useLocalSearchParams } from "expo-router";
import { useEffect, useRef, useState } from "react";
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { type AppColors } from "@/constants/theme";
import { useAppTheme } from "@/providers/theme-provider";
import { authenticatedRequest } from "@/lib/api";

function formatCode(value: string) {
  const clean = value
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, "")
    .slice(0, 6);
  return clean.length > 3 ? `${clean.slice(0, 3)}-${clean.slice(3)}` : clean;
}

function parsePairing(value: string) {
  try {
    const url = new URL(value);
    const session = url.searchParams.get("session") ?? "";
    const code = formatCode(url.searchParams.get("code") ?? "");
    const claimNonce = url.searchParams.get("nonce") ?? "";
    const requestedTarget = url.searchParams.get("target");
    const target =
      requestedTarget === "web" ||
      requestedTarget === "roku" ||
      requestedTarget === "androidtv"
        ? requestedTarget
        : url.pathname.includes("/login/tv")
          ? "tv"
          : "";
    return session && code && target && claimNonce
      ? {
          session,
          code,
          claimNonce,
          target: target as "tv" | "androidtv" | "roku" | "web",
        }
      : null;
  } catch {
    return null;
  }
}

export default function PairScreen() {
  const { colors } = useAppTheme();
  const styles = makeStyles(colors);
  const params = useLocalSearchParams<{
    session?: string;
    code?: string;
    target?: string;
    nonce?: string;
  }>();
  const { isSignedIn, getToken } = useAuth();
  const { user } = useUser();
  const [permission, requestPermission] = useCameraPermissions();
  const [session, setSession] = useState(
    typeof params.session === "string" ? params.session : "",
  );
  const [code, setCode] = useState(
    formatCode(typeof params.code === "string" ? params.code : ""),
  );
  const [claimNonce, setClaimNonce] = useState(
    typeof params.nonce === "string" ? params.nonce : "",
  );
  const [target, setTarget] = useState<
    "tv" | "androidtv" | "roku" | "web"
  >(
    params.target === "tv" ||
      params.target === "roku" ||
      params.target === "androidtv"
      ? params.target
      : "web",
  );
  const [scanned, setScanned] = useState(false);
  const [claiming, setClaiming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [asking, setAsking] = useState<{ deviceName?: string; place?: string | null }>({});
  const [finished, setFinished] = useState("");
  const [expectedCode, setExpectedCode] = useState("");
  const initialClaimStarted = useRef(false);

  async function claimRequest(
    nextSession: string,
    nextCode: string,
    nextTarget: "tv" | "androidtv" | "roku" | "web",
    nextNonce: string,
  ) {
    setClaiming(true);
    setNotice("");
    try {
      const token = await getToken();
      if (!token) throw new Error("Sign in before approving another device.");
      const claimed = await authenticatedRequest<{
        deviceName?: string;
        place?: string | null;
      }>(
        `/api/v1/device-pairing/${encodeURIComponent(nextSession)}/claim`,
        token,
        {
          method: "POST",
          body: JSON.stringify({
            code: nextCode,
            target: nextTarget,
            claimNonce: nextNonce,
          }),
        },
      );
      setAsking({ deviceName: claimed?.deviceName, place: claimed?.place });
      setSession(nextSession);
      setExpectedCode(nextCode);
      // A browser gets the whole account, so its code is typed, never filled in.
      setCode(nextTarget === "web" ? "" : nextCode);
      setTarget(nextTarget);
      setClaimNonce(nextNonce);
      setScanned(true);
    } catch (error) {
      setNotice(
        error instanceof Error
          ? error.message
          : "This QR sign-in request could not be secured.",
      );
    } finally {
      setClaiming(false);
    }
  }

  function onScan(data: string) {
    if (claiming) return;
    const parsed = parsePairing(data);
    if (!parsed) {
      setNotice("That QR code is not an NJ Courier sign-in request.");
      return;
    }
    void claimRequest(
      parsed.session,
      parsed.code,
      parsed.target,
      parsed.claimNonce,
    );
  }

  useEffect(() => {
    if (
      !isSignedIn ||
      !session ||
      !code ||
      !claimNonce ||
      initialClaimStarted.current
    )
      return;
    initialClaimStarted.current = true;
    void claimRequest(session, code, target, claimNonce);
    // The initial deep link is intentionally claimed once.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isSignedIn]);

  const deviceLabel =
    target === "web"
      ? (asking.deviceName ?? "The browser")
      : target === "roku"
        ? "Roku"
        : target === "androidtv"
          ? "Android TV"
          : "Apple TV";

  async function approve() {
    setBusy(true);
    setNotice("");
    try {
      const token = await getToken();
      if (!token) throw new Error("Sign in before approving another device.");
      await authenticatedRequest(
        `/api/v1/device-pairing/${encodeURIComponent(session)}/approve`,
        token,
        {
          method: "POST",
          body: JSON.stringify({ code, target, claimNonce }),
        },
      );
      setFinished(
        `${deviceLabel} is approved. It will finish signing in on its own.`,
      );
    } catch (error) {
      setNotice(
        error instanceof Error
          ? error.message
          : "The device could not be approved.",
      );
    } finally {
      setBusy(false);
    }
  }

  async function denyAndReset() {
    setBusy(true);
    try {
      const token = await getToken();
      if (token && session && claimNonce)
        await authenticatedRequest(
          `/api/v1/device-pairing/${encodeURIComponent(session)}/deny`,
          token,
          {
            method: "POST",
            body: JSON.stringify({ claimNonce }),
          },
        );
    } catch {
      // The server timeout still fails closed if an explicit denial cannot land.
    } finally {
      setSession("");
      setCode("");
      setClaimNonce("");
      setScanned(false);
      setExpectedCode("");
      setAsking({});
      setNotice("Declined. That device was not signed in.");
      setBusy(false);
    }
  }

  if (!isSignedIn)
    return (
      <View style={styles.center}>
        <Text style={styles.title}>Sign in first</Text>
        <Text style={styles.copy}>
          Sign in here before you connect a TV or browser to your account.
        </Text>
        <Link href="/account" asChild>
          <Pressable style={styles.primary}>
            <Text style={styles.primaryText}>Open account sign-in</Text>
          </Pressable>
        </Link>
      </View>
    );

  if (finished)
    return (
      <View style={styles.center}>
        <Text accessibilityRole="header" accessibilityLiveRegion="polite" style={styles.title}>
          Approved
        </Text>
        <Text style={styles.copy}>{finished}</Text>
        <Text style={styles.copy}>
          You can see and sign out your devices from your account on
          thejerseycourier.com.
        </Text>
        <Link href="/account" asChild>
          <Pressable style={styles.primary}>
            <Text style={styles.primaryText}>Done</Text>
          </Pressable>
        </Link>
      </View>
    );

  if (!scanned)
    return (
      <View style={styles.cameraPage}>
        <View style={styles.cameraHeader}>
          <Text style={styles.cameraTitle}>Scan the code</Text>
          <Text style={styles.cameraCopy}>
            Point the camera at the code on the TV or browser you want to
            connect.
          </Text>
          {notice ? (
            <Text accessibilityLiveRegion="polite" style={styles.cameraNotice}>
              {notice}
            </Text>
          ) : null}
        </View>
        {permission?.granted ? (
          <CameraView
            style={styles.camera}
            barcodeScannerSettings={{ barcodeTypes: ["qr"] }}
            onBarcodeScanned={claiming ? undefined : ({ data }) => onScan(data)}
          >
            <View style={styles.frame} />
            {claiming ? (
              <View style={styles.scanProcessing}>
                <Text style={styles.scanProcessingText}>Opening the request</Text>
              </View>
            ) : null}
          </CameraView>
        ) : (
          <View style={styles.permission}>
            <Text style={styles.copy}>
              The camera is used only while you scan the code.
            </Text>
            <Pressable
              onPress={() => void requestPermission()}
              style={styles.primary}
            >
              <Text style={styles.primaryText}>Allow camera</Text>
            </Pressable>
          </View>
        )}
      </View>
    );

  return (
    <ScrollView contentContainerStyle={styles.content}>
      <Text style={styles.title}>
        {target === "web" ? "Sign in this browser?" : `Connect this ${deviceLabel}?`}
      </Text>
      <Text style={styles.copy}>
        {target === "web"
          ? "Whoever is using it will be signed in to your whole account. Only approve a browser that’s in front of you."
          : "Check that the TV shows this exact code. It can play what your account can open, but it can’t change your account."}
      </Text>
      <View style={styles.codeCard}>
        <Text style={styles.codeLabel}>
          {target === "web" ? "Enter the code shown in the browser" : "Code"}
        </Text>
        {target === "web" ? (
          <TextInput
            accessibilityLabel="Code shown in the browser"
            autoCapitalize="characters"
            autoCorrect={false}
            placeholder="ABC-234"
            placeholderTextColor={colors.muted}
            value={code}
            onChangeText={(value) => setCode(formatCode(value))}
            style={styles.code}
            maxLength={7}
          />
        ) : (
          <Text style={styles.code}>{expectedCode}</Text>
        )}
      </View>
      <Text style={styles.detail}>Device: {asking.deviceName ?? deviceLabel}</Text>
      <Text style={styles.detail}>
        Location: {asking.place ? `near ${asking.place}` : "not available"}
      </Text>
      <Text style={styles.detail}>
        Account: {user?.primaryEmailAddress?.emailAddress ?? "yours"}
      </Text>
      <Pressable
        disabled={busy || !session || code.length !== 7}
        onPress={() => void approve()}
        style={[
          styles.primary,
          (busy || !session || code.length !== 7) && styles.disabled,
        ]}
      >
        <Text style={styles.primaryText}>
          {busy ? "One moment" : target === "web" ? "Sign in the browser" : "Yes, connect it"}
        </Text>
      </Pressable>
      <Pressable
        disabled={busy}
        onPress={() => void denyAndReset()}
        style={styles.cancel}
      >
        <Text style={styles.cancelText}>
          {target === "web" ? "Decline" : "No, that isn’t mine"}
        </Text>
      </Pressable>
      {notice ? (
        <Text accessibilityLiveRegion="polite" style={styles.notice}>
          {notice}
        </Text>
      ) : null}
      <Text style={styles.security}>
        Didn’t ask for this? Decline it. The Courier will never send you a code
        or ask you to approve a device.
      </Text>
    </ScrollView>
  );
}

const makeStyles = (colors: AppColors) =>
  StyleSheet.create({
    cameraPage: { flex: 1, backgroundColor: colors.brandNavy },
    cameraHeader: { padding: 24 },
    cameraTitle: { color: "#fff", fontSize: 28, fontWeight: "900" },
    cameraCopy: {
      color: "#C8D9E4",
      fontSize: 15,
      lineHeight: 22,
      marginTop: 8,
    },
    camera: { flex: 1, alignItems: "center", justifyContent: "center" },
    frame: {
      width: 250,
      height: 250,
      borderWidth: 4,
      borderColor: colors.yellow,
      borderRadius: 20,
      backgroundColor: "transparent",
    },
    scanProcessing: {
      position: "absolute",
      width: 250,
      height: 250,
      borderRadius: 20,
      backgroundColor: "rgba(3, 28, 46, 0.82)",
      alignItems: "center",
      justifyContent: "center",
    },
    scanProcessingText: {
      color: "#FFFFFF",
      fontSize: 17,
      fontWeight: "900",
    },
    permission: {
      flex: 1,
      justifyContent: "center",
      padding: 24,
      backgroundColor: colors.background,
    },
    center: {
      flex: 1,
      justifyContent: "center",
      padding: 24,
      backgroundColor: colors.background,
    },
    content: { flexGrow: 1, padding: 24, backgroundColor: colors.background },
    cameraNotice: { color: "#fff", fontSize: 15, fontWeight: "700", marginTop: 12 },
    detail: { color: colors.ink, fontSize: 15, lineHeight: 24 },
    title: {
      color: colors.navy,
      fontSize: 31,
      lineHeight: 37,
      fontWeight: "900",
      marginTop: 7,
    },
    copy: {
      color: colors.muted,
      fontSize: 15,
      lineHeight: 23,
      marginTop: 10,
      marginBottom: 20,
    },
    codeCard: {
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.line,
      borderRadius: 12,
      padding: 20,
      marginVertical: 10,
    },
    codeLabel: {
      color: colors.muted,
      textAlign: "center",
      fontSize: 14,
      fontWeight: "600",
    },
    code: {
      color: colors.navy,
      textAlign: "center",
      fontFamily: "monospace",
      fontSize: 36,
      fontWeight: "900",
      letterSpacing: 5,
      marginTop: 8,
    },
    primary: {
      backgroundColor: colors.blue,
      borderRadius: 8,
      minHeight: 52,
      alignItems: "center",
      justifyContent: "center",
      paddingHorizontal: 16,
      marginTop: 14,
    },
    primaryText: {
      color: colors.onPrimary,
      fontWeight: "900",
      textAlign: "center",
    },
    disabled: { opacity: 0.5 },
    cancel: { minHeight: 48, justifyContent: "center", alignItems: "center" },
    cancelText: { color: colors.blue, fontWeight: "800" },
    notice: {
      marginTop: 8,
      backgroundColor: colors.sky,
      color: colors.ink,
      padding: 14,
      lineHeight: 20,
    },
    security: {
      color: colors.muted,
      fontSize: 12,
      lineHeight: 18,
      marginTop: 28,
      textAlign: "center",
    },
  });
