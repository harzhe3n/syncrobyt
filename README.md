<div align="center">
<img width="1200" height="475" alt="GHBanner" src="https://ai.google.dev/static/site-assets/images/share-ais-513315318.png" />
</div>

# Run and deploy your AI Studio app

This contains everything you need to run your app locally.

View your app in AI Studio: https://ai.studio/apps/829114d5-798b-43ad-ba27-d06427a56997

## Run Locally

**Prerequisites:**  Node.js


1. Install dependencies:
   `npm install`
2. Set the `GEMINI_API_KEY` in [.env.local](.env.local) to your Gemini API key
3. Run the app:
   `npm run dev`

## Manual License Payments

The checkout creates a pending payment request and collects the buyer's SyncroByt
Computer ID and FIB sender phone. An admin must verify the transfer at `/admin`
before the account receives its PC-bound activation key.

The admin page also supports creating a customer account with a free, PC-bound
activation key. Use this only for intentional free grants; it bypasses payment
verification.

The website can prefill checkout when the desktop app opens a URL containing
the Computer ID in its fragment, such as `https://syncrobyt.com/#computerId=SB-ABCD-EFGH-JKLM-NPQR`.
The website removes the fragment after reading it. A browser cannot discover a
Windows hardware ID by itself; the desktop app must supply the ID.

Set these server-only values in `.env` (never commit that file):

- `AUTH_SECRET`: a random secret of at least 32 bytes.
- `ADMIN_SECRET`: a separate random secret of at least 32 bytes; enter it on `/admin`.
- `FIB_RECEIVER_PHONE`: your Iraqi FIB receiver number.
- `FIB_MIN_USD` and `FIB_MIN_IQD`: the accepted payment amounts (defaults are `$3` and `3900 IQD`).
- `SYNCROBYT_LICENSE_PRIVATE_KEY_B64`: the existing SyncroByt ECDSA P-256 PKCS#8 private key, Base64-encoded. Keep it only in the server environment; never put it in frontend code or Git.
- `SYNCROBYT_INSTALLER_PATH`: absolute path to `SyncroBytSetup.exe` on the server. Locally, the server falls back to the installer built under the sibling `app` folder.

For production, build the frontend and server, then run `npm start` behind Nginx
so `/api/*` requests reach the Node server. Do not serve only the `dist` folder:
the manual checkout, admin approval, and authenticated installer download require
the API. Copy the installer to the VPS and configure `SYNCROBYT_INSTALLER_PATH`
there; the installer binary is not stored in this Git repository.
