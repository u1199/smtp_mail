> Document històric importat de PROJ2/docs el 26/12/2026. Per a l’estat executable actual, vegeu [FULL_DE_RUTA](../FULL_DE_RUTA.md). Les referències a materials exclosos es conserven com a text.

# 04. Riscos, limitacions i costos

**22/11/2026 · Límits i model documental consolidats Q18, sense benchmark, pressupost de l’ISP ni proves operatives.** Els controls es concreten a [02](02-arquitectura-i-stack.md) i es validaran segons [05](05-mvp-fites-i-proves.md). Prioritats i probabilitats són judici de disseny, no estadístiques mesurades.

## Azure i viabilitat de xarxa

**FET–T:** Microsoft documenta sortida TCP/25 bloquejada en les subscripcions fora de les categories empresarials indicades. **Inferència aplicada:** Azure for Students no s’ha de pressupostar com a host apte per lliurar directament als MX públics. Obrir un NSG no elimina una restricció de plataforma. Font consultada el 22/11: [connectivitat SMTP d’Azure](https://learn.microsoft.com/en-us/troubleshoot/azure/virtual-network/troubleshoot-outbound-smtp-connectivity).

**Q11 aprovada:** una VM Linux per entorn amb serveis separats lògicament; arquitectura portable, preferentment amb Docker Compose. Azure for Students es manté per desenvolupar i validar el sistema amb receptor controlat. El destí definitiu plantejat és un servidor de l’ISP hipotètic amb IP pública, PTR i sortida SMTP permesa, condicions encara per verificar. No es reparteixen d’entrada API/web i MTA entre dos hosts; distribuir-los és una opció futura. Un relay ESP no és la contingència seleccionada. El M0 del 23/11 és documental i no requereix provisionar infraestructura.

**Límit de portabilitat:** reutilitzar codi i manifests no trasllada IP, PTR ni permisos de xarxa entre proveïdors. Cal configurar cada entorn i planificar dades/claus/cues per separat. Laboratori correcte no acredita lliurament públic; el canvi al servidor ISP necessita les seves proves. La infraestructura de l’ISP forma part de l’escenari hipotètic, no d’un inventari real aportat.

**PENDENT:** recursos efectivament disponibles, titularitat DNS, IP de sortida després de NAT, PTR, port 25 entrant per rebots i sortint per lliurament. Provar cadascun separadament. El 587 serveix per submission; els MX arbitraris no es converteixen en serveis de submission per canviar el port.

**Condició de selecció Q12:** el stack està aprovat com a base inicial, no com a integració validada. Revisar especialment identitat SASL, política comuna Rspamd/FastAPI i dependències entre serveis. Si una peça exigeix complexitat desproporcionada respecte de la funció que cobreix, reconsiderar-la abans d’ampliar el producte. No afegir eines per cobrir símptomes sense justificar-ne necessitat, recursos i manteniment. Les estimacions de cost i hores continuen pendents de validar amb aquesta integració.

## Registre prioritari de riscos

| Risc | Prioritat / possibilitat | Control proposat | Prova o evidència necessària |
|---|---|---|---|
| No hi ha sortida 25 o PTR configurable | Crítica / alta en Students | Separar laboratori i entorn públic; decidir host abans de prometre correu extern | Connexió des de la VM real a MX controlat i DNS públic observat |
| SMTP sense autenticació o AUTH en clar | Crítica / plausible per error de configuració | Postfix+Dovecot, STARTTLS obligatori, relay anònim denegat, 25 sense AUTH | AUTH abans de TLS falla; anònim exterior→exterior no arriba a DATA |
| SASL vàlid però From d’un altre client | Crítica / sense control propi | Validar Header From/envelope contra el client autenticat al filtre comú | A amb From de B, From duplicat i Sender/Resent ambigus són refusats |
| Regla Rspamd saltada o error que permet passar | Crítica / pendent d’integració | Regla obligatòria, denegació explícita, timeout i fallades temporals segures | Aturar política/BD, origen local, whitelist i error Lua no poden produir acceptació |
| Fuita de dades o accions entre A/B | Crítica / pròpia d’una API multiclient | Autorització per objecte/funció, claus compostes i mínims privilegis | IDs, filtres, dominis, credencials i ús creuats no revelen dades |
| Quota eludible per claus/canals concurrents | Alta / segura si només es limita HTTP | Reserva transaccional per client i dia, també a SMTP | Última unitat sol·licitada per 20 operacions mixtes: com a màxim una autoritzada |
| Reserva sense acceptació o resposta perduda | Alta / possible | Estat incert i consum conservador, reconciliació; sense reenviament automàtic | Tall abans/després de `250`, traça de reserva i cua; no alliberament només per temps |
| DNS correcte però signatura o alineament incorrectes | Alta / plausible | DKIM exacte, cap fallback a domini aliè, receptor que verifiqui | SPF del retorn passa, DKIM `d=` del client passa i DMARC alineat passa |
| DNS deixa de correspondre al client | Alta / possible | Revalidació diària, revisió en activar i bloqueig de noves admissions si es detecta pèrdua | TXT tret/clau absent: incidència visible i acció segura; no es promet detecció instantània |
| IP nova, compartida o amb mala reputació | Alta / no determinada | Baix volum, destinataris controlats, límits, revisió d’abús i suspensió | Codis reals per destí, capçaleres i ubicació observada; cap garantia d’inbox |
| DSN falsa, parser hostil o backscatter | Alta / possible | Tokens opacs, destinataris validats a SMTP, parser limitat i transport fix | Token desconegut rebutjat abans d’acceptar; fals retorn no suprimeix dades alienes |
| Pèrdua/duplicació de logs i estat desactualitzat | Alta / possible | Cursor, deduplicació, cua reconciliada i «desconegut» explícit | Rotar logs, repetir events i aturar collector sense declarar lliuraments inexistents |
| Disc ple, cua creixent o DB caiguda | Alta / possible | Q5 aprova límit inicial de missatge de 20 MiB configurable per ISP i control d’ocupació/límits de cua; llindars i mecanisme pendents. Proposta: marge de disc, backpressure i alertes | Provar saturació, concurrència i configuració: el nou correu rep error temporal segons política que s’acordi; els missatges confirmats continuen recuperables |
| Compromís de secrets interns, claus DKIM o host | Alta / possible | Secrets fora de Git, xifratge del secret recuperable, accés mínim i còpies protegides | Revisió de logs/captures; revocació i reconstrucció documentades |
| Adjunt admès que conté malware | Alta / possibilitat no quantificada; **risc residual acceptat Q8** | Formats/estructura/mida/nombre, autenticació, quotes i prevenció d’abusos; no hi ha antivirus en l’MVP. ClamAV ajornat per recursos i complexitat | Provar les validacions reals i la seva aplicació als dos canals; no presentar-les com a prova d’absència de malware. Revisar ClamAV/Rspamd si hi ha temps i recursos |
| Backup que perd spool o reenvia missatges antics | Alta / possible | Còpia coordinada, restauració sense egress i reconciliació | Restore complet amb traça de què queda ambigu, sense reenviament massiu |
| Temps insuficient per API/web/operació | Alta / alta amb canvi del 22/11 | Revisar abast i dedicació abans d’implementar; primer laboratori T0 privat i protecció de les proves de seguretat | Revisió setmanal de feina real; el 23/11 és documental, sense compromís de demo |

## Límits que cal poder defensar

**Lliurament:** `202` i `250` locals indiquen responsabilitat del servei; el `250` remot acredita acceptació pel següent servidor. Cap dels tres acredita lectura. SMTP pot donar resultats ambigus i duplicats si es perd la resposta final; vegeu [RFC 5321 §4.5.3.2.6](https://www.rfc-editor.org/rfc/rfc5321.html#section-4.5.3.2.6). La idempotència pública ajornada no permet prometre que repetir un POST sigui segur; si la connexió es perd abans de rebre l’ID, cal consultar l’historial i investigar, no repetir cegament.

**DNS i reputació:** SPF al retorn compartit de l’ISP passa sense alinear amb el From personalitzat; per això DKIM alineat és crític. No canviar MX humans del client. A/PTR/EHLO, TLS i autenticació són necessaris, però una IP compartida exposa tots els clients a l’abús d’un d’ells. Les [directrius de Gmail](https://support.google.com/mail/answer/81126?hl=en), revisades el 22/11, exigeixen autenticació, DNS directe/invers i TLS; complir-les no obliga el receptor a posar el missatge a inbox.

**Suspensió i revocació:** cap nova admissió després del canvi confirmat, incloses connexions SMTP persistents. El correu ja acceptat pot estar en trànsit: la suspensió no recupera missatges enviats. Procediment d’incident: revocar, identificar/posar en hold la cua atribuïda al client i registrar qualsevol carrera; si cal contenció immediata, tallar egress global abans de revisar. No atribuir un tall atòmic de totes les entregues en curs a un canvi de camp de BD.

**Disponibilitat i suport — Q16 aprovada:** l’objectiu és funcionament continu de la infraestructura, independent de l’horari laboral d’atenció humana. Monitoratge automatitzat, alertes crítiques i mecanismes de recuperació requerits; no prometre intervenció humana immediata fora d’horari. El suport inclou configuració assistida, incidències i assessorament del servei; exclou integració específica en aplicacions. Sense SLA contractual fins a justificar-lo tècnicament i econòmicament. Una VM, BD i política compartides continuen sent punts únics de fallada; dos protocols no són serveis independents. Caure FastAPI/política impediria noves submissions SMTP segons el disseny proposat. Funcionament continu és objectiu, no disponibilitat mesurada o garantia; una alerta no resol per si sola una incidència.

**TLS:** obligatorietat a HTTPS i submission. Transport SMTP públic inicialment amb STARTTLS oportunista i observació del salt; proves amb bústies externes només en ruta amb TLS observat. No es promet confidencialitat extrem a extrem ni validació MTA-STS/DANE sense desplegar-la. L’enforcement global de TLS inter-MTA és una ampliació de política que pot reduir destinacions compatibles.

**Antispam:** Rspamd actua com a signant i punt de política. Sense configurar i validar la resta de mòduls no s’ofereix una protecció antispam completa. Quota, alta controlada i suspensió són els controls inicials d’abús; no s’obren registres públics d’usuaris.

**Antivirus — decisió Q8:** ClamAV queda ajornat fora de l’MVP per contenir recursos i complexitat. L’usuari accepta explícitament que fitxers de format i estructura admesos poden ser maliciosos i afectar destinataris o la reputació del servei. Autenticació, quotes i prevenció d’abusos limiten accés i ús, però no detecten per si mateixos malware dins dels documents. El servei informarà de les validacions efectivament aplicades, sense qualificar els adjunts de «nets» o «lliures de virus». La integració amb Rspamd queda com a ampliació condicionada a temps, recursos i proves; Q9 resol documents que necessiten contrasenya i Q10 rebutja macros/scripts/contingut actiu potencialment perillós detectat amb comprovacions estructurals. La detecció de Q10 no és exhaustiva i el risc residual es manté.

## Monitoratge i recuperació mínims

**Requisit aprovat Q16:** monitoratge automatitzat, alertes crítiques i mecanismes de recuperació per a funcionament continu. Els senyals, llindars i procediments següents són propostes per validar després del plantejament; no impliquen guàrdia humana fora d’horari.

**PROPOSTA:** monitorar disponibilitat HTTPS/587, autenticació de prova, política i BD; nombre i edat màxima de pendents Postfix, estats desconeguts, latència d’admissió, reserves incertes, errors per canal/destí, DNS, disc/inodes, certificats, edat de còpia i progrés del collector. Mètriques sense adreces/UUID com a labels. Logs per investigar casos, no per exposar continguts al panell global del client.

Llindars inicials, ajustables: probe fallida 2 min, sonda al receptor de laboratori absent 5 min, disc 75% avís/90% crític, certificat amb menys de 14 dies i còpia amb més de 24 h. Un panell local i una notificació per canal de gestió independent del correu investigat són suficients; demostrar-ne un. Grafana elaborat, Loki i traça distribuïda són opcionals.

**PROPOSTA de còpia:** pausa d’admissió i drenatge/aturada controlada de Postfix, còpia coherent del spool amb processos aturats i dump consistent PostgreSQL, configuració, claus i cursors; xifratge i destí fora de la VM. No fer `tar` del spool canviant ni assumir que `pg_dump` copia la cua. La pausa és acceptable al laboratori i s’ha d’explicar.

Restaurar en xarxa aïllada, sortida bloquejada, mateixes versions, permisos i secrets; comparar reserves, cua i evidències externes abans de reobrir. Una còpia anterior pot ressuscitar correu ja enviat. **Objectius proposats:** RPO ≤24 h i RTO ≤2 h sobre VM disponible, a mesurar; no són garanties. Volum persistent, còpia existent i recuperació provada són tres coses diferents.

## Recursos i cost total

**PROPOSTA inicial:** 2 vCPU, 4 GiB RAM i 30–40 GiB de disc per a un laboratori de baix volum amb monitoratge modest; pujar a 8 GiB si la mesura ho demana. No és un mínim oficial del conjunt. Memòria, IOPS, espai de spool/logs i còpia temporal s’han de mesurar. L’estimació antiga de recursos de Postal no és aplicable automàticament.

**Q15 aprovada:** escenari A de 10 clients actius × 10.000 enviaments/mes = 100.000; escenari B de 50 × 10.000 = 500.000. Hipòtesis de càlcul, no demanda, capacitat demostrada ni quotes/tarifes. Incloure infraestructura, emmagatzematge, manteniment, suport i gestió d’incidències. Els crèdits gratuïts d’Azure no són estalvi permanent. Els dos clients A/B de laboratori no són el nombre comercial; 100 admissions/dia és una proposta de prova insuficient per a 10.000 mensuals.

**Fonts i càlcul detallat:** 09. Infraestructura (referència històrica externa: `../research/09-costos-infraestructura-escenaris.md`) i 10. Model econòmic i comparació amb Brevo (referència històrica externa: `../research/10-model-economic-i-comparacio-brevo.md`), amb dades JSON i sensibilitat. S’han consultat tarifes públiques, sense seleccionar proveïdor, contractar recursos ni obtenir un pressupost de l’ISP. Substitueixen l’antic exemple simplificat de 60 €/mes.

**Referència d’infraestructura:** VM CPX22 HEL1/IPv4/còpia externa 20,19 €/mes en A; CPX32/IPv4/còpia 33,69 € en B; provisió hipotètica addicional de 5 €/mes per domini/DNS/probes. Són referències de cost d’oportunitat del servidor ISP hipotètic. Assignar aquests perfils als escenaris no prova capacitat; Hetzner bloqueja SMTP 25/465 inicialment i exigeix sol·licitud condicionada per desbloquejar-lo. No es dona per apte per correu públic ni canvia el destí aprovat Q11. Els costos interns de l’ISP encara són desconeguts.

**Hipòtesis pròpies del model:** cost carregat de 30 €/h; manteniment, vigilància i incidències comunes de 3 h/mes en A i 5 h en B; suport variable mitjà de 10 min/client/mes, amb sensibilitat a 5/20 min. Aquest consum no és un límit contractual ni pressuposta guàrdia humana 24/7. Q16 aprova suport laboral i funcionament continu monitorat com a objectiu; no valida ni redueix aquestes hores i cal mesurar manteniment, alertes, recuperació i suport reals. Desenvolupament inicial hipotètic de 180 h × 30 € = 5.400 €, imputat en 24 mesos = 225 €/mes; no és una estimació validada del nou abast. Alta assistida hipotètica de 30 min/client = 15 € una vegada, exclosa dels recurrents; Q17 planteja assumir-la inicialment a l’ISP per evitar barreres d’adopció; la recuperació completa es calcula juntament amb desenvolupament a recerca/10.

| Cost sense impostos ni benefici | A: 10 clients | B: 50 clients |
|---|---:|---:|
| Infraestructura amb provisió addicional | 25,19 €/mes | 38,69 €/mes |
| Manteniment/incidències comunes | 90,00 €/mes | 150,00 €/mes |
| Suport variable | 50,00 €/mes | 250,00 €/mes |
| **Recurrent total** | **165,19 €/mes** | **438,69 €/mes** |
| **Recurrent/client** | **16,52 €/mes** | **8,77 €/mes** |
| Recurrent/1.000 enviaments | 1,652 € | 0,877 € |
| **Complet amb imputació inicial** | **390,19 €/mes** | **663,69 €/mes** |
| **Complet/client** | **39,02 €/mes** | **13,27 €/mes** |
| Complet/1.000 enviaments | 3,902 € | 1,327 € |

Fórmula: infraestructura + hores comunes × cost/h + clients × minuts de suport/60 × cost/h; sumar desenvolupament/24 per imputació completa. Venda/facturació, guardes, incidents extraordinaris i recursos addicionals no queden coberts automàticament per aquestes hores; validar-los abans d’una oferta real. Si laboratori i producció coexisteixen, comptar tots dos; no assumir crèdit gratuït permanent.

**Posicionament aprovat Q14:** integració amb l’ISP, proximitat, configuració assistida, administració centralitzada i suport unificat; preu competitiu important. Automatitzar provisió Q13 busca reduir feina repetitiva, però no elimina identificació/activació, ajuda DNS/integració, actualitzacions, incidències ni abús. DNS extern pot requerir actuació del client. Mesurar primera alta, altes posteriors i suport recurrent separadament.

### Comparació equivalent amb Brevo — 22/11/2026

| Referència publicada | Evidència i abast |
|---|---|
| **Starter 10.000 enviaments: 14 €/mes**, mensual, sense extres | [API pública del configurador en EUR](https://pricing-backend.brevo.com/public/pricing/api/plans/all?currency=EUR): 700 cèntims de base + 700 del tram. Mètode, component de càlcul i extracte preservats a recerca/10 (referència històrica externa: `../research/10-model-economic-i-comparacio-brevo.md`) |
| Anual: 152 €/any, equivalent a 12,67 €/mes; retirada de logo opcional: +9 €/mes | Mateixa font primària; la comparació principal usa 14 €, sense afegir extres per afavorir-nos. No és un checkout verificat |
| Impostos no inclosos en el preu de referència | [Condicions de taxes](https://help.brevo.com/hc/en-us/articles/22936798525202-About-taxes-in-Brevo-VAT-GST-SST); aplicar el mateix criteri al model propi |
| Free: 300 enviaments diaris, inclòs ús transaccional i suport per correu | [Límits Free](https://help.brevo.com/hc/en-us/articles/208580669-FAQs-What-are-the-limits-of-the-Free-plan) i [plans](https://help.brevo.com/hc/en-us/articles/208589409-About-Brevo-s-pricing-plans). Sense acumulació diària; no dir que Brevo no té suport |
| Adjunts transaccionals: límit publicat de 20 MB totals | [Adjunts](https://help.brevo.com/hc/en-us/articles/4402811730962-Add-an-attachment-to-a-transactional-email); MB i MiB no són equivalents ni acrediten un avantatge propi |

**Conclusió econòmica condicionada:** amb 10 clients el model base no permet afirmar menor preu; amb 50 el recurrent pot ser competitiu. Recuperant desenvolupament i amb marge brut hipotètic del 20% (`preu = cost / 0,8`), resultarien 48,77 €/client/mes en A i 16,59 € en B, abans d’impostos: no són tarifes aprovades. Amb 5 min de suport mitjà en B serien 13,47 €; amb 20 min, 22,84 €. El suport i la recuperació inicial són determinants. Finançar desenvolupament separadament, automatitzar o créixer poden canviar el resultat, però requereixen justificació. Prestacions i suport ISP no són automàticament equivalents als de Brevo; no es demostra millor lliurabilitat o SLA.

**Emmagatzematge i límit real de l’estimació:** amb mida MIME mitjana hipotètica de 0,25 MiB i cinc dies de trànsit tot pendent, la cua seria 4,07/20,35 GiB en A/B; amb 1 MiB, 16,28/81,38 GiB; tots a 20 MiB, 325,52/1.627,60 GiB. Mes de 30 dies; no suma logs, BD, TLS, retransmissions ni còpies. Els discs nominals de 80/160 GB no cobreixen el pitjor cas. Q5 exigeix control d’ocupació i límits; cal pressupostar espai i admissió abans de prometre volum, no convertir el màxim per missatge en cua il·limitada. La retenció de metadades/logs/còpies i els pics continuen pendents de concretar.

**Q17 aprovada:** desenvolupament com a inversió inicial de l’ISP, recuperada progressivament amb ingressos del servei, per facilitar adopció sense mensualitats elevades o quotes d’alta dissuasives. El model mostrarà inversió inicial, recurrents, marges possibles i punt d’equilibri en escenaris de 10/50 clients, sense creixement garantit. Imports, preus, termini i pressupost real no queden aprovats per implicació.

**Equilibri i retorn calculats, no tarifes:** desenvolupament hipotètic 5.400 € + altes assumides per l’ISP de 150/750 € = 5.550/6.150 € inicials. A 14 €/client/mes, A perd 25,19 €/mes i no recupera la inversió; B genera excedent recurrent de 261,31 €/mes i la recuperaria en 23,54 mesos si 50 clients paguen des del primer mes. El marge del model abans d’inversió en B és 37,33%; imputant tota la inversió en 24 mesos, queden només 5,06 €/mes (0,72%). Amb perfil fix B, caldrien 21 clients per cobrir recurrents i 50 per recuperar desenvolupament i altes en 24 mesos a 14 €. A 12 €, B recuperaria en 38,13 mesos. Vegeu fórmules, sensibilitat i límits a recerca/10 §8 (referència històrica externa: `../research/10-model-economic-i-comparacio-brevo.md`). Sense preveure creixement garantit ni sumar dues vegades la inversió.

**Tancament estratègic Q18 complet:** proposta global ratificada i grilling finalitzat, amb viabilitat tècnica/econòmica encara per validar. Preus/quotes definitius i mesures operatives queden per a després; suport laboral i inversió inicial ja aprovats. No fixar SLA ni garanties de retorn amb les hipòtesis actuals. Per al 23/11 es presenta l’estimació amb sensibilitat i limitacions; no cal validar el servei amb un desplegament.

### Evidència de la decisió de mida Q5

Fonts contrastades en aquesta revisió del 22/11/2026: [RFC 2045 §6.8](https://www.rfc-editor.org/rfc/rfc2045.html#section-6.8) descriu base64 amb una expansió aproximada d’un terç, més salts de línia. Per això mida original dels fitxers i mida MIME final no són equivalents; cal afegir cos i capçaleres. [Mailgun](https://documentation.mailgun.com/docs/mailgun/user-manual/sending-messages/send-http) publica 25 MB com a mida màxima de missatge. És un referent de producte, no una garantia de compatibilitat universal ni un requisit per al nostre MVP; MB i MiB tampoc són la mateixa unitat.

**Alternatives valorades:** 10 MiB MIME final per contenir recursos, o 20 MiB per donar més marge als documents. **Escollida Q5:** 20 MiB inicials, configurables per l’administrador ISP. A 20 MiB, l’ordre de magnitud útil per a fitxers binaris en base64 és d’uns 14 MiB agregats, subjecte al cos, capçaleres i serialització real; no és un límit de fitxers aprovat. **Q6 aprova 10 adjunts inicials**, configurables per ISP; **Q7 aprova una llista de formats permesos**, també configurable. **Q8 ajorna l’antivirus**, amb risc residual de malware acceptat. **Q9 rebutja documents que necessiten contrasenya** i **Q10 rebutja contingut actiu potencialment perillós detectat**. Mida, recompte i tipus permès no resolen per si sols la seguretat del contingut.

### Evidència de la política de formats Q7

La [guia OWASP de càrrega de fitxers](https://cheatsheetseries.owasp.org/cheatsheets/File_Upload_Cheat_Sheet.html), consultada en aquesta revisió, recomana una llista de tipus necessaris per al negoci i validar-los sense confiar únicament en el nom o el Content-Type aportat. Una llista d’extensions prohibides per si sola és una protecció feble. **Decisió aprovada Q7:** política comuna API/SMTP de formats explícitament permesos, configurable per ISP, inicialment PDF, JPG, PNG, TXT, CSV, DOCX i XLSX; validació més enllà de l’extensió i complexitat assumible. La guia tracta càrregues web; adaptar-la al nostre flux SMTP/MIME exigeix disseny i proves propis. Admetre un tipus no garanteix que el fitxer sigui innocu; Q8 ajorna l’antivirus, Q9 resol contrasenyes i Q10 contingut actiu detectat. El detall de parsers, contenidors i indicadors passa a la fase tècnica posterior.

### Documents amb contrasenya — decisió Q9

Es rebutgen si necessiten contrasenya per accedir al contingut; no es gestionen contrasenyes de documents en l’MVP. Les restriccions d’edició són compatibles amb l’admissió si el contingut es pot obrir i validar sense credencials i compleix la resta de controls. [qpdf diferencia xifrat, contrasenya d’obertura i restriccions d’usuari/propietari](https://qpdf.readthedocs.io/en/stable/encryption.html): un PDF pot estar xifrat i continuar obrint-se sense contrasenya. Per tant, rebutjar tota marca de xifrat causaria falsos refusos; cal comprovar accés i validar amb biblioteques apropiades, sense reescriure el fitxer. La referència no implica haver escollit qpdf com a dependència.

**Cost acceptat Q9:** no es cobreixen alguns documents confidencials protegits; el suport queda com a ampliació possible amb nova revisió de política i complexitat. Rebutjar-los no elimina el risc residual de malware acceptat a Q8. Un error de lectura intern o un format no suportat s’han de distingir d’una detecció de contrasenya i no presentar-se com a proves de malware.

### Evidència de l’ajornament d’antivirus Q8

**Ampliació ajornada per Q8:** ClamAV per a escaneig bàsic, si després hi ha temps i recursos. [Rspamd documenta la integració antivirus amb ClamAV](https://docs.rspamd.com/modules/antivirus/); això acredita una interfície disponible, no la seva configuració ni prova local. [ClamAV documenta clamd i l’actualització de signatures amb freshclam](https://docs.clamav.net/manual/Usage/Scanning.html). La [recomanació oficial de recursos](https://docs.clamav.net/) parteix de 3 GiB de RAM per ClamAV amb les signatures estàndard, més recursos per altres aplicacions. Aquesta càrrega no s’incorpora a l’MVP, però tampoc valida automàticament els 4 GiB inicialment estimats per a tota la VM. Si es reprèn la integració, revisar recursos, tractament d’errors i límits d’escaneig. No donar un resultat no escanejat per net ni prometre detecció universal.

**Revisió crítica final:** els riscos addicionals de calendari, dependència de política, baixa de clients, validació documental, administració i costos no coberts queden a [08](08-revisio-final-requisits-i-validacions.md), amb criteris de validació. No són riscos resolts per haver acabat el grilling.

## Dades i ús responsable

**PROPOSTA de laboratori:** adreces i contingut sintètics, bústies controlades, res de factures reals ni tokens de recuperació. Retenció i accessos han d’incloure logs, dumps i còpies. No s’afirma compliment jurídic o aptitud comercial a partir d’aquest disseny. Abans d’un servei real, concretar rols i contractes, ubicació de dades, suport i resposta a incidents; els antecedents de privacitat es troben a recerca/04 §10 (referència històrica externa: `../research/04-seguretat-dns-i-lliurabilitat.md`).
