/* Jack105WA invisible Google reCAPTCHA v3. */
(() => {
    "use strict";

    const SITE_KEY = "6LeSrzAuAAAAAPLCzxsUnoqUPax23i-DkG4b3jgO";
    const VERIFY_ENDPOINT =
        "https://us-central1-jack105wa-web-server.cloudfunctions.net/verifyRecaptcha";
    const SESSION_KEY = "jack105wa:recaptcha:verified";
    const SESSION_TTL = 10 * 60 * 1000;

    // Google permits hiding the floating badge when equivalent reCAPTCHA
    // branding and links remain visible on the page.
    function installRecaptchaBranding() {
        if (document.getElementById("recaptcha-branding")) return;

        const style = document.createElement("style");
        style.textContent = `
            .grecaptcha-badge {
                visibility: hidden !important;
                opacity: 0 !important;
                pointer-events: none !important;
            }
            #recaptcha-branding {
                position: fixed;
                left: 10px;
                bottom: 8px;
                z-index: 1000;
                padding: 5px 8px;
                border-radius: 5px;
                background: rgba(0, 0, 0, .68);
                color: #fff;
                font: 11px/1.4 Arial, sans-serif;
            }
            #recaptcha-branding a {
                color: #fff;
                text-decoration: underline;
            }
        `;
        const branding = document.createElement("div");
        branding.id = "recaptcha-branding";
        branding.innerHTML =
            'This site is protected by reCAPTCHA. ' +
            '<a href="https://policies.google.com/privacy" target="_blank" rel="noopener noreferrer">Privacy</a> · ' +
            '<a href="https://policies.google.com/terms" target="_blank" rel="noopener noreferrer">Terms</a>';
        document.head.appendChild(style);
        document.body.appendChild(branding);
    }

    function hasRecentVerification() {
        try {
            const timestamp = Number(sessionStorage.getItem(SESSION_KEY));
            return Number.isFinite(timestamp) &&
                timestamp > 0 &&
                Date.now() - timestamp < SESSION_TTL;
        } catch {
            return false;
        }
    }

    function rememberVerification() {
        try {
            sessionStorage.setItem(SESSION_KEY, String(Date.now()));
        } catch {
            // The current page remains verified even if storage is unavailable.
        }
    }

    function showBlockedPage() {
        if (document.getElementById("recaptcha-block-screen")) return;

        const style = document.createElement("style");
        style.textContent = `
            #recaptcha-block-screen {
                position: fixed; inset: 0; z-index: 2147483647;
                display: grid; place-items: center; padding: 24px;
                box-sizing: border-box; background: rgba(10,8,18,.96);
                color: #fff; font-family: Arial,sans-serif; text-align: center;
            }
            #recaptcha-block-screen .recaptcha-card {
                width: min(100%,420px); padding: 28px; box-sizing: border-box;
                border: 3px solid #553019; border-radius: 14px;
                background: #96512F; box-shadow: 0 12px 40px rgba(0,0,0,.4);
            }
            #recaptcha-block-screen h1 { margin: 0 0 12px; font-size: 25px; }
            #recaptcha-block-screen p { line-height: 1.5; }
            #recaptcha-block-screen button {
                margin-top: 12px; padding: 11px 22px;
                border: 2px solid #553019; border-radius: 8px;
                background: #d92727; color: #fff; font-weight: 700; cursor: pointer;
            }
        `;

        const overlay = document.createElement("div");
        overlay.id = "recaptcha-block-screen";
        overlay.innerHTML = `
            <section class="recaptcha-card" role="alert">
                <h1>Verification required</h1>
                <p>We couldn't verify this visit. If you believe this is a mistake, try again.</p>
                <button type="button">Try again</button>
            </section>
        `;
        overlay.querySelector("button").addEventListener("click", () => {
            try { sessionStorage.removeItem(SESSION_KEY); } catch {}
            window.location.reload();
        });

        document.head.appendChild(style);
        document.body.appendChild(overlay);
    }

    function loadGoogleRecaptcha() {
        return new Promise((resolve, reject) => {
            if (window.grecaptcha && typeof window.grecaptcha.execute === "function") {
                resolve();
                return;
            }

            const script = document.createElement("script");
            script.src =
                "https://www.google.com/recaptcha/api.js?render=" +
                encodeURIComponent(SITE_KEY);
            script.async = true;
            script.onload = resolve;
            script.onerror = () => reject(new Error("Google reCAPTCHA could not load."));
            document.head.appendChild(script);
        });
    }

    async function verifyVisit() {
        installRecaptchaBranding();
        if (hasRecentVerification()) return;

        try {
            await loadGoogleRecaptcha();
            await new Promise(resolve => window.grecaptcha.ready(resolve));

            const token = await window.grecaptcha.execute(SITE_KEY, {
                action: "page_visit"
            });

            const response = await fetch(VERIFY_ENDPOINT, {
                method: "POST",
                // text/plain is a CORS-safelisted content type, so the browser
                // does not send an OPTIONS preflight request.
                headers: { "Content-Type": "text/plain;charset=UTF-8" },
                body: JSON.stringify({ token })
            });

            // Keep the site accessible before the Firebase function is deployed,
            // or during a temporary Google/Firebase outage.
            if (response.status === 404 || response.status >= 500) {
                console.warn("[reCAPTCHA] Verification backend is unavailable.");
                return;
            }

            const result = await response.json().catch(() => null);
            if (response.ok && result?.success === true) {
                rememberVerification();
                return;
            }

            if (response.status === 403) showBlockedPage();
        } catch (error) {
            console.warn("[reCAPTCHA] Verification could not run:", error);
        }
    }

    if (document.readyState === "loading") {
        document.addEventListener("DOMContentLoaded", verifyVisit, { once: true });
    } else {
        verifyVisit();
    }
})();
