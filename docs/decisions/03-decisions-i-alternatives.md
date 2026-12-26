> Document històric importat de PROJ2/docs el 26/12/2026. Per a l’estat executable actual, vegeu [FULL_DE_RUTA](../FULL_DE_RUTA.md). Les referències a materials exclosos es conserven com a text.

# 03. Auditoria, decisions i alternatives

**Actualització 26/12/2026:** l’evolució tècnica del cloud i l’increment API/portal es documenten a [09](09-evolucio-cloud-api.md); el registre històric Q2–Q18 següent no s’ha ratificat de nou.

**22/11/2026 · Auditoria documental i proposta de disseny.** Es conserva el contingut històric de la recerca, amb avisos de vigència i enllaços corregits per evitar confondre’l amb el disseny actual. Les prohibicions i obligacions comunicades per l’usuari són vinculants; les eleccions tècniques d’aquest document són propostes concretes per implementar després. No s’ha fet cap prova del stack.

## Inventari auditat i autoritat

S’han revisat els tretze Markdown de `docs/research/`, inclosos els quatre `inputs`, i les quatre pàgines de l’enunciat (referència històrica externa: `../references/cmxsi_PROJ2_escenari_entregues_temes.pdf`). El PDF s’ha extret i inspeccionat visualment. La seva empremta és `52d78af37044993998bfe0cb1620fc1cfb58b88405e49cf25cc142ee1d3525db`. La lectura documental no acredita els serveis que la recerca descriu com a futurs.

| Document original | Conclusions que cal revisar | Què es conserva |
|---|---|---|
| README (referència històrica externa: `../research/README.md`), recomanació i decisions | Candidat Postal, dependències MariaDB, frontals específics i estimació antiga | Distinció recerca/prova, gates de xarxa, DNS i recuperació |
| 01 requisits (referència històrica externa: `../research/01-enunciat-requisits-i-abast.md`), §3–7 | Mapeig del producte a Postal, API/portal P2, semàntica horària i lectura d’E20 | Requisits comuns i temàtics E01–E18, amb criteris de prova adaptats |
| 02 alternatives (referència històrica externa: `../research/02-alternatives-i-repositoris.md`), §1,3,8–10 | Recomanació principal i puntuació favorable a reutilitzar producte complet | Descripció de les famílies d’alternatives, amb capacitats a revalidar si s’adopten |
| 03 arquitectura (referència històrica externa: `../research/03-arquitectura-api-quotes-i-automatitzacio.md`), §1–8 | Pràcticament tot el disseny concret de Postal, API i adaptador Rails | Política comuna, autorització, correlació i absència d’exactly-once |
| 04 seguretat (referència històrica externa: `../research/04-seguretat-dns-i-lliurabilitat.md`), §3.4,4.2,5–6,9–10 | Frontals de Postal, camps de secrets i holds/retenció específics | Identitats de correu, DNS, amenaces, reputació i minimització |
| 05 operació (referència històrica externa: `../research/05-desplegament-observabilitat-i-operacio.md`), §1–11 | Paquets, mínims, mètriques, còpia MariaDB, locks i runbooks del motor antic | Compose/VM, prova externa de ports, alertes, backup/restore i reconciliació |
| 06 pla (referència històrica externa: `../research/06-pla-desenvolupament-entregues-i-validacio.md`), §2–9 | Tasques ja passades sense evidència, esforç Postal, quota i API ajornada | Fites literals, proposta de costos totals i format d’evidències |
| 07 fonts (referència històrica externa: `../research/07-fonts-metode-i-pendents.md`), §2,4–7 | Fotografia Postal i pendents de compatibilitat ja irrellevants | Jerarquia de fonts i separació entre fonts/documentació i proves |
| 08 referents (referència històrica externa: `../research/08-referents-comercials-resend-mailgun.md`), §1,3–10 | Reutilització d’UI/API Postal, API pròpia opcional, quotes/holds i supressions natives | Onboarding, DNS guiat, secrets per aplicació, historial i suport contextual |
| inputs/00 (referència històrica externa: `../research/inputs/00-COMENCA-AQUI.md`) | Recerca condicionada a conservar Postal i sortida en un únic informe | Referents comercials com a inspiració |
| inputs/01 (referència històrica externa: `../research/inputs/01-CONTEXT-I-OBJECTIU.md`) | «Decisions existents» Postal/MariaDB i previsions d’entrega | Context ISP, requisits i prudència amb recursos |
| inputs/02 (referència històrica externa: `../research/inputs/02-INSPIRACIONS-RESEND-MAILGUN.md`) | Contrastar cada funció amb Postal com a base | Dimensions de comparació i exclusions de màrqueting/tracking |
| inputs/03 (referència històrica externa: `../research/inputs/03-PREGUNTES-I-CRITERIS.md`) | No canviar Postal sense motiu tècnic, quota nativa i informe únic | Necessitat de proves, URLs i honestedat sobre simulacions |

Els `inputs` són material d’una tasca anterior, no instruccions vigents que puguin anul·lar el feedback actual. El motiu de descartar Postal és suficient: **instrucció vinculant del professor comunicada per l’usuari**. No cal inventar una desqualificació tècnica del producte.

## Decisions obsoletes o dependents del motor descartat

La taula agrupa totes les dependències detectades per família; no cal reescriure cada aparició del nom als originals.

| ID | Decisió o dependència anterior | Veredicte i substitució |
|---|---|---|
| O01 | Postal candidat principal, release 3.3.7 i gates per confirmar-lo | **Anul·lada.** Cap branca del nou pla torna a proposar-lo |
| O02 | Puntuacions 3,80/5 i prioritat a evitar API/portal propis | **No reutilitzables.** Els pesos no modelen el feedback nou; aplicar primer filtres obligatoris |
| O03 | SMTP, API i UI natives com a producte base | **Anul·lada.** API i web pròpies obligatòries; Postfix és transport, no portal |
| O04 | API pròpia, permisos fins i portal limitat com a P2 | **Obsoleta.** API, web i autorització mínima són P0; només el refinament visual és ajornable |
| O05 | MariaDB 11.4, mínim 10.6, múltiples BD per servidor i callbacks | **Sense dependència actual.** PostgreSQL pel model propi; no migrar dades inexistents |
| O06 | Organització = client, servidor lògic autoritzat = quota | **Substituïda.** Client propi com a frontera; totes les credencials hi agreguen quota |
| O07 | Quota mòbil de 60 minuts, `send_limit`, `send_volume`, avisos i `held` | **Model Postal retirat.** Control comú requerit; reserva diària UTC conservadora com a proposta tècnica, sense quota comercial o unitat de facturació aprovada |
| O08 | Bloquejar rutes Rails, `_method` i alta de servidors per protegir quota | **Irrellevant.** Autoritzar recursos de l’API pròpia; el client no administra l’MTA ni el límit |
| O09 | `/api/v1/send/*`, `X-Server-API-Key` i errors lògics en HTTP 200 | **Contracte eliminat.** `/v1` propi amb codis i errors documentats |
| O10 | Tipus de credencial i emmagatzematge recuperable de Postal | **No heretar.** Tokens API verificables, hashes SMTP i secrets interns recuperables separats |
| O11 | stunnel/465 per compensar AUTH de Postal i segon frontal per DSN | **No traslladar.** Postfix 587/STARTTLS obligatori i listener 25 de retorns; sense stunnel necessari |
| O12 | Pegat/Rails per passar DKIM de 1024 a 2048 o dependència de `main` | **Irrellevant.** Claus pròpies 2048 i maps exactes de Rspamd |
| O13 | Adaptador Ruby sobre models Rails i consola administrativa | **Eliminat.** API pròpia i automatització que la consumeix; sense interfícies internes d’un altre producte |
| O14 | Token de servidor de rebot i configuració DNS generats per Postal | **Substituïts.** Domini de retorns ISP, token per enviament i parser DSN propi |
| O15 | `MessageSent/Delayed/Held/Bounced`, API deliveries i cerca SMTP sense ID | **Substituïts.** UUID propi, esdeveniments de logs/DSN i estat d’incertesa |
| O16 | Webhooks amb signatura `X-Postal-Signature-256`, UUID/KID i reintents natius | **Eliminats del MVP.** Ingesta interna fiable; webhooks públics futurs amb contracte propi |
| O17 | Supressions natives, hard fails repetits i release manual que les eludeix | **No heretar.** Política pròpia per client i cap botó de reenviament/release general al portal |
| O18 | Development/holds com a Sandbox | **Substituït.** Perfil de laboratori amb egress restringit al receptor; prova negativa obligatòria |
| O19 | `/health`, ports 9090/9091 i mètriques `postal_*` | **No existeixen al stack nou.** Probes i mètriques pròpies, cua Postfix, PostgreSQL i host |
| O20 | Locks antics eliminats, drenatge workers Postal i neteja raw | **Riscos específics històrics.** Redissenyar proves sobre spool Postfix i ingesta; no atribuir aquells defectes a Postfix |
| O21 | Backup de BD per servidor, clau Postal i upgrade `postal` | **Substituïts.** BD pròpia + spool + claus + configuració; restauració coordinada |
| O22 | «Sense RabbitMQ perquè Postal v3 l’elimina» | **Raó caducada.** El mínim segueix sense broker perquè Postfix ja proporciona cua durable |
| O23 | Recursos mínims publicats de Postal com a dimensionament del servei | **No reutilitzables.** Estimar el nou conjunt i mesurar-lo |
| O24 | 81–119 h / 97–143 h amb marge, calendari 9–22/11 com a treball futur | **No extrapolar.** Nou pla des del 22/11; hores dedicades anteriors desconegudes |
| O25 | Relay comercial com a contingència després d’una consulta al professor | **Fora de la solució prevista.** Si falla 25, laboratori o host propi en xarxa autoritzada; cap ESP com a motor principal |
| O26 | Tarifes, límits i releases de la fotografia del 9/11 | **Només antecedent.** No usar-los com a preus/versions actuals ni com a prestacions pròpies |

Altres correccions: E20 de la recerca era una interpretació més exigent que el literal «desenvolupament i funcionalitats implementades». Els anys són assumits. En aquesta revisió es corregeix l’enllaç del PDF a la còpia disponible i es retira un enllaç a `dubtes.txt` absent, sense inventar-ne contingut. Les declaracions històriques sobre fonts no acrediten serveis desplegats. La recerca 01–08 i els inputs porten un avís d’antecedent; 09–10 són evidència documental actual.

## Arbre de decisions sotmès a crítica

```text
Servei addicional operat per l’ISP [vinculant]
├─ públic: abonats d’Internet de l’ISP amb necessitat transaccional [Q2 aprovada]
│  ├─ sense restricció de mida o activitat [Q2 aprovada]
│  └─ contractació, configuració i gestió simples [Q2; alta/autogestió resoltes a Q13]
├─ integració ISP, proximitat i gestió simple; preu competitiu important [Q14 aprovada; tarifes pendents]
├─ ISP autoritza/activa; provisió automàtica i autogestió posterior [Q13 aprovada]
├─ escenaris econòmics 10/50 clients × 10.000 enviaments/mes [Q15; no capacitat demostrada]
│  └─ desenvolupament: inversió inicial ISP, recuperació progressiva i equilibri explícits [Q17]
├─ suport humà laboral; configuració, incidències i assessorament; integracions específiques excloses [Q16]
│  └─ objectiu de funcionament continu; monitoratge/alertes/recuperació, sense SLA inicial ni guàrdia humana 24/7 [Q16]
├─ API pròpia + web sobre la mateixa API [vinculant]
│  ├─ text pla i HTML aportats per l’aplicació, sense editor visual [Q3 aprovada]
│  ├─ adjunts per API i SMTP [Q4; límits resolts Q5–Q10]
│  ├─ mida total inicial 20 MiB, configurable per ISP [Q5 aprovada]
│  ├─ màxim inicial 10 adjunts, configurable per ISP [Q6 aprovada]
│  ├─ llista de formats permesos configurable per ISP [Q7 aprovada]
│  ├─ validació de contingut i controls d’abús; ClamAV ajornat [Q8 aprovada; risc residual acceptat]
│  ├─ rebutjar adjunts que necessiten contrasenya; restriccions d’edició validables admeses [Q9 aprovada]
│  ├─ rebutjar macros/scripts/contingut actiu potencialment perillós detectat [Q10 aprovada]
│  ├─ un destinatari [proposta; decisió pendent]
│  └─ identitats i permisos de client/aplicació/ISP [proposta]
├─ SMTP + lliurament propi [vinculant]
│  ├─ Postfix + Dovecot SASL + Rspamd [stack Q12 aprovat condicionadament]
│  ├─ control de From + quota comuna via Rspamd/HTTP [proposta; spike pendent]
│  └─ xarxa 25/PTR i DNS [gate de desplegament]
├─ infraestructura [Q11 aprovada]
│  ├─ una VM Linux, serveis separats lògicament; repartiment futur possible
│  ├─ portabilitat Azure/ISP; Docker Compose preferit
│  └─ laboratori Azure Students; destí ISP hipotètic amb IP/PTR/SMTP per verificar
├─ dades i explotació [requisit]
│  ├─ control d’ocupació de cua i límits d’emmagatzematge [Q5 aprovada; llindars pendents]
│  ├─ PostgreSQL + spool Postfix [eines Q12 condicionades; model detallat proposat]
│  └─ logs/DSN, alertes, backup/restore [proposta; proves pendents]
└─ calendari acadèmic [fet dia/mes]
   ├─ M0 documental 23/11 [feedback posterior del professor]
   ├─ T0 privat posterior [proposta; sense data compromesa]
   └─ M1 complet objectiu 14/12 [proposta, no cita literal]
```

**Escenaris de crítica i resposta proposada:** A prova `From` de B → rebuig al mateix filtre per SMTP/API. A crea una altra clau → mateix bucket. API cau → SMTP ajorna, mai permet tot. PostgreSQL confirma reserva però es perd el `250` → consum conservador i estat incert. El DNS DKIM desapareix → aturar activació/nous enviaments segons comprovació i registrar incidència. El MX accepta i després rebota → conservar les dues evidències. El port 25 falla → no substituir-lo per una afirmació de lliurament basada en Mailpit.

La revisió estratègica de la primera fase està tancada per Q18. S’han registrat els acords; les concrecions tècniques no ratificades continuen proposades i les capacitats no s’han mesurat. No s’implementa ara ni es plantegen noves preguntes secundàries.

### Acords de la revisió interactiva

**Confirmat el 22/11/2026 per indicació explícita de l’usuari:** per al 23/11 el professor prioritza recerca, plantejament i bases sòlides; no exigeix implementació ni desplegament funcional. L’anterior proposta de demo privada per a aquesta data queda substituïda pel M0 documental. La presentació explicarà producte, potencial, eines, funcionament i limitacions tècniques, econòmiques i operatives.

**Q2 aprovada el 22/11/2026:** servei destinat als abonats d’Internet de l’ISP que necessiten correu transaccional amb els seus dominis, sense restringir mida o activitat. Es mantenen API i SMTP per a integracions de desenvolupadors en els sistemes dels clients. El valor prioritari és un servei tècnicament complet, fàcil de contractar, configurar i gestionar, aprofitant infraestructura i relació comercial existents. Ni preu inferior ni demanda comercial es consideren demostrats per aquest acord.

**Q3 aprovada:** suport de text pla i HTML en l’MVP, aportats per l’aplicació emissora i disponibles per API i SMTP, sense editor visual al portal. Substitueix la proposta anterior de només text pla; els adjunts es resolen a Q4 i els múltiples destinataris continuen com a concreció posterior. Camps d’API, combinacions MIME i eventual previsualització continuen pendents de concreció.

**Q4 aprovada:** adjunts per API i SMTP des de l’MVP, amb límits raonables segons seguretat, emmagatzematge, rendiment i complexitat. Casos representatius: factures PDF, comprovants i altres fitxers transaccionals. Es retira el màxim provisional d’1 MiB i l’ajornament dels adjunts. Q4 no va fixar nombre ni llista de formats; la mida total es resol després a Q5.

**Q5 aprovada:** 20 MiB inicials per missatge complet, incloent capçaleres, cos i adjunts codificats, igual en API i SMTP; configurable per l’administrador ISP per adaptar-lo a clients, plans i recursos. També queda aprovat el requisit de controlar l’espai de les cues i establir límits d’emmagatzematge per evitar saturació. No queden aprovats automàticament llindars de cua ni un model comercial de plans.

**Q6 aprovada:** màxim inicial de 10 adjunts per missatge, tant per API com per SMTP, respectant el límit total inicial de 20 MiB. Nombre configurable per l’administrador ISP segons necessitats dels clients i recursos, buscant equilibri entre flexibilitat, seguretat i consum. Formats i altres controls de contingut no queden aprovats implícitament.

**Q7 aprovada:** llista explícita de formats permesos, configurable per l’administrador ISP i comuna a API i SMTP. Catàleg inicial indicat: PDF, JPG, PNG, TXT, CSV, DOCX i XLSX. La validació no dependrà únicament de l’extensió. Criteri de disseny confirmat: compatibilitat útil, seguretat i facilitat de manteniment, evitant sistemes excessivament complexos per a l’MVP. Escaneig antivirus, documents amb contrasenya i contingut actiu es resolen després a Q8–Q10.

**Q8 aprovada:** ajornar ClamAV, mantenint-lo com a possible ampliació amb Rspamd si hi ha temps i recursos. L’MVP prioritza validació de formats, estructura, mida i nombre, juntament amb autenticació, quotes i prevenció d’abusos. S’accepta explícitament el risc residual: aquestes validacions no substitueixen un antivirus ni garanteixen absència de malware. Motiu de l’ajornament: evitar sobrecàrrega d’infraestructura i complexitat de desenvolupament; no s’eliminen les validacions ni els controls d’accés/ús.

**Q9 aprovada:** rebutjar adjunts que requereixen contrasenya per accedir al contingut en l’MVP, sense gestionar contrasenyes de documents. Restriccions d’edició admeses si el contingut és accessible i validable sense credencials; no equiparar tota presència de xifrat amb necessitat de contrasenya. Motiu: simplicitat i mantenir les validacions definides. El suport dels documents que necessiten contrasenya queda com a possible ampliació futura. Criteri comú API/SMTP; contingut actiu/macros es decideix separadament.

**Q10 aprovada:** rebutjar adjunts amb macros, scripts o contingut actiu potencialment perillós detectats, per API i SMTP. Comprovacions estructurals amb biblioteques existents, evitant sistemes d’anàlisi complexos i sense garantia de detectar totes les amenaces. Risc residual de Q8 vigent.

**Reorientació explícita després de Q10:** abans de continuar amb detalls d’adjunts, tancar una proposta global defensable per al 23/11. Ordre de prioritat: arquitectura/funcionament; infraestructura ISP/Azure; eines i repartiment instal·lar/configurar/programar; integració SMTP/API/web; limitacions, costos i competitivitat respecte de Brevo. La comparació comercial requereix dades contrastades i cost d’operació; no es dona per demostrada una tarifa inferior.

**Q11 aprovada:** una única VM Linux administrada per l’ISP, serveis separats lògicament, portabilitat amb Docker Compose com a opció preferida i distribució futura possible. Azure for Students es manté per desenvolupar/validar en un entorn controlat. El destí definitiu proposat és un servidor de l’ISP hipotètic amb IP pública, DNS invers i sortida SMTP permesa, condicions encara per verificar. No es dona per existent infraestructura real ni es tria una topologia híbrida obligatòria. Motiu: menys cost, complexitat de desplegament i manteniment.

**Q12 aprovada condicionadament:** stack inicial Postfix, Dovecot auth, Rspamd, FastAPI, PostgreSQL, web pròpia HTML/CSS/JavaScript, Caddy, Docker Compose i Mailpit només de laboratori. Condició: viabilitat tècnica i integració assumible, sobretot Postfix/Dovecot/Rspamd/FastAPI. Reconsiderar qualsevol component que introdueixi complexitat desproporcionada; prioritzar modularitat, cost, seguretat i manteniment. No preservar eines sense necessitat ni donar per provats els fluxos detallats.

**Q13 aprovada:** ISP identifica abonats, autoritza l’alta, activa, assigna quotes i supervisa. Provisió/configuració automàtiques sense editar Postfix ni altres components per client. Després, autogestió de dominis/DNS, credencials API/SMTP, consum i historial des del portal. Alta completament autònoma com a ampliació futura. L’escalabilitat administrativa és un objectiu que s’ha de demostrar amb altes repetibles i cost de suport mesurat.

**Q14 aprovada:** proposta de valor centrada en integració amb l’ISP, proximitat i gestió senzilla, amb configuració assistida, administració centralitzada i suport unificat. El preu continua sent competitiu i important, sobretot quan se superen els plans gratuïts; cal quantificar costos reals d’infraestructura, manteniment i suport i estudiar quotes/tarifes sostenibles. No s’aprova una superioritat de preu sobre Brevo sense demostrar-la ni s’aproven imports o prestacions de suport per implicació.

**Q15 aprovada:** escenari inicial A de 10 clients actius × 10.000 enviaments mensuals = 100.000/mes i anàlisi complementària B de 50 clients × 10.000 = 500.000/mes. Comptar infraestructura, emmagatzematge, manteniment, suport i incidències; els crèdits gratuïts d’Azure no són estalvi permanent. Són hipòtesis de càlcul, no demanda prevista, capacitats demostrades, quotes ni tarifes definitives. Prioritat explícita: estimació econòmica realista i comparació equivalent amb Brevo.

**Anàlisi documental després de Q15:** model econòmic (referència històrica externa: `../research/10-model-economic-i-comparacio-brevo.md`), amb fonts i dades de càlcul. Cost recurrent base de 165,19 €/mes en A i 438,69 € en B; amb imputació inicial hipotètica, 390,19 € i 663,69 €. Hores, recursos i amortització són hipòtesis de l’anàlisi, no decisions aprovades per Q15. Brevo Starter 10.000: referència mensual de 14 € abans d’impostos, sense extres. No queda demostrat un preu inferior al pilot; a escala depèn de suport, recuperació inicial i recursos.

**Q16 aprovada:** suport tècnic en horari laboral amb configuració assistida, resolució d’incidències i assessorament sobre el funcionament del servei. Integració específica en aplicacions dels clients fora del suport estàndard. Objectiu de funcionament continu de la infraestructura, amb monitoratge automatitzat, alertes crítiques i mecanismes de recuperació; no implica atenció humana 24/7 ni intervenció immediata fora d’horari. Cap SLA contractual fins a justificar-lo tècnicament i econòmicament. Horari concret i temps de resposta sense fixar.

**Q17 aprovada:** desenvolupament com a inversió inicial de l’ISP, recuperada progressivament amb ingressos del servei, per facilitar adopció sense mensualitats elevades o quotes d’alta dissuasives. El model mostrarà inversió inicial, recurrents, marges possibles i punt d’equilibri en escenaris de 10/50 clients, sense creixement garantit. Imports, preus, termini i pressupost real no queden aprovats per implicació.

**Q18 aprovada — fase estratègica tancada:** l’usuari ratifica la proposta consolidada com a base definitiva de la primera presentació del 23/11. El projecte té potencial; viabilitat tècnica i econòmica encara per validar. No afirmar rendibilitat ni preu inferior a Brevo sense evidències. Escenaris 10/50 clients, costos, marges i terminis de retorn són hipòtesis. No hi ha decisions estratègiques imprescindibles pendents per al M0 ni s’obre una nova ronda de preguntes. Aquesta aprovació no converteix els mecanismes interns proposats en integracions provades.

**Front estratègic del M0: tancat.** Proposta definitiva (referència històrica externa: `07-proposta-consolidada-23-11.md`), set diapositives (referència històrica externa: `06-guio-primera-presentacio.md`) i [revisió crítica/requisits/validacions](08-revisio-final-requisits-i-validacions.md). Queden comprovacions de desenvolupament: integració, infraestructura, seguretat, recuperació, demanda i costos; no s’inventen respostes per donar-les per resoltes.

**Ajornat a fase tècnica posterior:** biblioteques i indicadors de contingut actiu, eventual màxim per fitxer, recompte MIME inline/encapsulat, detall de destinataris, llindars numèrics de cua i altres concrecions d’implementació. Els requisits aprovats de seguretat i capacitat es mantenen; ajornar-ne el detall no els elimina. D01–D23 tenen l’estat que indica el registre; Q12 selecciona el stack sota condició, sense convertir D02/D03/D05 ni els detalls d’integració en acords implícits.

## Alternatives mínimes viables

Judici d’enginyeria, sense puntuacions de rendiment inventades. S’apliquen quatre filtres: SMTP, motor propi, API/web pròpies i operació assumible.

| Opció | Què reaprofita | Què falta / cost | Decisió proposada |
|---|---|---|---|
| **Postfix + Rspamd + FastAPI + PostgreSQL + Compose + Dovecot** | Transport/cua, signatura i SASL documentats | Política comuna, producte HTTP/web, ingesta i explotació | **Aprovada condicionadament Q12**, amb Caddy/web pròpia i Mailpit de laboratori; revisar si la integració és desproporcionada |
| Postfix + Dovecot + OpenDKIM + Milter propi + mateixa API/BD | Redueix Rspamd a un signant especialitzat | Més responsabilitat pròpia sobre protocol Milter, MIME i autorització | **Alternativa mínima real** si la regla Rspamd no es pot fer obligatòria amb proves |
| Mateix stack amb Postfix/Dovecot al host i Compose per API/BD | Integració de sockets/auth/logs més directa | Dos procediments de desplegament i actualització | Alternativa de desplegament si contenir l’MTA allarga el primer laboratori |
| Haraka + plugins + API/web/BD pròpies | Hooks SMTP en JavaScript ([repositori oficial](https://github.com/haraka/Haraka)) | Validar conjunt de plugins, persistència, reintents i cicle d’operació | Viable si es domina Node; no hi ha avantatge demostrat que justifiqui canviar ara |
| ZoneMTA + API/web de producte | Motor orientat a sortida ([repositori oficial](https://github.com/zone-eu/zone-mta)) | Auth/autorització de producte i més serveis de dades a integrar | Viable, però amplia les peces respecte de la proposta coneguda |
| Suite de bústies completa | SMTP, gestió i protocols addicionals | API transaccional/web pròpies encara necessàries; operació fora d’abast | No seleccionada per al MVP; referències històriques a recerca/02 |
| Mailpit | Captura i errors controlats ([documentació](https://mailpit.axllent.org/docs/)) | No acredita distribució pública ni reputació | Eina de proves, mai alternativa al motor de producció |

Postal no participa com a opció seleccionable. Un ESP comercial queda exclòs com a motor principal. Flask/Django en lloc de FastAPI també serien possibles: FastAPI es proposa perquè el contracte JSON/OpenAPI és central; canviar de framework no resol cap bloqueig identificat. PostgreSQL s’escull per concentrar dades i quota transaccional; SQLite local pot servir per un esbós, però no aporta avantatge per validar concurrència i diversos processos en aquest disseny.

## Registre de decisions aprovades i proposades

| Decisió | Estat / motiu | Cost acceptat i criteri de revisió |
|---|---|---|
| D01. Producte propi sobre MTA reutilitzat | Vinculant en API/web/autonomia; Postfix seleccionat condicionadament a Q12 | Més programació pròpia; revisar transport o altres peces davant inviabilitat o complexitat desproporcionada |
| D02. Una política comuna al final de DATA | Proposada per no eludir quota ni Header From | Dependència de política/BD als dos canals; si falla el spike, Milter propi |
| D03. Reserva diària conservadora | Proposada per limitar abús sense transacció distribuïda | Pot infrautilitzar quota davant errors; mai vendre-la com a facturació per lliurament |
| D04. Una VM Linux amb serveis separats lògicament i portabilitat | **Aprovada Q11**; Docker Compose com a opció preferida per reduir cost i manteniment | Punt únic de fallada; distribució futura possible. Portabilitat de desplegament no resol xarxa, DNS ni migració de dades |
| D05. Retorn ISP i DKIM alineat amb client | Proposada per reduir DNS per client | DMARC depèn de DKIM alineat; retorn personalitzat quan resolgui una necessitat |
| D06. Text pla i HTML, sense editor visual | **Aprovada Q3.** Contingut aportat per l’aplicació emissora, en SMTP i API | Més validació del contingut; especificar combinacions MIME i contracte API, sense donar per aprovada una previsualització web |
| D07. Un destinatari | **Proposada; pendent de decisió.** L’antiga exclusió d’adjunts queda substituïda per D08 | Acota recompte, però limita casos d’ús; revisar destinataris abans de fixar-la |
| D08. Adjunts per API i SMTP des de l’MVP | **Aprovada Q4**; eventual màxim per fitxer pendent; mida total a D09, recompte a D11 i formats a D12 | Ampliar validació MIME i reestimar recursos, proves i esforç segons els límits acordats |
| D09. Mida inicial de missatge 20 MiB configurable per ISP | **Aprovada Q5**; inclou capçaleres, cos i adjunts codificats, mateix criteri API/SMTP | Coherència de límits i proves de frontera; només ISP pot adaptar-lo a clients/plans/recursos |
| D10. Control d’ocupació de cua i límits d’emmagatzematge | **Requisit aprovat Q5**; llindars i mecanisme pendents | Evitar saturació per pendents; dimensionar espai, alertes i admissió sense perdre el correu ja acceptat |
| D11. Màxim inicial de 10 adjunts configurable per ISP | **Aprovada Q6**; mateix criteri API/SMTP, juntament amb mida total efectiva | Proves de recompte i autorització dels canvis; precisar parts inline/encapsulades i complexitat MIME |
| D12. Llista explícita de formats permesos configurable per ISP | **Aprovada Q7**; inicialment PDF, JPG, PNG, TXT, CSV, DOCX i XLSX; comuna API/SMTP i validació més enllà de l’extensió | Biblioteques mantingudes i proves de tipus fals; manteniment assumible. Antivirus a D13, contrasenyes a D14 i contingut actiu a D15 |
| D13. ClamAV ajornat fora de l’MVP | **Aprovada Q8**, per recursos i complexitat; ampliació possible amb Rspamd | Risc residual de malware admès acceptat. Mantenir validacions, autenticació, quotes i controls d’abús; revisar integració només amb temps i recursos suficients |
| D14. Rebutjar documents que necessiten contrasenya per accedir al contingut | **Aprovada Q9**, mateixa política API/SMTP; restriccions d’edició validables admeses | Sense gestionar contrasenyes ni reescriure documents; limita usos confidencials protegits, previstos com a ampliació futura |
| D15. Rebutjar contingut actiu potencialment perillós detectat | **Aprovada Q10**, macros/scripts i altres indicadors detectats per API/SMTP | Biblioteques existents i comprovacions estructurals; detall posterior, sense anàlisi complexa ni garantia exhaustiva |
| D16. Azure Students per a laboratori i servidor ISP com a destí públic hipotètic | **Aprovada Q11** com a plantejament; mateix sistema portable, una VM per entorn | Sortida pública condicionada a IP/PTR/DNS/SMTP verificats. No acredita cap recurs provisionat ni correu públic des d’Azure Students |
| D17. Stack inicial modular sota condició de viabilitat i complexitat | **Q12 aprovada condicionadament:** Postfix/Dovecot auth/Rspamd, FastAPI/PostgreSQL, web HTML/CSS/JS/Caddy, Compose i Mailpit de laboratori | Provar integració; replantejar qualsevol peça que compliqui desproporcionadament el servei. Cap eina addicional sense necessitat demostrada |
| D18. Alta autoritzada ISP, provisió automàtica i autogestió | **Aprovada Q13**; ISP identifica, activa, assigna quotes i supervisa; client gestiona dominis/DNS, credencials, consum i historial | Sense edició manual de components per client. Alta autònoma ajornada; demostrar repetibilitat i comptar suport/DNS en el cost |
| D19. Valor integrat amb l’ISP i preu competitiu fonamentat | **Aprovada Q14**; proximitat, configuració assistida, administració centralitzada i suport unificat; preu important per sobre de plans gratuïts | Costos reals abans de tarifes/quotes; no prometre ser més barats que Brevo sense comparar volum, condicions i suport equivalents |
| D20. Dos escenaris econòmics de 100.000 i 500.000 enviaments mensuals | **Aprovada Q15**; 10 i 50 clients actius, cadascun amb 10.000 enviaments/mes | Comptar infraestructura/dades, manteniment, suport i incidències sense crèdits gratuïts permanents; són hipòtesis, no capacitat o tarifes. Revisar preus externs, hores i consum abans de comercialitzar |
| D21. Suport laboral i infraestructura amb objectiu de funcionament continu | **Aprovada Q16**; configuració assistida, incidències i assessorament del servei; integració específica d’aplicacions exclosa | Monitoratge automatitzat, alertes crítiques i recuperació; sense guàrdia humana 24/7, resposta immediata fora d’horari ni SLA contractual inicial. Mesurar operació i suport abans de prometre compromisos |
| D22. Desenvolupament com a inversió inicial ISP amb recuperació progressiva | **Aprovada Q17**; facilitar adopció sense recuperar-ho tot immediatament amb mensualitats o alta | Mostrar inversió, recurrents, marges i equilibri per 10/50 clients; creixement i retorn no garantits. Imports, tarifes i horitzó de recuperació continuen sent hipòtesis |
| D23. Base definitiva del 23/11 i tancament del grilling estratègic | **Aprovada Q18**; producte amb potencial i viabilitat pendent de validar | No afirmar rendibilitat, preu inferior o escala demostrats; hipòtesis etiquetades, sense implementació ara ni més preguntes secundàries |

## Research addicional: només allò que desbloqueja decisions

**Prioritat actualitzada després de Q10:** recerca futura dirigida a validacions de desenvolupament, especialment política SMTP d’Azure, alternatives d’infraestructura pròpia i comparació amb Brevo sobre un volum i suport comparables. Les dades comercials s’han de verificar quan es faci la comparació; no cal repetir una comparativa general de tots els productes. Les interfícies tècniques justifiquen la selecció condicionada; s’ha de reconsiderar davant d’evidència adversa segons Q12. Entorn real i integracions continuen sense validar; els prototips queden per a després del plantejament.

| Bloqueig concret | Treball màxim inicial proposat | Evidència i decisió que desbloqueja |
|---|---|---|
| Host apte per lliurament públic | 45–60 min de preflight quan hi hagi VM i permisos | Tipus de subscripció, TCP/25 real, IP/PTR i DNS; triar públic o laboratori |
| Regla Rspamd obligatòria i identitat SASL | Spike de fins a 3 h, prioritat abans de fer UI extensa; límit exploratori proposat | Usuari conegut en dos canals, spoof refusat, timeout/BD caiguda sempre 4xx, reserva concurrent única; revisar manteniment i complexitat segons Q12. Una alternativa Milter necessita la seva pròpia avaluació |
| Mutacions, DKIM i correlació | Dins del mateix spike, o tallar-lo amb gap explícit | `MAIL FROM` reescrit, traça única i DKIM exacte verificat després del filtre; tancar flux de retorns |
| Versions i recursos | Preflight de versions/avisos i mesura en el primer laboratori | Fixar manifests i dimensionament. No buscar indefinidament una pila «perfecta» |

Si s’esgota el límit del spike, documentar la causa i acotar la demo privada. No publicar un control que falla o afegir microserveis a cegues. L’estimació de la ruta Milter alternativa s’ha de revisar llavors; no es promet que entri el mateix dia.

Fonts tècniques primàries consultades el **22/11/2026** per aquest contrast: [Postfix SASL](https://www.postfix.org/SASL_README.html), [Milter](https://www.postfix.org/MILTER_README.html), [policy delegation](https://www.postfix.org/SMTPD_POLICY_README.html), [Dovecot/Postfix](https://doc.dovecot.org/main/howto/sasl/postfix.html), [Rspamd task](https://docs.rspamd.com/lua/rspamd_task/), [HTTP Lua](https://docs.rspamd.com/lua/rspamd_http/), [protocol](https://docs.rspamd.com/developers/protocol/) i [DKIM signing](https://docs.rspamd.com/modules/dkim_signing/). Els altres candidats s’utilitzen com a alternatives documentades a la recerca del 9/11, sense revalidar-ne tota la versió actual.

## Seguiment tècnic del 13/12/2026

Els acords Q2–Q18 i el registre D01–D23 són la base de referència. L’estat executable es recull al full de ruta (referència històrica externa: `../FULL_DE_RUTA.md`).

| Referència | Divergència o resultat | Decisió tècnica pendent |
|---|---|---|
| Q11 · Entorn i portabilitat | Laboratori en servidor físic Ubuntu amb serveis instal·lats a l’amfitrió mitjançant un script parcial. La base aprovada preveu una VM Linux i prefereix Docker Compose | Escollir el model de desplegament reproduïble i els perfils d’entorn. La infraestructura del destí ISP i la ruta pública continuen per acreditar |
| Q12 · Stack | Haraka 3.4.4 és l’alternativa prototipada amb Mailpit, receptor de laboratori previst a Q12. El stack inicial continua aprovat sota condició de viabilitat | Aprovar si Haraka substitueix Postfix i com es cobreixen les funcions d’autenticació i política previstes per a Dovecot i Rspamd. Confirmar API, persistència i desplegament definitius. SQLite és una proposta de l’antic full de ruta i PostgreSQL és la selecció condicionada de Q12 |
| Q5 · Mida i cues | Límit MIME actual comunicat de 25 MiB davant els 20 MiB (20.971.520 bytes) aprovats per al missatge complet | Alinear el valor inicial a 20 MiB per SMTP i API. Concretar llindars d’emmagatzematge de cua i contenció, i verificar-los amb P08/P15 |
| Q12–Q13 · Admissió i aïllament | Relay local autoritzat per IP sense TLS ni AUTH. Sortida externa sense restricció efectiva acreditada. API, identitat, controls comuns i cicle de vida del client pendents | Definir TLS, AUTH, la política comuna d’admissió i la revocació. Fixar el confinament del laboratori i les condicions per estudiar una ruta pública operada per l’ISP |
| Q11–Q12/Q16 · Operació | Haraka com a root, arrencada automàtica de Mailpit sense acreditar, desplegament parcial i restauració sense assajar | Definir compte de servei, automatització, persistència, monitoratge, còpies i restauració aïllada |

## Seguiment documental del 26/12/2026

Els acords aprovats no es modifiquen en aquesta sessió. L’increment desplegat i la prova real web→Gmail (rebut a Spam) consten a [09](09-evolucio-cloud-api.md) i [PROVES](../PROVES.md). La [matriu acadèmica actual](../TANCAMENT_ACADEMIC.md) separa requisits literals, compromisos Q3–Q13 i millores opcionals. No es dona per ratificat Q12 ni per cancel·lats HTML/adjunts. No hi ha canvi DNS/serveis o desplegament nou.
