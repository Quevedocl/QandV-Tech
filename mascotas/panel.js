/* Panel de mascotas: mismo diseño y estructura que el panel de clientes (js/admin.js) */
const h=QV.h,toastEl=document.getElementById('toast');let tm;
function toast(m){toastEl.textContent=m;toastEl.classList.add('on');clearTimeout(tm);tm=setTimeout(()=>toastEl.classList.remove('on'),2400)}
function limpiar(){app.innerHTML='';scrollTo(0,0)}
const enlace=id=>new URL('?id='+id,location.href.split(/[?#]/)[0]).href;
const boton=(texto,cls,fn)=>h('button',{class:'btn2'+(cls?' '+cls:''),type:'button',text:texto,onclick:fn});
const ir=hash=>{location.hash===hash?route():location.hash=hash};

function cabecera(s){
 return h('div',{class:'ad-top'},[h('img',{src:'../images/logo.jpg',alt:'Q&V'}),h('div',{},[h('h1',{text:'Panel de mascotas'}),h('small',{text:s.email+(D.remoto?'':' · modo demostración')})]),h('span',{class:'sp'}),
  h('details',{class:'ad-menu'},[h('summary',{text:'⋮','aria-label':'Más opciones'}),h('div',{},[
   boton('👥 Clientes','g',()=>location.href='../admin/'),
   boton('Salir','g',()=>D.salir().then(()=>ir('')))])])]);
}
function campo(l,name,v,o={}){
 return h('label',{class:o.full?'full':''},[l,h('input',{type:o.type||'text',name,value:v||'',placeholder:o.ph||'',autocomplete:'off',inputmode:o.mode}),o.hint?h('span',{class:'hint',text:o.hint}):null]);
}
const area=(l,name,v)=>{const t=h('textarea',{name,rows:'2'});t.value=v||'';return h('label',{class:'full'},[l,t])};
function chips(l,name,ops,v){
 return h('div',{class:'full'},[h('p',{class:'chips-t',text:l}),h('div',{class:'chips'},ops.map(x=>{const i=h('input',{type:'radio',name,value:x});i.checked=v===x;return h('label',{},[i,h('span',{text:x})])}))]);
}
function check(l,name,on){const i=h('input',{type:'checkbox',name});i.checked=on;return h('label',{class:'check full'},[i,l])}

/* Tira plegable, igual a la del editor de clientes */
function acordeon(titulo,hijos,o={}){
 let abierto=!!o.abierto;const pill=h('span',{class:'acd-pill'}),card=h('div',{class:'acd'+(abierto?' abierto':'')});
 const estado=()=>{card.classList.toggle('abierto',abierto);head.setAttribute('aria-expanded',String(abierto))};
 const head=h('button',{class:'acd-head',type:'button','aria-expanded':String(abierto),onclick:()=>{abierto=!abierto;estado()}},[h('span',{class:'acd-t',text:titulo}),pill,h('span',{class:'acd-flecha','aria-hidden':'true'})]);
 card.append(head,h('div',{class:'acd-body'},[h('div',{class:'acd-inner'},hijos)]));
 card._abrir=()=>{abierto=true;estado()};
 card._res=()=>{pill.textContent=o.resumen?o.resumen():''};
 return card;
}

function login(){
 limpiar();
 const err=h('p',{class:'err'}),em=campo('Correo','e','',{type:'email'}),pw=campo('Clave','c','',{type:'password'});
 const f=h('form',{onsubmit:e=>{e.preventDefault();err.textContent='';
  D.entrar(em.querySelector('input').value.trim(),pw.querySelector('input').value).then(route).catch(x=>err.textContent=x.message)}},[em,pw,err,h('button',{class:'btn2',type:'submit',text:'Entrar'})]);
 app.appendChild(h('div',{class:'panel login'},[h('img',{src:'../images/logo.jpg',alt:'Q&V Tech'}),h('h1',{text:'Acceso privado'}),D.remoto?null:h('p',{class:'hint',text:'Modo demostración: usa cualquier correo y la clave "demo".'}),f]));
}

function panel(s){
 limpiar();app.append(cabecera(s),h('div',{class:'acc',style:'margin:0 0 14px'},[boton('Nueva mascota','',()=>ir('registrar'))]));
 const box=h('div',{class:'lista'});app.appendChild(box);
 if(!pets.length)box.appendChild(h('div',{class:'panel vacioad',text:'Aún no hay mascotas. Crea la primera con "Nueva mascota".'}));
 pets.forEach(p=>{
  const url=enlace(p.id),out=h('span',{class:'estado',role:'status'});
  const guardar=async cambios=>{const antes={...p};Object.assign(p,cambios);try{await put(p);panel(s)}catch(e){Object.assign(p,antes);out.textContent='No se pudo guardar el cambio.'}};
  const collar=async()=>{
   if(p.collar)return guardar({collar:false});
   const nfc='https://qvtech.lat/mascotas/?id='+p.id;
   if(!('NDEFReader'in window)){out.replaceChildren('Este navegador no puede grabar NFC. Graba esta dirección con una app de NFC: '+nfc+' ',boton('Ya lo grabé','g',()=>guardar({collar:true})));return}
   try{out.textContent='Acerca el collar al teléfono…';await new NDEFReader().write({records:[{recordType:'url',data:nfc}]})}catch(e){out.textContent='No se pudo grabar el collar. Activa el NFC y vuelve a intentarlo.';return}
   guardar({collar:true})};
  box.appendChild(h('div',{class:'fila'+(p.perdida?' perdida':'')},[
   h('div',{class:'lg'},[p.foto?h('img',{src:p.foto,alt:''}):(p.nombre||'?').charAt(0).toUpperCase()]),
   h('div',{class:'in'},[h('b',{text:p.nombre+(p.perdida?' (extraviada)':'')}),h('small',{text:url}),h('small',{text:(p.collar?'Collar vinculado':'Collar sin vincular')+(p.act?' · '+p.act:'')}),out]),
   h('div',{class:'ac'},[
    boton('Copiar enlace','g',()=>(navigator.clipboard?navigator.clipboard.writeText(url):Promise.reject()).then(()=>toast('Enlace copiado: pégalo en el NFC'),()=>prompt('Copia este enlace:',url))),
    h('a',{class:'btn2 g',href:url,target:'_blank',rel:'noopener',text:'Ver'}),
    boton('Editar','',()=>ir('editar-'+p.id)),
    boton(p.perdida?'Ya apareció':'Marcar extraviada','g',()=>guardar({perdida:!p.perdida})),
    boton(p.collar?'Desvincular collar':'Vincular collar','g',collar),
    boton('Eliminar','r',async()=>{if(!confirm('¿Eliminar a '+p.nombre+'? No se puede deshacer.'))return;try{await rest('mascotas?codigo=eq.'+p.id,{method:'DELETE'});await load();toast('Mascota eliminada');panel(s)}catch(e){toast('No se pudo eliminar.')}})
   ])]));
 });
}

function editor(s,id){
 let p=pets.find(x=>x.id===id);const nueva=!p;
 if(nueva){try{p=JSON.parse(localStorage.getItem(DR))}catch(e){}p=p||{}}else p={...p};
 if(p.especie&&!['Perro','Gato','Otra'].includes(p.especie)){p.especieOtra=p.especie;p.especie='Otra'}
 let foto=p.foto,fotos=p.fotos||[],busy=0;
 const nuevaSinDatos=!p.id&&!p.borrador,err=h('p',{class:'err',role:'alert'});

 const cv=h('canvas',{width:'600',height:'600'}),zoom=h('input',{type:'range',min:'1',max:'4',step:'.01',value:'1'});
 const crop=h('div',{id:'crop',hidden:true},[cv,h('label',{},['Arrastra la foto y usa el zoom',zoom])]);
 const file=h('input',{type:'file',accept:'image/*',hidden:true}),more=h('input',{type:'file',accept:'image/*',multiple:true,hidden:true});
 const count=h('p',{class:'hint'}),sugBox=h('div',{id:'sug',class:'full'});
 const otra=campo('¿Qué animal es?','especieOtra',p.especieOtra,{full:true,ph:'Ej: conejo'});
 const edad=campo('Edad aproximada (si no sabes la fecha)','edad',p.edad,{ph:'Ej: 3 años'});

 const aDatos=acordeon('Datos de la mascota',[h('div',{class:'grid2'},[
  campo('Nombre','nombre',p.nombre,{full:true}),chips('Es un','especie',['Perro','Gato','Otra'],p.especie),otra,
  chips('Sexo','sexo',['Macho','Hembra'],p.sexo),chips('Tamaño','tamano',['Pequeño','Mediano','Grande'],p.tamano),
  campo('Raza','raza',p.raza,{ph:'Escribe y elige'}),campo('Color','color',p.color),sugBox,
  campo('Fecha de nacimiento','nacimiento',p.nacimiento,{type:'date'}),edad])],{abierto:true});
 const aFoto=acordeon('Foto',[crop,h('div',{class:'acc',style:'margin-top:10px'},[boton('Subir foto','g',()=>file.click())]),file],{resumen:()=>foto?'Con foto':'Sin foto'});
 const aDueno=acordeon('Familia y contacto',[h('div',{class:'grid2'},[
  campo('Nombre del dueño','dueno',p.dueno,{full:true}),campo('WhatsApp','tel',p.tel||'+56 9 ',{type:'tel'}),campo('Teléfono de emergencia','emergencia',p.emergencia,{type:'tel'}),
  campo('Comuna y ciudad','ciudad',p.ciudad,{full:true}),check('Mostrar el nombre en la ficha','pubNom',nuevaSinDatos||!!p.pubNom)])]);
 const aSalud=acordeon('Salud',[h('div',{class:'grid2'},[
  campo('Peso en kg','peso',p.peso,{mode:'decimal'}),campo('Número de microchip','chip',p.chip),area('Alergias','alergias',p.alergias),area('Enfermedades','enfermedades',p.enfermedades),
  area('Medicamentos','medicamentos',p.medicamentos),area('Cuidado especial urgente','especial',p.especial),campo('Veterinario','vet',p.vet),campo('Teléfono veterinario','vetTel',p.vetTel,{type:'tel'}),
  area('Vacunas y controles (privado)','vacunas',p.vacunas),check('Mostrar salud en la ficha','pubMed',nuevaSinDatos||!!p.pubMed)])]);
 const aCar=acordeon('Comportamiento',[h('div',{class:'grid2'},[
  chips('¿Sociable con personas?','s_personas',YN,p.s_personas),chips('¿Bien con perros?','s_perros',YN,p.s_perros),chips('¿Bien con gatos?','s_gatos',YN,p.s_gatos),
  chips('¿Tiene miedos?','s_miedo',YN,p.s_miedo),area('Si alguien la encuentra, debe saber…','indicacion',p.indicacion)])]);
 const aGal=acordeon('Más fotos (hasta 3)',[h('div',{class:'acc',style:'margin-top:0'},[boton('Elegir fotos','g',()=>more.click())]),count,more],{resumen:()=>fotos.length?fotos.length+'/3':''});
 count.textContent=fotos.length+' guardadas';

 const save=h('button',{class:'btn2',type:'submit',text:'Guardar'});
 const f=h('form',{class:'panel',novalidate:true},[h('h2',{class:'sec',text:p.id?'Editar mascota':'Nueva mascota',style:'margin-top:0'}),
  aDatos,aFoto,aDueno,aSalud,aCar,aGal,err,
  h('div',{class:'acc'},[save,boton('Cancelar','g',()=>ir('panel')),p.borrador?boton('Empezar de nuevo','g',()=>{try{localStorage.removeItem(DR)}catch(e){}editor(s)}):null])]);
 limpiar();app.append(cabecera(s),f);

 const el=f.elements;
 const draft=()=>{if(!nueva)return;try{localStorage.setItem(DR,JSON.stringify({...Object.fromEntries(new FormData(f)),borrador:1,foto,fotos}))}catch(e){}};
 const sync=()=>{otra.hidden=el.especie.value!=='Otra';edad.hidden=!!el.nacimiento.value;if(el.nacimiento.value)el.edad.value='';[aFoto,aGal].forEach(a=>a._res())};
 const sug=()=>{const q=norm(el.raza.value.trim()),l=(RAZAS[el.especie.value]||(el.especie.value?'':RAZAS.Perro)).split(',');
  sugBox.replaceChildren(...(q?l.filter(r=>norm(r).includes(q)&&norm(r)!==q).slice(0,6):[]).map(r=>h('button',{type:'button',text:r,onclick:()=>{el.raza.value=r;sugBox.replaceChildren();draft()}})))};
 el.raza.addEventListener('input',sug);
 f.addEventListener('input',()=>{sync();draft()});f.addEventListener('change',()=>{sync();draft()});

 const cx=cv.getContext('2d');let img,dx=0,dy=0,last;
 const draw=()=>{const k=Math.max(600/img.width,600/img.height)*zoom.value,w=img.width*k,a=img.height*k,mx=(w-600)/2,my=(a-600)/2;
  dx=Math.max(-mx,Math.min(mx,dx));dy=Math.max(-my,Math.min(my,dy));cx.drawImage(img,dx-mx,dy-my,w,a)};
 const keep=()=>{foto=cv.toDataURL('image/jpeg',.75);sync();draft()};
 const cargar=u=>{const i=new Image();i.onload=()=>{img=i;dx=dy=0;zoom.value=1;crop.hidden=false;draw();keep()};i.src=u};
 if(foto)cargar(foto);
 zoom.oninput=()=>{if(img){draw();keep()}};
 cv.onpointerdown=e=>{last=e;cv.setPointerCapture(e.pointerId)};
 cv.onpointermove=e=>{if(!last||!img)return;const k=600/cv.clientWidth;dx+=(e.clientX-last.clientX)*k;dy+=(e.clientY-last.clientY)*k;last=e;draw()};
 cv.onpointerup=cv.onpointercancel=()=>{if(last&&img)keep();last=null};
 const photos=async(files,max,q,done)=>{busy++;try{done(await Promise.all([...files].map(x=>shrink(x,max,q))))}catch(e){toast('No se pudo leer la foto. Prueba con otra.')}busy--};
 file.onchange=()=>file.files[0]&&photos([file.files[0]],1600,.9,([u])=>cargar(u));
 more.onchange=()=>photos([...more.files].slice(0,3),500,.65,u=>{fotos=u;count.textContent=u.length+' listas para guardar';sync();draft()});
 sync();

 f.onsubmit=e=>{e.preventDefault();err.textContent='';
  if(busy)return err.textContent='Espera un momento, preparando la foto…';
  const v=k=>el[k].value.trim();
  if(!v('nombre')){aDatos._abrir();return err.textContent='Falta el nombre de la mascota.'}
  if(!v('dueno')||v('tel').replace(/\D/g,'').length<8){aDueno._abrir();return err.textContent='Falta el nombre del dueño o un WhatsApp válido.'}
  const d={...Object.fromEntries(new FormData(f)),id:p.id||newId(),foto,fotos,perdida:p.perdida,collar:p.collar,act:new Date().toLocaleDateString('es-CL')};
  if(d.especie==='Otra')d.especie=v('especieOtra')||'Otra';delete d.especieOtra;
  save.disabled=true;
  put(d).then(async()=>{if(nueva)try{localStorage.removeItem(DR)}catch(e){}toast('Guardado');ir('panel')}).catch(x=>{save.disabled=false;err.textContent='No se pudo guardar: '+x.message})};
}

async function route(){
 if(pub){const s=document.getElementById('splash');if(s){s.hidden=false;const fin=()=>{s.classList.add('out');setTimeout(()=>s.remove(),1000)};s.onclick=fin;setTimeout(fin,2600)}return ficha(pub)}
 const hash=location.hash.slice(1),[v,id]=hash.split('-');
 const s=await D.sesion();
 if(!s)return login();
 try{await load()}catch(e){await D.salir();login();app.querySelector('.err').textContent=e.message;return}
 v==='registrar'?editor(s):v==='editar'?editor(s,id):panel(s)}
onhashchange=route;route();
