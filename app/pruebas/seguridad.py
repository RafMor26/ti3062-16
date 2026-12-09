# Arcana Manager · pruebas automáticas de seguridad y de lógica de la app (95 casos).
# SOLO contra una copia local (Apache con app/deploy/arcana.conf + MariaDB con 01, 02 y 03), NUNCA contra
# web-16: crea cuentas, temporadas y partidas, simula ataques y borra el contador de intentos fallidos.
# Uso:  bash app/pruebas/reiniciar_bd.sh && python3 app/pruebas/seguridad.py
# Requiere: python3 con requests, openssl, curl, y acceso como root a la MariaDB local.
import requests, re, html, time, threading, datetime as dt, urllib3, statistics, subprocess
from zoneinfo import ZoneInfo
urllib3.disable_warnings()
B='https://127.0.0.1/'
R=[]  # (categoria, prueba, ok, detalle)
def chk(cat, nombre, ok, det=''): R.append((cat,nombre,bool(ok),det)); print(('OK  ' if ok else 'FALLA'), cat, '|', nombre, '|', det)
def desbloquear():
    # Borra los intentos fallidos de inicio de sesión y "envejece" el registro 2 minutos, para que los límites
    # por IP (que también se prueban) no frenen el resto de los casos; las filas del registro se conservan
    subprocess.run(['mariadb','ti3062_16','-e',"DELETE FROM registro_cambios WHERE accion='entrar' AND resultado='denegado'; UPDATE registro_cambios SET fecha = fecha - INTERVAL 2 MINUTE"])
desbloquear()
def nueva(): s=requests.Session(); s.verify=False; s.trust_env=False; return s
def tok(s,p='entrar'): 
    m=re.search(r'name="csrf" value="([^"]+)"', s.get(B+'?p='+p).text); return m.group(1) if m else None
def login(u,c,s=None):
    s=s or nueva(); t=tok(s); r=s.post(B+'?p=entrar',data={'csrf':t,'usuario':u,'clave':c}); return s,r
def aviso(r):
    m=re.search(r'class="mensaje[^"]*"[^>]*>([^<]+)',r.text); return html.unescape(m.group(1)) if m else ''

# ---------- A. HTTP / servidor
r=nueva().get('http://127.0.0.1/?p=entrar',allow_redirects=False); chk('Servidor','HTTP redirige a HTTPS', r.status_code==301 and r.headers['Location'].startswith('https://'), r.headers.get('Location'))
h=nueva().get(B+'?p=entrar').headers
for k in ['Strict-Transport-Security','X-Content-Type-Options','X-Frame-Options','Content-Security-Policy','Referrer-Policy','Permissions-Policy']:
    chk('Cabeceras', k, k in h, h.get(k,'(no está)')[:60])
chk('Cabeceras','No revela versión (Server / X-Powered-By)', h.get('Server')=='Apache' and 'X-Powered-By' not in h, f"Server={h.get('Server')} XPB={h.get('X-Powered-By')}")
for v,flag in [('TLS 1.0','-tls1'),('TLS 1.1','-tls1_1')]:
    out=subprocess.run(['openssl','s_client','-connect','127.0.0.1:443',flag],input=b'',capture_output=True,timeout=10)
    chk('TLS', v+' rechazado', b'Cipher is (NONE)' in out.stdout or out.returncode!=0 or b'no protocols' in out.stderr+out.stdout)
for path in ['../src/nucleo.php','src/nucleo.php','%2e%2e/src/nucleo.php','.git/config','img/','modelos/','vendor/','fuentes/','index.php.bak','.env','server-status','etc/ti3062/db.ini']:
    r=nueva().get(B+path,allow_redirects=False)
    filtra = r.status_code==200 and ('<?php' in r.text or 'Index of' in r.text or 'Apache Status' in r.text or 'clave' in r.text[:500] or '[core]' in r.text)
    chk('Archivos', '/'+path+' no expone nada', not filtra, r.status_code)
for m in ['TRACE','PUT','DELETE']:
    r=nueva().request(m,B+'?p=entrar'); chk('Métodos', m+' no ejecuta acciones', r.status_code in (403,405,501) or (r.status_code==200 and 'Apagar' not in r.text), r.status_code)

# ---------- B. Autenticación y sesión
r=nueva().get(B+'?p=inicio',allow_redirects=False); chk('Sesión','Sin sesión no se ve la liga', r.status_code==302 and 'entrar' in r.headers.get('Location',''))
for p in ['equipos','partidas','partida&id=1','fichajes','admin','registro']:
    r=nueva().get(B+'?p='+p,allow_redirects=False); chk('Sesión','Sin sesión: '+p, r.status_code in (302,403) and 'Lobos' not in r.text)
s=nueva(); s.cookies.set('arcana','fijadaporatacante123456',domain='127.0.0.1'); s,r=login('lobos','lobos-local',s)
chk('Sesión','Fijación de sesión: el id cambia al entrar', s.cookies.get('arcana')!='fijadaporatacante123456', s.cookies.get('arcana'))
ck=[l for l in subprocess.run(['curl','-skI',B+'?p=entrar'],capture_output=True,text=True).stdout.splitlines() if l.lower().startswith('set-cookie')]
chk('Sesión','Cookie Secure + HttpOnly + SameSite=Strict', any('secure' in c.lower() and 'httponly' in c.lower() and 'samesite=strict' in c.lower() for c in ck), ck[0].split(';',1)[1].strip() if ck else '')
vieja=s.cookies.get('arcana'); t=tok(s,'inicio'); s.post(B+'?p=salir',data={'csrf':t})
s2=nueva(); s2.cookies.set('arcana',vieja,domain='127.0.0.1'); r=s2.get(B+'?p=inicio',allow_redirects=False)
chk('Sesión','Tras Apagar, la cookie vieja ya no sirve', r.status_code==302)
r=nueva().get(B+'?p=salir'); chk('Sesión','Cerrar sesión por GET no funciona (405)', r.status_code==405)

# enumeración de usuarios por tiempo
def t_login(u):
    s=nueva(); t=tok(s); a=time.perf_counter(); s.post(B+'?p=entrar',data={'csrf':t,'usuario':u,'clave':'x'*12}); return time.perf_counter()-a
# (se mide al final para no gastar los 5 intentos antes)

desbloquear()
# ---------- C. Autorización (P9 ampliada)
o,_=login('organizador','organizador-local'); m,_=login('lobos','lobos-local')
to=tok(o,'inicio'); tm=tok(m,'inicio')
for p,data in [('admin',None),('registro',None),('programar',{'azul':1,'rojo':2,'fecha':'2027-01-10T20:00'}),('jugar',{'id':1}),('temporada',{'nombre':'X3','inicio':'2027-01-01','termino':'2027-02-01','presupuesto':'1000'}),
               ('cuenta',{'usuario':'hacker','nombre':'Hacker','clave':'hacker-12345','equipo':3}),('agente',{'alias':'Topo','rol':'central','habilidad':'99','valor':'1'}),
               ('campeon',{'nombre':'Trampa','clase':'mago','elemento':'agua'}),('eliminar_temporada',{'id':1})]:
    r=m.post(B+'?p='+p,data={**(data or {}),'csrf':tm},allow_redirects=False) if data else m.get(B+'?p='+p,allow_redirects=False)
    chk('Roles','Manager → '+p+' = 403', r.status_code==403, r.status_code)
r=o.post(B+'?p=fichar',data={'csrf':to,'jugador':1},allow_redirects=False); chk('Roles','Organizador → fichar = 403', r.status_code==403, r.status_code)
reg=o.get(B+'?p=registro').text; chk('Roles','Los intentos quedan en el registro como denegados', reg.count('Rol manager sin permiso')>=9, reg.count('Rol manager sin permiso'))
# campo rol en cuenta (asignación masiva)
eq_libre=re.search(r'name="equipo" required><option value="(\d+)"', o.get(B+'?p=admin').text).group(1)
r=o.post(B+'?p=cuenta',data={'csrf':to,'usuario':'colado','nombre':'Colado','clave':'luna-roja-de-marte','equipo':eq_libre,'rol':'organizador'})
s_c,_=login('colado','luna-roja-de-marte'); chk('Roles','Enviar rol=organizador al crear cuenta no sirve: queda manager', 'creada' in aviso(r) and '<b>manager</b>' in s_c.get(B).text, aviso(r))

desbloquear()
# ---------- D. CSRF
r=o.post(B+'?p=programar',data={'azul':1,'rojo':2,'fecha':'2027-01-10T20:00'}); chk('CSRF','POST sin token = 400', r.status_code==400, r.status_code)
r=o.post(B+'?p=programar',data={'csrf':tm,'azul':1,'rojo':2,'fecha':'2027-01-10T20:00'}); chk('CSRF','Token de otra sesión = 400', r.status_code==400, r.status_code)
r=o.post(B+'?p=programar',data={'csrf[]':'x','azul':1,'rojo':2}); chk('CSRF','Token como arreglo = 400', r.status_code==400, r.status_code)
r=o.get(B+'?p=programar&azul=1&rojo=2&fecha=2027-01-10T20:00'); chk('CSRF','Acción por GET = 405', r.status_code==405, r.status_code)
s=nueva(); r=s.post(B+'?p=entrar',data={'usuario':'lobos','clave':'lobos-local'}); chk('CSRF','Login sin token = 400', r.status_code==400, r.status_code)

desbloquear()
# ---------- E. Inyección
for u in ["' OR '1'='1' -- ","admin'#","\" OR 1=1 -- "]:
    s,r=login(u,"' OR '1'='1"); chk('Inyección SQL','Login con '+repr(u), 'Apagar' not in r.text, aviso(r))
for q in ["partida&id=1%20OR%201=1","partida&id=1'","partida&id=-1","partida&id=99999999999999999999"]:
    r=o.get(B+'?p='+q); chk('Inyección SQL','?p='+q, r.status_code in (200,404) and 'SQL' not in r.text and 'PDO' not in r.text, r.status_code)
r=o.get(B+'?p[]=inicio'); chk('Errores','p como arreglo: sin detalles internos', 'Stack' not in r.text and 'Uncaught' not in r.text and '.php' not in r.text, r.status_code)
r=o.post(B+'?p=programar',data={'csrf':to,'azul':"1 OR 1=1",'rojo':"2; DROP TABLE partidas",'fecha':'2027-01-10T20:00'}); chk('Inyección SQL','Campos numéricos con SQL', 'inválidos' in aviso(r), aviso(r))
x1='Zeta"onmouseover="alert(1)'; r=o.post(B+'?p=agente',data={'csrf':to,'alias':x1,'rol':'central','habilidad':'50','valor':'100'})
f=m.get(B+'?p=fichajes').text; chk('XSS','Alias con comillas sale escapado', x1 not in f and ('Zeta&quot;onmouseover' in f or 'inválidos' in aviso(r)), aviso(r))
r=o.post(B+'?p=agente',data={'csrf':to,'alias':'<script>alert(1)</script>','rol':'central','habilidad':'50','valor':'100'}); chk('XSS','Alias con <script> rechazado', 'inválidos' in aviso(r), aviso(r))
s,r=login('<img src=x onerror=alert(1)>','x'); reg=o.get(B+'?p=registro').text; chk('XSS','Usuario malicioso en el registro sale escapado', '<img src=x' not in reg and '&lt;img' in reg)
x2="Temporada 'Ñandú' & \"Co\""; r=o.post(B+'?p=temporada',data={'csrf':to,'nombre':x2,'inicio':'2027-12-01','termino':'2027-12-02','presupuesto':'1000'})
adm=o.get(B+'?p=admin').text; chk('XSS','Comillas y & en nombre de temporada', x2 not in adm and 'creada' in aviso(r), aviso(r))
tid=re.findall(r'name="id" value="(\d+)"', adm); r=o.post(B+'?p=eliminar_temporada',data={'csrf':to,'id':tid[0]} if tid else {}); chk('Lógica','Eliminar la temporada de prueba (vuelve la 1)', 'eliminada' in aviso(r), aviso(r))

desbloquear()
# ---------- F. Lógica de negocio y concurrencia
now=dt.datetime.now(ZoneInfo('America/Santiago')); fut=(now+dt.timedelta(days=1)).strftime('%Y-%m-%dT%H:%M')
ids=re.findall(r'<option value="(\d+)">',o.get(B+'?p=partidas').text)
r=o.post(B+'?p=programar',data={'csrf':to,'azul':ids[2],'rojo':ids[3],'fecha':fut}); pid=re.search(r'#(\d+)',aviso(r)).group(1)
liga=lambda: {n:int(p) for n,p in re.findall(r'</span>([^<]+)</a>(?:\s*<span class="chip">tu equipo</span>)?</td><td>[^<]*</td><td>\d+</td><td>\d+</td><td>\d+</td><td><b>(\d+)</b>', o.get(B).text)}
antes=sum(liga().values())
res=[]; ths=[threading.Thread(target=lambda: res.append(o.post(B+'?p=jugar',data={'csrf':to,'id':pid}).status_code)) for _ in range(6)]
[t.start() for t in ths]; [t.join() for t in ths]
chk('Concurrencia','6 clics simultáneos en Jugar: solo +3 puntos', sum(liga().values())-antes==3, f'{sum(liga().values())-antes} pts, respuestas {sorted(res)}')
r=o.post(B+'?p=jugar',data={'csrf':to,'id':pid}); chk('Lógica','Jugar dos veces la misma partida', 'ya se jugó' in aviso(r), aviso(r))
r=o.post(B+'?p=jugar',data={'csrf':to,'id':'999999'}); chk('Lógica','Jugar partida inexistente', 'inexistente' in aviso(r), aviso(r))
r=o.post(B+'?p=programar',data={'csrf':to,'azul':ids[0],'rojo':ids[0],'fecha':fut}); chk('Lógica','Mismo equipo en ambos lados', 'inválidos' in aviso(r), aviso(r))
r=o.post(B+'?p=programar',data={'csrf':to,'azul':'1','rojo':'99','fecha':fut}); chk('Lógica','Equipo de otra temporada / inexistente', 'inválidos' in aviso(r), aviso(r))
for v in ['-5','0','1e9','100001','abc']:
    r=o.post(B+'?p=agente',data={'csrf':to,'alias':'Val'+v,'rol':'central','habilidad':'50','valor':v}); chk('Lógica','Valor de agente '+v+' rechazado', 'inválidos' in aviso(r), aviso(r))
# fichajes concurrentes: dos managers por el mismo agente caro
o.post(B+'?p=agente',data={'csrf':to,'alias':'Disputado','rol':'soporte','habilidad':'90','valor':'400'})
jid=re.search(r'Disputado</td>.*?name="jugador" value="(\d+)"', m.get(B+'?p=fichajes').text, re.S).group(1)
c2,_=login('cuervos','cuervos-local') if 'Apagar' in login('cuervos','cuervos-local')[1].text else (None,None)
mgrs=[x for x in [m,c2] if x]
tks=[tok(x,'fichajes') for x in mgrs]; res=[]
ths=[threading.Thread(target=lambda x=x,t=t: res.append(aviso(x.post(B+'?p=fichar',data={'csrf':t,'jugador':jid})))) for x,t in zip(mgrs*3,tks*3)]
[t.start() for t in ths]; [t.join() for t in ths]
n=o.get(B+'?p=fichajes').text.count('<td>Disputado</td>')
chk('Concurrencia','Mismo agente fichado a la vez por varios: un solo fichaje', n==1, f'{n} filas en historial; {len(mgrs)} managers')
# presupuesto insuficiente saltándose el botón deshabilitado
o.post(B+'?p=agente',data={'csrf':to,'alias':'Carísimo','rol':'jungla','habilidad':'99','valor':'99999'})
jid2=re.search(r'Carísimo</td>.*?name="jugador" value="(\d+)"', m.get(B+'?p=fichajes').text, re.S).group(1)
r=m.post(B+'?p=fichar',data={'csrf':tm,'jugador':jid2}); chk('Lógica','Fichar sin presupuesto (botón deshabilitado saltado)', 'presupuesto' in aviso(r).lower() or 'disponible' in aviso(r), aviso(r))
r=m.post(B+'?p=fichar',data={'csrf':tm,'jugador':jid}); chk('Lógica','Fichar un jugador que ya tiene equipo', 'disponible' in aviso(r), aviso(r))
# clave débil
libre=re.search(r'name="equipo" required><option value="(\d+)"', o.get(B+'?p=admin').text).group(1)
for cl in ['1111111111','1234567890','qwertyuiop','password1','debil-clave-x','Débil Gómez1']:
    r=o.post(B+'?p=cuenta',data={'csrf':to,'usuario':'debil','nombre':'Débil Gómez','clave':cl,'equipo':libre}); chk('Contraseñas','Clave '+repr(cl)+' rechazada', 'rechazada' in aviso(r), aviso(r))
r=o.post(B+'?p=cuenta',data={'csrf':to,'usuario':'debil','nombre':'Débil Gómez','clave':'tren-azul-de-noche','equipo':libre}); chk('Contraseñas','Clave buena aceptada', 'creada' in aviso(r), aviso(r))
# dos temporadas creadas a la vez: solo una
ses=[login('organizador','organizador-local')[0] for _ in range(4)]; tks=[tok(x,'admin') for x in ses]
res=[]; ths=[threading.Thread(target=lambda i=i: res.append(aviso(ses[i].post(B+'?p=temporada',data={'csrf':tks[i],'nombre':f'Carrera {i}','inicio':now.strftime('%Y-%m-%d'),'termino':'2027-06-30','presupuesto':'1000'})))) for i in range(4)]
[t.start() for t in ths]; [t.join() for t in ths]
act=subprocess.run(['mariadb','-N','ti3062_16','-e','SELECT COUNT(*) FROM temporadas WHERE activa=1; SELECT COUNT(*) FROM jugadores j JOIN equipos e ON e.id=j.equipo_id JOIN temporadas t ON t.id=e.temporada_id WHERE t.activa=1; SELECT COUNT(*) FROM jugadores WHERE equipo_id IS NOT NULL'],capture_output=True,text=True).stdout.split()
chk('Concurrencia','4 organizadores crean temporada a la vez: 1 sola activa y ningún plantel perdido', act[0]=='1' and act[1]==act[2], f'activas={act[0]} jugadores en la activa={act[1]}/{act[2]} · '+' / '.join(sorted(set(res)))[:120])
# sesión vencida por inactividad: se envejece la sesión en el servidor
sid=m.cookies.get('arcana'); import glob,os
f=[x for x in glob.glob('/var/lib/php/sessions/sess_'+sid)]
if f:
    txt=open(f[0]).read(); txt=re.sub(r'ultimo\|i:\d+',f'ultimo|i:{int(time.time())-1900}',txt); open(f[0],'w').write(txt)
    r=m.get(B+'?p=inicio',allow_redirects=False); chk('Sesión','Inactividad de 31 min cierra la sesión', r.status_code==302, r.status_code)
else: chk('Sesión','Inactividad (archivo de sesión no encontrado)', False, sid)

desbloquear()
# ---------- G. Límite general de acciones por IP (SC-5)
codigos=[o.post(B+'?p=programar',data={'csrf':'x'}).status_code for _ in range(70)]
chk('Límite','70 formularios en un minuto: se frena con 429', 429 in codigos and codigos.count(429)>=10, f'primer 429 en el intento {codigos.index(429)+1 if 429 in codigos else "-"}')
desbloquear()
r=o.post(B+'?p=agente',data={'csrf':to,'alias':'TrasLimite','rol':'soporte','habilidad':'40','valor':'50'}); chk('Límite','Pasado el minuto la app vuelve a responder', 'disponible' in aviso(r), aviso(r))
desbloquear()
# ---------- B2. Enumeración por tiempo y fuerza bruta (al final: bloquea la IP 10 minutos)
t_ok=[t_login('lobos') for _ in range(2)]; t_no=[t_login('noexiste') for _ in range(2)]; desbloquear()
chk('Autenticación','Mismo tiempo de respuesta con usuario existente o inexistente', abs(statistics.mean(t_ok)-statistics.mean(t_no))<0.02, f'existe {statistics.mean(t_ok)*1000:.0f} ms · no existe {statistics.mean(t_no)*1000:.0f} ms')
# bloqueo por cuenta desde muchas IPs: se simulan 10 fallos contra organizador desde IPs distintas
subprocess.run(['mariadb','ti3062_16','-e',"INSERT INTO registro_cambios (usuario_id,accion,detalle,resultado,ip) SELECT u.id,'entrar','prueba ataque repartido','denegado',CONCAT('203.0.113.',n) FROM usuarios u, (SELECT 1 n UNION SELECT 2 UNION SELECT 3 UNION SELECT 4 UNION SELECT 5 UNION SELECT 6 UNION SELECT 7 UNION SELECT 8 UNION SELECT 9 UNION SELECT 10) x WHERE u.usuario='organizador'"])
s_,r=login('organizador','organizador-local'); chk('Autenticación','10 fallos contra una cuenta desde IPs distintas la bloquean', 'Apagar' not in r.text and 'Demasiados' in r.text)
s_,r=login('lobos','lobos-local'); chk('Autenticación','Las otras cuentas siguen entrando', 'Apagar' in r.text)
for i in range(5): login('lobos','mala-'+str(i))
s,r=login('lobos','lobos-local'); chk('Autenticación','Tras 5 fallos, ni la clave correcta entra (bloqueo 10 min)', 'Apagar' not in r.text and 'Demasiados' in r.text, aviso(r) or re.sub('<[^>]+>','',re.search(r'role="alert">(.*?)</p>',r.text).group(1)) if 'alert' in r.text else '')
print('\nRESUMEN:', sum(1 for x in R if x[2]), 'OK de', len(R)); print('FALLAS:'); [print(' -',c,'|',n,'|',d) for c,n,ok,d in R if not ok]
