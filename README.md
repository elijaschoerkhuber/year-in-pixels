# Year in Pixels

Ein privates, offlinefähiges Stimmungstagebuch als statische PWA – ohne Frameworks, Server oder externe Laufzeit-Abhängigkeiten. Die Einträge bleiben in IndexedDB auf deinem Gerät.

## Auf GitHub Pages veröffentlichen

1. Lade die Dateien dieses Repositorys auf GitHub hoch.
2. Öffne **Settings → Pages**.
3. Wähle bei **Build and deployment** die Quelle **Deploy from a branch**, dann den Branch `main` und den Ordner `/ (root)`, und speichere.
4. Öffne die angezeigte `https://…github.io/…`-Adresse einmal online. Der Service Worker speichert die App für die Offline-Nutzung.

## Auf dem iPhone installieren

1. Öffne die GitHub-Pages-Adresse in **Safari**.
2. Tippe auf **Teilen → Zum Home-Bildschirm** und füge die App hinzu.
3. Starte sie einmal mit Internetverbindung. Danach ist die App-Oberfläche auch offline verfügbar.

Der Jahreswechsel funktioniert über die Pfeile; Tage in der Zukunft sind gesperrt. Tippe einen vergangenen Tag oder **How was today?**, um eine Stimmung auszuwählen. Beim Tippen oder Wischen über die Farbskala wird sofort gespeichert; Emoji und Notiz sind optional. Über das Drei-Punkte-Menü kannst du JSON-Daten sichern, zwischen Dark und White Mode wechseln und das dargestellte Jahr als PNG im Format 9:16 oder 4:5 exportieren. Ein JSON-Import führt die Daten zusammen und aktualisiert Tage, die bereits vorhanden sind.

**Hinweis:** Die Einträge werden nicht an GitHub oder einen Server gesendet. Browserdaten können dennoch verloren gehen, etwa wenn Website-Daten gelöscht werden – exportiere daher gelegentlich eine Sicherung. GitHub Pages ist nur für die App-Dateien da; deine Tagebuchdaten bleiben lokal auf dem iPhone.
