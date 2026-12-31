<!-- =============================================================================
EH3D-STUDIO
Copyright (C) 2026 JuanenRac (Electro Hobby 3D) <electrohobby3d@gmail.com>
GPL-3.0-or-later - see LICENSE
============================================================================= -->

<p align="center">
  <img src="images/EH3D_BANNER.svg" alt="EH3D-STUDIO banner" width="100%">
</p>

# 🧭 EH3D-STUDIO

<p align="center"><a href="README.md">🇺🇸 English</a> | <a href="README_spa.md">🇪🇸 Español</a> | <a href="README_fra.md">🇫🇷 Français</a> | <a href="README_ita.md">🇮🇹 Italiano</a> | 🇩🇪 <b>Deutsch</b> | <a href="README_zho.md">🇨🇳 中文</a> | <a href="README_jpn.md">🇯🇵 日本語</a> | <a href="README_por.md">🇵🇹 Português</a></p>

### Das Konfigurationspanel des EH3D-Servers: die Maschinen und ihre Stationen, die Aufträge, die Benutzer und die Tokens der Programme, alles gegliedert und im Aussehen von BUNGARD-GUI, in 8 Sprachen.

<p align="center">
  <img src="https://img.shields.io/badge/License-GPL%203.0--or--later-blue.svg" alt="GPL 3.0 or later">
  <img src="https://img.shields.io/badge/Stack-React%20%2B%20TypeScript-00599C.svg" alt="React and TypeScript">
  <img src="https://img.shields.io/badge/Languages-8-00E5FF.svg" alt="Languages">
  <img src="https://img.shields.io/badge/Version-0.4.1-0f6cbd.svg" alt="Version">
  <img src="https://img.shields.io/badge/Maturity-functional-4CAF50.svg" alt="Maturity">
</p>

---

**Ehrlichkeitscheck - was heute läuft:** eine Webanwendung in React und TypeScript, die sich bei EH3D-SERVER anmeldet und zeigt und ändert, was dieser enthält: die Maschinen mit Station, Knoten und Konfigurationsdateien, die Aufträge, die Benutzer und die Tokens, die Live-Ereignisse. Der Client der API, die Regeln der Formulare, das Menü je Rolle und die 8 Sprachen sind durch 1200 Tests abgedeckt, und die Seiten wurden in einem Browser gegen einen lokalen Server mit simulierten Maschinen angesehen. **Sie wurde nicht mit Maschinen auf einem Prüfstand benutzt**, und der Server beendet TLS noch nicht.

---

> **Sicherheitsstatus (Safety und IT-Sicherheit):** Dies ist kein Sicherheitssystem. Studio ändert, was ein Server enthält, der Maschinen bewegt: eine falsche Knotenadresse oder ein falsches Token, eine falsche Station oder eine gelöschte Maschine können eine Werkstatt stoppen oder einen Auftrag auf die falsche Maschine lenken, und ein hier erzeugtes Token erlaubt einem Programm, Aufträge zu senden. Der Server prüft die Rolle der Person bei jeder Anfrage; einen Knopf zu verbergen ist nur eine Bequemlichkeit. In einem unverschlüsselten Netz läuft das Token im Klartext (der Server beendet TLS noch nicht): im Heimnetz oder über ein VPN verwenden. Das Projekt ist unabhängig: Es wird nicht von Bungard Elektronik hergestellt, gebilligt oder unterstützt.

## 📋 Auf einen Blick

| | |
|---|---|
| Version | `0.4.1` |
| Reifegrad | Funktionsfähig |
| Tests | 1200 Tests (`npm test`) |
| Technologie-Stack | React 19, TypeScript, Vite |
| Auf echter Hardware | Nicht mit Maschinen auf einem Prüfstand: im Browser gegen einen lokalen Server mit simulierten Maschinen angesehen |

**Springe zu:** [Überblick](#-überblick) · [Architektur](#-architektur) · [Schnellstart](#-schnellstart) · [Tests](#-tests) · [Struktur](#-struktur-des-repositorys) · [Verwandte](#-verwandte-projekte)

## 🚦 Projektstatus

Jede Zeile ist ein Teil dieses Repositorys, und die Ampel sagt, wie weit er heute ist. Sie beruht auf dem, was das Repository zeigen kann (Tests, Builds, Läufe), nicht auf dem, was geplant ist.

🟢 Fertig und überprüft · 🟡 Funktioniert, mit bekannten Grenzen · 🟠 Teilweise fertig oder noch nicht überprüft · 🔴 Nicht gemacht oder funktioniert nicht

| Bereich | Stand | Was das hier bedeutet |
|---|---|---|
| Software | 🟡 | Die Anwendung baut ohne Warnungen (Typen, Lint, Build) und wird vom Server an der Wurzel seiner Adresse ausgeliefert; sie lief in einem Browser gegen einen lokalen Server. |
| Tests | 🟡 | 1200 Tests bestehen (`npm test`): der Client der API mit seinen Fehlern, die Regeln für Namen, Passwörter und Adressen, das Menü je Rolle, die Flotte je Station, die Aktionen eines Auftrags, die 8 Sprachen und der Client gegen einen simulierten Server, der ausfällt, ablehnt, schweigt, die Anmeldung ablaufen lässt oder zufällig ausfällt. |
| Seiten | 🟡 | Übersicht, Maschinen je Station, Aufträge, Live-Ereignisse, Maschinen, Benutzer und Tokens, Server, Konto, Einstellungen und Info sind geschrieben; Aufträge und Maschinen werden gegen die echte API des Servers verwaltet. Keine Seite wurde von jemand anderem als dem Autor erprobt. |
| Gemeinsame Dienste | 🟠 | Projekte, Maschinen und Aufträge, Sicherheit und Entwurfsberichte sind geschrieben und gegen einen Server-Ersatz getestet; nicht gegen einen laufenden EH3D-SERVER oder auf dem CM5. |
| Sprachen | 🟡 | 8 Sprachen in jedem Text, auch in den Ablehnungen des Servers; die Texte liest ein Test, aber nur Englisch und wenige Sätze der anderen hat ein Mensch gelesen. |
| Echte Maschinen | 🔴 | Auf einem Prüfstand wurde nichts damit gemacht: keine Maschine hinzugefügt, kein Knoten erreicht und kein Auftrag über sie auf einer echten Maschine ausgeführt. |
| Dokumentation | 🟡 | README in acht Sprachen, die Einstellungen des Servers und wie man Studio auf die CM5 bringt. |

## 🎯 Überblick

* **Überwachung:** die Übersicht (Maschinen frei, laufend und wartend, Aufträge bereit, aktiv, fertig und fehlgeschlagen), die Maschinen unter ihren Stationen mit dem Fortschritt jedes Auftrags, die Auftragsliste mit Filtern und Aktionen und die Live-Ereignisse des Servers über sein Websocket.
* **Konfiguration:** die Maschinen (Kennung, Name, Modell, Station, ein Knoten mit Adresse und Token oder der Simulator, der Text der beiden Konfigurationsdateien und die Maschinendatei), die Benutzer mit ihrer Rolle, die Tokens der Programme und die Einstellungen des Servers, aus seinem Vertrag gezeichnet: jede Einstellung und jeder Schalter, hier änderbar, wenn der Server die Änderung im laufenden Betrieb erlaubt. Eine Anmeldung ohne Administratorrolle liest die leichte, schreibgeschützte Ansicht der gültigen Werte (mit ETag) und sieht sie mit den Texten der eigenen Kopie des Vertrags in Studio; Studio meldet, wenn der Vertrags-Hash des Servers nicht der dieser Kopie entspricht.
* **Konto:** das Passwort der Person, die Sprache, das Thema und wie oft die Seiten den Server erneut fragen.
* **Das Aussehen von BUNGARD-GUI:** das Thema Forge als Standard (warmes Schwarz, Bernstein, Karten mit zwei abgeschnittenen Ecken, Chips mit Bernsteinrand) und drei weitere: Papier, Neon und Mitternacht.
* **Vom Server ausgeliefert:** mit `studio_dir` in `server.cfg` liefert der Server diese Seiten an der Wurzel seiner eigenen Adresse aus, es ist also nichts weiter zu installieren und keine Cross-Origin-Einstellung nötig.
* **Eine Zusammenfassung vor dem Start eines Auftrags:** die Starttaste eines Auftrags öffnet ein Fenster mit dem, was er tut, wie lange er dauert, wie weit jede Achse fährt (der Trockenlauf des genauen Plans, den der Server misst) und was in der Datei falsch aussieht (eine wahrscheinlich falsche Einheit, eine Arbeit größer als der Tisch, ein Maßstab ungleich 1, eine Achse, die ihren Verfahrweg verlassen würde); Start im Fenster startet ihn. Die Einstellungen haben dafür einen Schalter (standardmäßig an); aus, fragt die Taste wie bisher «Sicher?».
* **Pick-and-Place-Knoten und die Freigabe eines Auftrags:** Der Reiter Knoten der Auftragsseite listet die Zuführungs- und Kopfknoten auf, die der Server führt, mit ihrem Zustand, ob sie bereit sind und was sie zuletzt gemeldet haben, und aktualisiert sich selbst, wenn der Server über seinen Websocket meldet, dass sich ein Knoten geändert hat; ein Bediener kann einen Knoten sofort abfragen, und ein Administrator trägt Knoten ein, ändert und entfernt sie (jeweils zweimal gefragt, das Token wird nie angezeigt). Die Warteschlange zeigt den Hash jedes Auftrags und wer ihn freigegeben hat; wer den Bereich `jobs:authorize` hat, gibt ihn frei, der Start sendet den gezeigten Hash, und ein Auftrag, der sich nach der Freigabe geändert hat, wird abgelehnt und mit seinem neuen Hash erneut gezeigt. Gegen einen simulierten Server ausprobiert; nie mit einer echten Zuführung, einem echten Kopf oder einer echten Maschine. Ein Kopfknoten mit Motoren, der meldet, dass seine Düsen nicht als geparkt bestätigt sind, hat die Taste „Düsen in Parkposition“: Ein Bediener sieht sich den Kopf an, hakt das an, bestätigt zweimal und gibt bei gesperrter Anmeldung das Passwort ein; es wird nie von selbst gesendet. Nur gegen einen Simulator ausprobiert.
* **Firmware-Aktualisierung der Bohrknoten:** ist der Serverschalter `node_update_enabled` an (ab Werk aus), legt ein angemeldeter Administrator auf dem Reiter Knoten einen Knoten an (sein Schlüssel wird einmal angezeigt), wählt das signierte Abbild einer Version, sieht, von welcher auf welche Version gewechselt würde, bestätigt und verfolgt den Knoten, bis er die neue Version meldet; jede Ablehnung des Servers wird in den 8 Sprachen erklärt. Nur gegen eine Server-Attrappe erprobt; nie mit einem echten Knoten oder Abbild.
* **3D-Drucker, nur lesend:** Der Reiter Drucker der Auftragsseite zeigt die vom Server beobachteten Drucker (Bambu Lab im LAN-Modus, Klipper über Moonraker oder simuliert): Zustand, Temperaturen mit Sollwerten, Fortschritt, Restzeit, Schichten, Kamera und ein Feld mit Warnungen, dazu eine Meldungszeile, wenn etwas Neues schiefgeht oder ein Druck fertig ist. Es gibt keine Bedienung: Von Studio kann nichts an einen Drucker gesendet werden. Nur gegen einen Simulator gesehen.
* **Die Drucker in einfachen Worten und ihre letzten Drucke:** unter der Tabelle der Drucker zeigt eine Karte, was jeder Drucker in einem kurzen Satz sagt und wie dringend es ist, jede Meldung in der Sprache von Studio erklärt, und wie seine letzten Drucke verlaufen sind (vom Server gelesen, der nur in Worte fasst, was die Drucker gesagt haben). Studio spielt den Ton der Meldungen einmal für Neues und bietet das Vorlesen an, wenn der Server einen Text hat, der eine Stimme wert ist, und der Browser eine Stimme hat. Ein Server, der das noch nicht hat, wird in einem Satz gemeldet. Nur gegen einen Simulator gesehen; nichts lief mit einem echten Drucker. Sagt der Server, dass er eine eigene Stimme hat (der Schalter `voice_engine`, standardmäßig aus), spielt ein zweiter Knopf den Ton ab, den er erzeugt, und ein Kästchen, das bei jedem Öffnen der Seite aus ist, spielt ihn bei neuen dringenden Meldungen von selbst ab; bei einer Ablehnung liest die Stimme des Browsers vor.
* **Freigabe, Artefakte, Aufgaben, Slicen und Kopien auf freien Druckern:** Ein Gerber-Auftrag zeigt seine Lagen und die Befunde seiner Prüfung (nur lesend, seitenweise, nach Schweregrad, Lage und Regel gefiltert); der Reiter Freigabe listet die Projekte und Artefakte des Servers und mit wem sie geteilt sind (eine Freigabe wird zweimal bestätigt, ihr Rückzug ebenfalls) sowie die Rechenaufgaben, die nie eine Maschine berühren; der Reiter der Drucker schneidet eine STL- oder 3MF-Datei in ein G-Code-Programm innerhalb der Grenzen eines Druckers des Servers (er erzeugt nur das Programm) und verteilt Kopien eines Drucks in die Warteschlangen der freien Drucker, wo eine Person jede startet. Das Verfahren einer CNC-Maschine von Hand und der Testschuss eines Lasers fragen erneut nach dem Passwort und wirken nur, solange die Taste gehalten wird; Loslassen, Fokusverlust oder Verlassen der Seite stoppen sie. Nur gegen einen simulierten Server getestet. Beides ist auf dem Server aus, bis ein Administrator `hand_motion_enabled` einschaltet, und das Scharfschalten verlangt jedes Mal eine Bestätigung.
* **Die Maschinen des Servers, einzeln:** Ein Bambu-Lab-Drucker wird auf Wunsch ausgelesen (Zustand, Temperaturen, Druck, Spulen und Meldungen), und ein Administrator kann den Server das gemerkte Zertifikat vergessen lassen; ein 3D-Drucker zeigt Heizungen und Schicht, nimmt eine Zieltemperatur innerhalb seiner Grenze an (zweimal gefragt), und der Schlüssel für Moonraker- und OctoPrint-Programme lässt sich erzeugen, ersetzen oder entziehen; eine CNC-Maschine zeigt ihre Position; ein Bestückungsautomat listet seine Feeder und lässt sie nachfüllen. Die Einstellungen des Servers lassen sich durchsuchen und auf die vom Standard abweichenden einschränken. Nur gegen einen simulierten Server erprobt.
* **Revisionen, Aufzeichnungen und Druckerdateien:** der Tab Freigabe listet die Revisionen jedes Projekts, die der Eigentümer oder ein Administrator zurückzieht und wiederherstellt (keine Datei wird gelöscht); der Tab Knoten zeigt die Prozesse der Bestückungsplatinen; der Tab Laser hält die Ergebnisse der Materialtests fest; und bei einem über das Netz gelesenen Bambu-Lab-Drucker listet und lädt ein Bediener dessen Dateien. Braucht einen Server, der das bietet; nur gegen Attrappen getestet.

## 🧩 Rolle in EH3D

EH3D-STUDIO ist für EH3D-SERVER, was ARMOR-STUDIO für den ARMOR-Server ist: der eine Ort, an dem alles, was der Server enthält, konfiguriert und verfolgt wird, gegliedert und klassifiziert. Die Programme (EH3D-DRILLPRO, EH3D-ROUTEPRO, EH3D-BUNGARD-GUI, der Touchscreen der Maschine) nutzen die hier erzeugten Tokens und die hier eingerichteten Maschinen; die Maschinen selbst werden über ihre Knoten erreicht.

## 🏛️ Architektur

<p align="center">
  <img src="images/architecture.svg" alt="Architektur von EH3D-STUDIO: wer es nutzt, was es enthält und wovon es abhängt" width="100%">
</p>

Wie die Teile dieses Repositorys zusammenpassen: wer mit ihm spricht, was es enthält und wovon es abhängt. Das Bild wird aus `docs/architecture.json` gezeichnet und gegen den Code geprüft.

## 🖼️ Screenshots

<p align="center">
  <img src="images/screenshots/overview.png" alt="overview" width="100%">
</p>

<p align="center"><em>Die Übersicht: Maschinen frei, laufend und wartend und die Aufträge nach Zustand.</em></p>

<p align="center">
  <img src="images/screenshots/fleet.png" alt="fleet" width="100%">
</p>

<p align="center"><em>Die Maschinen unter ihren Stationen, mit Zustand und Fortschritt jedes Auftrags.</em></p>

<p align="center">
  <img src="images/screenshots/jobs.png" alt="jobs" width="100%">
</p>

<p align="center"><em>Die Aufträge mit ihren Filtern und den Aktionen, die die Rolle erlaubt.</em></p>

<p align="center">
  <img src="images/screenshots/prepare.png" alt="prepare" width="100%">
</p>

<p align="center"><em>Einen Auftrag vorbereiten: die getippte Arbeit, der Plan und die vom Server berechnete Zeit.</em></p>

<p align="center">
  <img src="images/screenshots/job.png" alt="job" width="100%">
</p>

<p align="center"><em>Ein Auftrag: der Plan mit den schon gebohrten Löchern, der Fortschritt und die Tasten seines Zustands.</em></p>

<p align="center">
  <img src="images/screenshots/machine.png" alt="machine" width="100%">
</p>

<p align="center"><em>Eine Maschine: was sie tut, was auf sie wartet und die zuletzt beendeten Aufträge.</em></p>

<p align="center">
  <img src="images/screenshots/machines.png" alt="machines" width="100%">
</p>

<p align="center"><em>Die Maschinen des Servers: Station, Knoten und Konfigurationsdateien.</em></p>

<p align="center">
  <img src="images/screenshots/access.png" alt="access" width="100%">
</p>

<p align="center"><em>Die Benutzer mit ihrer Rolle und die Tokens der Programme.</em></p>

<p align="center">
  <img src="images/screenshots/server.png" alt="server" width="100%">
</p>

<p align="center"><em>Die Einstellungen des Servers, aus seinem Vertrag erzeugt: Ein Administrator ändert diejenigen, die der Server einen Client ändern lässt.</em></p>

<p align="center">
  <img src="images/screenshots/updates.png" alt="updates" width="100%">
</p>

<p align="center"><em>Die Seite Aktualisierungen: was installiert ist, das neueste Release auf GitHub und was der Helfer des Servers getan hat.</em></p>

<p align="center">
  <img src="images/screenshots/preferences.png" alt="preferences" width="100%">
</p>

<p align="center"><em>Die Einstellungen: Sprache, Thema und Aktualisierung.</em></p>

## ✨ Funktionen

* **Jede Rolle sieht ihr Menü:** ein Betrachter sieht die Seiten der Überwachung, die Serverseite und die Kontoseiten; ein Administrator zusätzlich Maschinen und Benutzer und Tokens.
* **Prüfungen vor dem Senden:** Namen, Passwörter und Knotenadressen werden im Formular geprüft, und die Ablehnung des Servers erscheint als Satz in der Sprache der Person.
* **Tokens nur einmal sichtbar:** das Token eines Programms erscheint beim Erzeugen und nie wieder; das Token eines Knotens wird nach dem Speichern nie angezeigt. Ein nicht abgelaufenes Token kann nach einer Bestätigung ein neues Geheimnis erhalten: Das bisherige funktioniert sofort nicht mehr, und das neue wird einmal gezeigt.
* **Folgt dem Server:** Flotte und Aufträge aktualisieren sich selbst (oder nur auf Anforderung), und die Live-Seite verbindet sich neu, wenn die Verbindung abbricht.
* **Aktualisierungen:** eine Seite für den Administrator vergleicht den installierten Server und Studio mit den neuesten Releases auf GitHub, prüft auf Anfrage und aktualisiert, was neuer ist, und zeigt, was der Helfer des Servers tut, während er arbeitet; startet der Server selbst neu, kommt die Seite von selbst zurück. Die Aktualisierung braucht `updates_dir` in `server.cfg` und den installierten Helfer von EH3D-SERVER; getestet mit Attrappen für GitHub und systemd, nie an einer echten Installation. Ein Administrator kann außerdem die Version wiederherstellen, die die letzte Aktualisierung zurückgelassen hat, und den Verlauf der Aktualisierungen leeren. Hat die Maschine die Datei der erlaubten Unterzeichner (`/etc/eh3d-update.signers`), installiert der Helfer nur eine Version, die neben jeder Datei eine gültige `.sig` veröffentlicht; diese Seite zeigt nicht, ob eine Version signiert ist.
* **Zustand, Support und verschlüsselte Sicherung:** Auf der Server-Seite sieht ein Administrator Prozessor, Speicher, Datenträger und Temperatur des Server-Rechners samt Warnungen, lädt ein Supportpaket ohne Namen oder Geheimnisse herunter und erstellt, wenn der Server `backup_enabled` hat, eine mit Passwort verschlüsselte Sicherung des Datenordners oder stellt eine wieder her (wirksam beim nächsten Start des Servers). Das Passwort wird nirgends gespeichert. Nur gegen eine Attrappe des Servers erprobt.
* **Fertigung (Code und Firmware):** unter Design und Fertigung lässt sich bearbeiten, was eine Fabrik aus einer `.eh3d`-Datei eines Projekts braucht: Softwareprojekte mit Quellen, Chips, Abbilder mit SHA-256, Programmierschritte, deren nicht umkehrbare eine Person bestätigt, und das Lizenzinventar mit Copyleft-Hinweis. Erfordert `fabrication_enabled` auf dem Server (standardmäßig aus); Studio baut, programmiert und signiert nichts. Nur gegen Attrappen getestet.
* **Fertigung (Montage, Prüfung und Produkt):** Dieselbe Karte bearbeitet auch die Montage (Teile und Schritte mit Bildern und Anzugsmomenten), den Prüfplan (Messgeräte, Grenzwerte, Kriterien, Vorrichtungen) und das Produkt (Varianten, Etiketten, Verpackung, Handbücher, Erklärungen, Ersatzteile, Support). Nur gegen Attrappen und einen lokalen Server erprobt: keine Fabrik und kein Messgerät.
* **Paket für die Fertigung und ihre Ergebnisse:** exportiert ein signiertes Paket für eines von fünf Fertigungsprofilen (Quellen nur, wenn angekreuzt, optional ein Passwort je Zweig), signiert außerhalb des Browsers mit `eh3d-project sign-request`; importiert ein zurückgegebenes Los nur, wenn die Signatur gültig ist und es zum selben Projekt gehört, und zeigt jede Einheit mit Seriennummer, programmiertem Hash, Prüfungen und Abweichungen. Nur gegen Attrappen getestet: keine Fertigung und keine echte Signatur.
* **Einen Auftrag hier vorbereiten:** Maschine wählen und die Arbeit als die Dateien angeben, die die Programme lesen (`.NCD` mit `.DTD`, `.PLT` mit `.RTD`), oder als von Hand getippte Löcher (Werkzeug, x und y, mit Vorschub, Drehzahl und Zusatzhub je Werkzeug); den Plan, die Zeit und den Verfahrweg ansehen, die der Server berechnet, und den Auftrag bereitlegen. Ein Auftrag startet nie von selbst. Eine Bohrdatei, die ihre Zahlenschreibweise nicht angibt, wird nicht geraten: eine Liste sendet das gewählte Format (`drill_format`), und die Ablehnung sagt in den acht Sprachen, was zu wählen ist.
* **Eine Seite für jeden Auftrag:** der Plan mit den schon gebohrten Löchern gefüllt und dem nächsten umringt, wie weit er ist, wer ihn gemacht hat und wann, die Werkzeuge und die zum Zustand passenden Tasten (starten, bestätigen, stoppen, löschen). Die Aufträge, die auf den Bediener warten, stehen oben in der Übersicht mit ihrer Taste Bestätigen.
* **Starten fragt noch einmal nach:** Die Schaltfläche Starten auf der Auftragsseite, in der Liste des Monitors und in der Warteschlange einer Maschine braucht eine zweite Berührung (die erste ändert die Schaltfläche in „Sicher?“, und sie zu verlassen bricht ab), damit eine versehentliche Berührung die Maschine nicht in Gang setzt.
* **Bestätigen und Fortsetzen fragen auch nach:** Überall, wo ein wartender oder angehaltener Auftrag weiterlaufen kann, ändert der erste Klick die Schaltfläche nur in „Sicher?“; erst der zweite sendet den Befehl.
* **Alle Maschinen anhalten:** eine rote Schaltfläche auf jeder Seite (zwei Klicks) bittet den Server, alle Maschinen anzuhalten, die er steuert, und zeigt, wie es bei jeder ausgegangen ist. Es ist ein Software-Stopp, kein Hardware-Not-Halt.
* **Eine Liste, mit der man arbeiten kann:** Suche nach Name, Maschine, Person oder Zustand, fünf Sortierungen, ein CSV des Angezeigten und eine Taste, die die beendeten Aufträge entfernt; die Übersicht summiert, was die Maschinen getan haben (Aufträge, Löcher, Stunden).
* **Hinweise:** der Titel des Tabs zählt die Aufträge, die auf den Bediener warten, und, wenn die Person es einschaltet, melden ein Ton und eine Browser-Benachrichtigung, wenn ein neuer zu warten beginnt.
* **Maschinen ziehen zwischen Servern um:** jede Maschine lässt sich kopieren, und die Maschinen eines Servers lassen sich in eine Datei exportieren und in einen anderen importieren (die Zugriffstokens der Knoten werden nie exportiert).
* **Die Web-Oberfläche eines Knotens, einen Klick entfernt:** die Seite der Maschinen und das Formular einer Maschine mit EH3D-Knoten verlinken auf die eigene Oberfläche des Knotens, wo die Stopp-Optionen (ein Stopp leert den Sende-FIFO, sicherer Zustand beim Neustart) mit dem Passwort geändert werden. Studio ändert keine davon und sendet dieses Passwort nie. Nicht auf einer Platine erprobt.
* **Eine Seite für jede Maschine, Kopien und ein ausgefallener Server:** die Seite einer Maschine zeigt, was sie tut, die auf sie wartenden Aufträge mit ihrer Gesamtzeit und die zuletzt beendeten; ein Auftrag kann in mehreren Kopien auf einmal bereitgelegt werden (dieselbe Platine mehrfach); die Zeichnung eines Plans wird als SVG gespeichert; und eine rote Zeile meldet, wenn der Server nicht mehr antwortet, bis er wieder antwortet.
* **Der Knoten am Bohrkopf auf der Seite einer Maschine:** nennt die Konfiguration der Maschine den Knoten (`head_address`), zeigt die Seite die Spindeldrehzahl, die Temperatur mit dem Urteil des Knotens, den Schutzausgang und das Kameramodell, eine Taste, die seine Kamera (MJPEG) zeigt, und für einen Bediener eine Taste, die den Tisch unter dem Kopf misst; alles läuft über EH3D-SERVER, der das Token des Knotens hält. Mit einem Ersatz getestet, nie mit einem echten Knoten.
* **Die Spindel auf der Seite einer Maschine:** alle lesen, welche Spindel die Maschine trägt (die originale oder die mit Umrichter), was mit einem Auftrag geschieht, der mehr verlangt, als sie gibt, die Grenzen der verwendeten Spindel und die Höchstdrehzahl für den Knoten der Maschine; ein Administrator ändert die Spindel und den Sicherheitsschalter (den Auftrag ablehnen, was der Standard ist, oder warnen und die Drehzahl auf das Maximum der Spindel kürzen). Wird ein Auftrag mit dem Schalter auf `warn` vorbereitet, listet der Plan Werkzeug für Werkzeug auf, was über die Spindel hinausgeht; mit `reject` lehnt der Server ihn ab und Studio sagt warum. Nicht an einer echten Maschine erprobt.
* **Freie G-Code-Aufträge und GRBL-Maschinen:** Eine Maschine kann eine GRBL-Steuerung an einer seriellen Schnittstelle des Servers sein (Schnittstelle und Baudrate; der Server muss mit `--features serial` gebaut sein), und ein Administrator legt sie in Konfiguration an oder ändert sie. In Vorbereiten wird ein G-Code-Programm (eingefügt oder aus einer Datei geladen) wie jeder Auftrag in der Vorschau gezeigt und bereitgelegt, mit einem Sicherheitsschalter, der das Kühlmittel beim Fortsetzen wieder einschaltet, standardmäßig aus. Die Spindel hängt nicht von diesem Schalter ab: Der Server startet die vom Programm eingeschaltete, nachdem der Bediener das Fortsetzen bestätigt hat, und der Auftrag sagt das vorher; setzt der Server einen angehaltenen Auftrag nicht selbst fort, behält die Seite des Auftrags den Grund. Ein laufender G-Code-Auftrag wird in der Liste, auf seiner Seite und in der Übersicht angehalten und fortgesetzt; sie nennen die erreichte Zeile und worauf er wartet (ein Halt oder das Warten vor der ersten Bewegung eines fortgesetzten Auftrags); ein angehaltener Auftrag bietet an, dort fortzufahren, wo er angehalten hat: der Server hat die Anfrage gespeichert, die Datei muss nicht erneut gewählt werden. Bohr- und Fräsaufträge nehmen abgeschaltete Werkzeuge und bereits erledigte Bohrungen oder Pfade an, und die Referenz der Servereinstellungen nennt `gcode_finish_wait_s` und `updates_dir`. Am Simulator und an einem Ersatz erprobt, nie an einer echten GRBL-Steuerung. Ein Administrator kann je Maschine die `$`-Zeilen von GRBL (etwa `$H`) mit einem Sicherheitsschalter in der Konfiguration erlauben, standardmäßig aus und mit einer Warnung.
* **Bohr- oder Fräsauftrag anhalten und Fräserradius:** Anhalten hält auch einen Bohr- oder Fräsauftrag an, der bis zum Ende seiner Bohrung oder seines Wegs läuft und mit freiem Kopf wartet; Fortsetzen lässt ihn weiterlaufen, und bei stehender Spindel fragt er zweimal, nie beides mit einem Klick. Ein Fräsauftrag sagt, wann seine Wege um den Fräserradius versetzt sind, warnt, wenn sie wie gesendet verwendet werden, und wird neu angesehen, wenn der Server geänderte Wege meldet. Nur gegen einen simulierten Server geprüft; nicht an einer Maschine erprobt.
* **Der LED-Ring und die letzte Qualitätsprüfung auf der Seite einer Maschine:** Ein Bediener schaltet den Ring ein oder aus und stellt Stufe und Farbton ein, und alle sehen das Urteil der letzten Prüfung der Arbeit. Gegen einen Ersatz getestet, nie an einem echten Knoten.
* **Eine Zeitgrenze für jede Anfrage und prüfbare Tokens:** eine Anfrage ohne Antwort endet nach 5 bis 60 Sekunden als Fehler, eine Seite, die erneut fragt, wartet auf die letzte Anfrage, die Liste der Programm-Tokens zeigt, wann jedes zuletzt verwendet wurde und wann es abläuft (und markiert die seit 90 Tagen ungenutzten und erlaubt, die Gültigkeitsdauer eines neuen Tokens in Tagen anzugeben), ein Auftrag sagt, wer ihn gestartet und gestoppt hat, die Server-Seite zeigt die Schalter, die der laufende Server meldet, und jede Ablehnung des Servers hat einen Satz in den 8 Sprachen, geprüft gegen die Liste der Codes, die der Server veröffentlicht.
* **Die gemeinsamen Dienste des Servers (nicht gegen den echten Server erprobt):** der Explorer des Projektspeichers (Baum, Versionen mit SHA-256, Hochladen, `.eh3dproj`, Bearbeitungssperre, Konflikte von `If-Match` als Warnung), die Maschinen und Aufträge der Plugins mit dem Ereignisstrom, die Werkzeugplätze im Wechsler, die Sitzungen und die Richtlinie der Anmeldung und die Entwurfsberichte eines Projekts. Jede Rolle sieht und darf nur das Ihre; am Ende entscheidet der Server.
* **Seiten der Platinen-, Laser- und CAD-Plugins und die Anhänge einer `.eh3d`-Datei:** *Maschinen und Aufträge* hat eine Seite für `pcb`, `laser` und `cad` mit ihren Maschinen, Beispielanfragen, die das Formular der Warteschlange füllen (von dort wird nichts gesendet), und dem Bericht jedes Auftrags; alle drei sind Simulatoren des Servers. *Projekte* öffnet eine `.eh3d`-Datei im Browser, listet ihre Anhänge, zeigt Text und Bilder und speichert vom Rest eine Kopie, bei Ausführbarem erst nach Rückfrage; die Datei wird nirgendwohin gesendet.

## 🔒 Sicherheit und Schutz

| Bedrohung | Abwehr |
|---|---|
| Jemand, der nicht angemeldet ist | jede Seite braucht eine Anmeldung; der Server lehnt jede Anfrage ohne gültiges Token ab (`401`), und fünf falsche Passwörter sperren den Namen eine Weile |
| Eine Person, die mehr tut, als ihre Rolle erlaubt | Menü und Knöpfe folgen der Rolle, und der Server prüft die Rolle bei jeder Anfrage erneut |
| Ein von jemand anderem gelesenes Token | das Token eines Programms wird einmal gezeigt, das eines Knotens nie wieder; das Anmelde-Token lebt nur im Browser der Person (in `sessionStorage`, es verschwindet also beim Schließen des Tabs; in `localStorage` nur, wenn die Person bei der Anmeldung „Angemeldet bleiben“ ankreuzt) und geht nur an den Server, von dem die Seite kam; ist `auth_remember_cookie` im Server eingeschaltet, bleibt bei „Angemeldet bleiben“ gar kein Token in der Seite: Er liegt in einem HttpOnly-Cookie, das kein Skript lesen kann |
| Ein aus einem Browser entnommener Stationsschlüssel | der Schlüssel der Station (`eh3dst_...`, `eh3d-studio.station-key` in `localStorage`) bleibt nach dem Abmelden erhalten, wer diesen Browser benutzen kann, kann ihn also kopieren; man vergisst ihn in der Karte der Stationen auf der Sicherheitsseite, und ein Administrator löscht die Station im Server |
| Ein falscher Wert an den Server | Namen, Passwörter und Adressen werden vor dem Senden geprüft, und der Server prüft sie erneut und lehnt eine Konfiguration mit einem unbekannten Schlüssel ab |

**Was nicht abgesichert ist:** der Server beendet TLS noch nicht, daher laufen in einem unverschlüsselten Netz Token und Passwörter im Klartext; ein Browser, den jemand anderes benutzen kann, bleibt angemeldet, bis die Person den Tab schließt (bei „Angemeldet bleiben“, bis sie sich abmeldet) oder die Anmeldung abläuft (standardmäßig 12 Stunden). Studio hatte keine unabhängige Prüfung, und die Prüfungen eines Formulars sind eine Bequemlichkeit: Vertrauen darf man nur dem Server.

## 🔌 Schnittstellen

| Schnittstelle | Was es ist | Wo |
|---|---|---|
| REST-API | alles, was die Seiten zeigen und ändern, läuft über `/api/v1/` von EH3D-SERVER, mit dem Anmelde-Token als Bearer-Token | `src/api.ts` |
| Websocket | `/api/v1/events?ticket=...` für die Live-Seite, mit einer Wiederverbindung, die jedes Mal länger wartet | `src/pages/Monitor.tsx` |
| Server-Ereignisse | `/api/v1/events/stream` mit Ticket, `Last-Event-ID` und einer Wiederverbindung, die jedes Mal länger wartet | `src/services/events.ts` |
| Browser-Speicher | das Anmelde-Token (`sessionStorage`, oder `localStorage` bei „Angemeldet bleiben“; nur eine Notiz, `eh3d-studio.cookie`, wenn die Anmeldung in einem Cookie liegt), die Sprache, das Thema, die Aktualisierung, die Hinweise, die Übersicht vor dem Start (`confirm_start`), das zuletzt gewählte Bohrformat (`drillFormat`) und der Schlüssel der Station (`station-key`) unter `eh3d-studio.*`; die letzten 8 G-Code-Programme unter `eh3d.gcode.*`, beim Abmelden gelöscht | `src/App.tsx`, `src/tokenstore.ts`, `src/stationkey.ts`, `src/jobtools.ts` |

## ⚙️ Konfiguration

Studio hat keine eigene Einstellungsdatei: die Einstellungen des Servers stehen in seiner `server.cfg` (die Seite Server zeigt sie und ändert die, die der Server im laufenden Betrieb ändern lässt), und was eine Person wählt, wird in ihrem Browser gespeichert.

| Einstellung | Standard | Bereich | Was sie tut |
|---|---|---|---|
| `studio_dir` | none | a folder | in der `server.cfg` des Servers: die Seiten dieses Ordners an seiner Wurzel ausliefern |
| `EH3D_SERVER` | `http://127.0.0.1:18200` | a URL | bei der Entwicklung (`run.sh`): der Server, mit dem die Seiten sprechen |
| `eh3d-studio.lang` | the browser's | `en es it de fr pt zh ja` | die Sprache der Seite |
| `eh3d-studio.theme` | `forge` | `forge paper neon midnight` | das Thema der Seite |
| `eh3d-studio.refresh` | 5 | 0, 2, 5, 10, 30 | Sekunden zwischen zwei Abfragen des Servers (0: nur auf Anforderung) |

## 🚀 Schnellstart

Sie brauchen Node 22 oder neuer. Um Studio auf der CM5 zu nutzen, bauen Sie die Seiten und sagen dem Server, wo sie liegen.

```bash
build.bat            # install and build the pages into build/web/  -  ./build.sh on Linux
test.bat             # type check, lint and tests
python -I tools/ci_validate.py
```

Kopieren Sie `build/web/` auf die CM5 (zum Beispiel nach `/opt/eh3d-studio`), tragen Sie `studio_dir = /opt/eh3d-studio` in die `server.cfg` des Servers ein und starten Sie ihn neu: Studio öffnet sich unter der Adresse des Servers, zum Beispiel `http://cm5:18200/`. Beim ersten Mal fragt die Seite nach dem Einrichtungscode, den der Server auf seiner Konsole ausgibt, und legt den Administrator an.

## 🧪 Tests

`npm test` führt 1200 Tests aus und alle bestehen: der Client der API (das Token, der Rumpf, die Abfrage, die Fehler, ein ausfallendes Netz, die Pfade mit zu maskierenden Namen), die Regeln für Namen, Passwörter und Knotenadressen, was an einer Maschine falsch ist, das Menü jeder Rolle, die nach Station gruppierten Maschinen, die Zählungen und Aktionen eines Auftrags und die 8 Sprachen (jede Sprache hat jeden Text, überall dieselben Platzhalter, die beiden Varianten nur mit Schlüsseln der Quelle, Chinesisch und Japanisch in ihrer Schrift, keine von rechts nach links geschrieben). `npm run typecheck` und `npm run lint` bestehen ebenfalls. Es liest auch die Beispiele der Antworten, die die Tests des Servers erzeugen; eine Antwort, die sich ändert, ohne dass Studio folgt, schlägt hier fehl. Außerdem werden die Zeitgrenze jeder Anfrage (mit einer von Hand gestellten Uhr), die Abfrage, die auf die letzte Anfrage wartet, die Texte gegen den Katalog der Fehlercodes des Servers und die Regeln für die Programm-Tokens getestet. Außerdem wird die Sicherheit der Maschinen der Plugins getestet: das Abzeichen einer Maschine, die nur gegen einen Simulator gelaufen ist, die Verriegelungen in Rot, der Not-Halt ohne Rückfrage für eine Bedienerin oder einen Bediener und das Lösen einer Verriegelung nur für Administratoren (mit doppelter Bestätigung), der Druck eines 3D-Druckers, den eine Person startet, und die vier ausgeschalteten Schalter des Servers, gegen den simulierten Server und, neben dem Repository des Servers, gegen dessen Vertrag. Sie prüft auch die Seite der Server-Einstellungen: die Kopie ihres Vertrags gegen die Datei des Servers, die Gruppen, das Bedienelement jedes Typs, den Text in der Sprache der Person, den Standardwert, der wiederhergestellt werden kann, den vor dem Senden geprüften Bereich, den nötigen Neustart, die Rolle, die eine Einstellung ändern darf, das Geheimnis, das nie angezeigt wird, die Ablehnungen des Servers mit ihrem Text und einen Schlüssel, den niemand beschrieben hat. Geprüft wird auch, dass ein Befehl, der eine Maschine bewegt, nur einmal gesendet wird (ein Doppelklick beantwortet nicht die nächste Frage), dass der zweite Klick eines Doppelklicks keinen Start bestätigt, dass ein Befehl ohne Antwort und ein nicht angekommener Stopp als solche gemeldet werden und dass von einer Seite mit veralteten Daten nichts startet.

## 🏗️ Build und Veröffentlichung

Die Version steht in `package.json` und in `eh3d.project.json`, und jede Version hat ihren Eintrag in [CHANGELOG.md](CHANGELOG.md). `build.sh` / `build.bat` installieren beim ersten Mal das Nötige und bauen die Seiten nach `build/web/`; `test.sh` / `test.bat` führen Typprüfung, Lint und Tests aus; `run.sh` / `run.bat` öffnen Studio in der Entwicklung gegen einen Server (`run.sh http://cm5:18200`).

## 🩺 Fehlerbehebung

| Symptom | Was zu tun ist |
|---|---|
| Die Seite sagt, der Server antworte nicht | Öffnen Sie `http://ADRESSE/api/v1/health` im Browser: es muss `eh3d-server` und eine Version antworten. Wenn der Server Studio ausliefert, ist die Adresse der Seite die des Servers. |
| Die Seite fragt nach einem Einrichtungscode | Der Server hat noch keinen Benutzer: der Code steht auf seiner Konsole (auf der CM5: `journalctl -u eh3d-server`). |
| Eine Seite, die ich brauche, fehlt im Menü | Das Menü folgt der Rolle: Maschinen sowie Benutzer und Tokens sind für Administratoren. |
| Das Speichern einer Maschine wird mit einem Konfigurationsfehler abgelehnt | Die Maschinendatei hat einen unbekannten Schlüssel oder einen Wert außerhalb des Bereichs; der Server lehnt sie ab, statt sie zu ignorieren. |

## 📂 Struktur des Repositorys

<p align="center">
  <img src="images/repository-structure.svg" alt="Struktur des Repositorys EH3D-STUDIO" width="100%">
</p>

<details>
<summary>Textversion des Baums</summary>

```text
EH3D-STUDIO/
├── src/
│   ├── App.tsx context.tsx                      das Gerüst, das Menü in vier Gruppen, was die Seiten teilen
│   ├── api.ts types.ts                          der Client der Server-API
│   ├── services/                                Clients, Regeln und Ereignisse der vier Dienste
│   ├── data/                                    die Kopie des Einstellungsvertrags des Servers
│   ├── model.ts                                 Rollen, Formularregeln, Flotte und Aufträge
│   ├── jobtools.ts attention.ts                 die Auftragswerkzeuge: Löcher, Anfragen, Plan, Suche, CSV
│   ├── tokenstore.ts                            wo das Anmelde-Token liegt: dieser Tab, oder der Browser bei Merken
│   ├── i18n.ts texts.ts                         die 8 Sprachen
│   ├── pages/                                   Überwachung, Dienste, Konfiguration, Konto und Anmeldung
│   └── styles.css                               das Thema Forge und drei weitere
├── tools/
│   ├── demo_seed.mjs shots.mjs                  Demodaten und die Bilder des README
│   ├── ci_validate.py                           CI- und README-Prüfung
│   └── sync_settings_contract.py                prüft die Kopie des Einstellungsvertrags
├── docs/                                        die Quellen der beiden Bilder
├── public/                                      das Symbol der Seite
├── images/                                      Banner, Bilder und Screenshots
├── .github/                                     CI-Workflow und Vorlagen
├── index.html                                   die Seite, die die Anwendung lädt
├── package.json                                 das Paket, seine Skripte und Versionen
├── vite.config.ts                               Build- und Lint-Einstellungen
├── eslint.config.js                             Build- und Lint-Einstellungen
├── tsconfig.json                                Typeinstellungen
├── tsconfig.app.json                            Typeinstellungen
├── build.sh build.bat                           Seiten installieren und bauen
├── run.sh run.bat                               Studio in der Entwicklung öffnen
├── eh3d.project.json bump_manifest_version.py   Manifest und Versionswerkzeug
├── CHANGELOG.md                                 was sich in jeder Version geändert hat
├── SECURITY.md SUPPORT.md                       Schwachstellen und Support
└── CONTRIBUTING.md CODE_OF_CONDUCT.md LICENSE   Mitwirken und Lizenz
```

</details>

## 🗺️ Roadmap und bekannte Grenzen

**Bekannte Grenzen heute**

* Sie wurde nicht mit Maschinen auf einem Prüfstand benutzt: keine Maschine einer Werkstatt wurde über sie eingerichtet und kein Auftrag lief von ihr aus auf einer echten Maschine.
* Der Server beendet TLS nicht, daher laufen Token und Passwörter in einem unverschlüsselten Netz im Klartext.
* Studio ändert die Einstellungen, für die der Server eine Route anbietet: die der Sicherheitsseite und einige aus `server.cfg`, die auf einen Neustart des Servers warten; die übrigen werden nur angezeigt. Ohne den Vertrag des Servers zeigt Studio seine eigene Kopie, nur lesend. Weitere 32 Grenzwerte (Größen, Anzahlen und Zeiten, etwa der größte Rumpf oder die meisten Aufgaben) lassen sich nur senken: Die Seite nimmt einen Wert vom Minimum des Bereichs bis zum kleineren aus dem geltenden und dem wartenden Wert an, sagt, dass das Erhöhen in `server.cfg` geschieht, und bietet den Standardwert nicht an, wenn er höher ist; die Ablehnung `setting_not_stricter` (`422`) hat ihren Satz in acht Sprachen.
* Nur der Besitzer hat die Seiten angesehen; die Texte der Sprachen außer Englisch wurden nicht von Muttersprachlern gelesen.
* Es gibt noch keine Seite für die Ansicht eines Auftrags (den Plan der Löcher).
* Die Seiten der gemeinsamen Dienste liefen nur gegen einen Server-Ersatz; die Routen, die sie jetzt für den Entwurfslauf, das Audit, die Schlüssel, die Änderungen der Richtlinie und das Kontingent nutzen, sind nach dem Vertrag von EH3D-SERVER geschrieben und wurden nicht gegen einen laufenden Server erprobt. Der Entwurfslauf braucht einen dafür eingerichteten Server (sonst antwortet er 501) und wurde nicht mit dem echten Entwurfsprogramm erprobt.

**Als Nächstes**

* Mit den Maschinen eines Prüfstands erproben: jede Maschine hinzufügen, ihren Knoten erreichen und von der Auftragsseite einen Auftrag ausführen.
* Eine Seite zum Ansehen eines Auftrags (der Plan der Löcher und wo der Auftrag steht).
* TLS im Server beenden oder einen Reverse-Proxy dokumentieren und den Zustand der Verbindung zeigen.
* Die übrigen Einstellungen aus `server.cfg` aus Studio ändern, sobald der Server dafür eine Route anbietet.

## 🌍 Sprachen

Die Seiten sprechen die acht offiziellen Sprachen des Ökosystems: Englisch, Spanisch, Italienisch, Deutsch, Französisch, europäisches Portugiesisch, Chinesisch und Japanisch. Das README gibt es in denselben acht.

Die Sprache wird in dieser Reihenfolge gewählt: die im Browser gespeicherte (die Auswahl auf der Anmeldeseite und in den Einstellungen, die jede Sprache mit ihrem eigenen Namen zeigt), die Sprache des Browsers (jede Region ergibt ihre Hauptsprache: Brasilien ergibt europäisches Portugiesisch, Kanada Französisch), dann Englisch; eine Sprache, die keine der acht ist (zum Beispiel von einer früheren Version gespeichert), fällt auf die Sprache des Browsers zurück, einschließlich Englisch oder Spanisch. Ein Text, den eine Sprache nicht hat, wird aus dem Englischen genommen, dann aus dem Spanischen. Keine der acht wird von rechts nach links geschrieben, daher hat Studio kein Layout von rechts nach links.

| Code | Sprache | Code | Sprache | Code | Sprache |
|---|---|---|---|---|---|
| `en` | English | `es` | Español | `it` | Italiano |
| `de` | Deutsch | `fr` | Français | `pt` | Português (Portugal) |
| `zh` | 中文 | `ja` | 日本語 |  |  |

## 🔗 Verwandte Projekte

* [EH3D-SERVER](https://github.com/JuanenRac/EH3D-SERVER): der Server, den dieses Panel konfiguriert
* [EH3D-DRILLPRO](https://github.com/JuanenRac/EH3D-DRILLPRO): das Bohrprogramm, ein Client des Servers
* [EH3D-ROUTEPRO](https://github.com/JuanenRac/EH3D-ROUTEPRO): das Fräsprogramm, ein Client des Servers
* [EH3D-BUNGARD-GUI](https://github.com/JuanenRac/EH3D-BUNGARD-GUI): die moderne Oberfläche der Bungard-Maschinen mit einem Fenster der Maschinen und Stationen
* [EH3D-NODE-BUNGARD-HMI](https://github.com/JuanenRac/EH3D-NODE-BUNGARD-HMI): der Touchscreen der Maschine, ein weiterer Client des Servers
* [EH3D-BUNGARD-GUI](https://github.com/JuanenRac/EH3D-BUNGARD-GUI): das Aussehen, dem dieses Panel folgt

## 📚 Dokumentation

* Die API des Servers, mit dem Studio spricht: `docs/API.md` von EH3D-SERVER.
* Wie man Server und Studio auf die CM5 bringt: `docs/DEPLOY.md` von EH3D-SERVER.
* Seiten der gemeinsamen Dienste: [Projekte](docs/PROJECTS_AND_FILES.md), [Maschinen und Aufträge](docs/MACHINES_AND_JOBS.md), [Sicherheit](docs/USERS_AND_SECURITY.md), [Entwurf und Fertigung](docs/DESIGN_AND_FACTORY.md) und [was der Server noch brauchen würde](docs/DESIGN_FACTORY_CONTRACT_NEEDS.md).
* [Änderungsprotokoll](CHANGELOG.md)

## 🤝 Mitwirken und Community

* Führen Sie vor einem Pull Request `npm run typecheck`, `npm run lint`, `npm test` und `npm run build` sowie `python -I tools/ci_validate.py` aus: alles muss bestehen. Siehe [CONTRIBUTING.md](CONTRIBUTING.md) und den [Verhaltenskodex](CODE_OF_CONDUCT.md).
* Das README gibt es in acht Sprachen: Eine Textänderung wird in allen acht Dateien gemacht, und die beiden Bilder werden aus `docs/architecture.json` und `docs/structure.json` mit `tools/make_architecture.py` und `tools/make_structure.py` gezeichnet.
* Die acht Sprachen sind eine Zeile mit acht Einträgen je Text in `src/texts.ts`; ein Test liest jeden Text jeder Sprache.
* Eine Schwachstelle bitte privat melden: [SECURITY.md](SECURITY.md). Fragen, Ideen und Meldungen: electrohobby3d@gmail.com ([SUPPORT.md](SUPPORT.md)).

## 👤 AUTOR

**JuanenRac (Electro Hobby 3D)** · electrohobby3d@gmail.com

## 📜 LIZENZ

Software: GPL-3.0-or-later. Siehe [LICENSE](LICENSE). Die Hardware-Entwürfe der Suite verwenden die CERN OHL-S.
