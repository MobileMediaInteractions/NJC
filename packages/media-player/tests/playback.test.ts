import assert from "node:assert/strict";
import test from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { MediaPlayer } from "../src/media-player";
import { mediaErrorMessage, playerCommandForKey, shouldRetryAutomatically, spokenMediaTime } from "../src/playback";

test("shortcuts leave native keys alone on focused controls", () => {
  assert.deepEqual(playerCommandForKey({ key: " " }, false), { type: "toggle-play" });
  assert.equal(playerCommandForKey({ key: " " }, true), null);
  assert.equal(playerCommandForKey({ key: "ArrowRight" }, true), null);
  assert.deepEqual(playerCommandForKey({ key: "K" }, true), { type: "toggle-play" });
  assert.deepEqual(playerCommandForKey({ key: "5" }, false), { type: "seek-to-fraction", fraction: 0.5 });
});

test("shortcuts never shadow browser or system combinations", () => {
  for (const modifier of [{ metaKey: true }, { ctrlKey: true }, { altKey: true }]) {
    assert.equal(playerCommandForKey({ key: "f", ...modifier }, false), null);
  }
});

test("only dropped connections retry on their own, and only twice", () => {
  assert.equal(shouldRetryAutomatically(2, 0), true);
  assert.equal(shouldRetryAutomatically(2, 2), false);
  assert.equal(shouldRetryAutomatically(4, 0), false);
  assert.match(mediaErrorMessage(4, false), /offline/);
});

test("times are announced in words", () => {
  assert.equal(spokenMediaTime(3661), "1 hour 1 minute 1 second");
  assert.equal(spokenMediaTime(NaN), "0 seconds");
});

test("live playback has no scrubber and theater needs a host handler", () => {
  const live = renderToStaticMarkup(createElement(MediaPlayer, { contentId: "l", kind: "video", src: "/l.m3u8", title: "L", live: true }));
  assert.doesNotMatch(live, /Playback position/);
  assert.match(live, />Live</);
  assert.doesNotMatch(live, /Theater mode/);
  const theater = renderToStaticMarkup(createElement(MediaPlayer, { contentId: "t", kind: "video", src: "/t.mp4", title: "T", onTheaterChange: () => undefined }));
  assert.match(theater, /Theater mode/);
});
