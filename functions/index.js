const { onRequest } = require("firebase-functions/v2/https");
const { defineSecret } = require("firebase-functions/params");

const recaptchaSecret = defineSecret("RECAPTCHA_SECRET_KEY");
const SITE_HOSTNAME = "jack105wa.github.io";
const EXPECTED_ACTION = "page_visit";
const MINIMUM_SCORE = 0.5;
const MAX_TOKEN_AGE_MS = 2 * 60 * 1000;

exports.verifyRecaptcha = onRequest(
    {
        region: "us-central1",
        cors: ["https://jack105wa.github.io"],
        secrets: [recaptchaSecret],
        maxInstances: 10
    },
    async (req, res) => {
        res.set("Cache-Control", "no-store");

        if (req.method !== "POST") {
            return res.status(405).json({ success: false, error: "method_not_allowed" });
        }

        let requestBody = req.body;

        // The frontend sends text/plain to avoid an unnecessary CORS preflight.
        if (typeof requestBody === "string") {
            try {
                requestBody = JSON.parse(requestBody);
            } catch {
                requestBody = null;
            }
        }

        const token = requestBody && typeof requestBody.token === "string"
            ? requestBody.token
            : "";

        if (!token || token.length > 4096) {
            return res.status(400).json({ success: false, error: "invalid_token" });
        }

        try {
            const parameters = new URLSearchParams({
                secret: recaptchaSecret.value(),
                response: token
            });

            const googleResponse = await fetch(
                "https://www.google.com/recaptcha/api/siteverify",
                {
                    method: "POST",
                    headers: { "Content-Type": "application/x-www-form-urlencoded" },
                    body: parameters
                }
            );

            if (!googleResponse.ok) {
                console.error("Google siteverify returned HTTP", googleResponse.status);
                return res.status(502).json({ success: false, error: "verification_unavailable" });
            }

            const result = await googleResponse.json();
            const challengeTime = Date.parse(result.challenge_ts || "");
            const tokenAge = Date.now() - challengeTime;
            const freshToken =
                Number.isFinite(challengeTime) &&
                tokenAge >= -30000 &&
                tokenAge <= MAX_TOKEN_AGE_MS;

            const allowed =
                result.success === true &&
                result.hostname === SITE_HOSTNAME &&
                result.action === EXPECTED_ACTION &&
                typeof result.score === "number" &&
                result.score >= MINIMUM_SCORE &&
                freshToken;

            if (!allowed) {
                console.warn("reCAPTCHA rejected a visit:", {
                    success: result.success === true,
                    hostname: result.hostname,
                    action: result.action,
                    score: result.score,
                    freshToken
                });
                return res.status(403).json({ success: false, error: "verification_failed" });
            }

            return res.status(200).json({ success: true, score: result.score });
        } catch (error) {
            console.error("reCAPTCHA verification error:", error);
            return res.status(502).json({ success: false, error: "verification_unavailable" });
        }
    }
);
