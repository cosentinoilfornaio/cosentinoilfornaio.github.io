/* =====================================================================
   AIDE (aide.js) — la guide d'utilisation, en italien
   ---------------------------------------------------------------------
   Sommaire
     1. Les chapitres de la guide (écran « Guida », #guida/<chapitre>)
     2. L'aide de chaque écran (bouton « ? » de l'en-tête)
     3. Les fenêtres d'aide : écran en cours, ou connexion / installation
   Chaque chapitre ne s'affiche qu'aux personnes qui ont le droit
   correspondant : un opérateur ne voit pas « Utenti » ni « Impostazioni ».
   Les textes reprennent exactement les noms des boutons de l'app.
   ===================================================================== */

import { peut, aAltro, DROITS } from "./etat.js";
import { html, ouvrirFenetre, sansAccents, REGLE_MDP } from "./outils.js";
import { icone } from "./icones.js";


/* =====================================================================
   1. LES CHAPITRES
   droit : null = tout le monde ; un tableau = l'un de ces droits suffit
   pubblico : aussi dans l'aide de l'écran de connexion (sans compte)
   ===================================================================== */

export const CAPITOLI = [
  {
    id: "primi-passi", titre: "Primi passi", icone: "guida", droit: null,
    resume: "A cosa serve l'app e come muoversi.",
    corps: () => html`
      <p>L'app serve a preparare il <strong>menù del giorno</strong> dei forni Cosentino, a pranzo e a cena:</p>
      <ol class="passi">
        <li>l'<strong>operatore</strong> compone il menù del suo forno e lo invia;</li>
        <li>il <strong>responsabile</strong> lo controlla e lo approva, oppure lo rifiuta spiegando perché;</li>
        <li>all'approvazione l'app crea la <strong>storia</strong> per Instagram e Facebook, pronta da condividere.</li>
      </ol>
      <h3>Come muoversi</h3>
      <p>In basso (sul computer a sinistra) ci sono le pagine principali:</p>
      <ul>
        <li><strong>Oggi</strong>: i menù del giorno dei tuoi forni;</li>
        ${peut("menu.approuver") && html`<li><strong>Da approvare</strong>: i menù che aspettano la tua decisione;</li>`}
        <li><strong>Storico</strong>: tutti i menù passati;</li>
        <li><strong>Ricettario</strong>: tutti i piatti già proposti;</li>
        ${aAltro()
          ? html`<li><strong>Altro</strong>: la gestione (utenti, impostazioni, registro…) e questa guida.</li>`
          : html`<li><strong>Profilo</strong>: password, impronta, notifiche e questa guida.</li>`}
      </ul>
      <p>Le tue iniziali, in alto a destra, aprono il tuo profilo.</p>
      <h3>Il pulsante ?</h3>
      <p>In ogni pagina, il pulsante <strong>?</strong> in alto a destra spiega cosa puoi fare in quella pagina
        e porta al capitolo giusto di questa guida.</p>
      <h3>Chi può fare cosa</h3>
      <p>Ognuno ha un account personale e appartiene a un <strong>gruppo</strong>: il gruppo decide cosa vede e cosa può fare. Di solito:</p>
      <ul>
        <li><strong>Operatore</strong>: compone e invia il menù del suo forno, condivide la storia;</li>
        <li><strong>Responsabile</strong>: approva i menù, gestisce il ricettario, legge il registro;</li>
        <li><strong>Amministratore</strong>: tutto, più utenti, gruppi e impostazioni.</li>
      </ul>
      <p class="nota">Ogni azione resta scritta nel <strong>registro delle attività</strong>: chi, cosa e quando.</p>`,
  },
  {
    id: "accesso", titre: "Accedere all'app", icone: "chiave", droit: null, pubblico: true,
    resume: "Password, impronta o Face ID, password dimenticata, uscire.",
    corps: () => html`
      <h3>La prima volta</h3>
      <ol class="passi">
        <li>L'amministratore crea il tuo account e ti dà una <strong>password provvisoria</strong>.</li>
        <li>Apri l'app, scrivi la tua <strong>email</strong> e la password provvisoria, poi tocca <strong>Accedi</strong>.</li>
        <li>Scegli la tua <strong>password personale</strong> (${REGLE_MDP}), scrivila due volte e tocca <strong>Salva la password</strong>.</li>
        <li>Nella finestra <strong>Accesso rapido</strong> attiva l'impronta (o Face ID) e le notifiche. Si può fare anche dopo, dal Profilo.</li>
      </ol>
      <h3>Le volte successive</h3>
      <p>Di solito l'app resta collegata: la apri e sei già dentro. Se chiede di accedere, tocca
        <strong>Accedi con impronta o Face ID</strong> (se l'hai attivato su questo telefono) oppure scrivi email e password.</p>
      <h3>Password dimenticata</h3>
      <p>La via più semplice: chiedi all'amministratore una <strong>nuova password provvisoria</strong>; al primo accesso ne sceglierai una nuova.
        Puoi anche scrivere la tua email e toccare <strong>Password dimenticata?</strong>: se ricevi l'email, il link ti fa scegliere una nuova password.</p>
      <h3>Uscire</h3>
      <p><strong>Profilo › Esci</strong>. Su un telefono o un tablet usato da più persone, esci sempre alla fine:
        così ognuno lavora con il suo nome e il registro resta giusto.</p>
      <p>Se la tua password è troppo semplice per le regole di sicurezza, l'app te ne fa scegliere una nuova subito dopo l'accesso.</p>
      <p class="nota">La password è personale: non darla ai colleghi. Ognuno ha il suo account, anche sullo stesso tablet.</p>`,
  },
  {
    id: "installare", titre: "Installare l'app", icone: "installa", droit: null, pubblico: true,
    resume: "Sulla schermata Home di iPhone, iPad, Android e computer.",
    corps: () => html`
      <p>L'app non si scarica dall'App Store o dal Play Store: si installa dal sito <strong>cosentinoilfornaio.github.io</strong>
        in un minuto. Poi ha la sua icona <strong>«Menù»</strong>, come le altre app.</p>
      <h3>iPhone e iPad (Safari)</h3>
      <ol class="passi">
        <li>Apri il sito con <strong>Safari</strong>.</li>
        <li>Tocca <strong>•••</strong> accanto alla barra degli indirizzi, poi <strong>Condividi</strong>.
          Su iOS meno recenti tocca direttamente <strong>Condividi</strong> (il quadrato con la freccia), in basso; su iPad è in alto a destra.</li>
        <li>Scorri e tocca <strong>Aggiungi alla schermata Home</strong>.</li>
        <li>Lascia attivo <strong>Apri come app web</strong> e tocca <strong>Aggiungi</strong>.</li>
      </ol>
      <p class="nota">Su iPhone e iPad le notifiche arrivano solo se apri l'app dall'icona sulla schermata Home (iOS 16.4 o successivo).</p>
      <h3>Telefono e tablet Android (Chrome)</h3>
      <ol class="passi">
        <li>Apri il sito con <strong>Chrome</strong>.</li>
        <li>Tocca <strong>⋮</strong> a destra della barra degli indirizzi.</li>
        <li>Tocca <strong>Installa e crea scorciatoia</strong>, poi <strong>Installa</strong>.
          Su Chrome meno recenti la voce si chiama <strong>Installa app</strong> o <strong>Aggiungi a schermata Home</strong>.</li>
      </ol>
      <h3>Computer</h3>
      <p>L'app funziona anche nel browser del computer. Con Chrome o Edge si può installare con l'icona
        <strong>Installa</strong> a destra della barra degli indirizzi.</p>`,
  },
  {
    id: "oggi", titre: "La pagina Oggi", icone: "oggi", droit: null,
    resume: "I menù del giorno di ogni forno e il loro stato.",
    corps: () => html`
      <p>Per ogni tuo forno vedi il menù del <strong>pranzo</strong> e della <strong>cena</strong>, con i primi piatti e lo stato.</p>
      <h3>Cambiare giorno</h3>
      <p>Tocca <strong>‹</strong> o <strong>›</strong> per il giorno prima o dopo, oppure tocca la data per aprire il calendario.
        <strong>Torna a oggi</strong> riporta al giorno corrente. Così si prepara anche il menù di domani.</p>
      <h3>Gli stati di un menù</h3>
      <ul class="stati">
        <li><span class="pastille pastille-bozza">Bozza</span> scritto ma non ancora inviato</li>
        <li><span class="pastille pastille-attesa">In attesa</span> inviato, aspetta il responsabile</li>
        <li><span class="pastille pastille-approvato">Approvato</span> la storia è pronta</li>
        <li><span class="pastille pastille-rifiutato">Rifiutato</span> da correggere: il motivo è scritto sotto</li>
        <li><span class="pastille pastille-sostituito">Sostituito</span> corretto dopo l'approvazione: vale la versione nuova</li>
      </ul>
      <h3>Il pulsante a destra</h3>
      <ul>
        ${peut("menu.composer") && html`
          <li><strong>Componi</strong>: scrivi il menù, che non c'è ancora;</li>
          <li><strong>Continua</strong>: riprendi una bozza;</li>
          <li><strong>Correggi</strong>: sistema un menù rifiutato;</li>`}
        ${peut("menu.approuver") && html`<li><strong>Rivedi</strong>: controlla un menù in attesa, poi approvalo o rifiutalo;</li>`}
        <li><strong>Apri</strong>: guarda il menù;</li>
        <li><strong>Storia</strong>: apri la storia di un menù approvato.</li>
      </ul>`,
  },
  {
    id: "comporre", titre: "Comporre il menù", icone: "modifica", droit: "menu.composer",
    resume: "Scrivere i piatti, la foto, la nota e inviare.",
    corps: () => html`
      <ol class="passi">
        <li>In <strong>Oggi</strong> scegli il giorno e tocca <strong>Componi</strong> sulla riga del forno e del servizio (pranzo o cena).</li>
        <li>Per fare prima tocca <strong>Riprendi l'ultimo menù</strong>: ricopia i piatti dell'ultimo menù approvato
          dello stesso forno e servizio. Poi cambi solo quello che serve.</li>
        <li>Scrivi i piatti nelle 5 sezioni. Bastano poche lettere: l'app propone i piatti del ricettario, tocca quello giusto
          (o premi Invio). I pulsanti sotto ogni sezione aggiungono i piatti più serviti.</li>
        <li>Un piatto nuovo si scrive per intero: entra da solo nel ricettario.</li>
        <li>Il <strong>prezzo</strong> è facoltativo (se il piatto ha un prezzo abituale, viene proposto).
          Per togliere un piatto tocca <strong>×</strong>, per uno in più <strong>Aggiungi</strong>.</li>
        <li>Se vuoi, aggiungi la <strong>Foto del giorno</strong> e una <strong>Nota per il responsabile</strong>
          (es. «la lasagna finisce verso le 13»).</li>
        <li>Tocca <strong>Invia al responsabile</strong>: riceve subito una notifica.</li>
      </ol>
      <h3>Quanti piatti</h3>
      <p>Primi di terra e Primi di mare: fino a 3 ciascuno. Secondi di terra e Secondi di mare: fino a 4. Contorni: fino a 6.</p>
      <h3>Salvare senza inviare</h3>
      <p><strong>Salva</strong> tiene il menù come <strong>bozza</strong>: lo ritrovi in Oggi con <strong>Continua</strong>.
        Se esci senza salvare, l'app chiede conferma.</p>
      <h3>Dopo l'invio</h3>
      <ul>
        <li>Finché è <strong>in attesa</strong> puoi ancora correggerlo: apri il menù e tocca <strong>Modifica (in attesa)</strong>.</li>
        <li>Se è <strong>rifiutato</strong> ricevi una notifica e il motivo è scritto in alto: correggi e tocca di nuovo <strong>Invia al responsabile</strong>.</li>
        <li>Quando è <strong>approvato</strong>, la storia è pronta da condividere.</li>
        <li>Un menù già approvato si cambia con <strong>Correggi il menù</strong>: nasce una nuova versione, da approvare.</li>
      </ul>
      ${peut("menu.approuver") && html`
        <p class="nota">Chi può approvare vede anche il pulsante <strong>Approva</strong>: approva subito il menù che ha scritto.</p>`}`,
  },
  {
    id: "approvare", titre: "Approvare o rifiutare", icone: "approva", droit: "menu.approuver",
    resume: "Controllare i menù inviati e decidere.",
    corps: () => html`
      <p>Quando un operatore invia un menù ricevi una <strong>notifica</strong> e il numero sulla pagina
        <strong>Da approvare</strong> aumenta.</p>
      <ol class="passi">
        <li>Apri <strong>Da approvare</strong> (o tocca la notifica) e scegli il menù.</li>
        <li>Controlla piatti, prezzi, foto, la nota dell'operatore e l'anteprima della storia.</li>
        <li>Tutto giusto: tocca <strong>Approva e crea la storia</strong>. L'operatore riceve una notifica e la storia è pronta.</li>
        <li>Qualcosa non va: tocca <strong>Rifiuta</strong> e scrivi il motivo. L'operatore lo vede e corregge.</li>
      </ol>
      <h3>Correggere invece di rifiutare</h3>
      <p>Per un piccolo errore tocca <strong>Correggi</strong>: sistemi tu il menù e lo approvi con <strong>Approva</strong>.
        Il registro conserva i piatti prima e dopo la correzione.</p>
      <h3>Un menù già approvato da cambiare</h3>
      <p>Nella scheda del menù tocca <strong>Correggi il menù</strong>: nasce una nuova versione. Quando la approvi,
        la vecchia diventa <strong>Sostituito</strong> e la storia viene rifatta.</p>`,
  },
  {
    id: "storia", titre: "La storia per Instagram e Facebook", icone: "partage", droit: ["menu.partager", "menu.approuver"],
    resume: "Condividere o scaricare l'immagine del menù approvato.",
    corps: () => html`
      <p>Quando un menù è approvato, l'app crea da sola l'immagine della <strong>storia</strong> (formato verticale):
        logo, forno, data, piatti (con il prezzo, se è scritto) e, se c'è, la foto del giorno; in fondo Instagram e Facebook,
        l'indirizzo del forno e la frase finale.</p>
      <h3>Condividere dal telefono</h3>
      <ol class="passi">
        <li>Apri il menù approvato (in <strong>Oggi</strong>, pulsante <strong>Storia</strong>).</li>
        <li>Tocca <strong>Condividi su Instagram o Facebook</strong>.</li>
        <li>Nell'elenco del telefono scegli <strong>Instagram</strong> o <strong>Facebook</strong>, poi <strong>Storia</strong>, e pubblica.</li>
      </ol>
      <p>Se Instagram non compare nell'elenco, tocca <strong>Scarica l'immagine</strong> e pubblicala dalla galleria con l'app Instagram.</p>
      <h3>Dal computer</h3>
      <p>Se il pulsante <strong>Condividi</strong> è grigio (succede su alcuni computer), usa <strong>Scarica l'immagine</strong>.</p>
      <h3>Rifare la storia</h3>
      <p><strong>Ricrea la storia</strong> la ridisegna, per esempio dopo aver cambiato il logo o la frase finale nelle impostazioni.</p>
      <p class="nota">Ogni condivisione e ogni download restano nel registro e sulla scheda del menù («Condivisa», «Scaricata»).</p>
      ${peut("parametres.gerer") && html`
        <h3>Pubblicazione automatica</h3>
        <p>In una seconda fase, quando gli account Meta saranno collegati, il menù approvato potrà partire da solo
          su Instagram e Facebook: si attiva in <strong>Impostazioni</strong>.</p>`}`,
  },
  {
    id: "storico", titre: "Lo storico dei menù", icone: "storico", droit: null,
    resume: "Ritrovare un menù o un piatto del passato.",
    corps: () => html`
      <p>Tutti i menù dei tuoi forni, dal più recente, raggruppati per mese. Ci sono anche i menù del 2024
        importati dal vecchio file Excel (autore: «Archivio Excel»).</p>
      <h3>Cercare</h3>
      <ul>
        <li><strong>Cerca un piatto</strong>: scrivi per esempio «lasagna» per vedere quando è stata servita;</li>
        <li>filtra per <strong>forno</strong>, <strong>servizio</strong> (pranzo o cena) e <strong>stato</strong>;</li>
        <li>tocca un menù per aprirlo; <strong>Mostra altri</strong> carica i menù più vecchi.</li>
      </ul>
      ${peut("donnees.exporter") && html`
        <h3>Esportare in Excel</h3>
        <p><strong>Esporta in Excel</strong> scarica i menù filtrati, con le stesse colonne del vecchio file
          «Menù Giornaliero». Anche l'export resta nel registro.</p>`}`,
  },
  {
    id: "ricettario", titre: "Il ricettario", icone: "ricettario", droit: null,
    resume: "Tutti i piatti già proposti, da cui nascono i suggerimenti.",
    corps: () => html`
      <p>L'elenco di tutti i piatti già proposti, con la categoria, il prezzo abituale, quante volte sono stati serviti
        e l'ultima volta. Quando si compone un menù, i suggerimenti vengono da qui, prima i piatti più serviti.</p>
      <p>Usa <strong>Cerca un piatto</strong> e il filtro per <strong>categoria</strong>.</p>
      ${peut("plats.gerer") && html`
        <h3>Gestire i piatti</h3>
        <ul>
          <li><strong>Nuovo piatto</strong>: nome, categoria, prezzo abituale e foto;</li>
          <li>tocca un piatto per correggere il nome, il prezzo o la foto, o per eliminarlo;</li>
          <li><strong>Possibili doppioni</strong>: l'app trova i piatti scritti in modi diversi (es. «Lasagna» e «Lasagne»).
            Tocca <strong>Unisci</strong> e scegli il nome da tenere. I menù passati restano come sono stati scritti.</li>
        </ul>`}
      ${peut("donnees.exporter") && html`<p>Il pulsante <strong>Excel</strong> scarica il ricettario.</p>`}`,
  },
  {
    id: "notifiche", titre: "Le notifiche", icone: "campana", droit: null,
    resume: "Essere avvisati quando un menù cambia stato.",
    corps: () => html`
      <p>L'app avvisa sul telefono, anche quando è chiusa:</p>
      <ul>
        ${peut("menu.approuver") && html`<li>quando un operatore invia un menù da approvare;</li>`}
        <li>quando un menù che hai inviato è approvato o rifiutato (con il motivo).</li>
      </ul>
      <p>Tocca la notifica per aprire direttamente il menù.</p>
      <h3>Attivarle</h3>
      <ol class="passi">
        <li>Su iPhone e iPad, prima installa l'app e aprila dall'icona sulla schermata Home.</li>
        <li>Vai nel <strong>Profilo</strong> e tocca <strong>Attiva le notifiche</strong>.</li>
        <li>Il telefono chiede il permesso: tocca <strong>Consenti</strong>.</li>
      </ol>
      <p class="nota">Vanno attivate su ogni telefono o tablet che usi. <strong>Disattiva</strong>, nel Profilo, le spegne solo su quel telefono.</p>
      <h3>Non arrivano?</h3>
      <p>Se hai toccato «Non consentire», riattivale nelle impostazioni del telefono (Notifiche › Menù), poi riapri il Profilo.</p>`,
  },
  {
    id: "profilo", titre: "Il tuo profilo", icone: "utente", droit: null,
    resume: "Impronta o Face ID, notifiche, password, uscire.",
    corps: () => html`
      <p>Si apre toccando le tue iniziali in alto a destra${aAltro() ? "" : ", o la pagina Profilo in basso"}.</p>
      <ul>
        <li><strong>Impronta o Face ID</strong>: tocca <strong>Attiva su questo telefono</strong> per entrare senza password.
          Si attiva su ogni telefono; l'elenco mostra quelli attivati e puoi togliere quelli che non usi più.</li>
        <li><strong>Notifiche</strong>: attivale o disattivale su questo telefono.</li>
        <li><strong>Cambia la password</strong>: ${REGLE_MDP}, da scrivere due volte.</li>
        <li><strong>Guida all'uso</strong>: questa guida.</li>
        <li><strong>Esci</strong>: chiude l'accesso su questo telefono.</li>
      </ul>
      <p>Se l'app non è ancora installata, il Profilo spiega anche come installarla.</p>`,
  },
  {
    id: "utenti", titre: "Gli utenti", icone: "utenti", droit: "utilisateurs.gerer",
    resume: "Creare gli account e aiutare chi non riesce a entrare.",
    corps: () => html`
      <h3>Creare un account</h3>
      <ol class="passi">
        <li>In <strong>Altro › Utenti</strong> tocca <strong>Nuovo utente</strong>.</li>
        <li>Scrivi <strong>Nome e cognome</strong> e l'<strong>email</strong> (serve per accedere), scegli il <strong>gruppo</strong>
          e i <strong>forni</strong>. Nessun forno spuntato = tutti i forni.</li>
        <li>Tocca <strong>Crea l'account</strong>: l'app mostra una <strong>password provvisoria</strong>, una volta sola.
          Copiala e dalla alla persona, a voce o in un messaggio privato.</li>
        <li>Al primo accesso la persona sceglie la sua password personale.</li>
      </ol>
      <h3>Modificare un account</h3>
      <p>Tocca la persona per cambiare gruppo o forni. L'email non si cambia: per un nuovo indirizzo crea un nuovo utente.</p>
      <h3>Quando qualcuno non riesce a entrare</h3>
      <ul>
        <li><strong>Password dimenticata</strong>: tocca <strong>Nuova password provvisoria</strong> e dagliela.</li>
        <li><strong>Telefono perso o cambiato</strong>: tocca <strong>Togli le impronte / Face ID (telefono perso)</strong>.
          Sul nuovo telefono entrerà con la password e riattiverà l'impronta.</li>
      </ul>
      <h3>Chi lascia il lavoro</h3>
      <p>Spegni <strong>Account attivo</strong> e tocca <strong>Salva</strong>: la persona non può più entrare,
        ma i suoi menù e il registro restano. Si può riattivare in qualsiasi momento.</p>
      <p class="nota">Non puoi disattivare il tuo account, e l'ultimo amministratore non può perdere i suoi diritti:
        l'app resta sempre gestibile.</p>`,
  },
  {
    id: "gruppi", titre: "Gruppi e diritti", icone: "gruppi", droit: "utilisateurs.gerer",
    resume: "Decidere chi può comporre, approvare, gestire.",
    corps: () => html`
      <p>Ogni utente appartiene a un gruppo e il gruppo decide cosa può fare. Ci sono già tre gruppi di base:
        <strong>Operatore</strong>, <strong>Responsabile</strong> e <strong>Amministratore</strong>.</p>
      <h3>I diritti</h3>
      <dl class="diritti">${DROITS.map((d) => html`<dt>${d.titre}</dt><dd>${d.aide}</dd>`)}</dl>
      <h3>Creare o cambiare un gruppo</h3>
      <ul>
        <li><strong>Nuovo gruppo</strong>: nome, descrizione e i diritti da spuntare.</li>
        <li>Tocca un gruppo per cambiarne i diritti: valgono per tutte le persone del gruppo, dalla prossima apertura dell'app.</li>
        <li>I gruppi di base non si eliminano (i loro diritti si cambiano). Gli altri si eliminano solo se vuoti:
          prima sposta le persone in un altro gruppo.</li>
      </ul>
      <p class="nota">I forni di ogni persona si scelgono nella sua scheda in <strong>Utenti</strong>:
        un operatore vede e compone solo i menù dei suoi forni.</p>`,
  },
  {
    id: "impostazioni", titre: "Le impostazioni", icone: "forni", droit: "parametres.gerer",
    resume: "Forni, testi e logo della storia, storico Excel.",
    corps: () => html`
      <h3>I forni</h3>
      <p>Tocca un forno per cambiare <strong>Nome</strong>, <strong>Indirizzo</strong> (appare sulla storia) e
        <strong>Ordine di visualizzazione</strong>. Un forno chiuso si spegne con <strong>Forno attivo</strong>:
        sparisce da Oggi, ma il suo storico resta. <strong>Aggiungi un forno</strong> chiede anche un codice breve
        (maiuscole, senza spazi, es. PORTO), che poi non si cambia.</p>
      <h3>La storia</h3>
      <p><strong>Account Instagram</strong>, <strong>Pagina Facebook</strong> e <strong>Frase finale</strong> appaiono in fondo
        a ogni storia, il <strong>logo</strong> in alto. Le storie già create restano come sono:
        su un menù, <strong>Ricrea la storia</strong> la rifà con i nuovi testi.</p>
      <h3>Pubblicazione automatica</h3>
      <p>Per la seconda fase: quando gli account Meta saranno collegati, il menù approvato partirà da solo in storia.
        Fino ad allora si usa il pulsante «Condividi».</p>
      <h3>Storico Excel</h3>
      <p><strong>Importa lo storico</strong> carica i menù del 2024 del vecchio file Excel. Si può rifare senza rischi:
        nulla viene importato due volte.</p>
      <h3>In fondo alla pagina</h3>
      <p>La versione dell'app, lo stato delle notifiche e la data dell'ultimo backup automatico.</p>`,
  },
  {
    id: "registro", titre: "Il registro delle attività", icone: "registro", droit: "journal.lire",
    resume: "L'audit trail: chi ha fatto cosa e quando.",
    corps: () => html`
      <p>Ogni azione viene scritta da sola: accessi, menù composti, inviati, approvati, rifiutati e corretti, storie condivise,
        piatti, utenti, gruppi, impostazioni, export e backup. Per ogni riga: <strong>quando</strong>, <strong>chi</strong>
        (con il suo gruppo), <strong>cosa</strong> e, per le modifiche, il <strong>prima</strong> e il <strong>dopo</strong>.</p>
      <p class="nota">Nessuno può modificare o cancellare il registro, nemmeno l'amministratore.</p>
      <h3>Cercare</h3>
      <ul>
        <li>filtra per date (<strong>Dal</strong>, <strong>Al</strong>), per <strong>persona</strong> o per <strong>tipo</strong> di attività;</li>
        <li>tocca una riga per vedere i dettagli, prima e dopo;</li>
        <li><strong>Carica altri</strong> mostra le righe più vecchie.</li>
      </ul>
      ${peut("donnees.exporter") && html`
        <p><strong>Esporta in Excel</strong> scarica le righe filtrate; anche l'export resta nel registro.</p>`}`,
  },
  {
    id: "problemi", titre: "Problemi frequenti", icone: "attenzione", droit: null, pubblico: true,
    resume: "Le soluzioni ai problemi più comuni.",
    corps: () => html`
      <h3>Non trovo «Aggiungi alla schermata Home» (iPhone, iPad)</h3>
      <p>Usa <strong>Safari</strong>. Con iOS 26 tocca prima <strong>•••</strong>, poi <strong>Condividi</strong>, e scorri il menu verso il basso.</p>
      <h3>Le notifiche non arrivano</h3>
      <p>Su iPhone e iPad apri l'app dall'icona, non da Safari. Poi <strong>Profilo › Attiva le notifiche</strong>.
        Controlla anche le impostazioni del telefono: per l'app <strong>Menù</strong> le notifiche devono essere consentite.</p>
      <h3>Ho dimenticato la password</h3>
      <p>Chiedi all'amministratore una nuova password provvisoria.</p>
      <h3>«Account non attivo»</h3>
      <p>L'account è stato disattivato o non esiste: parlane con l'amministratore.</p>
      <h3>Ho perso o cambiato telefono</h3>
      <p>L'amministratore toglie le impronte del vecchio telefono. Sul nuovo: installa l'app, entra con la password
        e riattiva l'impronta dal Profilo.</p>
      <h3>«Connessione assente»</h3>
      <p>L'app ha bisogno di internet per salvare e inviare. Controlla il Wi-Fi o i dati e riprova:
        quello che hai scritto resta sullo schermo.</p>
      <h3>«Sessione scaduta»</h3>
      <p>Esci (<strong>Profilo › Esci</strong>) e accedi di nuovo.</p>
      <h3>«Operazione non permessa per il tuo profilo»</h3>
      <p>Il tuo gruppo non ha il diritto per quell'azione, o il menù è di un forno che non è tuo. Se serve, chiedi all'amministratore.</p>
      <h3>Il pulsante «Condividi» è grigio</h3>
      <p>Succede su alcuni computer: usa <strong>Scarica l'immagine</strong>, oppure condividi dal telefono.</p>
      <h3>L'app sembra vecchia dopo un aggiornamento</h3>
      <p>Chiudi l'app e riaprila: si aggiorna da sola.</p>`,
  },
];

const permis = (droit) => !droit || [].concat(droit).some(peut);

/** Les chapitres que je peux lire, dans l'ordre de la guide. */
export const capitoliPermessi = () => CAPITOLI.filter((c) => permis(c.droit));

/** Le texte d'un chapitre, sans balises ni accents : pour la recherche dans la guide. */
export function testoCapitolo(capitolo) {
  const modele = document.createElement("template");   // jamais affiché ni exécuté
  modele.innerHTML = String(capitolo.corps());
  return sansAccents(`${capitolo.titre} ${capitolo.resume} ${modele.content.textContent}`).replace(/\s+/g, " ");
}


/* =====================================================================
   2. L'AIDE DE CHAQUE ÉCRAN : ce qu'on peut y faire, en quelques lignes
   punti : [droit (null = tout le monde), texte]
   ===================================================================== */

const AIDE_ECRANS = {
  oggi: {
    punti: [
      [null, html`Il menù di pranzo e di cena di ogni tuo forno, con il suo stato.`],
      [null, html`Cambia giorno con <strong>‹</strong> e <strong>›</strong>, o tocca la data per aprire il calendario.`],
      ["menu.composer", html`<strong>Componi</strong> scrive un nuovo menù, <strong>Continua</strong> riprende una bozza,
        <strong>Correggi</strong> sistema un menù rifiutato.`],
      ["menu.approuver", html`<strong>Rivedi</strong> apre un menù in attesa: lo approvi o lo rifiuti.`],
      [null, html`<strong>Storia</strong> apre la storia di un menù approvato.`],
    ],
    capitoli: ["oggi", "comporre", "approvare", "storia"],
  },
  approva: {
    punti: [
      [null, html`Qui ci sono i menù inviati dagli operatori, in attesa della tua decisione.`],
      [null, html`Aprine uno: <strong>Approva e crea la storia</strong> se va bene, <strong>Rifiuta</strong> con il motivo se no.`],
      [null, html`Per un piccolo errore tocca <strong>Correggi</strong>, sistemalo e approvalo.`],
      [null, html`Il numero sulla pagina dice quanti menù aspettano; ricevi anche una notifica.`],
    ],
    capitoli: ["approvare", "storia", "notifiche"],
  },
  menu: {
    punti: [
      [null, html`La scheda del menù: piatti, stato, chi l'ha inviato e chi l'ha approvato o rifiutato.`],
      ["menu.approuver", html`In attesa: <strong>Approva e crea la storia</strong>, <strong>Correggi</strong> o <strong>Rifiuta</strong>.`],
      ["menu.composer", html`Bozza o rifiutato: <strong>Modifica</strong>, poi <strong>Invia al responsabile</strong>.`],
      ["menu.partager", html`Approvato: <strong>Condividi su Instagram o Facebook</strong> o <strong>Scarica l'immagine</strong>.`],
      ["menu.composer", html`<strong>Correggi il menù</strong> cambia un menù già approvato: nasce una nuova versione da approvare.`],
    ],
    capitoli: ["storia", "approvare", "comporre"],
  },
  componi: {
    punti: [
      [null, html`Scrivi i piatti nelle 5 sezioni: bastano poche lettere, poi tocca il suggerimento giusto.`],
      [null, html`I pulsanti sotto ogni sezione aggiungono i piatti più serviti; <strong>Riprendi l'ultimo menù</strong>
        ricopia l'ultimo menù approvato.`],
      [null, html`Prezzo, foto e nota sono facoltativi.`],
      [null, html`<strong>Salva</strong> tiene una bozza; <strong>Invia al responsabile</strong> lo manda in approvazione.`],
      ["menu.approuver", html`Puoi anche approvarlo subito con <strong>Approva</strong>.`],
    ],
    capitoli: ["comporre", "ricettario"],
  },
  storico: {
    punti: [
      [null, html`Tutti i menù passati dei tuoi forni, anche quelli del 2024 del vecchio Excel.`],
      [null, html`Cerca un piatto (es. «lasagna») per vedere quando è stato servito.`],
      [null, html`Filtra per forno, servizio e stato; tocca un menù per aprirlo.`],
      ["donnees.exporter", html`<strong>Esporta in Excel</strong> scarica i menù filtrati.`],
    ],
    capitoli: ["storico"],
  },
  ricettario: {
    punti: [
      [null, html`Tutti i piatti già proposti, con quante volte sono stati serviti.`],
      [null, html`Quando si compone un menù, i suggerimenti vengono da qui.`],
      ["plats.gerer", html`Tocca un piatto per cambiarne nome, prezzo o foto; <strong>Unisci</strong> i doppioni.`],
      ["plats.gerer", html`<strong>Nuovo piatto</strong> lo aggiunge prima ancora che venga servito.`],
    ],
    capitoli: ["ricettario"],
  },
  altro: {
    punti: [
      [null, html`Le funzioni di gestione che il tuo gruppo può usare.`],
      [null, html`<strong>Guida all'uso</strong> spiega tutta l'app, capitolo per capitolo.`],
    ],
    capitoli: ["utenti", "gruppi", "impostazioni", "registro"],
  },
  utenti: {
    punti: [
      [null, html`<strong>Nuovo utente</strong> crea un account e mostra la password provvisoria da dare alla persona.`],
      [null, html`Tocca una persona per cambiare gruppo e forni, o spegni <strong>Account attivo</strong>.`],
      [null, html`Password dimenticata: <strong>Nuova password provvisoria</strong>. Telefono perso:
        <strong>Togli le impronte / Face ID</strong>.`],
    ],
    capitoli: ["utenti", "gruppi"],
  },
  gruppi: {
    punti: [
      [null, html`Il gruppo decide cosa può fare ogni persona.`],
      [null, html`Tocca un gruppo per spuntare i suoi diritti; <strong>Nuovo gruppo</strong> per crearne un altro.`],
      [null, html`I gruppi di base non si eliminano; gli altri solo se sono vuoti.`],
    ],
    capitoli: ["gruppi", "utenti"],
  },
  impostazioni: {
    punti: [
      [null, html`I forni: nome, indirizzo, ordine, attivo o no.`],
      [null, html`I testi e il logo che appaiono sulla storia.`],
      [null, html`La pubblicazione automatica (seconda fase) e l'import dello storico Excel.`],
    ],
    capitoli: ["impostazioni", "storia"],
  },
  registro: {
    punti: [
      [null, html`Ogni azione è scritta da sola: chi, cosa, quando, prima e dopo.`],
      [null, html`Nessuno può modificarlo o cancellarlo.`],
      [null, html`Filtra per date, persona o tipo; tocca una riga per i dettagli.`],
      ["donnees.exporter", html`<strong>Esporta in Excel</strong> scarica le righe filtrate.`],
    ],
    capitoli: ["registro"],
  },
  profilo: {
    punti: [
      [null, html`<strong>Attiva su questo telefono</strong> l'impronta o Face ID, per entrare senza password.`],
      [null, html`Attiva le notifiche, cambia la password, <strong>Esci</strong>.`],
      [null, html`Impronta e notifiche valgono solo sul telefono dove le attivi.`],
    ],
    capitoli: ["profilo", "notifiche", "installare", "accesso"],
  },
  guida: {
    punti: [
      [null, html`Tocca un capitolo per leggerlo, o cerca una parola (es. «password»).`],
      [null, html`In ogni pagina il pulsante <strong>?</strong> spiega cosa puoi fare lì.`],
    ],
    capitoli: ["primi-passi", "problemi"],
  },
};


/* =====================================================================
   3. LES FENÊTRES D'AIDE
   ===================================================================== */

const tuileCapitolo = (c) => html`
  <a class="tuile tuile-piccola" href="#guida/${c.id}" data-fermer>${icone(c.icone)}
    <span><strong>${c.titre}</strong><span>${c.resume}</span></span></a>`;

/** Le « ? » de l'en-tête : l'aide de l'écran affiché. */
export function ouvrirAide(idEcran, titreEcran) {
  const fiche = AIDE_ECRANS[idEcran] || AIDE_ECRANS.oggi;
  const punti = fiche.punti.filter(([droit]) => permis(droit));
  const capitoli = fiche.capitoli.map((id) => CAPITOLI.find((c) => c.id === id)).filter((c) => c && permis(c.droit));
  const fenetre = ouvrirFenetre(html`
    <div class="aiuto">
      <p class="sur-titre">Aiuto · ${titreEcran || "Menù del giorno"}</p>
      <h2 tabindex="-1" autofocus>Cosa puoi fare qui</h2>
      <ul class="aiuto-punti">${punti.map(([, testo]) => html`<li>${testo}</li>`)}</ul>
      ${capitoli.length ? html`
        <p class="aiuto-sotto">Per saperne di più</p>
        <nav class="pile" aria-label="Capitoli della guida">${capitoli.map(tuileCapitolo)}</nav>` : ""}
      <div class="actions">
        <a class="btn btn-contour" href="#guida" data-fermer>${icone("guida")} Guida completa</a>
        <button type="button" class="btn btn-pieno" data-fermer>Ho capito</button>
      </div>
    </div>`);
  fenetre.scrollTop = 0;
}

/** Avant la connexion (pas encore de droits) : accéder, installer, problèmes fréquents. */
export function ouvrirAideAccesso(chapitreOuvert = "accesso") {
  const fenetre = ouvrirFenetre(html`
    <div class="aiuto">
      <p class="sur-titre">Aiuto</p>
      <h2 tabindex="-1" autofocus>Accedere e installare l'app</h2>
      ${CAPITOLI.filter((c) => c.pubblico).map((c) => html`
        <details class="guida-dettagli" ${c.id === chapitreOuvert ? "open" : ""}>
          <summary>${icone(c.icone)}<span>${c.titre}</span></summary>
          <div class="guida-testo">${c.corps()}</div>
        </details>`)}
      <div class="actions">
        <button type="button" class="btn btn-pieno" data-fermer>Chiudi</button>
      </div>
    </div>`);
  fenetre.scrollTop = 0;
}
