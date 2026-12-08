# Stage 11: AI log

## Tools
- Claude

## Conversations
- [shared conversation](https://claude.ai/share/1bd9bce6-eec6-4922-bb67-d21a7e76f691)  (same conversation as stage 10: reading the Stage 11 guide, accounts with bcrypt and JWT, protected routes, login and register pages)

## Key requests
### 1. Accounts on the server
- Asked: help me go through Stage 11 following the guide.
- Got: `bcryptjs` and `jsonwebtoken`, `JWT_SECRET` and `JWT_EXPIRES_IN` in `backend/.env.example`, the startup check in `server.js` (no secret or shorter than 32 characters: the server does not start), `routes/auth.js` with `/register`, `/login`, `/me`, the `requireAuth` middleware in `middleware/auth.js`, `/auth` and `requireAuth` in front of `/tiruri` in `app.js`.
- Changed or rejected: `/register` also checks the length of the name (max 100, like the column) and of the password (max 72 bytes, the part bcrypt actually uses). The demo accounts are dispatchers: `ana@fleettrack.local` and `bogdan@fleettrack.local`, with the hash of `parola123` generated from `backend/`; the five sample trucks are split 3 / 2 between them instead of the guide's tasks.

### 2. The ownership rule
- Asked: every truck belongs to the dispatcher who is logged in.
- Got: `DEMO_USER_ID` replaced with `req.user.id` in all five places in `routes/tiruri.js`, with the comment that explains the rule.
- Changed or rejected: nothing; I checked that no route reads `user_id` from `req.body` or `req.query` (a `user_id` sent by the client is dropped by `valideazaTir`). `/categorii` stays public, because the route types are the same for everybody.

### 3. The frontend
- Asked: login, register, private pages and logout, in the FleetTrack design.
- Got: the token in `api.js` (saved, sent as `Authorization: Bearer`, logout on 401), `auth/AuthContext.jsx` with `useAuth`, `auth/ProtectedRoute.jsx`, `AuthProvider` in `main.jsx`, the public and private routes in `App.jsx`, `LoginPage` and `RegisterPage` with `AuthForm.module.css`.
- Changed or rejected: the pages use the app's style (a photo next to the form, the same inputs as `TirForm`, `btn-primary`), not the plain form from the guide. The user's name and the "Ieșire" button sit in a box in the dark sidebar, above the clock, not in a top header; on a narrow screen only the logout icon remains. The token key is `fleettrack_token` and `localStorage` access is inside `try`, like the theme. The register page also checks the email with the same regular expression as the server and has `data-testid` attributes for its fields.

### 4. Testing
- Asked: check the rules with curl and in the browser with two users.
- Got: server without `JWT_SECRET` refuses to start; `/tiruri` without a token and with an invalid token 401; Ana sees trucks 1–3, Bogdan 4–5; Ana gets 404 on GET, PATCH and DELETE for truck 4; a POST with `user_id: 2` still creates the truck for Ana; wrong password and unknown email give the same 401 message; register 201, the same email again (also in capitals) 409, invalid data 400; in `users` only `$2b$10$...` hashes. Browser: `/tiruri/1` without an account goes to `/login`, the wrong password shows the server message, after login the app goes back to `/tiruri/1`, a refresh keeps the session, "Ieșire" goes to `/login`, Bogdan sees only his trucks and gets "Tirul nu există" on `/tiruri/1`, a broken token in `localStorage` logs out, a new account starts with an empty fleet. `npm run lint` and `npm run build` pass.
- Changed or rejected: nothing kept from the tests; `docker compose down -v` + `up -d` brings back the demo data.

## What I learned / what did not work
am înțeles că securitatea stă pe server, nu în interfață: faptul că pagina flotei nu se deschide fără cont este doar comoditate, adevărata protecție este `requireAuth` din fața rutei `/tiruri` și filtrul `AND user_id = ?` din fiecare interogare; fără ele, oricine ar putea cere datele cu curl. Parola nu se salvează și nu se decriptează niciodată: bcrypt face din ea un hash cu salt (de aceea Ana și Bogdan au aceeași parolă, dar Maria, creată din aplicație, are alt hash), iar la autentificare se compară parola primită cu hash-ul. Un token JWT are trei părți; mijlocul se poate citi de oricine (l-am decodat cu `base64 -d` și am văzut `sub`, `email`, `iat`, `exp`), deci în el nu pun nimic secret, dar nu se poate modifica fără `JWT_SECRET`, pentru că semnătura nu s-ar mai potrivi; de aceea serverul refuză să pornească fără secret sau cu unul prea scurt. Id-ul utilizatorului vine doar din token: un `user_id` trimis în corpul cererii este ignorat, iar un tir al altui dispecer dă 404, nu 403, ca să nu se afle nici măcar că există. La autentificare, mesajul este același pentru email inexistent și parolă greșită, ca să nu se poată afla ce conturi există. În React, contextul ține utilizatorul curent pentru toată aplicația, `ProtectedRoute` trimite la `/login` și reține pagina cerută, iar la reîncărcare sesiunea se păstrează pentru că token-ul stă în `localStorage` și se verifică prin `/auth/me`; compromisul este că un script rulat în pagină ar putea citi token-ul. Ce nu a mers din prima: după ce `/tiruri` a devenit protejată, comenzile curl din etapa 10 răspund 401 până nu adaug antetul `Authorization`; conturile demo nu merg până nu reîncarc schema cu `docker compose down -v` și `up -d`, iar backend/.env trebuie completat cu `JWT_SECRET`, altfel serverul nu pornește.
