import assert from "node:assert/strict";
import test from "node:test";
import { resolveStudioAuthRouting, studioReturnPath } from "../src/lib/studio-auth-routing";

test("Studio custom domain gives Clerk the clean browser-visible path", () => {
  assert.deepEqual(
    resolveStudioAuthRouting("studio.thejerseycourier.com"),
    {
      signInPath: "/sign-in",
      signInUrl: "/sign-in",
      afterSignInUrl: "/",
      usesCleanStudioPaths: true,
    },
  );
});

test("Studio host matching tolerates ports and casing", () => {
  assert.equal(
    resolveStudioAuthRouting("STUDIO.THEJERSEYCOURIER.COM:443")
      .usesCleanStudioPaths,
    true,
  );
});

test("internal and local Studio routes keep their internal Clerk path", () => {
  for (const host of ["localhost:3000", "njc-web.vercel.app", null]) {
    assert.deepEqual(
      resolveStudioAuthRouting(host),
      {
        signInPath: "/studio/sign-in",
        signInUrl: "/studio/sign-in",
        afterSignInUrl: "/studio",
        usesCleanStudioPaths: false,
      },
    );
  }
});

test("configured alternate Studio hosts use clean paths", () => {
  assert.equal(
    resolveStudioAuthRouting("studio.example.test", "studio.example.test")
      .signInPath,
    "/sign-in",
  );
});

test("Studio sign-in returns to the requested page and nowhere else", () => {
  const clean = resolveStudioAuthRouting("studio.thejerseycourier.com");
  const local = resolveStudioAuthRouting("localhost:3000");
  assert.equal(studioReturnPath("/stories/abc?tab=history", clean), "/stories/abc?tab=history");
  assert.equal(studioReturnPath("/studio/stories/abc", local), "/studio/stories/abc");
  assert.equal(studioReturnPath("/profile", local), "/studio");
  for (const unsafe of ["https://evil.example", "//evil.example", "/\\evil.example", "/%2F/evil.example", "/sign-in", "/studio/sign-in/x", "/api/v1/x", "javascript:alert(1)", undefined, 4, "/a b"])
    assert.equal(studioReturnPath(unsafe, clean), "/", String(unsafe));
});
