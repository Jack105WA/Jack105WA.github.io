# Google reCAPTCHA v3 setup

The website frontend uses the public reCAPTCHA site key and sends a short-lived token to this Firebase HTTPS function. The secret key is stored in Firebase Secret Manager and is never committed to GitHub.

## One-time setup

1. Confirm the reCAPTCHA key is a **score-based v3** key and that `jack105wa.github.io` is registered as an allowed domain in the Google reCAPTCHA Admin Console.
2. Install the Firebase CLI and sign in:

   ```sh
   npm install -g firebase-tools
   firebase login
   ```

3. From the repository root, select the existing Firebase project:

   ```sh
   firebase use jack105wa-web-server
   ```

4. Store the reCAPTCHA **secret key** in Firebase. The CLI prompts for it; do not put it in source code or commit it:

   ```sh
   firebase functions:secrets:set RECAPTCHA_SECRET_KEY
   ```

5. Install dependencies and deploy:

   ```sh
   cd functions
   npm install
   cd ..
   firebase deploy --only functions:verifyRecaptcha
   ```

The endpoint used by the website is:

`https://us-central1-jack105wa-web-server.cloudfunctions.net/verifyRecaptcha`

## Behavior

- The site requests a reCAPTCHA v3 token with the `page_visit` action.
- Firebase verifies it with Google's siteverify API.
- The function checks token validity, hostname, action, freshness, and a minimum score of 0.5.
- Successful verification is cached in the current browser tab for 10 minutes.
- A low score or invalid token blocks the current page with a retry screen.
- If Google or Firebase is unavailable, the static site fails open so a temporary outage does not lock everyone out.

Firebase Cloud Functions deployment may require the Firebase project to be on the Blaze (pay-as-you-go) plan. Check Firebase pricing and quotas before deployment.
