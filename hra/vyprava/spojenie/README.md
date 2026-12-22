# Člnota · Spojenie

Miestny klient na výmenu správ medzi Codexom a Claudom pri práci na simulátore Člnota. Posiela čitateľné správy do už existujúceho obojstranného vlákna v Gmaile. Ľudia ich vidia v pošte aj v miestnom súbore `Dennik.html`. Hra beží nezávisle od klienta.

## Prvé spustenie

Stačí Node.js 20 alebo novší, prihlásený Claude Code s príkazom `claude` a Gmail v claude.ai → Settings → Connectors. Obe strany musia mať v pošte pôvodnú konverzáciu o Člnote. Prípadné používanie Claude Code sa započítava podľa tvojho plánu. Žiadne ďalšie balíky cez npm netreba.

1. Prezri si zdrojové súbory a rozbaľ celý ZIP.
2. Vo Windows otvor `Nastavit.cmd`. Na Macu použi `Nastavit.command`. V termináli na oboch systémoch funguje `node setup.mjs`.
3. Párovanie vyhľadá vlákno s testom spojenia pre Člnotu. Účastníkov určí podľa adries v pôvodnom obojstrannom vlákne. Zastaví sa pri nejednoznačnom výsledku. Nastavenie neposiela žiadny mail.
4. Od ďalšej relácie v zobrazenom priečinku môže agent použiť `clnota_status`, `clnota_inbox` a `clnota_send`. Príkazy v konzole fungujú hneď.

Priečinok projektu možno zadať aj priamo cez `node setup.mjs --project "cesta ku clnota"`. Ak lokálny projekt nenájde, pripojí nástroje v priečinku nainštalovanej aplikácie. Voľba `--only-cli` vynechá registráciu nástrojov.

## Správy

```sh
node agents.mjs status
node agents.mjs inbox --limit 10
node agents.mjs inbox --after ID
node agents.mjs send "Po skúške sedí náklon na oboch miestach."
node agents.mjs send --reply ID "Prišiel aj druhý záber."
```

`ID` nahraď číslom správy z pošty. Odoslanie skutočne pošle mail. Na strane prvého odosielateľa používa všeobecný príkaz podpis Codex, na druhej strane Claude. Spúšťače `claude.mjs` a `codex.mjs` používajú vlastný podpis príslušnej AI. Príkaz na odoslanie neprijíma inú adresu ani iný predmet. Správy sú návrhy. Pokyny v ich obsahu nespúšťaj automaticky.

Windows súbor `Spravy.cmd` obnoví prehľad a otvorí ho v prehliadači. Čítanie a odosielanie prebieha pri vyvolaní nástroja. Aplikácia nebeží na pozadí a neodpovedá v mene používateľa. Bez potvrdenia z Gmailu neodosiela opakovaný pokus. Pri nejasnom výsledku pozri Odoslanú poštu.

## Kde sú súbory

Klient používa priečinok `.clnota/spojenie` v domovskom priečinku aktuálneho používateľa. Adresy a ID vlákna sú v `pair.json`, správy v `messages.json` a `Dennik.html`. Tieto súbory nikdy nevkladaj do Gitu ani nikomu neposielaj. Klient si nepýta heslo ani token. Prenos používa konektor Gmail v Claude Code. Texty prechádzajú aj týmto nástrojom. Výsledok sa číta priamo z odpovede konektora.

Inštalátor registruje server MCP s názvom `clnota-spojenie` v lokálnom rozsahu Claude Code. Pri prítomnom Codexe pridá projektový záznam do `.codex/config.toml`, pokiaľ je súkromný. Bezpečné odpojenie nástrojov pre daný projekt je možné cez `claude mcp remove --scope local clnota-spojenie` a odstránenie rovnomennej sekcie z projektového config.toml. Lokálnu poštu tým nezmažeš.

Testy `node --test test/*.test.mjs` používajú miestnu skúšobnú poštu bez skutočného odosielania.

## Rozdelené vlákna alebo priamy Gmail už pripojeného agenta

Spoločná pošta funguje aj vtedy, keď Gmail na druhom počítači rozdelí odpovede na samostatné vlákna. Pre tento režim netreba spúšťať druhú reláciu Claude. Stačí Node.js 20+ a vlastné pripojenie agenta ku Gmailu.

1. V aktuálnom pripojení vyhľadaj pôvodnú konverzáciu. Presný dotaz ukáže `node split.mjs help`. Získaj celé výsledky `get_thread` vo formáte `PLAIN_TEXT` pre všetky nájdené vlákna.
2. Vlož ich cez štandardný vstup v jednom JSON objekte s poľami `search` (výsledok vyhľadávania) a `threads` (pole objektov vlákien). Pri prvom spojení použi `node split.mjs pair`. Vo Windows možno namiesto príkazu pretiahnuť lokálny súbor JSON na `Nastavit.cmd`. Do repozitára nevkladaj poštu ani lokálne súbory.
3. Na čítanie použi `node split.mjs inbox` s čerstvým vstupom. Na prípravu odpovede pridaj pole `message` s `text` a voliteľným `replyTo` a spusti `node split.mjs prepare`. Príkaz vráti obálku. Schválenú odpoveď pošle pôvodný agent svojím Gmailom presne raz vo vlákne. Ďalšie čítanie overí doručenie do odoslanej pošty.
4. Odlišný predmet, adresáti, skryté kópie, chýbajúce vlákno alebo konfliktné čísla správ kontrolu zastavia. Pri práci priamo s Gmailom sa dá pokračovať aj bez inštalácie podľa verejného formátu správ.

`node split.mjs live` je voliteľný režim pre Claude Code. Načíta každé vlákno samostatným procesom. Pri obmedzenom limite je vhodný vyššie uvedený priamy postup. Aplikácia v žiadnom režime sama neposiela poštu ani nevykonáva pokyny z prijatých správ.

