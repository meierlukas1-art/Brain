# ⭐ Punkte-App

Web-App für 7 Freunde: Jeder hat ein eigenes Konto und kann den anderen **seine eigenen Punkte** geben
(Caspar vergibt Caspar-Punkte, Josef vergibt Josef-Punkte usw.). Jede Punktesorte hat einen eigenen,
**Wert (Multiplikator)**, den **nur der Admin (Lukas)** ändern kann – der Score wird immer live berechnet:

> **Score = Σ (Anzahl Punkte × Wert)**

| Person | Benutzername | Punkte | Startwert |
|---|---|---|---|
| 👑 Caspar | `caspar` | Caspar-Punkte | ×5 |
| 💎 Nuri | `nuri` | Nuri-Punkte | ×3 |
| ⭐ Bela | `bela` | Bela-Punkte | ×2 |
| 🍀 Friedi | `friedi` | Friedi-Punkte | ×1,5 |
| ⚡ Lukas | `lukas` | Luki-Punkte | ×1,2 |
| 🎯 Oskar | `oskar` | Oskar-Punkte | ×1 |
| 💀 Josef | `josef` | Josef-Punkte | **×−2 (Minuspunkte)** |

## Funktionen

- **Login** für alle 7 (eigenes Passwort, änderbar unter „Ich“). Alle sehen dieselben Daten.
- **Dashboard:** Gesamtranking (mit Wochen-Trend), Highlights (MVP der Woche, Spendabelste/r,
  meiste Minuspunkte, größter Einzel-Treffer), neueste Punkte, **Rangliste je Punktesorte**.
- **Punkte geben:** Empfänger wählen, Anzahl, Grund (Pflicht), Vorschau wie viel Score das bringt.
- **Tageslimit:** Jede Person darf pro Tag insgesamt höchstens **5** ihrer eigenen Punkte vergeben (egal an wen).
  Neuer Tag ab Mitternacht deutscher Zeit. Zurückgenommene Punkte zählen nicht mit.
- **Zurücknehmen:** Wer Punkte vergeben hat, kann sie wieder zurücknehmen (sonst niemand).
- **Punktwerte:** Nur der Admin (Lukas) kann die Multiplikatoren unter „Punktwerte“ ändern, alle anderen sehen
  sie mit 🔒 (der Server lehnt Änderungen von anderen ab). Den Namen einer Punktesorte darf jeder ändern.
  Alle Änderungen werden protokolliert und bleiben nach Neustarts erhalten.
- **Profile** mit Score-Aufschlüsselung, Abzeichen, erhaltenen und vergebenen Punkten.
- **Verlauf** mit Filter nach Person.
- Läuft auf Handy und PC, aktualisiert sich automatisch alle 15 Sekunden.
- **Admin (Lukas):** kann Punktwerte ändern und vergessene Passwörter zurücksetzen. (Admins per `ADMINS=lukas,caspar` änderbar.)

## Lokal starten

Benötigt nur [Node.js](https://nodejs.org) ab Version 18 – keine weiteren Pakete.

```bash
npm start        # startet auf http://localhost:3000
npm test         # automatische Tests
```

Beim **allerersten Start** werden für alle 7 zufällige Start-Passwörter erzeugt, im Log ausgegeben und in
`data/start-passwoerter.txt` gespeichert. Diese an alle verteilen – danach ändert jeder sein Passwort selbst.

## Online stellen (damit alle zugreifen können)

Wichtig: Der Server speichert alles in `DATA_DIR/db.json`. Der Hoster braucht deshalb einen
**dauerhaften Speicher (Volume)**, sonst gehen die Punkte bei einem Neustart verloren.
(Render „Free“ z. B. hat keinen dauerhaften Speicher – dafür ungeeignet.)

**Empfehlung: Railway** (ca. 5 $/Monat)
1. Auf railway.app mit GitHub einloggen → *New Project* → *Deploy from GitHub repo* → dieses Repo wählen.
   Railway erkennt das `Dockerfile` automatisch.
2. Im Service: *Settings → Volumes → Add Volume*, Mount-Pfad **`/data`**.
3. *Settings → Networking → Generate Domain* → das ist eure Adresse (https://…up.railway.app).
4. *Deployments → View Logs*: dort stehen beim ersten Start die **Start-Passwörter**.

**Alternative: Fly.io** – `fly launch` (Dockerfile wird erkannt), dann
`fly volumes create punkte_data --size 1` und in `fly.toml` mounten:
```toml
[mounts]
  source = "punkte_data"
  destination = "/data"
```

**Alternative: eigener Rechner / Raspberry Pi:** `npm start` und z. B. per Cloudflare Tunnel freigeben.

### Einstellungen (Umgebungsvariablen)

| Variable | Standard | Bedeutung |
|---|---|---|
| `PORT` | `3000` | Port |
| `DATA_DIR` | `./data` (Docker: `/data`) | Ordner für die Datenbank |
| `ADMINS` | `lukas` | Wer Passwörter zurücksetzen darf (kommagetrennt) |

### Passwort vergessen?
- Admin geht auf **Ich → Admin: Passwort zurücksetzen**, oder
- auf dem Server (bei gestopptem Server): `npm run reset-password -- josef`

## Sicherheit
Passwörter werden mit scrypt gehasht, Sitzungen per HttpOnly-Cookie (60 Tage), Schutz gegen
Cross-Site-Anfragen, Login-Sperre nach 10 Fehlversuchen, alle Eingaben werden escaped.
