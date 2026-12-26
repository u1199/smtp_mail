# Recepció a Gmail i diagnòstic de Spam · 26/12/2026

## Resultat i límits

L’usuari ha completat i verificat visualment la prova del panell HTTPS → API → Haraka → Gmail: clau incorrecta mostra «API key invàlida»; clau vàlida mostra acceptació SMTP; Gmail rep el missatge de `avisos@laremesa.es`, assumpte «Prova d'enviament», a **Spam**. Gmail indica semblança amb missatges identificats anteriorment com a spam.

Són tres fets diferents: acceptació local després de DATA, recepció a Gmail i classificació antispam. Els codis 401/200 són els esperats segons el contracte i les proves locals; les captures descrites no constitueixen una captura HTTP de xarxa. Les captures han estat verificades per l’usuari i no s’han incorporat al repositori. No tenim l’original `.eml`, `Authentication-Results`, `Received` ni `DKIM-Signature` d’aquest missatge. **No podem afirmar SPF/DKIM/DMARC PASS, IP emissora efectiva, TLS del salt a Gmail o causa exacta de Spam.** El Mail-tester 10/10 històric correspon a una altra prova.

## Inspecció nova, només lectura

Consultes del 26/12/2026, aproximadament 19:51–19:54 UTC. DNS des de Windows i `dig` al cloud; fitxers efectius a `/opt/proj2-lab/haraka`, sense modificar-los. No s’han consultat secrets de l’API ni publicat claus privades, contrasenyes o missatges.

| Element | Resultat observat | Què acredita |
|---|---|---|
| A web i SMTP | `laremesa.es` i `correu.laremesa.es`: `169.58.90.242` | Resolució IPv4 actual |
| AAAA | SMTP: `2a02:c207:2387:4392::1`; web sense resposta AAAA | IPv6 publicada només per SMTP |
| MX | `10 correu.laremesa.es.` | Ruta DNS de recepció; no prova un receptor/DSN operatiu |
| PTR IPv4 i IPv6 | Tots dos → `correu.laremesa.es.`; resolució directa retorna les IP anteriors | DNS invers/directe coherent en 1.1.1.1 i 8.8.8.8 |
| SPF de `laremesa.es` | `v=spf1 ip4:169.58.90.242 ip6:2a02:c207:2387:4392::1 -all` | Autoritza aquestes IP si s’avalua aquest domini; no acredita l’avaluació del missatge |
| DKIM | `dec2026._domainkey.laremesa.es`, un TXT lògic, RSA 2048 bits | Les dues cadenes TXT concatenades formen una clau vàlida |
| Coincidència DKIM | Clau DNS igual a la pública derivada de la privada efectiva | Comparació local sense mostrar/exportar la privada; no verifica una signatura de missatge |
| DMARC | `v=DMARC1; p=none` | Política d’observació publicada, sense `rua`; no exigeix quarantena/rebuig ni garanteix safata principal |
| Haraka | `me=correu.laremesa.es`; plugins `tls`, `require_tls`, `auth_clients`, `relay`, `rcpt_to.in_host_list`, `dkim`; `[sign] enabled=true` | Signatura configurada, selector `dec2026` i directori de domini presents; no prova execució reeixida per aquest correu |
| Transport sortint | Sense `config/outbound.ini` local; el codi instal·lat usa TLS oportunista per defecte | Diferent del STARTTLS obligatori API→Haraka; no acredita TLS efectiu a Gmail |

SPF, DMARC i clau DKIM coincidents en 1.1.1.1, 8.8.8.8 i el DNS autoritatiu `byte.dns-parking.com`; clau DKIM comprovada també a `pixel.dns-parking.com`. Empremta SHA-256 de la clau pública DER: `104efa3807e731dcdcbf3b84e573b0e5908c0762e470b4bc0489ed0d98ca3cd4`.

L’API fixa envelope i From al remitent autoritzat. Haraka té configuració compatible amb DKIM del domini, però la comprovació estàtica no substitueix les capçaleres. El plugin SPF receptor comentat no implica que falti SPF en sortida: SPF es publica al DNS i l’avalua el receptor.

## Accions justificades

1. Obtenir **el missatge existent**, Gmail → menú del missatge → «Mostra l’original» → descarregar original. Conservar-lo privat; compartir només les capçaleres necessàries amb adreça del destinatari redactada. No cal enviar-ne un altre. Llegir l’`Authentication-Results` afegit per Gmail i contrastar `smtp.mailfrom`, `header.from`, `header.d`, selector, IP de `Received`, TLS i alineament DMARC. Evitar confondre capçaleres d’altres salts amb el dictamen de Gmail.
2. Si hi ha FAIL, corregir només la causa demostrada: IP/envelope no autoritzats, signatura absent/alterada o domini no alineat. Preparar el canvi i obtenir aprovació abans de tocar DNS o serveis. Ara no hi ha evidència per substituir SPF, regenerar DKIM, desactivar IPv6 o canviar PTR.
3. Si l’autenticació passa, investigar reputació de la IP/domini i contingut concret. La semblança que mostra Gmail és un indici de classificació, no una prova de mala reputació ni d’error DNS. No s’han fet consultes de llistes de bloqueig ni mesures de reputació; no afirmar que està llistat o net. Prioritzar missatges transaccionals esperats, identitat clara i volum reduït; no fer enviaments per «escalfar» la IP durant aquest tancament.
4. `rua` DMARC pot facilitar diagnòstic futur si hi ha una bústia de recepció i política de dades. Endurir `p=none` exigeix inventariar i validar tots els emissors; no és una correcció antispam automàtica. Cap canvi públic aplicat.

Google demana DNS directe/invers coherent i autenticació, i recomana claus DKIM de 2048 bits; l’autenticació redueix el risc de Spam però no garanteix safata principal. Referència consultada en aquesta sessió: [directrius oficials de Gmail](https://support.google.com/a/answer/81126?hl=en).

**Tancament d’aquesta investigació:** DNS i claus coherents en les consultes; problema de classificació confirmat; causa pendent de l’original. Sense correu nou, reinicis, desplegament o mutacions cloud.
