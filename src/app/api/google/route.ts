import { createHash, randomBytes } from "node:crypto";
import { CodeChallengeMethod, OAuth2Client } from "google-auth-library";
import { cookies } from "next/headers";
import { z } from "zod";
import { allowedHost, api, ApiError, authorize, body, issueSession } from "@/server/auth";
import { database } from "@/server/db";

const origin = process.env.HEARTH_ORIGIN;
const options = { httpOnly: true, secure: !!origin, sameSite: "lax", path: "/" } as const;
const key = origin ? "__Host-google-flow" : "google-flow";
function client(req: Request) {
  const { GOOGLE_CLIENT_ID: id, GOOGLE_CLIENT_SECRET: secret } = process.env;
  if (!id || !secret) throw new ApiError(503, "尚未設定 Google 登入，請先使用密碼登入。");
  return new OAuth2Client(
    id,
    secret,
    `${origin || `http://${req.headers.get("host")}`}/api/google`,
  );
}
function state(secret: string, session = "") {
  return createHash("sha256").update(`${secret}:${session}`).digest("hex");
}
export const POST = api(async (req) => {
  const { link } = z.strictObject({ link: z.boolean() }).parse(await body(req));
  const session = link ? (await authorize()).session._id : "";
  const oauth = client(req);
  const verifier = randomBytes(32).toString("base64url");
  const url = oauth.generateAuthUrl({
    scope: ["openid", "email"],
    prompt: "select_account",
    state: state(verifier, session),
    code_challenge: createHash("sha256").update(verifier).digest("base64url"),
    code_challenge_method: CodeChallengeMethod.S256,
  });
  (await cookies()).set(key, (link ? "L" : "S") + verifier, { ...options, maxAge: 600 });
  return { url };
});

export async function GET(req: Request) {
  const jar = await cookies();
  const flow = jar.get(key)?.value;
  const query = new URL(req.url).searchParams;
  const code = query.get("code");
  const link = flow?.startsWith("L");
  const redirect = (location: string) =>
    new Response(null, {
      status: 303,
      headers: {
        Location: location,
        "Cache-Control": "no-store",
        "Referrer-Policy": "no-referrer",
      },
    });
  const failure = () => {
    if (flow) jar.set(key, "", { ...options, maxAge: 0 });
    return redirect(link ? "/settings?section=security&google=failed" : "/login?google=failed");
  };
  if (!allowedHost(req)) {
    if (flow) jar.set(key, "", { ...options, maxAge: 0 });
    return new Response("請從本站操作。", {
      status: 403,
      headers: { "Cache-Control": "no-store", "Referrer-Policy": "no-referrer" },
    });
  }
  if (!flow || !code) return failure();
  try {
    const who = link ? await authorize() : null;
    if (query.get("state") !== state(flow.slice(1), who?.session._id)) return failure();
    jar.set(key, "", { ...options, maxAge: 0 });
    const oauth = client(req);
    const { tokens } = await oauth.getToken({code, codeVerifier:flow.slice(1)});
    if (!tokens.id_token) return failure();
    const payload = (
      await oauth.verifyIdToken({
        idToken: tokens.id_token,
        audience: process.env.GOOGLE_CLIENT_ID,
      })
    ).getPayload();
    if (!payload?.email_verified || !payload.sub || !payload.email) return failure();
    const { users } = database();
    if (who) {
      const result = await users.updateOne(
        {
          _id: who.user._id,
          active: true,
          authVersion: who.user.authVersion,
          "profile.email": payload.email.toLowerCase(),
          googleId: { $exists: false },
        },
        { $set: { googleId: payload.sub } },
      );
      return result.matchedCount ? redirect("/settings?section=security") : failure();
    }
    const user = await users.findOne({ googleId: payload.sub, active: true });
    if (!user) return failure();
    await issueSession(user, "Google");
    return redirect(user.details ? "/" : "/setup");
  } catch {
    return failure();
  }
}
