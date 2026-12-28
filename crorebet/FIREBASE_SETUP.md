# Crorebet + Startk Bet Complaint Projects

Sirf ek Firebase project use hota hai: **aabis-boy**. Dono user panels alag collections use karte hain; existing Comaplin records `complaints` collection me hi rahenge.

## Projects aur files

Naya folder structure (teeno projects ke liye same):

- HTML files project ke directly root mein hain (`index.html` aur problem HTML files).
- `css/` — project ka local CSS.
- `js/` — browser JavaScript files; Crorebet backend `crorebet/js/functions/` mein hai.
- `admin/sw.js` PWA scope ke liye admin root par retain hai.
- `startk-bet/` bhi ab same root-HTML + `css/` + `js/` structure mein hai.

- **Crorebet user panel:** `crorebet/` — `index.html`, `deposit-problem.html`, `withdrawal-problem.html`, `account-problem.html`; browser JS in `crorebet/js/`, CSS in `crorebet/css/`, backend in `crorebet/js/functions/`
- **Startk Bet user panel:** `startk-bet/` — `index.html`, `deposit-problem.html`, `withdrawal-problem.html`, `account-problem.html`; browser JS in `startk-bet/js/`, CSS in `startk-bet/css/`; `startk_complaints` collection
- **Shared admin:** `admin/index.html` — ek hi mobile HTML UI with **combined home**; Comaplin/Startk Bet switch tabs nahi hain
- **Admin PWA:** `admin/manifest.webmanifest`, `admin/sw.js`, `admin/js/pin-config.js`; icons/logos root mein (`admin/icon-*.png`, `admin/apple-touch-icon.png`, `admin/crorebet-logo.png`, `admin/startk-bet-logo.png`, `admin/favicon.png`)
- **Firebase config:** Crorebet me `crorebet/js/firebase-config.js`, Startk Bet me `startk-bet/js/firebase-config.js`, Admin me `admin/js/firebase-config.js`
- **WhatsApp:** Comaplin `settings/whatsapp`, Startk Bet `settings/startk_whatsapp`
- **Telegram backend:** `crorebet/js/functions/index.js`

Startk Bet ka supplied logo apply kar diya gaya hai. Original `logo.webp` artwork ko black background ke saath PNG mein save kiya gaya hai taaki white “STARTK” lettering white panels par bhi visible rahe: `startk-bet/logo.png` aur `admin/startk-bet-logo.png`. CROREBET ka logo Startk Bet ke liye use nahi kiya gaya.

## 1. Firestore rules publish karein

Firebase Console me **aabis-boy** → **Firestore Database → Rules** me `firestore.rules` ka poora text paste karke **Publish** kijiye. `firebase-rules.txt` bhi same raw paste-ready rules ka copy hai.

- `complaints`: Comaplin user panel aur shared admin.
- `startk_complaints`: Startk Bet user panel aur shared admin.
- `settings/whatsapp` aur `settings/startk_whatsapp`: alag project WhatsApp settings.
- `settings/telegram`: client se read/write **deny**. Bot token/chat ID sirf Cloud Function (Admin SDK) access karega.
- Baaki collections deny hain.

## 2. Telegram setup — backend only

Dono collections par alag Firestore create triggers hain:

- `telegramComplaintNotification` → `complaints/{complaintId}`
- `telegramStartkComplaintNotification` → `startk_complaints/{complaintId}`

Dono same dynamic `complaintMessage` layout use karte hain. User panel forms ab frontend Telegram request nahi bhejte, isliye Cloud Function trigger ke saath duplicate delivery nahi hoti. `telegram-notify.js` placeholder helper file local testing ke liye retain hai, lekin forms me include nahi hai.

### A. Bot aur chat ID

1. BotFather se bot banakar bot token note kijiye.
2. Admin chat/channel ka chat ID note kijiye.
3. Pehle expose hue token ko BotFather me **/revoke** se rotate kijiye; real token public frontend JS me mat rakhein.

### B. Firebase Functions deploy karein

Firebase CLI installed aur logged in hona chahiye. Project root `crorebet` se:

```bash
firebase login
firebase use aabis-boy
cd js/functions
npm install
cd ../..
firebase deploy --only firestore:rules,functions
```

Functions ke liye Firebase project par **Blaze plan** ki zaroorat ho sakti hai.

Settings function URL:

`https://us-central1-aabis-boy.cloudfunctions.net/telegramSettings`

Admin HTML isi project ID aur `us-central1` region se URL banata hai.

### C. Admin se settings save/update karein

1. Shared admin → **Settings** → **Telegram Notifications**.
2. Bot token aur chat ID manually enter kijiye.
3. **Save / Update Telegram Settings** par click kijiye.

Bot token/chat ID browser localStorage me save nahi hote; function response me token return nahi hota. `settings/telegram` client Firestore rules me ab bhi `read, write: if false` hai.

**Security note:** `telegramSettings` HTTP function public POST save/update endpoint hai; production use se pehle secure authentication/access-code option ke saath replace karna recommended hai.

## 3. Admin combined home — koi project switch nahi

- Admin home page mein **dono projects ka data ek saath** show hota hai: Firestore `complaints` + `startk_complaints`, aur local fallback `crorebet_complaints_v1` + `startk_bet_complaints_v1`.
- Comaplin/Startk Bet upper switch tabs completely remove hain; koi tab switch karne ki zaroorat nahi hai.
- Har complaint card aur detail view me us record ke **apne project ka name/logo** show hota hai. Collection membership authoritative hai; record ka project label usse override nahi kar sakta.
- Admin **header, favicon aur PWA icons Crorebet branding** use karte hain. Startk Bet logo sirf Startk Bet complaint cards/details par show hota hai; combined home mein koi header switch nahi hai.
- Search, filters, stats aur JSON export combined list par kaam karte hain. Individual delete record ke apne project collection/local list par hota hai; dusre project ka data affect nahi hota.
- Settings page par **Comaplin WhatsApp** aur **Startk Bet WhatsApp** dono numbers ke alag fields hain; ek save button dono project settings save karta hai, switch ki zaroorat nahi hai.
- Copy buttons **sirf Mobile Number, Email ID, Password / Code** ke liye hain. Har delete ke liye exactly ek confirmation hoti hai.
- Detail view available raw fields, screenshot, record ID aur delete action show karta hai.

## 4. Admin PIN lock

- `admin/js/pin-config.js` me `pin: ''` rakhne par pehli baar admin UI khud **new 6-digit PIN + confirmation** maangti hai.
- Valid six-digit config PIN bhi use kiya ja sakta hai; purana placeholder `000000` accepted nahi hai.
- Pehli baar setup/unlock ke baad usi browser me same PIN par auto-unlock hota hai. Plaintext PIN localStorage me save nahi hota; fingerprint aur unlock flag save hote hain.
- `pin-config.js` me PIN change hone par page reload ya live config check par lock dobara aata hai; naya PIN enter karne par naya fingerprint save hota hai.
- Ye client-side PIN hai: public JavaScript/local storage se use read/edit kiya ja sakta hai. Sensitive production admin ke liye server-side authentication better hai.

## 5. Mobile PWA install

Admin UI ek hi HTML page hai. Companion files:

- `admin/manifest.webmanifest`
- `admin/sw.js`
- `admin/js/pin-config.js`
- `admin/` — 192px, 512px, maskable aur Apple touch icons
- `admin/` — Comaplin aur Startk Bet branding images

Admin folder ko Vercel par deploy karne ke baad HTTPS par **Settings → Admin App → Install Admin App** use kijiye, ya mobile browser menu me **Add to Home Screen / Install app** choose kijiye. Service worker app shell ko cache karta hai; `pin-config.js` aur branding assets network-first hain taaki changes installed app me stale na rahein.

## 6. Vercel manual deployment

Static sites ke liye build step nahi hai. Firebase config already files me saved hai. Connector se deploy retry mat kijiye; manual deployment settings ye hain:

### Comaplin help / user panel

- Root Directory: `crorebet`
- Build Command: blank
- Output Directory: `.`

### Startk Bet help / user panel

- Root Directory: `startk-bet`
- Build Command: blank
- Output Directory: `.`

### Shared admin

- Root Directory: `admin`
- Build Command: blank
- Output Directory: `.`

Firebase Cloud Function ka deployment Vercel se alag hai; section 2 ke Firebase commands use kijiye.
