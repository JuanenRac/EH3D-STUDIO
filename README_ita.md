<!-- =============================================================================
EH3D-STUDIO
Copyright (C) 2026 JuanenRac (Electro Hobby 3D) <electrohobby3d@gmail.com>
GPL-3.0-or-later - see LICENSE
============================================================================= -->

<p align="center">
  <img src="images/EH3D_BANNER.svg" alt="EH3D-STUDIO banner" width="100%">
</p>

# 🧭 EH3D-STUDIO

<p align="center"><a href="README.md">🇺🇸 English</a> | <a href="README_spa.md">🇪🇸 Español</a> | <a href="README_fra.md">🇫🇷 Français</a> | 🇮🇹 <b>Italiano</b> | <a href="README_deu.md">🇩🇪 Deutsch</a> | <a href="README_zho.md">🇨🇳 中文</a> | <a href="README_jpn.md">🇯🇵 日本語</a> | <a href="README_por.md">🇵🇹 Português</a></p>

### Il pannello di configurazione del server EH3D: le macchine e le loro stazioni, i lavori, gli utenti e i token dei programmi, tutto strutturato e con l'aspetto di BUNGARD-GUI, in 8 lingue.

<p align="center">
  <img src="https://img.shields.io/badge/License-GPL%203.0--or--later-blue.svg" alt="GPL 3.0 or later">
  <img src="https://img.shields.io/badge/Stack-React%20%2B%20TypeScript-00599C.svg" alt="React and TypeScript">
  <img src="https://img.shields.io/badge/Languages-8-00E5FF.svg" alt="Languages">
  <img src="https://img.shields.io/badge/Version-0.4.1-0f6cbd.svg" alt="Version">
  <img src="https://img.shields.io/badge/Maturity-functional-4CAF50.svg" alt="Maturity">
</p>

---

**Verifica di onestà - cosa gira oggi:** un'applicazione web in React e TypeScript che accede a EH3D-SERVER e mostra e modifica ciò che contiene: le macchine con la loro stazione, il loro nodo e i file di configurazione, i lavori, gli utenti e i token, gli eventi in tempo reale. Il client dell'API, le regole dei moduli, il menu per ruolo e le 8 lingue sono coperti da 1206 test, e le pagine sono state viste in un browser contro un server locale con macchine simulate. **Non è stata usata con macchine su un banco di prova**, e il server non termina ancora TLS.

---

> **Stato di sicurezza (safety) e di sicurezza informatica:** questo non è un sistema di sicurezza (safety). Studio modifica ciò che conserva un server che muove macchine: un indirizzo o un token di nodo sbagliati, una stazione errata o una macchina eliminata possono fermare un'officina o indirizzare un lavoro alla macchina sbagliata, e un token creato qui permette a un programma di inviare lavori. Il server controlla il ruolo della persona a ogni richiesta; nascondere un pulsante è solo una comodità. Su una rete non cifrata il token viaggia in chiaro (il server non termina ancora TLS): usalo sulla rete di casa o tramite VPN. Il progetto è indipendente: non è realizzato, approvato né supportato da Bungard Elektronik.

## 📋 In breve

| | |
|---|---|
| Versione | `0.4.1` |
| Maturità | Funzionale |
| Test | 1206 test (`npm test`) |
| Stack tecnologico | React 19, TypeScript, Vite |
| Su hardware reale | Non con macchine su un banco: vista in un browser contro un server locale con macchine simulate |

**Vai a:** [Panoramica](#-panoramica) · [Architettura](#-architettura) · [Avvio rapido](#-avvio-rapido) · [Test](#-test) · [Struttura](#-struttura-del-repository) · [Correlati](#-progetti-correlati)

## 🚦 Stato del progetto

Ogni riga è una parte di questo repository e il semaforo dice a che punto è oggi. È scritta in base a ciò che il repository può mostrare (test, compilazioni, esecuzioni), non a ciò che è previsto.

🟢 Fatto e verificato · 🟡 Funziona, con limiti noti · 🟠 Fatto a metà o non ancora verificato · 🔴 Non fatto o non funzionante

| Area | Stato | Cosa significa qui |
|---|---|---|
| Software | 🟡 | L'applicazione compila senza avvisi (tipi, lint, build) ed è servita dal server alla radice del suo indirizzo; è stata eseguita in un browser contro un server locale. |
| Test | 🟡 | 1206 test passano (`npm test`): il client dell'API con i suoi errori, le regole di nomi, password e indirizzi, il menu per ruolo, la flotta per stazione, le azioni di un lavoro, le 8 lingue e il client davanti a un server simulato che si ferma, rifiuta, non dice nulla, fa scadere l'accesso o fallisce a caso. |
| Pagine | 🟡 | Panoramica, macchine per stazione, lavori, eventi in tempo reale, macchine, utenti e token, server, account, preferenze e informazioni sono scritti; lavori e macchine si gestiscono con l'API reale del server. Nessuna pagina è stata provata da qualcuno che non sia l'autore. |
| Servizi comuni | 🟠 | Progetti, macchine e lavori, sicurezza e rapporti di progetto sono scritti e provati contro un sostituto del server; non contro EH3D-SERVER in funzione né sulla CM5. |
| Lingue | 🟡 | 8 lingue in ogni testo, compresi i rifiuti del server; i testi sono letti da un test, ma solo l'inglese e poche frasi delle altre sono state lette da una persona. |
| Macchine reali | 🔴 | Nulla è stato fatto su un banco: nessuna macchina aggiunta, nessun nodo raggiunto e nessun lavoro eseguito tramite essa su una macchina reale. |
| Documentazione | 🟡 | README in otto lingue, le impostazioni del server e come mettere Studio sulla CM5. |

## 🎯 Panoramica

* **Monitoraggio:** la panoramica (macchine libere, in esecuzione e in attesa, lavori pronti, attivi, terminati e falliti), le macchine sotto le loro stazioni con l'avanzamento di ogni lavoro, l'elenco dei lavori con filtri e azioni, e gli eventi in tempo reale del server tramite il suo websocket.
* **Configurazione:** le macchine (identificatore, nome, modello, stazione, un nodo con indirizzo e token o il simulatore, il testo dei due file di configurazione e il file di macchina), gli utenti con il loro ruolo, i token dei programmi e le impostazioni del server, ricavate dal suo contratto: ogni impostazione e interruttore, modificati qui quando il server permette di cambiarli mentre è in esecuzione. Un accesso che non è di amministratore legge la vista leggera, di sola lettura, dei valori in vigore (con ETag) e li vede con i testi della copia del contratto conservata in Studio; Studio avvisa quando l'hash del contratto del server non è quello di quella copia.
* **Account:** la password della persona, la lingua, il tema e ogni quanto le pagine interrogano di nuovo il server.
* **L'aspetto di BUNGARD-GUI:** il tema Forge di default (nero caldo, ambra, schede con due angoli tagliati, pulsanti con bordo ambra) e altri tre: Carta, Neon e Mezzanotte.
* **Servito dal server:** con `studio_dir` in `server.cfg` il server serve queste pagine alla radice del proprio indirizzo, quindi non c'è altro da installare né impostazioni di origine incrociata.
* **Un riepilogo prima di avviare un lavoro:** il pulsante Avvia di un lavoro apre una finestra con cosa fa, quanto dura, fin dove arriva ogni asse (la prova a secco del piano esatto misurata dal server) e cosa sembra sbagliato nel file (un'unità probabilmente sbagliata, un lavoro più grande del piano, una scala diversa da 1, un asse che uscirebbe dalla sua corsa); Avvia nella finestra lo avvia. Le preferenze hanno un interruttore (attivo per impostazione predefinita); disattivo, il pulsante chiede «Sicuro?» come prima.
* **Nodi pick-and-place e autorizzazione di un lavoro:** la scheda Nodi della pagina dei lavori elenca i nodi di alimentatori e testa che il server conserva, con il loro stato, se sono pronti e cosa hanno detto per ultimo, e si aggiorna da sola quando il server avvisa dal suo websocket che un nodo è cambiato; un operatore può interrogare subito un nodo e un amministratore registra, modifica e rimuove i nodi (ogni azione viene chiesta due volte e il token non viene mai mostrato). La coda mostra l'hash di ogni lavoro e chi lo ha autorizzato; chi ha l'ambito `jobs:authorize` lo autorizza, l'avvio invia l'hash che è stato mostrato e un lavoro cambiato dopo l'autorizzazione viene rifiutato e mostrato di nuovo con il suo nuovo hash. Provato contro un server simulato; mai con un vero alimentatore, una vera testa o una vera macchina. Un nodo testa con motori che dichiara gli ugelli non confermati come parcheggiati ha il pulsante «Ugelli parcheggiati»: un operatore guarda la testa, spunta di averla guardata, conferma due volte e, con l'accesso bloccato, scrive la password; non viene mai inviato da solo. Provato solo contro un simulatore.
* **Aggiornamento del firmware dei nodi di foratura:** con l'interruttore `node_update_enabled` del server attivo (disattivato di serie), un amministratore che ha effettuato l'accesso registra un nodo nella scheda Nodi (la sua chiave è mostrata una volta), sceglie l'immagine firmata di una versione, vede da quale versione a quale passerebbe, conferma e segue il nodo finché non indica la nuova versione; ogni rifiuto del server è spiegato nelle 8 lingue. Provato solo con un sostituto del server; mai con un nodo o un'immagine reali.
* **Stampanti 3D, in sola lettura:** la scheda Stampanti della pagina dei lavori mostra le stampanti sorvegliate dal server (Bambu Lab in modalità LAN, Klipper tramite Moonraker, o simulate): stato, temperature con i valori obiettivo, avanzamento, tempo rimanente, strati, fotocamera e un riquadro di avvisi, con una riga di notizie quando compare un nuovo problema o una stampa termina. Non ha comandi: da Studio non si può inviare nulla a una stampante. Visto solo con un simulatore.
* **Le stampanti in parole semplici e le loro ultime stampe:** sotto la tabella delle stampanti, una scheda mostra ciò che dice ogni stampante in una frase breve con quanto è urgente, ogni avviso spiegato nella lingua di Studio, e com'è andata la sua ultima stampa (letto dal server, che trasforma in parole solo ciò che le stampanti hanno detto). Studio suona la nota degli avvisi una volta per ciò che è nuovo e offre di leggere il testo ad alta voce quando il server ne dà uno che merita una voce e il browser ha una voce. Un server che non ce l'ha ancora viene segnalato con una frase. Visto solo contro un simulatore; nulla è stato eseguito con una stampante reale. Quando il server dice di avere una voce propria (l'interruttore `voice_engine`, spento per impostazione predefinita), un secondo pulsante riproduce l'audio che produce, e una casella, spenta a ogni apertura della pagina, lo riproduce da sola per i nuovi avvisi urgenti; in caso di rifiuto si ricorre alla voce del browser.
* **Condivisione, artefatti, attività, slicing e copie sulle stampanti libere:** un lavoro Gerber mostra i suoi livelli e i rilievi del controllo (sola lettura, una pagina alla volta, filtrati per gravità, livello e regola); la scheda Condivisione elenca i progetti e gli artefatti del server e con chi sono condivisi (una condivisione si chiede due volte e anche ritirarla) e le attività di calcolo, che non toccano mai una macchina; la scheda delle stampanti taglia uno STL o 3MF in un programma G-code entro i limiti di una stampante del server (crea solo il programma) e distribuisce copie di una stampa nelle code delle stampanti libere, dove una persona avvia ciascuna. Il movimento manuale di una macchina CNC e lo sparo di prova di un laser chiedono di nuovo la password e agiscono solo mentre si tiene premuto il pulsante; rilasciarlo, perdere il focus o lasciare la pagina li ferma. Provato solo contro un server simulato. Entrambi sono spenti sul server finché un amministratore non accende `hand_motion_enabled`, e armare il pannello chiede ogni volta una conferma.
* **Le macchine del server, una per una:** una stampante Bambu Lab viene letta su richiesta (stato, temperature, stampa, bobine e avvisi) e un amministratore può far dimenticare al server il certificato memorizzato; una stampante 3D mostra i riscaldatori e lo strato, accetta una temperatura entro il suo limite (chiesta due volte) e permette di creare, sostituire o rimuovere la chiave per i programmi Moonraker e OctoPrint; una macchina CNC mostra dove si trova; una macchina pick and place elenca gli alimentatori e accetta la ricarica. Le impostazioni del server si possono cercare e ridurre a quelle diverse dal valore predefinito. Provato solo contro un server simulato.
* **Revisioni, registrazioni e file della stampante:** la scheda Condivisione elenca le revisioni di ogni progetto, che il proprietario o un amministratore ritira e ripristina (nessun file viene eliminato); la scheda Nodi mostra i processi delle schede di pick-and-place; la scheda Laser conserva i risultati delle prove materiale; e di una stampante Bambu Lab letta in rete un operatore elenca e scarica i file. Serve un server che li abbia; provato solo contro sostituti.

## 🧩 Ruolo in EH3D

EH3D-STUDIO sta a EH3D-SERVER come ARMOR-STUDIO sta al server di ARMOR: l'unico posto dove si configura e si segue tutto ciò che il server conserva, strutturato e classificato. I programmi (EH3D-DRILLPRO, EH3D-ROUTEPRO, EH3D-BUNGARD-GUI, lo schermo touch della macchina) usano i token creati qui e le macchine definite qui; le macchine si raggiungono tramite i loro nodi.

## 🏛️ Architettura

<p align="center">
  <img src="images/architecture.svg" alt="Architettura di EH3D-STUDIO: chi lo usa, che cosa contiene e da che cosa dipende" width="100%">
</p>

Come si incastrano le parti di questo repository: chi parla con esso, cosa contiene e da cosa dipende. Il disegno nasce da `docs/architecture.json` ed è verificato sul codice.

## 🖼️ Schermate

<p align="center">
  <img src="images/screenshots/overview.png" alt="overview" width="100%">
</p>

<p align="center"><em>La panoramica: macchine libere, in esecuzione e in attesa, e i lavori per stato.</em></p>

<p align="center">
  <img src="images/screenshots/fleet.png" alt="fleet" width="100%">
</p>

<p align="center"><em>Le macchine sotto le loro stazioni, con lo stato e l'avanzamento di ogni lavoro.</em></p>

<p align="center">
  <img src="images/screenshots/jobs.png" alt="jobs" width="100%">
</p>

<p align="center"><em>I lavori con i filtri e le azioni che il ruolo consente.</em></p>

<p align="center">
  <img src="images/screenshots/prepare.png" alt="prepare" width="100%">
</p>

<p align="center"><em>Preparare un lavoro: il lavoro scritto, il disegno e il tempo calcolato dal server.</em></p>

<p align="center">
  <img src="images/screenshots/job.png" alt="job" width="100%">
</p>

<p align="center"><em>Un lavoro: il disegno con i fori già fatti, a che punto è e i pulsanti del suo stato.</em></p>

<p align="center">
  <img src="images/screenshots/machine.png" alt="machine" width="100%">
</p>

<p align="center"><em>Una macchina: cosa fa, cosa la aspetta e gli ultimi lavori che ha finito.</em></p>

<p align="center">
  <img src="images/screenshots/machines.png" alt="machines" width="100%">
</p>

<p align="center"><em>Le macchine del server: stazione, nodo e file di configurazione.</em></p>

<p align="center">
  <img src="images/screenshots/access.png" alt="access" width="100%">
</p>

<p align="center"><em>Gli utenti con il loro ruolo, e i token dei programmi.</em></p>

<p align="center">
  <img src="images/screenshots/server.png" alt="server" width="100%">
</p>

<p align="center"><em>Le impostazioni del server, ricavate dal suo contratto: un amministratore cambia quelle che il server lascia cambiare a un client.</em></p>

<p align="center">
  <img src="images/screenshots/updates.png" alt="updates" width="100%">
</p>

<p align="center"><em>La pagina Aggiornamenti: ciò che è installato, l'ultima release su GitHub e cosa ha fatto l'helper del server.</em></p>

<p align="center">
  <img src="images/screenshots/preferences.png" alt="preferences" width="100%">
</p>

<p align="center"><em>Le preferenze: lingua, tema e aggiornamento.</em></p>

## ✨ Funzionalità

* **Ogni ruolo vede il suo menu:** un osservatore vede le pagine di Monitoraggio, la pagina del Server e quelle dell'Account; un amministratore vede anche Macchine e Utenti e token.
* **Controlli prima dell'invio:** nomi, password e indirizzi dei nodi sono controllati nel modulo, e il rifiuto del server è mostrato come frase nella lingua della persona.
* **Token mostrati una volta:** il token di un programma appare alla creazione e non si vede più; il token di un nodo non viene mai mostrato dopo il salvataggio. A un token non scaduto si può dare un nuovo segreto dopo una conferma: quello attuale smette di funzionare subito e il nuovo si vede una volta sola.
* **Segue il server:** flotta e lavori si aggiornano da soli (o solo a richiesta), e la pagina in tempo reale si riconnette quando il collegamento cade.
* **Aggiornamenti:** una pagina per l'amministratore confronta il server e Studio installati con le ultime release su GitHub, controlla quando richiesto e aggiorna ciò che è più nuovo, mostrando cosa fa l'helper del server mentre lavora; quando il server stesso si riavvia, la pagina torna da sola. L'aggiornamento richiede `updates_dir` in `server.cfg` e l'helper di EH3D-SERVER installato; è stato provato con simulazioni di GitHub e systemd, mai su un'installazione reale. Un amministratore può anche ripristinare la versione lasciata dall'ultimo aggiornamento e svuotare la cronologia degli aggiornamenti. Quando la macchina ha il file dei firmatari ammessi (`/etc/eh3d-update.signers`), l'helper installa solo una versione che pubblica accanto a ogni file un `.sig` valido; questa pagina non mostra se una versione è firmata.
* **Stato, supporto e copia cifrata:** nella pagina Server un amministratore vede processore, memoria, disco e temperatura del computer del server con i relativi avvisi, scarica un pacchetto di supporto senza nomi né segreti e, se il server ha `backup_enabled`, crea una copia della cartella dei dati cifrata con password o ne ripristina una (applicata al riavvio del server). La password non viene salvata. Provato solo con un sostituto del server.
* **Fabbricazione (codice e firmware):** in Progettazione e fabbrica si modifica ciò che a una fabbrica serve di un file `.eh3d` di un progetto: progetti software e sorgenti, chip, immagini con SHA-256, passi di programmazione con quelli irreversibili confermati da una persona e l'inventario delle licenze con l'avviso copyleft. Richiede `fabrication_enabled` sul server (disattivato di serie); Studio non compila, non programma e non firma nulla. Provato solo contro controfigure.
* **Fabbricazione (montaggio, prove e prodotto):** la stessa scheda modifica anche il montaggio (componenti e passi con immagini e coppie di serraggio), il piano di prova (strumenti, limiti, criteri, attrezzature) e il prodotto (varianti, etichette, imballaggio, manuali, dichiarazioni, ricambi, assistenza). Provato solo con controfigure e un server locale: nessuna fabbrica né strumento.
* **Pacchetto per la fabbrica e i suoi risultati:** esporta un pacchetto firmato per uno di cinque profili di fabbrica (i sorgenti solo se spuntati, password facoltativa per ramo), firmato fuori dal browser con `eh3d-project sign-request`; importa un lotto restituito solo se la firma è verificata ed è dello stesso progetto, e mostra ogni unità con numero di serie, hash programmato, prove e non conformità. Provato solo con controfigure: nessuna fabbrica né firma reale.
* **Preparare un lavoro qui:** scegli la macchina e dai il lavoro come i file che leggono i programmi (`.NCD` con il suo `.DTD`, `.PLT` con il suo `.RTD`) oppure come fori scritti a mano (utensile, x e y, con avanzamento, velocità e corsa extra di ogni utensile); guarda il disegno, il tempo e il percorso che calcola il server e lascia il lavoro pronto. Un lavoro non parte mai da solo. Un file di foratura che non dichiara come sono scritti i numeri non viene indovinato: un elenco invia il formato scelto (`drill_format`) e il rifiuto dice nelle otto lingue cosa scegliere.
* **Una pagina per ogni lavoro:** il disegno con i fori già fatti riempiti e il prossimo cerchiato, a che punto è, chi l'ha fatto e quando, gli utensili e i pulsanti adatti al suo stato (avvia, conferma, ferma, elimina). I lavori che aspettano l'operatore sono in alto nella panoramica con il loro pulsante Conferma.
* **Avvia chiede un'altra conferma:** il pulsante Avvia della pagina del lavoro, dell'elenco del Monitor e della coda di una macchina richiede un secondo tocco (il primo cambia il pulsante in «Sicuro?» e uscirne annulla), così un tocco per errore non mette in moto la macchina.
* **Anche Conferma e Riprendi chiedono conferma:** ovunque un lavoro in attesa o sospeso possa ripartire, il primo clic cambia solo il pulsante in «Sicuro?»; il secondo invia l'ordine.
* **Ferma tutte le macchine:** un pulsante rosso in ogni pagina (due clic) chiede al server di fermare tutte le macchine che comanda e mostra com'è finita per ognuna. È un arresto via software, non un arresto di emergenza hardware.
* **Un elenco con cui si può lavorare:** ricerca per nome, macchina, persona o stato, cinque ordinamenti, un CSV di ciò che si vede e un pulsante che rimuove i lavori terminati; la panoramica somma ciò che hanno fatto le macchine (lavori, fori, ore).
* **Avvisi:** il titolo della scheda conta i lavori che aspettano l'operatore e, se la persona lo attiva, un suono e una notifica del browser avvisano quando uno nuovo inizia ad aspettare.
* **Le macchine passano da un server all'altro:** ogni macchina si può copiare e le macchine di un server si possono esportare in un file e importare in un altro (i token di accesso dei nodi non vengono mai esportati).
* **Il pannello web di un nodo, a un clic:** la pagina delle macchine e il modulo di una macchina con un nodo EH3D rimandano al pannello del nodo stesso, dove le opzioni di arresto (l'arresto svuota la FIFO di trasmissione, stato sicuro al riavvio) si cambiano con la password. Studio non ne cambia nessuna e non invia mai quella password. Non provato su una scheda.
* **Una pagina per ogni macchina, copie e server caduto:** la pagina di una macchina mostra cosa fa, i lavori che la aspettano con il loro tempo totale e gli ultimi che ha finito; un lavoro può essere lasciato pronto in più copie insieme (la stessa scheda molte volte); il disegno di un piano si salva come SVG; e una riga rossa avvisa quando il server smette di rispondere, finché non risponde di nuovo.
* **Il nodo della testa di foratura nella pagina di una macchina:** quando la configurazione della macchina nomina il nodo (`head_address`), la pagina mostra la velocità del mandrino, la temperatura con il verdetto del nodo, l'uscita di protezione e il modello di telecamera, un pulsante che mostra la telecamera (MJPEG) e, per un operatore, un pulsante che misura il tavolo sotto la testa; tutto passa per EH3D-SERVER, che conserva il token del nodo. Provato con un simulato, mai con un nodo reale.
* **Il mandrino nella pagina di una macchina:** tutti leggono quale mandrino porta la macchina (l'originale o quello con inverter), cosa succede a un lavoro che chiede più di quanto dà, i limiti del mandrino in uso e la velocità massima da impostare nel nodo della macchina; un amministratore cambia il mandrino e l'interruttore di sicurezza (rifiutare il lavoro, che è il predefinito, oppure avvisare e ridurre i giri al massimo del mandrino). Preparando un lavoro con l'interruttore su `warn`, il piano elenca ciò che supera il mandrino, utensile per utensile; con `reject` il server lo rifiuta e Studio ne spiega il motivo. Non provato su una macchina reale.
* **Lavori G-code liberi e macchine GRBL:** una macchina può essere un controller GRBL su una porta seriale del server (porta e velocità in baud; il server va compilato con `--features serial`), e un amministratore la aggiunge o la modifica in Configurazione. In Prepara, un programma G-code (incollato o caricato da un file) viene mostrato in anteprima e lasciato pronto come ogni lavoro, con un interruttore di sicurezza per riaccendere il refrigerante quando riprende, spento per impostazione predefinita. Il mandrino non dipende da questo interruttore: il server avvia quello che il programma aveva acceso dopo che l'operatore conferma la ripresa, e il lavoro lo dice prima; quando il server non riprende da solo un lavoro fermato, la pagina del lavoro ne conserva il motivo. Un lavoro G-code in corso si mette in pausa e si riprende dall'elenco, dalla sua pagina e dalla panoramica, che indicano la riga raggiunta e cosa attende (una pausa, o l'attesa prima del primo movimento di un lavoro che riparte); un lavoro che si è fermato propone di riprendere da dove si è fermato: il server ha conservato la richiesta, quindi non serve scegliere di nuovo il file. I lavori di foratura e fresatura accettano gli utensili disattivati e i fori o percorsi già fatti, e il riferimento delle impostazioni del server elenca `gcode_finish_wait_s` e `updates_dir`. Provato sul simulatore e con un sostituto, mai con un controller GRBL reale. Un amministratore può consentire per macchina le righe `$` di GRBL (come `$H`) con un interruttore di sicurezza in Configurazione, spento per impostazione predefinita e con un avviso.
* **Mettere in pausa un lavoro di foratura o fresatura, e il raggio della fresa:** Metti in pausa ferma anche un lavoro di foratura o fresatura, che arriva alla fine del foro o del percorso e attende con la testa lontana; Riprendi lo lascia continuare e, con il mandrino fermo, chiede due volte, mai entrambe con un clic. Un lavoro di fresatura dice quando i percorsi sono spostati del raggio della fresa, avverte quando sono usati come inviati e va ricontrollato quando il server segnala che sono cambiati. Verificato solo contro un server simulato; non provato su una macchina.
* **L'anello di LED e l'ultimo controllo di qualità nella pagina di una macchina:** un operatore accende o spegne l'anello e ne imposta livello e tonalità, e tutti leggono il verdetto dell'ultimo controllo del lavoro. Provato con un sostituto, mai con un nodo reale.
* **Un limite di tempo per ogni richiesta e token verificabili:** una richiesta senza risposta termina con un errore dopo 5-60 secondi, una pagina che richiede di nuovo attende l'ultima richiesta, l'elenco dei token dei programmi dice quando ciascuno è stato usato l'ultima volta e quando scade (e segna quelli non usati da 90 giorni e permette di indicare i giorni di validità di un nuovo token), un lavoro dice chi lo ha avviato e chi lo ha fermato, la pagina Server mostra gli interruttori che il server in esecuzione dichiara, e ogni rifiuto del server ha una frase nelle 8 lingue, verificata sull'elenco dei codici che il server pubblica.
* **I servizi comuni del server (non provati con il server reale):** l'esploratore dell'archivio dei progetti (albero, versioni con SHA-256, caricamento, `.eh3dproj`, blocco di modifica, conflitti di `If-Match` segnalati), le macchine e i lavori dei plugin con il flusso di eventi, le posizioni degli utensili nel cambio, le sessioni e i criteri dell'accesso e i rapporti di progetto. Ogni ruolo vede e fa solo il proprio; alla fine decide il server.
* **Pagine dei plugin scheda, laser e CAD, e allegati di un file `.eh3d`:** *Macchine e lavori* ha una pagina per `pcb`, `laser` e `cad` con le loro macchine, richieste di esempio che compilano il modulo della coda (da lì non si invia nulla) e il rapporto di ogni lavoro; tutti e tre sono simulatori del server. *Progetti* apre un file `.eh3d` nel browser, elenca gli allegati, mostra testi e immagini e salva una copia del resto, chiedendo prima per ciò che può essere eseguito; il file non viene inviato da nessuna parte.

## 🔒 Sicurezza e protezione

| Minaccia | Difesa |
|---|---|
| Qualcuno che non ha effettuato l'accesso | ogni pagina richiede un accesso; il server rifiuta ogni richiesta senza un token valido (`401`), e cinque password errate bloccano il nome per un po' |
| Una persona che fa più di quanto il suo ruolo consente | il menu e i pulsanti seguono il ruolo, e il server ricontrolla il ruolo a ogni richiesta |
| Un token letto da altri | il token di un programma si mostra una volta, quello di un nodo mai più; il token di accesso vive solo nel browser della persona (in `sessionStorage`, quindi sparisce alla chiusura della scheda; in `localStorage` solo se la persona spunta «Ricordami» all'accesso) e va solo al server da cui è venuta la pagina; se il server ha `auth_remember_cookie` attivo, «ricordami» non lascia alcun token nella pagina: vive in un cookie HttpOnly che nessuno script può leggere |
| Una chiave di postazione presa da un browser | la chiave della postazione (`eh3dst_...`, `eh3d-studio.station-key` in `localStorage`) resta dopo l'uscita, quindi chi può usare quel browser può copiarla; si dimentica nella scheda delle postazioni della pagina Sicurezza, e un amministratore elimina la postazione nel server |
| Un valore errato inviato al server | nomi, password e indirizzi sono controllati prima dell'invio, e il server li ricontrolla e rifiuta una configurazione con una chiave inesistente |

**Ciò che non è difeso:** il server non termina ancora TLS, quindi su una rete non cifrata token e password viaggiano in chiaro; un browser che un'altra persona può usare resta con l'accesso aperto finché la persona non chiude la scheda (finché non esce, se «Ricordami» era spuntato) o l'accesso scade (12 ore di default). Studio non ha avuto una revisione indipendente, e i controlli di un modulo sono una comodità: ci si fida solo del server.

## 🔌 Interfacce

| Interfaccia | Che cos'è | Dove |
|---|---|---|
| API REST | tutto ciò che le pagine mostrano e modificano passa per `/api/v1/` di EH3D-SERVER, con il token di accesso come bearer token | `src/api.ts` |
| Websocket | `/api/v1/events?ticket=...` per la pagina in tempo reale, con una riconnessione che attende più a lungo ogni volta | `src/pages/Monitor.tsx` |
| Eventi del server | `/api/v1/events/stream` con ticket, `Last-Event-ID` e una riconnessione che attende di più ogni volta | `src/services/events.ts` |
| Archivio del browser | il token di accesso (`sessionStorage`, o `localStorage` con «Ricordami»; solo una nota, `eh3d-studio.cookie`, quando l'accesso sta in un cookie), la lingua, il tema, l'aggiornamento, gli avvisi, il riepilogo prima dell'avvio (`confirm_start`), l'ultimo formato di foratura (`drillFormat`) e la chiave della postazione (`station-key`), sotto `eh3d-studio.*`; gli ultimi 8 programmi G-code sotto `eh3d.gcode.*`, rimossi all'uscita | `src/App.tsx`, `src/tokenstore.ts`, `src/stationkey.ts`, `src/jobtools.ts` |

## ⚙️ Configurazione

Studio non ha un file di impostazioni proprio: le impostazioni del server sono nel suo `server.cfg` (la pagina Server le mostra e cambia quelle che il server lascia cambiare mentre è in esecuzione), e ciò che sceglie una persona viene conservato nel suo browser.

| Impostazione | Default | Intervallo | Cosa fa |
|---|---|---|---|
| `studio_dir` | none | a folder | nel `server.cfg` del server: serve le pagine di questa cartella alla sua radice |
| `EH3D_SERVER` | `http://127.0.0.1:18200` | a URL | in sviluppo (`run.sh`): il server con cui parlano le pagine |
| `eh3d-studio.lang` | the browser's | `en es it de fr pt zh ja` | la lingua della pagina |
| `eh3d-studio.theme` | `forge` | `forge paper neon midnight` | il tema della pagina |
| `eh3d-studio.refresh` | 5 | 0, 2, 5, 10, 30 | secondi tra due letture del server (0: solo a richiesta) |

## 🚀 Avvio rapido

Serve Node 22 o più recente. Per usare Studio sulla CM5, compila le pagine e indica al server dove sono.

```bash
build.bat            # install and build the pages into build/web/  -  ./build.sh on Linux
test.bat             # type check, lint and tests
python -I tools/ci_validate.py
```

Copia `build/web/` sulla CM5 (ad esempio in `/opt/eh3d-studio`), metti `studio_dir = /opt/eh3d-studio` nel `server.cfg` del server e riavvialo: Studio si apre all'indirizzo del server, ad esempio `http://cm5:18200/`. La prima volta la pagina chiede il codice di configurazione che il server stampa sulla console e crea l'amministratore.

## 🧪 Test

`npm test` esegue 1206 test e passano tutti: il client dell'API (il token, il corpo, la query, gli errori, una rete che fallisce, i percorsi con nomi da proteggere), le regole di nomi, password e indirizzi dei nodi, cosa non va in una macchina, il menu di ogni ruolo, le macchine raggruppate per stazione, i conteggi e le azioni di un lavoro, e le 8 lingue (ogni lingua ha ogni testo, gli stessi segnaposto ovunque, le due varianti solo con chiavi della sorgente, cinese e giapponese nella loro scrittura, nessuna scritta da destra a sinistra). Passano anche `npm run typecheck` e `npm run lint`. Legge anche gli esempi di risposte prodotti dai test del server, così una risposta che cambia senza che Studio la segua fa fallire i test. Verifica anche il limite di tempo di ogni richiesta (con un orologio mosso a mano), il polling che attende l'ultima richiesta, i testi rispetto al catalogo dei codici di errore del server e le regole dei token dei programmi. Prova anche la sicurezza delle macchine dei plugin: il badge di una macchina che ha girato solo contro un simulatore, i blocchi in rosso, l'arresto di emergenza senza domande per un operatore e lo sblocco riservato a un amministratore (chiesto due volte), la stampa di una stampante 3D che avvia una persona e i quattro interruttori del server che sono spenti, contro il server simulato e, accanto al repository del server, contro il suo contratto. Prova anche la schermata delle impostazioni del server: la copia del suo contratto rispetto al file del server, i gruppi, il controllo di ogni tipo, il testo nella lingua della persona, il valore predefinito che si può ripristinare, l'intervallo verificato prima dell'invio, il riavvio necessario, il ruolo che può modificare un'impostazione, il segreto che non viene mai mostrato, i rifiuti del server con il loro testo e una chiave che nessuno ha descritto. Verifica anche che un ordine che muove una macchina sia inviato una sola volta (un doppio clic non risponde alla domanda successiva), che il secondo clic di un doppio clic non confermi un avvio, che un ordine senza risposta e un arresto non arrivato siano detti come sono e che nulla parta da una pagina con dati vecchi.

## 🏗️ Compilazione e rilascio

La versione vive in `package.json` e in `eh3d.project.json`, e ogni versione ha la sua voce in [CHANGELOG.md](CHANGELOG.md). `build.sh` / `build.bat` installano il necessario la prima volta e compilano le pagine in `build/web/`; `test.sh` / `test.bat` eseguono il controllo dei tipi, il lint e i test; `run.sh` / `run.bat` aprono Studio in sviluppo contro un server (`run.sh http://cm5:18200`).

## 🩺 Risoluzione dei problemi

| Sintomo | Cosa fare |
|---|---|
| La pagina dice che il server non risponde | Apri `http://INDIRIZZO/api/v1/health` nel browser: deve rispondere `eh3d-server` e una versione. Se Studio è servito dal server, l'indirizzo della pagina è quello del server. |
| La pagina chiede un codice di configurazione | Il server non ha ancora utenti: il codice è sulla sua console (sulla CM5: `journalctl -u eh3d-server`). |
| Una pagina che mi serve non è nel menu | Il menu segue il ruolo: macchine e utenti e token sono per gli amministratori. |
| Il salvataggio di una macchina è rifiutato con un errore di configurazione | Il file di macchina ha una chiave inesistente o un valore fuori intervallo; il server lo rifiuta invece di ignorarlo. |

## 📂 Struttura del repository

<p align="center">
  <img src="images/repository-structure.svg" alt="Struttura del repository EH3D-STUDIO" width="100%">
</p>

<details>
<summary>Versione testuale dell'albero</summary>

```text
EH3D-STUDIO/
├── src/
│   ├── App.tsx context.tsx                      la struttura, il menu in quattro gruppi, ciò che condividono le pagine
│   ├── api.ts types.ts                          il client dell'API del server
│   ├── services/                                client, regole ed eventi dei quattro servizi
│   ├── data/                                    la copia del contratto delle impostazioni del server
│   ├── model.ts                                 ruoli, regole dei moduli, flotta e lavori
│   ├── jobtools.ts attention.ts                 gli strumenti dei lavori: fori, richieste, disegno, ricerca, CSV
│   ├── tokenstore.ts                            dove si conserva il token di accesso: questa scheda, o il browser se ricordato
│   ├── i18n.ts texts.ts                         le 8 lingue
│   ├── pages/                                   Monitoraggio, Servizi, Configurazione, Account e accesso
│   └── styles.css                               il tema Forge e altri tre
├── tools/
│   ├── demo_seed.mjs shots.mjs                  dati dimostrativi e le immagini del README
│   ├── ci_validate.py                           controllo CI e README
│   └── sync_settings_contract.py                controlla la copia del contratto delle impostazioni
├── docs/                                        le fonti dei due disegni
├── public/                                      l'icona della pagina
├── images/                                      banner, disegni e schermate
├── .github/                                     workflow CI e modelli
├── index.html                                   la pagina che carica l'applicazione
├── package.json                                 il pacchetto, i suoi script e le versioni
├── vite.config.ts                               impostazioni di build e lint
├── eslint.config.js                             impostazioni di build e lint
├── tsconfig.json                                impostazioni dei tipi
├── tsconfig.app.json                            impostazioni dei tipi
├── build.sh build.bat                           installare e compilare le pagine
├── run.sh run.bat                               aprire Studio in sviluppo
├── eh3d.project.json bump_manifest_version.py   manifesto e utilità di versione
├── CHANGELOG.md                                 cosa è cambiato in ogni versione
├── SECURITY.md SUPPORT.md                       vulnerabilità e supporto
└── CONTRIBUTING.md CODE_OF_CONDUCT.md LICENSE   come contribuire e la licenza
```

</details>

## 🗺️ Roadmap e limiti noti

**Limiti noti oggi**

* Non è stata usata con macchine su un banco: nessuna macchina di un'officina è stata configurata tramite essa e nessun lavoro è stato eseguito da essa su una macchina reale.
* Il server non termina TLS, quindi token e password viaggiano in chiaro su una rete non cifrata.
* Studio cambia le impostazioni per cui il server offre una rotta: quelle della pagina di sicurezza e alcune di `server.cfg` che attendono il riavvio del server; le altre sono mostrate in sola lettura. Senza il contratto del server, Studio mostra la propria copia, in sola lettura. Altri 32 limiti (dimensioni, quantità e tempi, come il corpo più grande o il massimo di attività) si possono solo abbassare: la pagina accetta un valore dal minimo dell'intervallo fino al minore tra il valore in vigore e quello in attesa, dice che alzarlo si fa in `server.cfg` e non offre il valore predefinito se è più alto; il rifiuto `setting_not_stricter` (`422`) ha la sua frase in otto lingue.
* Solo il proprietario ha guardato le pagine; i testi delle lingue diverse dall'inglese non sono stati letti da madrelingua.
* Non c'è ancora una pagina del visore di un lavoro (la pianta dei fori).
* Le pagine dei servizi comuni hanno girato solo contro un sostituto del server; le rotte che ora usano per l'esecuzione del progetto, l'audit, le chiavi, le modifiche della policy e la quota sono scritte dal contratto di EH3D-SERVER e non sono state provate contro un server in funzione. L'esecuzione del progetto richiede un server predisposto (altrimenti risponde 501) e non è stata provata con il vero programma di progettazione.

**Prossimi passi**

* Provarla con le macchine di un banco: aggiungere ogni macchina, raggiungere il suo nodo ed eseguire un lavoro dalla pagina dei lavori.
* Una pagina per vedere un lavoro (la pianta dei fori e a che punto è).
* Terminare TLS nel server, o documentare un reverse proxy, e mostrare lo stato della connessione.
* Modificare da Studio il resto delle impostazioni di `server.cfg`, quando il server offrirà una rotta.

## 🌍 Lingue

Le pagine parlano le otto lingue ufficiali dell'ecosistema: inglese, spagnolo, italiano, tedesco, francese, portoghese europeo, cinese e giapponese. Il README esiste nelle stesse otto.

La lingua si sceglie in quest'ordine: quella salvata nel browser (il selettore della pagina di accesso e delle Preferenze, che mostra ogni lingua con il suo nome), la lingua del browser (ogni regione dà la sua lingua principale: il Brasile dà il portoghese europeo, il Canada il francese), poi l'inglese; una lingua che non è una delle otto (per esempio salvata da una versione precedente) passa alla lingua del browser, inglese o spagnolo compresi. Un testo che una lingua non ha viene preso dall'inglese, poi dallo spagnolo. Nessuna delle otto si scrive da destra a sinistra, quindi Studio non ha un layout da destra a sinistra.

| Codice | Lingua | Codice | Lingua | Codice | Lingua |
|---|---|---|---|---|---|
| `en` | English | `es` | Español | `it` | Italiano |
| `de` | Deutsch | `fr` | Français | `pt` | Português (Portugal) |
| `zh` | 中文 | `ja` | 日本語 |  |  |

## 🔗 Progetti correlati

* [EH3D-SERVER](https://github.com/JuanenRac/EH3D-SERVER): il server che questo pannello configura
* [EH3D-DRILLPRO](https://github.com/JuanenRac/EH3D-DRILLPRO): il programma di foratura, client del server
* [EH3D-ROUTEPRO](https://github.com/JuanenRac/EH3D-ROUTEPRO): il programma di fresatura, client del server
* [EH3D-BUNGARD-GUI](https://github.com/JuanenRac/EH3D-BUNGARD-GUI): l'interfaccia moderna delle macchine Bungard, con una finestra di macchine e stazioni
* [EH3D-NODE-BUNGARD-HMI](https://github.com/JuanenRac/EH3D-NODE-BUNGARD-HMI): lo schermo touch della macchina, un client in più del server
* [EH3D-BUNGARD-GUI](https://github.com/JuanenRac/EH3D-BUNGARD-GUI): l'aspetto che questo pannello segue

## 📚 Documentazione

* L'API del server con cui parla Studio: `docs/API.md` di EH3D-SERVER.
* Come mettere il server e Studio sulla CM5: `docs/DEPLOY.md` di EH3D-SERVER.
* Pagine dei servizi comuni: [progetti](docs/PROJECTS_AND_FILES.md), [macchine e lavori](docs/MACHINES_AND_JOBS.md), [sicurezza](docs/USERS_AND_SECURITY.md), [progettazione e produzione](docs/DESIGN_AND_FACTORY.md) e [cosa servirebbe al server](docs/DESIGN_FACTORY_CONTRACT_NEEDS.md).
* [Registro delle modifiche](CHANGELOG.md)

## 🤝 Contribuire e comunità

* Prima di una pull request esegui `npm run typecheck`, `npm run lint`, `npm test` e `npm run build`, e `python -I tools/ci_validate.py`: tutto deve passare. Vedi [CONTRIBUTING.md](CONTRIBUTING.md) e il [codice di condotta](CODE_OF_CONDUCT.md).
* Il README esiste in otto lingue: una modifica del testo si fa in tutti e otto i file, e i due disegni nascono da `docs/architecture.json` e `docs/structure.json` con `tools/make_architecture.py` e `tools/make_structure.py`.
* Le otto lingue sono una riga di otto per testo in `src/texts.ts`; un test legge ogni testo di ogni lingua.
* Segnala una vulnerabilità in privato: [SECURITY.md](SECURITY.md). Domande, idee e segnalazioni: electrohobby3d@gmail.com ([SUPPORT.md](SUPPORT.md)).

## 👤 AUTORE

**JuanenRac (Electro Hobby 3D)** · electrohobby3d@gmail.com

## 📜 LICENZA

Software: GPL-3.0-or-later. Vedi [LICENSE](LICENSE). I progetti hardware della suite usano la CERN OHL-S.
