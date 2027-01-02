!function(){var t="pickr-session-v1",e=null,a="",n="",r="klar",i=[],o="",s=!1,l="",c=0,d="",u={plockaOrder:!0,angraPlock:!0,session:!0,logout:!0,bytNamn:!0,listaAnvandare:!0,skapaAnvandare:!0,sattAnvandareStatus:!0,sparaPlocklista:!0,sokHistorik:!0,nyKodAnvandare:!0,bytNamnAdmin:!0,arkiveraPlocklogg:!0,startInventering:!0,sparaInventering:!0,taUt:!0,rensaSenasteTimmen:!0,synk:!0,rensaPlocklista:!0,angraRensaPlocklista:!0,rensaFack:!0,historikStats:!0}
,p="pickr-login-vanta",f="pickr-device-id",k="pickr-auto-lampa",g=0,h=0,v=null,m=0,y=!1,b=0,w=0,$=!1,S=!1,x={plocklogg:!1,plockstatus:!1,fack:!1}
,A=!1,B=!1,C="";
function I(){return String(localStorage.getItem("fack-script-url")||window.FACK_CONFIG&&window.FACK_CONFIG.scriptUrl||"").trim()}
function T(){try{var e=JSON.parse(localStorage.getItem(t)||"");
return e&&e.token&&e.expires?Date.now()>=Number(e.expires)?(localStorage.removeItem(t),null):e:null}
catch(t){return null}
}
function L(e){localStorage.setItem(t,JSON.stringify({token:e.token,expires:e.expires,anvandare:e.anvandare}
)),e.anvandare&&e.anvandare.namn&&localStorage.setItem("fack-operator",e.anvandare.namn)}
function M(){localStorage.removeItem(t)}
function F(t){return new Response(JSON.stringify(t),{status:200,headers:{"Content-Type":"application/json"}
}
)}
var P=window.fetch.bind(window);
function E(t){var e,a=T();
return"login"===t.action&&(t.deviceId=((e=localStorage.getItem(f))||(e="d"+Math.random().toString(36).slice(2)+Date.now().toString(36),localStorage.setItem(f,e)),e)),"login"!==t.action&&a&&(t.token=a.token),P(I(),{method:"POST",redirect:"follow",headers:{"Content-Type":"text/plain;charset=utf-8"}
,body:JSON.stringify(t)}
).then(function(t){return t.text()}
).then(function(t){var e=String(t||"").trim();
if(!e||"<"===e.charAt(0))throw new Error("Webbappen svarade inte med data.");
return JSON.parse(e)}
)}
function j(t){return String(null==t?"":t).replace(/[&<>"']/g,function(t){return{"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}
[t]}
)}
function O(){for(var t='<span class="auth-prickar" aria-hidden="true">',e=0;
e<6;
e++)t+='<span class="auth-prick'+(e<a.length?" fylld":"")+'">'+(e<a.length?"•":"")+"</span>";
return t+"</span>"}
function N(t){if(e&&!e.hidden&&"login"===r){var a=document.getElementById("auth-kod"),i=e.querySelector(".auth-knappar");
if(a&&i){a.innerHTML=O();
var o=e.querySelector(".auth-skarm .fel");
n?(o||((o=document.createElement("p")).className="fel",a.parentNode.insertBefore(o,a.nextSibling)),o.textContent=n):o&&o.remove();
var l=document.getElementById("auth-vanta");
R()?(l||((l=document.createElement("p")).className="led",l.id="auth-vanta",i.parentNode.insertBefore(l,i)),l.textContent="Vänta "+R()+" s"):l&&l.remove();
var c=e.querySelector('[data-auth="login"]');
c&&(c.disabled=!!R()||s,c.innerHTML=(s?'<span class="knapp-spinner" aria-hidden="true"></span>':'')+'OK');
var d=document.getElementById("auth-progress");
if(s?(d||((d=document.createElement("div")).id="auth-progress",d.className="auth-progress",d.setAttribute("role","status"),d.setAttribute("aria-live","polite"),d.innerHTML='<div class="auth-progress-rad"><p class="auth-progress-text">Loggar in…</p><span>Öppnar Hem strax</span></div><div class="auth-progress-spar"><span class="auth-progress-fyll"></span></div>',i.parentNode.insertBefore(d,i)),d.hidden=!1):d&&d.remove(),t){var u=e.querySelector(".auth-skarm");
u&&(u.classList.remove("skaka"),u.offsetWidth,u.classList.add("skaka"))}
}
else D()}
else D()}
function D(){if(e){var t=T();
if("admin"===r&&t&&t.anvandare&&"admin"===t.anvandare.roll)return e.innerHTML=function(t){var e=(i||[]).map(function(t){var e="inaktiv"!==t.status,a=l===t.id?'<label class="falt">Nytt namn<input id="auth-byt-namn" maxlength="40" autocomplete="off" value="'+j(t.namn)+'"></label><button type="button" class="pappers" data-auth="spara-namn" data-id="'+j(t.id)+'">Spara namn</button>':"";
return'<article class="auth-anvandare"><div><strong>'+j(t.namn)+'</strong><p class="led">'+j("admin"===t.roll?"Admin":"Användare")+" · "+j("gemensam"===t.typ?"Gemensamt":"Personligt")+" · "+(e?"Aktiv":"Avstängd")+"</p>"+a+'</div><div class="auth-anvandare-knappar"><button type="button" class="pappers" data-auth="ny-kod" data-id="'+j(t.id)+'">Ny kod</button><button type="button" class="pappers" data-auth="byt-namn" data-id="'+j(t.id)+'">Byt namn</button><button type="button" class="pappers" data-auth="status" data-id="'+j(t.id)+'" data-status="'+(e?"inaktiv":"aktiv")+'">'+(e?"Stäng av":"Aktivera")+"</button></div></article>"}
).join("");
return'<section class="skarm auth-skarm"><div class="topp"><button type="button" class="tillbaka" data-auth="stang-admin">Tillbaka</button></div><h1>Användare</h1><p class="led">Inloggad som '+j(t.anvandare.namn)+".</p>"+(o?'<p class="auth-visad-kod">Ny kod: <strong>'+j(o)+'</strong></p><p class="led">Koden visas bara nu. Lämna den till personen.</p>':"")+(n?'<p class="fel">'+j(n)+"</p>":"")+'<label class="falt">Namn<input id="auth-nytt-namn" maxlength="40" autocomplete="off"></label><label class="auth-admin-val"><input id="auth-ny-admin" type="checkbox"> Admin</label><label class="auth-admin-val"><input id="auth-ny-gemensam" type="checkbox"> Gemensamt konto</label><p class="led">Personligt konto: namnet är låst. Gemensamt konto: den som använder det kan byta namn.</p><button type="button" class="prim" data-auth="skapa">Skapa användare</button><button type="button" class="pappers" data-auth="arkivera">Arkivera äldre plocklogg</button>'+function(){var t='<div class="auth-rensa" id="admin-rensa"><h2>Rensa senaste timmen</h2><p class="led">Tar bara bort eller nollställer poster från de senaste 60 minuterna.</p><label class="auth-admin-val"><input id="rensa-plocklogg" type="checkbox"'+(x.plocklogg?" checked":"")+'> Plocklogg</label><label class="auth-admin-val"><input id="rensa-plockstatus" type="checkbox"'+(x.plockstatus?" checked":"")+'> Återställ plockstatus</label><label class="auth-admin-val"><input id="rensa-fack" type="checkbox"'+(x.fack?" checked":"")+"> Fack-inläggningar</label>";
return t+=A?'<div class="auth-rensa-bekrafta" id="rensa-bekrafta"><p>Rensa valda poster från senaste timmen?</p><button type="button" class="prim" data-auth="rensa-ja"'+(B?" disabled":"")+'>Ja, rensa</button><button type="button" class="pappers" data-auth="rensa-nej"'+(B?" disabled":"")+">Avbryt</button></div>":'<button type="button" class="pappers" data-auth="rensa-timme"'+(B?" disabled":"")+">Rensa senaste timmen</button>",C&&(t+='<p class="led" id="rensa-resultat">'+j(C)+"</p>"),t+"</div>"}
()+'<div class="auth-lista">'+(e||'<p class="led">Inga användare.</p>')+"</div></section>"}
(t),e.hidden=!1,void document.body.classList.add("auth-last");
if("login"!==r)return e.hidden=!0,e.innerHTML="",void document.body.classList.remove("auth-last");
if(e.hidden=!1,document.body.classList.add("auth-last"),e.querySelector(".auth-knappar")&&e.querySelector("#auth-kod"))N(!1);
else{e.innerHTML='<section class="skarm auth-skarm"><div class="topp"><button type="button" class="tillbaka" data-auth="stang-login">Tillbaka</button></div><h1>Logga in</h1><p class="led">Skriv din 6-siffriga kod. Koden hör till dig, inte till telefonen.</p><p class="auth-kod" id="auth-kod">'+O()+"</p>"+(n?'<p class="fel">'+j(n)+"</p>":"")+(R()?'<p class="led" id="auth-vanta">Vänta '+R()+" s</p>":"")+(s?'<div class="auth-progress" id="auth-progress" role="status" aria-live="polite"><div class="auth-progress-rad"><p class="auth-progress-text">Loggar in…</p><span>Öppnar Hem strax</span></div><div class="auth-progress-spar"><span class="auth-progress-fyll"></span></div></div>':"")+function(){for(var t=["123","456","789"],e='<div class="knappsats auth-knappar">',a=0;
a<t.length;
a++)for(var n=0;
n<3;
n++)e+='<button type="button" class="tangent" data-auth="siffra" data-siffra="'+t[a][n]+'">'+t[a][n]+"</button>";
return e+='<button type="button" class="tangent" data-auth="radera">Sudda</button>',e+='<button type="button" class="tangent" data-auth="siffra" data-siffra="0">0</button>',(e+='<button type="button" class="tangent" data-auth="login"'+(s?' disabled':'')+'>'+(s?'<span class="knapp-spinner" aria-hidden="true"></span>':'')+'OK</button>')+"</div>"}
()+"</section>";
var a=e.querySelector('[data-auth="login"]');
a&&(R()||s)&&(a.disabled=!0);
for(var c=e.querySelectorAll(".auth-knappar .tangent"),d=0;
d<c.length;
d++)c[d].disabled=!!s}
}
}
function R(){var t=Math.ceil((g-Date.now())/1e3);
return t>0?t:0}
function _(t){g=Date.now()+1e3*Math.max(1,Number(t)||1),localStorage.setItem(p,String(g)),clearInterval(h),h=setInterval(function(){R()||(clearInterval(h),g=0,localStorage.removeItem(p)),"login"===r&&N(!1)}
,250)}
function V(){var t=document.getElementById("rensa-plocklogg"),e=document.getElementById("rensa-plockstatus"),a=document.getElementById("rensa-fack");
x.plocklogg=!(!t||!t.checked),x.plockstatus=!(!e||!e.checked),x.fack=!(!a||!a.checked)}
function K(t){U(),r="login",a="",n=t||"",o="",D()}
function U(){(e=document.getElementById("auth-overlay"))||((e=document.createElement("div")).id="auth-overlay",e.hidden=!0,document.body.appendChild(e))}
function z(){s||6!==a.length||R()||(s=!0,n="",D(),E({action:"login",kod:a}
).then(function(t){if(s=!1,a="",!t||!t.ok)return n=t&&t.message||"Fel kod.",t&&t.retryAfterSec&&_(t.retryAfterSec),D(),void N(!0);
L(t),r="klar",n="",D(),W(),"function"==typeof window.PickrEfterLogin&&window.PickrEfterLogin()}
).catch(function(t){s=!1,n=t.message||"Kunde inte logga in.",D()}
))}
function H(){return E({action:"listaAnvandare"}
).then(function(t){i=t&&t.anvandare||[],D()}
)}
function W(){(function(){var t=T(),e=document.querySelector(".operator-pill");
if(e&&t&&t.anvandare&&t.anvandare.namn){var a="admin"===t.anvandare.roll?"Admin":"Användare",n=e.classList.contains("hem-anvandare")?t.anvandare.namn+" · "+a:t.anvandare.namn;
e.textContent!==n&&(e.textContent=n)}
!function(){var t=document.querySelector('[data-akt="ficklampa"]');
t&&$&&!t.classList.contains("pa")&&t.classList.add("pa")}
()}
)(),function(){var t=document.getElementById("app");
if(t&&null!=t.querySelector("#sok-siffror")){var e=t.querySelector("section.skarm");
if(e){var a=!!T(),n=t.querySelector("#plock-historik");
if(!n||n.getAttribute("data-inloggad")!==(a?"1":"0")){n&&n.remove();
var r=document.createElement("div");
r.id="plock-historik",r.className="plock-historik",r.setAttribute("data-inloggad",a?"1":"0"),r.innerHTML=a?'<h2>Plockhistorik</h2><label class="falt">Ordernummer eller namn<input id="historik-q" autocomplete="off"></label><button type="button" class="pappers" data-auth="sok-historik">Sök historik</button><div id="historik-svar"></div>':'<p class="led">Logga in för att söka plockhistorik.</p>',e.appendChild(r)}
}
}
}
(),function(){var t=document.getElementById("install-konto");
t&&t.remove(),function(){var t=document.getElementById("installningar-svar");
if(t)if(document.getElementById("auto-lampa-val"))X();
else{var e=document.createElement("button");
e.type="button",e.id="auto-lampa-val",e.className="auto-lampa-knapp",e.setAttribute("data-auth","auto-lampa"),e.innerHTML='<span class="auto-lampa-ruta" aria-hidden="true"></span><span class="auto-lampa-text">Automatisk ficklampa vid mörker</span><span class="auto-lampa-lage"></span>';
var a=document.querySelector(".install-avancerat");
t.parentNode.insertBefore(e,a||t),X()}
}
()}
()}
function q(){if(!S){S=!0,function(){try{localStorage.removeItem("fack-mock"),localStorage.removeItem("fack-testlage"),localStorage.removeItem("pickr-testlage")}
catch(t){}
}
(),function(){var t=document.getElementById("app");
if(t&&"1"!==t.getAttribute("data-pickr-rita")){var e=Object.getOwnPropertyDescriptor(Element.prototype,"innerHTML");
Object.defineProperty(t,"innerHTML",{configurable:!0,get:function(){return e.get.call(this)}
,set:function(t){e.set.call(this,t),W()}
}
),t.setAttribute("data-pickr-rita","1")}
}
(),U();
var t=T();
t&&E({action:"session"}
).then(function(e){if(!e||!e.ok)return M(),void W();
t.expires=e.expires,t.anvandare=e.anvandare,L(t),W()}
).catch(function(){}
),document.addEventListener("click",function(t){var e=t.target.closest("[data-auth]");
if(e){var c=e.getAttribute("data-auth");
if("siffra"===c&&a.length<6)a+=e.getAttribute("data-siffra"),n="",N(!1),6!==a.length||s||R()||z();
else if("radera"===c)a=a.slice(0,-1),n="",N(!1);
else if("login"===c)z();
else if("login-oppna"===c)K("");
else if("stang-login"===c)r="klar",n="",D(),W();
else if("admin"===c)!function(){var t=T();
t&&t.anvandare&&"admin"===t.anvandare.roll?(r="admin",n="",o="",l="",A=!1,B=!1,C="",E({action:"listaAnvandare"}
).then(function(t){t&&t.ok?i=t.anvandare||[]:(n=t&&t.message||"Kunde inte läsa användare.",i=[]),D()}
).catch(function(t){n=t.message,D()}
)):K("Logga in som admin.")}
();
else if("stang-admin"===c)r="klar",o="",n="",l="",D(),W();
else if("skapa"===c)!function(){var t=document.getElementById("auth-nytt-namn"),e=document.getElementById("auth-ny-admin"),a=document.getElementById("auth-ny-gemensam"),r=t?String(t.value||"").trim():"";
if(!r)return n="Skriv ett namn.",void D();
E({action:"skapaAnvandare",namn:r,roll:e&&e.checked?"admin":"user",typ:a&&a.checked?"gemensam":"personlig"}
).then(function(t){return t&&t.ok?(o=t.kod||"",n="",H()):(n=t&&t.message||"Kunde inte skapa användaren.",o="",void D())}
).catch(function(t){n=t.message,D()}
)}
();
else if("status"===c)E({action:"sattAnvandareStatus",userId:e.getAttribute("data-id"),status:e.getAttribute("data-status")}
).then(function(t){return t&&t.ok?(o="",n="",H()):(n=t&&t.message||"Kunde inte ändra användaren.",void D())}
).catch(function(t){n=t.message,D()}
);
else if("ny-kod"===c)!function(t){E({action:"nyKodAnvandare",userId:t}
).then(function(t){return t&&t.ok?(o=t.kod||"",n="",l="",H()):(n=t&&t.message||"Kunde inte skapa ny kod.",o="",void D())}
).catch(function(t){n=t.message,D()}
)}
(e.getAttribute("data-id"));
else if("byt-namn"===c)l=e.getAttribute("data-id"),D();
else if("spara-namn"===c)!function(t){var e=document.getElementById("auth-byt-namn"),a=e?String(e.value||"").trim():"";
E({action:"bytNamnAdmin",userId:t,namn:a}
).then(function(e){if(!e||!e.ok)return n=e&&e.message||"Kunde inte byta namn.",void D();
n="",o="",l="";
var a=T();
return a&&a.anvandare&&a.anvandare.id===t&&(a.anvandare=e.anvandare,L(a)),H()}
).catch(function(t){n=t.message,D()}
)}
(e.getAttribute("data-id"));
else if("arkivera"===c)E({action:"arkiveraPlocklogg"}
).then(function(t){if(!t||!t.ok)return n=t&&t.message||"Kunde inte arkivera.",void D();
n="",o="",D(),alert("Arkiverade "+(t.arkiverade||0)+" rader.")}
).catch(function(t){n=t.message,D()}
);
else if("rensa-timme"===c)!function(){if(V(),C="",!x.plocklogg&&!x.plockstatus&&!x.fack)return n="Välj minst en sak att rensa.",A=!1,void D();
n="",A=!0,D()}
();
else if("rensa-ja"===c)!function(){if(!B){if(V(),!x.plocklogg&&!x.plockstatus&&!x.fack)return n="Välj minst en sak att rensa.",A=!1,void D();
B=!0,D(),E({action:"rensaSenasteTimmen",plocklogg:x.plocklogg,plockstatus:x.plockstatus,fack:x.fack}
).then(function(t){if(B=!1,A=!1,!t||!t.ok)return n=t&&t.message||"Kunde inte rensa.",C="",void D();
var e=t.rensat||{}
;
n="",C="Rensat: Plocklogg "+(e.plocklogg||0)+", plockstatus "+(e.plockstatus||0)+", Fack "+(e.fack||0)+".",D()}
).catch(function(t){B=!1,A=!1,n=t.message||"Kunde inte rensa.",D()}
)}
}
();
else if("rensa-nej"===c)A=!1,D();
else if("byt-person"===c){var d=T();
d&&d.token&&E({action:"logout",token:d.token}
).catch(function(){}
),M(),location.reload()}
else"sok-historik"===c?J(!1):"sok-historik-fler"===c?J(!0):"auto-lampa"===c&&(t.preventDefault(),localStorage.setItem(k,Q()?"0":"1"),X())}
else{!function(t){t.target.closest('[data-akt="plocka"], [data-akt="plocka-ja"], [data-akt="angra"], [data-akt="angra-ja"], [data-akt="oppna-plockorder"], [data-akt="plockorder-plocka"], [data-akt="plockorder-ja"]')&&!T()&&(t.preventDefault(),t.stopPropagation(),K("Logga in för att markera plockad."))}
(t),function(t){t.target.closest('[data-akt="plock-ny"], [data-akt="plock-anvand"], [data-akt="plock-fil"], [data-akt="plock-bild"], [data-akt="plock-las"]')&&!function(){var t=T();
return!(!t||!t.anvandare||"admin"!==t.anvandare.roll)}
()&&(t.preventDefault(),t.stopPropagation(),K("Logga in som admin för att ändra plocklistan."))}
(t),function(t){if(t.target.closest('[data-akt="spara-operator"]')){var e=T();
if(e)if(t.preventDefault(),t.stopPropagation(),e.anvandare&&"gemensam"===e.anvandare.typ){var a=document.getElementById("operator-namn"),n=a?String(a.value||"").trim():"";
n&&E({action:"bytNamn",namn:n}
).then(function(t){t&&t.ok?(e.anvandare=t.anvandare,L(e),localStorage.setItem("fack-operator",t.anvandare.namn),location.reload()):alert(t&&t.message||"Kunde inte spara namnet.")}
).catch(function(t){alert(t.message||"Kunde inte spara namnet.")}
)}
else alert("Namnet på ett personligt konto kan bara admin ändra.")}
}
(t),function(t){t.target.closest('[data-akt="ficklampa"]')&&(v&&v.pausaManuell(),$&&(t.preventDefault(),t.stopPropagation(),et(!1)))}
(t)}
}
,!0),document.addEventListener("change",function(t){var e=t.target;
e&&e.getAttribute&&("auto-lampa"===e.getAttribute("data-auth")&&"checkbox"===e.type&&(localStorage.setItem(k,e.checked?"1":"0"),X()),"rensa-plocklogg"!==e.id&&"rensa-plockstatus"!==e.id&&"rensa-fack"!==e.id||V())}
),document.addEventListener("keydown",function(t){"Enter"===t.key&&t.target&&"historik-q"===t.target.id&&(t.preventDefault(),J(!1))}
),window.PickrTorchAuto&&(v=window.PickrTorchAuto.skapa(),rt());
var e=Number(localStorage.getItem(p)||0);
e>Date.now()&&_(Math.ceil((e-Date.now())/1e3)),W()}
}
function G(t,e,a){e.length?t.innerHTML=e.map(function(t){return'<article class="order"><h2>'+j(t.ordernr)+"</h2><p>"+j(t.handelse)+" · "+j(t.operator)+'</p><p class="led">'+j(t.tid)+(t.fack?" · "+j(t.fack):"")+"</p></article>"}
).join("")+(a?'<button type="button" class="pappers" data-auth="sok-historik-fler">Visa fler</button>':""):t.innerHTML="<p>Ingen historik.</p>"}
function J(t){var e=document.getElementById("historik-q"),a=document.getElementById("historik-svar"),n=e?String(e.value||"").trim():"";
n&&a&&(t&&n===d||(c=0,d=n),E({action:"sokHistorik",q:n,limit:50,offset:c,inklArkiv:!0}
).then(function(e){if(e&&e.ok){var n=e.traffar||[];
if(t&&c>0){for(var r=a.querySelectorAll("article.order"),i="",o=0;
o<r.length;
o++)i+=r[o].outerHTML;
a.innerHTML=i,G(a,[],!1),a.innerHTML=i+n.map(function(t){return'<article class="order"><h2>'+j(t.ordernr)+"</h2><p>"+j(t.handelse)+" · "+j(t.operator)+'</p><p class="led">'+j(t.tid)+(t.fack?" · "+j(t.fack):"")+"</p></article>"}
).join("")+(e.fler?'<button type="button" class="pappers" data-auth="sok-historik-fler">Visa fler</button>':"")}
else G(a,n,!!e.fler);
c+=n.length}
else a.innerHTML='<p class="fel">'+j(e&&e.message||"Kunde inte söka.")+"</p>"}
).catch(function(t){a.innerHTML='<p class="fel">'+j(t.message)+"</p>"}
))}
function Q(){return"0"!==localStorage.getItem(k)}
function X(){var t=document.getElementById("auto-lampa-val");
if(t){var e=Q();
t.setAttribute("aria-pressed",e?"true":"false"),t.classList.toggle("pa",e),t.classList.toggle("av",!e);
var a=t.querySelector(".auto-lampa-lage");
a&&(a.textContent=e?"PÅ":"AV");
var n=t.querySelector(".auto-lampa-ruta");
n&&(n.classList.toggle("checked",e),n.setAttribute("data-checked",e?"1":"0"))}
}
function Z(){var t=document.getElementById("video"),e=t&&t.srcObject&&t.srcObject.getVideoTracks&&t.srcObject.getVideoTracks()[0];
if(!e)return null;
try{var a=e.getCapabilities?e.getCapabilities():null;
if(!a||!a.torch)return null}
catch(t){return null}
return e}
function Y(t){var e=document.querySelector('[data-akt="ficklampa"]');
e&&(t?e.classList.add("pa"):e.classList.remove("pa"))}
function tt(){$=!1,b=0,w=0,v&&v.nyKamerasession(),Y(!1)}
function et(t){var e=Z();
return e&&e.applyConstraints?e.applyConstraints({advanced:[{torch:!!t}
]}
).then(function(){return b=0,w=0,Y($=!!t),!0}
).catch(function(){return b+=1,w=Date.now()+Math.min(3e4,450*Math.pow(2,b)),!1}
):Promise.resolve(!1)}
function at(){var t,e;
if(t=document.getElementById("kamera"),e=document.getElementById("video"),t&&!t.hidden&&e&&e.srcObject){if(y||tt(),y=!0,Q()&&Z()&&!(Date.now()<w)){var a=window.PickrTorchAuto.lumaFranVideo(document.getElementById("video"));
if(null!=a){var n=v.prova(a,Date.now(),{aktiv:!0}
);
"on"!==n&&"off"!==n||et("on"===n).then(function(t){t&&v&&v.bekrafta(n,Date.now())}
)}
}
}
else rt()}
function nt(){window.PickrTorchAuto&&(v||(v=window.PickrTorchAuto.skapa()),m||(y=!0,tt(),m=setInterval(at,900)))}
function rt(){m&&(clearInterval(m),m=0),(y||$)&&($&&et(!1),tt()),y=!1}
window.fetch=function(t,e){if(!function(t){var e=String(t||""),a=I();
return a&&0===e.indexOf(a)||-1!==e.indexOf("script.google.com")||-1!==e.indexOf("googleusercontent.com")}
("string"==typeof t?t:t&&t.url||""))return P(t,e);
var a=e?Object.assign({}
,e):{}
,n={}
;
if("string"==typeof a.body&&a.body)try{n=JSON.parse(a.body)}
catch(t){n={}
}
var r=T();
return n.action&&"login"!==n.action&&r&&(n.token=r.token,a.body=JSON.stringify(n)),u[n.action]&&!r?(K("sparaPlocklista"===n.action?"Logga in som admin för att spara listan.":"Logga in igen."),Promise.resolve(F({ok:!1,code:"auth",message:"Logga in igen."}
))):"sparaPlocklista"!==n.action&&"nyKodAnvandare"!==n.action&&"bytNamnAdmin"!==n.action&&"arkiveraPlocklogg"!==n.action&&"listaAnvandare"!==n.action&&"skapaAnvandare"!==n.action&&"sattAnvandareStatus"!==n.action&&"rensaSenasteTimmen"!==n.action&&"rensaPlocklista"!==n.action&&"angraRensaPlocklista"!==n.action&&"rensaFack"!==n.action&&"historikStats"!==n.action||r&&r.anvandare&&"admin"===r.anvandare.roll?P(t,a):(K("Logga in som admin."),Promise.resolve(F({ok:!1,code:"admin",message:"Bara admin kan göra det."}
)))}
,window.PickrLampa={arPa:function(){return $}
,satt:et,aterstall:tt,felTill:function(){return w}
,timerAktiv:function(){return!!m}
,kameraStart:nt,kameraStop:rt}
,window.PickrTorchKameraStart=nt,window.PickrTorchKameraStop=rt,window.PickrEfterSvar=function(t,e){t&&"auth"===t.code&&u[e]&&(M(),K(t.message||"Logga in igen.")),"sparaInventering"===e&&t&&t.redanPlockade&&t.redanPlockade.length&&function(t){if(t&&t.length){var e=document.getElementById("flash");
if(e){e.className="flash-fel",e.hidden=!1,e.replaceChildren();
var a=document.createElement("p");
a.className="flash-rubrik",a.textContent="Redan plockade";
var n=document.createElement("p");
n.className="flash-id",n.textContent=t.length+" skiva"+(1===t.length?"":"or")+" lämnades orörda.",e.append(a,n),setTimeout(function(){e.hidden=!0}
,2200)}
}
}
(t.redanPlockade)}
,window.PickrEfterRita=W,window.PickrVisaLogin=K,window.PickrInloggad=function(){return!!T()}
,window.PickrAnvandare=function(){var t=T();
return t&&t.anvandare?t.anvandare:null}
,"loading"===document.readyState?document.addEventListener("DOMContentLoaded",q):q()}
(),(()=>{var t=function(t,n){let u=t,p=e[n],k=null,g=0,h=null,v=[],m={}
,y=function(t,e){g=4*u+17,k=function(t){let e=new Array(t);
for(let a=0;
a<t;
a+=1){e[a]=new Array(t);
for(let n=0;
n<t;
n+=1)e[a][n]=null}
return e}
(g),b(0,0),b(g-7,0),b(0,g-7),$(),w(),x(t,e),u>=7&&S(t),null==h&&(h=B(u,p,v)),A(h,e)}
,b=function(t,e){for(let a=-1;
a<=7;
a+=1)if(!(t+a<=-1||g<=t+a))for(let n=-1;
n<=7;
n+=1)e+n<=-1||g<=e+n||(k[t+a][e+n]=0<=a&&a<=6&&(0==n||6==n)||0<=n&&n<=6&&(0==a||6==a)||2<=a&&a<=4&&2<=n&&n<=4)}
,w=function(){for(let t=8;
t<g-8;
t+=1)null==k[t][6]&&(k[t][6]=t%2==0);
for(let t=8;
t<g-8;
t+=1)null==k[6][t]&&(k[6][t]=t%2==0)}
,$=function(){let t=a.getPatternPosition(u);
for(let e=0;
e<t.length;
e+=1)for(let a=0;
a<t.length;
a+=1){let n=t[e],r=t[a];
if(null==k[n][r])for(let t=-2;
t<=2;
t+=1)for(let e=-2;
e<=2;
e+=1)k[n+t][r+e]=-2==t||2==t||-2==e||2==e||0==t&&0==e}
}
,S=function(t){let e=a.getBCHTypeNumber(u);
for(let a=0;
a<18;
a+=1){let n=!t&&1==(e>>a&1);
k[Math.floor(a/3)][a%3+g-8-3]=n}
for(let a=0;
a<18;
a+=1){let n=!t&&1==(e>>a&1);
k[a%3+g-8-3][Math.floor(a/3)]=n}
}
,x=function(t,e){let n=p<<3|e,r=a.getBCHTypeInfo(n);
for(let e=0;
e<15;
e+=1){let a=!t&&1==(r>>e&1);
e<6?k[e][8]=a:e<8?k[e+1][8]=a:k[g-15+e][8]=a}
for(let e=0;
e<15;
e+=1){let a=!t&&1==(r>>e&1);
e<8?k[8][g-e-1]=a:e<9?k[8][15-e-1+1]=a:k[8][15-e-1]=a}
k[g-8][8]=!t}
,A=function(t,e){let n=-1,r=g-1,i=7,o=0,s=a.getMaskFunction(e);
for(let e=g-1;
e>0;
e-=2)for(6==e&&(e-=1);
;
){for(let a=0;
a<2;
a+=1)if(null==k[r][e-a]){let n=!1;
o<t.length&&(n=1==(t[o]>>>i&1)),s(r,e-a)&&(n=!n),k[r][e-a]=n,i-=1,-1==i&&(o+=1,i=7)}
if(r+=n,r<0||g<=r){r-=n,n=-n;
break}
}
}
,B=function(t,e,n){let s=i.getRSBlocks(t,e),l=o();
for(let e=0;
e<n.length;
e+=1){let r=n[e];
l.put(r.getMode(),4),l.put(r.getLength(),a.getLengthInBits(r.getMode(),t)),r.write(l)}
let c=0;
for(let t=0;
t<s.length;
t+=1)c+=s[t].dataCount;
if(l.getLengthInBits()>8*c)throw"code length overflow. ("+l.getLengthInBits()+">"+8*c+")";
for(l.getLengthInBits()+4<=8*c&&l.put(0,4);
l.getLengthInBits()%8!=0;
)l.putBit(!1);
for(;
!(l.getLengthInBits()>=8*c||(l.put(236,8),l.getLengthInBits()>=8*c));
)l.put(17,8);
return function(t,e){let n=0,i=0,o=0,s=new Array(e.length),l=new Array(e.length);
for(let c=0;
c<e.length;
c+=1){let d=e[c].dataCount,u=e[c].totalCount-d;
i=Math.max(i,d),o=Math.max(o,u),s[c]=new Array(d);
for(let e=0;
e<s[c].length;
e+=1)s[c][e]=255&t.getBuffer()[e+n];
n+=d;
let p=a.getErrorCorrectPolynomial(u),f=r(s[c],p.getLength()-1).mod(p);
l[c]=new Array(p.getLength()-1);
for(let t=0;
t<l[c].length;
t+=1){let e=t+f.getLength()-l[c].length;
l[c][t]=e>=0?f.getAt(e):0}
}
let c=0;
for(let t=0;
t<e.length;
t+=1)c+=e[t].totalCount;
let d=new Array(c),u=0;
for(let t=0;
t<i;
t+=1)for(let a=0;
a<e.length;
a+=1)t<s[a].length&&(d[u]=s[a][t],u+=1);
for(let t=0;
t<o;
t+=1)for(let a=0;
a<e.length;
a+=1)t<l[a].length&&(d[u]=l[a][t],u+=1);
return d}
(l,s)}
;
m.addData=function(t,e){let a=null;
switch(e=e||"Byte"){case"Numeric":a=s(t);
break;
case"Alphanumeric":a=l(t);
break;
case"Byte":a=c(t);
break;
case"Kanji":a=d(t);
break;
default:throw"mode:"+e}
v.push(a),h=null}
,m.isDark=function(t,e){if(t<0||g<=t||e<0||g<=e)throw t+","+e;
return k[t][e]}
,m.getModuleCount=function(){return g}
,m.make=function(){if(u<1){let t=1;
for(;
t<40;
t++){let e=i.getRSBlocks(t,p),n=o();
for(let e=0;
e<v.length;
e++){let r=v[e];
n.put(r.getMode(),4),n.put(r.getLength(),a.getLengthInBits(r.getMode(),t)),r.write(n)}
let r=0;
for(let t=0;
t<e.length;
t++)r+=e[t].dataCount;
if(n.getLengthInBits()<=8*r)break}
u=t}
y(!1,function(){let t=0,e=0;
for(let n=0;
n<8;
n+=1){y(!0,n);
let r=a.getLostPoint(m);
(0==n||t>r)&&(t=r,e=n)}
return e}
())}
,m.createTableTag=function(t,e){t=t||2;
let a="";
a+='<table style="',a+=" border-width: 0px; border-style: none;",a+=" border-collapse: collapse;",a+=" padding: 0px; margin: "+(e=typeof e>"u"?4*t:e)+"px;",a+='">',a+="<tbody>";
for(let e=0;
e<m.getModuleCount();
e+=1){a+="<tr>";
for(let n=0;
n<m.getModuleCount();
n+=1)a+='<td style="',a+=" border-width: 0px; border-style: none;",a+=" border-collapse: collapse;",a+=" padding: 0px; margin: 0px;",a+=" width: "+t+"px;",a+=" height: "+t+"px;",a+=" background-color: ",a+=m.isDark(e,n)?"#000000":"#ffffff",a+=";",a+='"/>';
a+="</tr>"}
return a+="</tbody>",a+="</table>",a}
,m.createSvgTag=function(t,e,a,n){let r={}
;
"object"==typeof arguments[0]&&(r=arguments[0],t=r.cellSize,e=r.margin,a=r.alt,n=r.title),t=t||2,e=typeof e>"u"?4*t:e,(a="string"==typeof a?{text:a}
:a||{}
).text=a.text||null,a.id=a.text?a.id||"qrcode-description":null,(n="string"==typeof n?{text:n}
:n||{}
).text=n.text||null,n.id=n.text?n.id||"qrcode-title":null;
let i,o,s,l,c,d=m.getModuleCount()*t+2*e,u="";
for(c="l"+t+",0 0,"+t+" -"+t+",0 0,-"+t+"z ",u+='<svg version="1.1" xmlns="http://www.w3.org/2000/svg"',u+=r.scalable?"":' width="'+d+'px" height="'+d+'px"',u+=' viewBox="0 0 '+d+" "+d+'" ',u+=' preserveAspectRatio="xMinYMin meet"',u+=n.text||a.text?' role="img" aria-labelledby="'+C([n.id,a.id].join(" ").trim())+'"':"",u+=">",u+=n.text?'<title id="'+C(n.id)+'">'+C(n.text)+"</title>":"",u+=a.text?'<description id="'+C(a.id)+'">'+C(a.text)+"</description>":"",u+='<rect width="100%" height="100%" fill="white" cx="0" cy="0"/>',u+='<path d="',s=0;
s<m.getModuleCount();
s+=1)for(l=s*t+e,i=0;
i<m.getModuleCount();
i+=1)m.isDark(s,i)&&(o=i*t+e,u+="M"+o+","+l+c);
return u+='" stroke="transparent" fill="black"/>',u+="</svg>",u}
,m.createDataURL=function(t,e){t=t||2,e=typeof e>"u"?4*t:e;
let a=m.getModuleCount()*t+2*e,n=e,r=a-e;
return f(a,a,function(e,a){if(n<=e&&e<r&&n<=a&&a<r){let r=Math.floor((e-n)/t),i=Math.floor((a-n)/t);
return m.isDark(i,r)?0:1}
return 1}
)}
,m.createImgTag=function(t,e,a){t=t||2,e=typeof e>"u"?4*t:e;
let n=m.getModuleCount()*t+2*e,r="";
return r+="<img",r+=' src="',r+=m.createDataURL(t,e),r+='"',r+=' width="',r+=n,r+='"',r+=' height="',r+=n,r+='"',a&&(r+=' alt="',r+=C(a),r+='"'),r+="/>",r}
;
let C=function(t){let e="";
for(let a=0;
a<t.length;
a+=1){let n=t.charAt(a);
switch(n){case"<":e+="&lt;";
break;
case">":e+="&gt;";
break;
case"&":e+="&amp;";
break;
case'"':e+="&quot;";
break;
default:e+=n}
}
return e}
;
return m.createASCII=function(t,e){if((t=t||1)<2)return function(t){t=typeof t>"u"?2:t;
let e,a,n,r,i,o=1*m.getModuleCount()+2*t,s=t,l=o-t,c={"██":"█","█ ":"▀"," █":"▄","  ":" "}
,d={"██":"▀","█ ":"▀"," █":" ","  ":" "}
,u="";
for(e=0;
e<o;
e+=2){for(n=Math.floor((e-s)/1),r=Math.floor((e+1-s)/1),a=0;
a<o;
a+=1)i="█",s<=a&&a<l&&s<=e&&e<l&&m.isDark(n,Math.floor((a-s)/1))&&(i=" "),s<=a&&a<l&&s<=e+1&&e+1<l&&m.isDark(r,Math.floor((a-s)/1))?i+=" ":i+="█",u+=t<1&&e+1>=l?d[i]:c[i];
u+="\n"}
return o%2&&t>0?u.substring(0,u.length-o-1)+Array(o+1).join("▀"):u.substring(0,u.length-1)}
(e);
t-=1,e=typeof e>"u"?2*t:e;
let a,n,r,i,o=m.getModuleCount()*t+2*e,s=e,l=o-e,c=Array(t+1).join("██"),d=Array(t+1).join("  "),u="",p="";
for(a=0;
a<o;
a+=1){for(r=Math.floor((a-s)/t),p="",n=0;
n<o;
n+=1)i=1,s<=n&&n<l&&s<=a&&a<l&&m.isDark(r,Math.floor((n-s)/t))&&(i=0),p+=i?c:d;
for(r=0;
r<t;
r+=1)u+=p+"\n"}
return u.substring(0,u.length-1)}
,m.renderTo2dContext=function(t,e){e=e||2;
let a=m.getModuleCount();
for(let n=0;
n<a;
n++)for(let r=0;
r<a;
r++)t.fillStyle=m.isDark(n,r)?"black":"white",t.fillRect(r*e,n*e,e,e)}
,m}
;
t.stringToBytes=function(t){let e=[];
for(let a=0;
a<t.length;
a+=1){let n=t.charCodeAt(a);
e.push(255&n)}
return e}
,t.createStringToBytes=function(t,e){let a=function(){let a=p(t),n=function(){let t=a.read();
if(-1==t)throw"eof";
return t}
,r=0,i={}
;
for(;
;
){let t=a.read();
if(-1==t)break;
let e=n(),o=n()<<8|n();
i[String.fromCharCode(t<<8|e)]=o,r+=1}
if(r!=e)throw r+" != "+e;
return i}
();
return function(t){let e=[];
for(let n=0;
n<t.length;
n+=1){let r=t.charCodeAt(n);
if(r<128)e.push(r);
else{let r=a[t.charAt(n)];
"number"==typeof r?(255&r)==r?e.push(r):(e.push(r>>>8),e.push(255&r)):e.push(63)}
}
return e}
}
;
var e={L:1,M:0,Q:3,H:2}
,a=function(){let t=[[],[6,18],[6,22],[6,26],[6,30],[6,34],[6,22,38],[6,24,42],[6,26,46],[6,28,50],[6,30,54],[6,32,58],[6,34,62],[6,26,46,66],[6,26,48,70],[6,26,50,74],[6,30,54,78],[6,30,56,82],[6,30,58,86],[6,34,62,90],[6,28,50,72,94],[6,26,50,74,98],[6,30,54,78,102],[6,28,54,80,106],[6,32,58,84,110],[6,30,58,86,114],[6,34,62,90,118],[6,26,50,74,98,122],[6,30,54,78,102,126],[6,26,52,78,104,130],[6,30,56,82,108,134],[6,34,60,86,112,138],[6,30,58,86,114,142],[6,34,62,90,118,146],[6,30,54,78,102,126,150],[6,24,50,76,102,128,154],[6,28,54,80,106,132,158],[6,32,58,84,110,136,162],[6,26,54,82,110,138,166],[6,30,58,86,114,142,170]],e=1335,a=7973,i={}
,o=function(t){let e=0;
for(;
0!=t;
)e+=1,t>>>=1;
return e}
;
return i.getBCHTypeInfo=function(t){let a=t<<10;
for(;
o(a)-o(e)>=0;
)a^=e<<o(a)-o(e);
return 21522^(t<<10|a)}
,i.getBCHTypeNumber=function(t){let e=t<<12;
for(;
o(e)-o(a)>=0;
)e^=a<<o(e)-o(a);
return t<<12|e}
,i.getPatternPosition=function(e){return t[e-1]}
,i.getMaskFunction=function(t){switch(t){case 0:return function(t,e){return(t+e)%2==0}
;
case 1:return function(t,e){return t%2==0}
;
case 2:return function(t,e){return e%3==0}
;
case 3:return function(t,e){return(t+e)%3==0}
;
case 4:return function(t,e){return(Math.floor(t/2)+Math.floor(e/3))%2==0}
;
case 5:return function(t,e){return t*e%2+t*e%3==0}
;
case 6:return function(t,e){return(t*e%2+t*e%3)%2==0}
;
case 7:return function(t,e){return(t*e%3+(t+e)%2)%2==0}
;
default:throw"bad maskPattern:"+t}
}
,i.getErrorCorrectPolynomial=function(t){let e=r([1],0);
for(let a=0;
a<t;
a+=1)e=e.multiply(r([1,n.gexp(a)],0));
return e}
,i.getLengthInBits=function(t,e){if(1<=e&&e<10)switch(t){case 1:return 10;
case 2:return 9;
case 4:case 8:return 8;
default:throw"mode:"+t}
else if(e<27)switch(t){case 1:return 12;
case 2:return 11;
case 4:return 16;
case 8:return 10;
default:throw"mode:"+t}
else{if(!(e<41))throw"type:"+e;
switch(t){case 1:return 14;
case 2:return 13;
case 4:return 16;
case 8:return 12;
default:throw"mode:"+t}
}
}
,i.getLostPoint=function(t){let e=t.getModuleCount(),a=0;
for(let n=0;
n<e;
n+=1)for(let r=0;
r<e;
r+=1){let i=0,o=t.isDark(n,r);
for(let a=-1;
a<=1;
a+=1)if(!(n+a<0||e<=n+a))for(let s=-1;
s<=1;
s+=1)r+s<0||e<=r+s||0==a&&0==s||o==t.isDark(n+a,r+s)&&(i+=1);
i>5&&(a+=3+i-5)}
for(let n=0;
n<e-1;
n+=1)for(let r=0;
r<e-1;
r+=1){let e=0;
t.isDark(n,r)&&(e+=1),t.isDark(n+1,r)&&(e+=1),t.isDark(n,r+1)&&(e+=1),t.isDark(n+1,r+1)&&(e+=1),(0==e||4==e)&&(a+=3)}
for(let n=0;
n<e;
n+=1)for(let r=0;
r<e-6;
r+=1)t.isDark(n,r)&&!t.isDark(n,r+1)&&t.isDark(n,r+2)&&t.isDark(n,r+3)&&t.isDark(n,r+4)&&!t.isDark(n,r+5)&&t.isDark(n,r+6)&&(a+=40);
for(let n=0;
n<e;
n+=1)for(let r=0;
r<e-6;
r+=1)t.isDark(r,n)&&!t.isDark(r+1,n)&&t.isDark(r+2,n)&&t.isDark(r+3,n)&&t.isDark(r+4,n)&&!t.isDark(r+5,n)&&t.isDark(r+6,n)&&(a+=40);
let n=0;
for(let a=0;
a<e;
a+=1)for(let r=0;
r<e;
r+=1)t.isDark(r,a)&&(n+=1);
return a+=Math.abs(100*n/e/e-50)/5*10,a}
,i}
(),n=function(){let t=new Array(256),e=new Array(256);
for(let e=0;
e<8;
e+=1)t[e]=1<<e;
for(let e=8;
e<256;
e+=1)t[e]=t[e-4]^t[e-5]^t[e-6]^t[e-8];
for(let a=0;
a<255;
a+=1)e[t[a]]=a;
let a={glog:function(t){if(t<1)throw"glog("+t+")";
return e[t]}
,gexp:function(e){for(;
e<0;
)e+=255;
for(;
e>=256;
)e-=255;
return t[e]}
}
;
return a}
(),r=function(t,e){if(typeof t.length>"u")throw t.length+"/"+e;
let a=function(){let a=0;
for(;
a<t.length&&0==t[a];
)a+=1;
let n=new Array(t.length-a+e);
for(let e=0;
e<t.length-a;
e+=1)n[e]=t[e+a];
return n}
(),i={getAt:function(t){return a[t]}
,getLength:function(){return a.length}
,multiply:function(t){let e=new Array(i.getLength()+t.getLength()-1);
for(let a=0;
a<i.getLength();
a+=1)for(let r=0;
r<t.getLength();
r+=1)e[a+r]^=n.gexp(n.glog(i.getAt(a))+n.glog(t.getAt(r)));
return r(e,0)}
,mod:function(t){if(i.getLength()-t.getLength()<0)return i;
let e=n.glog(i.getAt(0))-n.glog(t.getAt(0)),a=new Array(i.getLength());
for(let t=0;
t<i.getLength();
t+=1)a[t]=i.getAt(t);
for(let r=0;
r<t.getLength();
r+=1)a[r]^=n.gexp(n.glog(t.getAt(r))+e);
return r(a,0).mod(t)}
}
;
return i}
,i=function(){let t=[[1,26,19],[1,26,16],[1,26,13],[1,26,9],[1,44,34],[1,44,28],[1,44,22],[1,44,16],[1,70,55],[1,70,44],[2,35,17],[2,35,13],[1,100,80],[2,50,32],[2,50,24],[4,25,9],[1,134,108],[2,67,43],[2,33,15,2,34,16],[2,33,11,2,34,12],[2,86,68],[4,43,27],[4,43,19],[4,43,15],[2,98,78],[4,49,31],[2,32,14,4,33,15],[4,39,13,1,40,14],[2,121,97],[2,60,38,2,61,39],[4,40,18,2,41,19],[4,40,14,2,41,15],[2,146,116],[3,58,36,2,59,37],[4,36,16,4,37,17],[4,36,12,4,37,13],[2,86,68,2,87,69],[4,69,43,1,70,44],[6,43,19,2,44,20],[6,43,15,2,44,16],[4,101,81],[1,80,50,4,81,51],[4,50,22,4,51,23],[3,36,12,8,37,13],[2,116,92,2,117,93],[6,58,36,2,59,37],[4,46,20,6,47,21],[7,42,14,4,43,15],[4,133,107],[8,59,37,1,60,38],[8,44,20,4,45,21],[12,33,11,4,34,12],[3,145,115,1,146,116],[4,64,40,5,65,41],[11,36,16,5,37,17],[11,36,12,5,37,13],[5,109,87,1,110,88],[5,65,41,5,66,42],[5,54,24,7,55,25],[11,36,12,7,37,13],[5,122,98,1,123,99],[7,73,45,3,74,46],[15,43,19,2,44,20],[3,45,15,13,46,16],[1,135,107,5,136,108],[10,74,46,1,75,47],[1,50,22,15,51,23],[2,42,14,17,43,15],[5,150,120,1,151,121],[9,69,43,4,70,44],[17,50,22,1,51,23],[2,42,14,19,43,15],[3,141,113,4,142,114],[3,70,44,11,71,45],[17,47,21,4,48,22],[9,39,13,16,40,14],[3,135,107,5,136,108],[3,67,41,13,68,42],[15,54,24,5,55,25],[15,43,15,10,44,16],[4,144,116,4,145,117],[17,68,42],[17,50,22,6,51,23],[19,46,16,6,47,17],[2,139,111,7,140,112],[17,74,46],[7,54,24,16,55,25],[34,37,13],[4,151,121,5,152,122],[4,75,47,14,76,48],[11,54,24,14,55,25],[16,45,15,14,46,16],[6,147,117,4,148,118],[6,73,45,14,74,46],[11,54,24,16,55,25],[30,46,16,2,47,17],[8,132,106,4,133,107],[8,75,47,13,76,48],[7,54,24,22,55,25],[22,45,15,13,46,16],[10,142,114,2,143,115],[19,74,46,4,75,47],[28,50,22,6,51,23],[33,46,16,4,47,17],[8,152,122,4,153,123],[22,73,45,3,74,46],[8,53,23,26,54,24],[12,45,15,28,46,16],[3,147,117,10,148,118],[3,73,45,23,74,46],[4,54,24,31,55,25],[11,45,15,31,46,16],[7,146,116,7,147,117],[21,73,45,7,74,46],[1,53,23,37,54,24],[19,45,15,26,46,16],[5,145,115,10,146,116],[19,75,47,10,76,48],[15,54,24,25,55,25],[23,45,15,25,46,16],[13,145,115,3,146,116],[2,74,46,29,75,47],[42,54,24,1,55,25],[23,45,15,28,46,16],[17,145,115],[10,74,46,23,75,47],[10,54,24,35,55,25],[19,45,15,35,46,16],[17,145,115,1,146,116],[14,74,46,21,75,47],[29,54,24,19,55,25],[11,45,15,46,46,16],[13,145,115,6,146,116],[14,74,46,23,75,47],[44,54,24,7,55,25],[59,46,16,1,47,17],[12,151,121,7,152,122],[12,75,47,26,76,48],[39,54,24,14,55,25],[22,45,15,41,46,16],[6,151,121,14,152,122],[6,75,47,34,76,48],[46,54,24,10,55,25],[2,45,15,64,46,16],[17,152,122,4,153,123],[29,74,46,14,75,47],[49,54,24,10,55,25],[24,45,15,46,46,16],[4,152,122,18,153,123],[13,74,46,32,75,47],[48,54,24,14,55,25],[42,45,15,32,46,16],[20,147,117,4,148,118],[40,75,47,7,76,48],[43,54,24,22,55,25],[10,45,15,67,46,16],[19,148,118,6,149,119],[18,75,47,31,76,48],[34,54,24,34,55,25],[20,45,15,61,46,16]],a=function(t,e){let a={}
;
return a.totalCount=t,a.dataCount=e,a}
,n={getRSBlocks:function(n,r){let i=function(a,n){switch(n){case e.L:return t[4*(a-1)+0];
case e.M:return t[4*(a-1)+1];
case e.Q:return t[4*(a-1)+2];
case e.H:return t[4*(a-1)+3];
default:return}
}
(n,r);
if(typeof i>"u")throw"bad rs block @ typeNumber:"+n+"/errorCorrectionLevel:"+r;
let o=i.length/3,s=[];
for(let t=0;
t<o;
t+=1){let e=i[3*t+0],n=i[3*t+1],r=i[3*t+2];
for(let t=0;
t<e;
t+=1)s.push(a(n,r))}
return s}
}
;
return n}
(),o=function(){let t=[],e=0,a={getBuffer:function(){return t}
,getAt:function(e){let a=Math.floor(e/8);
return 1==(t[a]>>>7-e%8&1)}
,put:function(t,e){for(let n=0;
n<e;
n+=1)a.putBit(1==(t>>>e-n-1&1))}
,getLengthInBits:function(){return e}
,putBit:function(a){let n=Math.floor(e/8);
t.length<=n&&t.push(0),a&&(t[n]|=128>>>e%8),e+=1}
}
;
return a}
,s=function(t){let e=t,a={getMode:function(){return 1}
,getLength:function(t){return e.length}
,write:function(t){let a=e,r=0;
for(;
r+2<a.length;
)t.put(n(a.substring(r,r+3)),10),r+=3;
r<a.length&&(a.length-r==1?t.put(n(a.substring(r,r+1)),4):a.length-r==2&&t.put(n(a.substring(r,r+2)),7))}
}
,n=function(t){let e=0;
for(let a=0;
a<t.length;
a+=1)e=10*e+r(t.charAt(a));
return e}
,r=function(t){if("0"<=t&&t<="9")return t.charCodeAt(0)-48;
throw"illegal char :"+t}
;
return a}
,l=function(t){let e=t,a={getMode:function(){return 2}
,getLength:function(t){return e.length}
,write:function(t){let a=e,r=0;
for(;
r+1<a.length;
)t.put(45*n(a.charAt(r))+n(a.charAt(r+1)),11),r+=2;
r<a.length&&t.put(n(a.charAt(r)),6)}
}
,n=function(t){if("0"<=t&&t<="9")return t.charCodeAt(0)-48;
if("A"<=t&&t<="Z")return t.charCodeAt(0)-65+10;
switch(t){case" ":return 36;
case"$":return 37;
case"%":return 38;
case"*":return 39;
case"+":return 40;
case"-":return 41;
case".":return 42;
case"/":return 43;
case":":return 44;
default:throw"illegal char :"+t}
}
;
return a}
,c=function(e){let a=t.stringToBytes(e),n={getMode:function(){return 4}
,getLength:function(t){return a.length}
,write:function(t){for(let e=0;
e<a.length;
e+=1)t.put(a[e],8)}
}
;
return n}
,d=function(e){let a=t.stringToBytes;
!function(){let t=a("友");
if(2!=t.length||38726!=(t[0]<<8|t[1]))throw"sjis not supported."}
();
let n=a(e),r={getMode:function(){return 8}
,getLength:function(t){return~~(n.length/2)}
,write:function(t){let e=n,a=0;
for(;
a+1<e.length;
){let n=(255&e[a])<<8|255&e[a+1];
if(33088<=n&&n<=40956)n-=33088;
else{if(!(57408<=n&&n<=60351))throw"illegal char at "+(a+1)+"/"+n;
n-=49472}
n=192*(n>>>8&255)+(255&n),t.put(n,13),a+=2}
if(a<e.length)throw"illegal char at "+(a+1)}
}
;
return r}
,u=function(){let t=[],e={writeByte:function(e){t.push(255&e)}
,writeShort:function(t){e.writeByte(t),e.writeByte(t>>>8)}
,writeBytes:function(t,a,n){a=a||0,n=n||t.length;
for(let r=0;
r<n;
r+=1)e.writeByte(t[r+a])}
,writeString:function(t){for(let a=0;
a<t.length;
a+=1)e.writeByte(t.charCodeAt(a))}
,toByteArray:function(){return t}
,toString:function(){let e="";
e+="[";
for(let a=0;
a<t.length;
a+=1)a>0&&(e+=","),e+=t[a];
return e+="]",e}
}
;
return e}
,p=function(t){let e=t,a=0,n=0,r=0,i={read:function(){for(;
r<8;
){if(a>=e.length){if(0==r)return-1;
throw"unexpected end of file./"+r}
let t=e.charAt(a);
if(a+=1,"="==t)return r=0,-1;
t.match(/^\s$/)||(n=n<<6|o(t.charCodeAt(0)),r+=6)}
let t=n>>>r-8&255;
return r-=8,t}
}
,o=function(t){if(65<=t&&t<=90)return t-65;
if(97<=t&&t<=122)return t-97+26;
if(48<=t&&t<=57)return t-48+52;
if(43==t)return 62;
if(47==t)return 63;
throw"c:"+t}
;
return i}
,f=function(t,e,a){let n=function(t,e){let a=t,n=e,r=new Array(t*e),i={setPixel:function(t,e,n){r[e*a+t]=n}
,write:function(t){t.writeString("GIF87a"),t.writeShort(a),t.writeShort(n),t.writeByte(128),t.writeByte(0),t.writeByte(0),t.writeByte(0),t.writeByte(0),t.writeByte(0),t.writeByte(255),t.writeByte(255),t.writeByte(255),t.writeString(","),t.writeShort(0),t.writeShort(0),t.writeShort(a),t.writeShort(n),t.writeByte(0);
let e=o(2);
t.writeByte(2);
let r=0;
for(;
e.length-r>255;
)t.writeByte(255),t.writeBytes(e,r,255),r+=255;
t.writeByte(e.length-r),t.writeBytes(e,r,e.length-r),t.writeByte(0),t.writeString(";")}
}
,o=function(t){let e=1<<t,a=1+(1<<t),n=t+1,i=s();
for(let t=0;
t<e;
t+=1)i.add(String.fromCharCode(t));
i.add(String.fromCharCode(e)),i.add(String.fromCharCode(a));
let o=u(),l=function(t){let e=t,a=0,n=0,r={write:function(t,r){if(t>>>r)throw"length over";
for(;
a+r>=8;
)e.writeByte(255&(t<<a|n)),r-=8-a,t>>>=8-a,n=0,a=0;
n|=t<<a,a+=r}
,flush:function(){a>0&&e.writeByte(n)}
}
;
return r}
(o);
l.write(e,n);
let c=0,d=String.fromCharCode(r[c]);
for(c+=1;
c<r.length;
){let t=String.fromCharCode(r[c]);
c+=1,i.contains(d+t)?d+=t:(l.write(i.indexOf(d),n),i.size()<4095&&(i.size()==1<<n&&(n+=1),i.add(d+t)),d=t)}
return l.write(i.indexOf(d),n),l.write(a,n),l.flush(),o.toByteArray()}
,s=function(){let t={}
,e=0,a={add:function(n){if(a.contains(n))throw"dup key:"+n;
t[n]=e,e+=1}
,size:function(){return e}
,indexOf:function(e){return t[e]}
,contains:function(e){return typeof t[e]<"u"}
}
;
return a}
;
return i}
(t,e);
for(let r=0;
r<e;
r+=1)for(let e=0;
e<t;
e+=1)n.setPixel(e,r,a(e,r));
let r=u();
n.write(r);
let i=function(){let t=0,e=0,a=0,n="",r={}
,i=function(t){n+=String.fromCharCode(o(63&t))}
,o=function(t){if(t<0)throw"n:"+t;
if(t<26)return 65+t;
if(t<52)return t-26+97;
if(t<62)return t-52+48;
if(62==t)return 43;
if(63==t)return 47;
throw"n:"+t}
;
return r.writeByte=function(n){for(t=t<<8|255&n,e+=8,a+=1;
e>=6;
)i(t>>>e-6),e-=6}
,r.flush=function(){if(e>0&&(i(t<<6-e),t=0,e=0),a%3!=0){let t=3-a%3;
for(let e=0;
e<t;
e+=1)n+="="}
}
,r.toString=function(){return n}
,r}
(),o=r.toByteArray();
for(let t=0;
t<o.length;
t+=1)i.writeByte(o[t]);
return i.flush(),"data:image/gif;base64,"+i}
,k=t;
function g(t){let e=String(t??"").trim();
return e.startsWith("'")&&(e=e.slice(1).trim()),e}
function h(t){return/^\d{8}$/.test(g(t))}
function v(t){return/^\d{2,3}$/.test(g(t))}
function m(t,e){let a=g(t),n=g(e);
return h(a)&&v(n)?`${a}-${n}`:""}
function y(t=new Date){let e=new Intl.DateTimeFormat("sv-SE",{timeZone:"Europe/Stockholm",year:"numeric",month:"2-digit",day:"2-digit",hour:"2-digit",minute:"2-digit",second:"2-digit",hourCycle:"h23"}
).formatToParts(t),a={}
;
for(let t of e)a[t.type]=t.value;
return`${a.year}-${a.month}-${a.day} ${a.hour}:${a.minute}:${a.second}`}
function b(t){return{tid:g(t.tid),fack:g(t.fack),ordernr:g(t.ordernr),pos:g(t.pos),id:g(t.id),serienr:g(t.serienr),status:g(t.status),uttagen_tid:g(t.uttagen_tid),flagga:g(t.flagga)}
}
function w(t,e){return{ok:!1,code:t,message:e}
}
function $(t){let e,a=String(t||""),n=/(?:^|\D)(\d{8})-(\d{2,3})(?!\d)/g,r=[];
for(;
e=n.exec(a);
)r.push({ordernr:e[1],pos:e[2],id:`${e[1]}-${e[2]}`}
);
let i=[...new Map(r.map(t=>[t.id,t])).values()];
if(1!==i.length)return null;
let o=i[0],s=a.replace(o.id,"");
return/(?:^|\D)\d{8}(?!\d)/.test(s)?null:o}
function S(t,e){if(!t||!t.length||!e)return null;
let a=[];
for(let e of t){let t=String(e.symbol??e.text??"");
for(let n of t)a.push({symbol:n,confidence:Number(e.confidence)}
)}
let n=a.map(t=>t.symbol).join("").indexOf(e);
return n<0?null:a.slice(n,n+e.length)}
function x(t){let e=Number(t);
return Number.isFinite(e)?e:-1}
function A(t,e){return(t||[]).some(t=>g(t.text)===e&&x(t.confidence)>=90)}
function B(t,e){if(!t||t.length!==e)return-1;
let a=0;
for(let e of t){if(!(e.confidence>=85))return-1;
a+=e.confidence}
return a/t.length}
function C(t,e){return t.tid===e.tid?0:t.tid<e.tid?1:-1}
function I(t,e,a){let n=g(e&&e.serienr),r=g(e&&e.ordernr),i=g(e&&e.pos),o=g(e&&e.tid),s=g(e&&e.fack);
if(!n&&!r&&!o)return w("validering","Skanna etiketten eller skriv numret.");
if(r&&!h(r))return w("validering","Ordernumret måste vara exakt 8 siffror.");
if(i&&!v(i))return w("validering","Positionen måste vara 2 eller 3 siffror.");
let l=t||[],c=l.filter(t=>"i fack"===g(t.status)),d=c.slice();
if(o&&(d=d.filter(t=>g(t.tid)===o)),s&&(o||n)&&(d=d.filter(t=>g(t.fack)===s)),n){let t=d.filter(t=>g(t.serienr)===n);
d=t.length?t:r&&i?c.filter(t=>g(t.ordernr)===r&&g(t.pos)===i):[]}
else!o&&r&&i?d=d.filter(t=>g(t.ordernr)===r&&g(t.pos)===i):!o&&r&&(d=d.filter(t=>g(t.ordernr)===r));
if(1===d.length){let t={...b(d[0]),status:"uttagen",uttagen_tid:a}
;
return d[0].radnummer&&(t.radnummer=d[0].radnummer),{ok:!0,rad:t}
}
if(d.length>1)return{ok:!1,code:"flera",message:"Flera skivor matchar. Välj en.",traffar:d.map(b)}
;
let u=l.filter(t=>"uttagen"===g(t.status)&&(n&&g(t.serienr)===n||!n&&r&&i&&g(t.ordernr)===r&&g(t.pos)===i||!n&&!i&&r&&g(t.ordernr)===r));
if(u.length){let t=u.map(b).sort(C)[0];
return{ok:!1,code:"redan",message:"Skivan är redan uttagen.",fack:t.fack,ordernr:t.ordernr,pos:t.pos,id:t.id,serienr:t.serienr,uttagen_tid:t.uttagen_tid}
}
return w("saknas","Ingen skiva i fack matchar.")}
function T(t){try{let e=new URL(g(t));
return"https:"===e.protocol&&/\/exec$/.test(e.pathname)&&("script.google.com"===e.hostname||e.hostname.endsWith(".googleusercontent.com"))}
catch{return!1}
}
function L(t){let e=g(t.serienr),a=g(t.ordernr),n=g(t.pos),r=g(t.id)||m(a,n);
return e&&r?{serienr:e,ordernr:a,pos:n,id:r}
:null}
function M(t){!t||!t.bananShot||(t.fack=t.bananFore||"",t.bananShot=!1,t.bananFore="")}
function F(t,e){t.inventering&&(t.bananShot&&"Banan"===t.fack||(t.invBesokta.has(t.fack)||t.invBesokta.set(t.fack,new Set),t.invBesokta.get(t.fack).add(e)))}
function P(t,e,a){let n=t.seddaIFack.get(e);
n||(n=new Set,t.seddaIFack.set(e,n)),n.add(a)}
function E(t,{text:e,format:a,nu:n,nuMs:r,manuell:m}
){let q=function(t){let e=g(t);
if(e.length>=2&&"*"===e.charAt(0)&&"*"===e.charAt(e.length-1)&&(e=e.slice(1,-1).trim()),function(t){return/^bana[n]?$/i.test(g(t))}
(e))return{kod:"Banan",w:!1}
;
let a=/^[Ww](\d{1,4})$/.exec(e);
return a?{kod:a[1],w:!0}
:{kod:e,w:!1}
}
(e),i=q.kod,w=!!q.w;
if(!i||i.length>200)return{typ:"tom"}
;
let o=Number.isFinite(r)?r:0;
if((t.ignoreraTill.get(i)||0)>o)return{typ:"tyst",orsak:"hall"}
;
if(!m&&!w&&"Banan"!==i&&/^\d{1,4}$/.test(i))return{typ:"tyst",orsak:"ej-w-fack"}
;
t.ignoreraTill.set(i,o+(/^\d{7}$/.test(i)?2500:900));
let s,l=function(t){return String(t||"").toLowerCase().replace(/[^a-z0-9]/g,"")}
(a),c=t.mappning.get(i);
if(s="Banan"===i?"fack":c||/^\d{7}$/.test(i)?"skiva":/^\d{1,4}$/.test(i)||t.kandaFack.has(i)||t.vantarFack?"fack":t.fack?"skiva":"vantar","fack"===s){if(t.fack===i&&("Banan"!==i||!t.bananShot))return{typ:"tyst",orsak:"samma-fack"}
;
let e=t.bananShot?t.bananFore:t.fack,a=e&&!t.inventering&&e!==i?function(t,e){if(!e)return{fack:"",sedda:[],rader:[]}
;
let a=t.seddaIFack.get(e)||new Set;
if(!a.size)return{fack:e,sedda:[],rader:[]}
;
let n=[];
for(let r of t.iFack)if(r.fack===e&&"i fack"===r.status&&r.serienr){if(a.has(r.serienr)){"saknas?"===r.flagga&&(r.flagga="");
continue}
"saknas?"!==r.flagga&&(r.flagga="saknas?",n.push(r))}
return{fack:e,sedda:[...a],rader:n}
}
(t,e):{fack:"",sedda:[],rader:[]}
;
return t.bananShot=!1,t.bananFore="",t.inventering&&!t.invBesokta.has(i)&&t.invBesokta.set(i,new Set),t.fack=i,t.vantarFack=!1,t.kandaFack.add(i),l&&!t.fackFormat&&(t.fackFormat=l),t.hanteraSen=t.hanteraSen.filter(t=>t.kod!==i),t.seddaIFack.has(i)||t.seddaIFack.set(i,new Set),{typ:"fack",fack:i,lamna:e,saknas:a}
}
if("vantar"===s||!t.fack)return{typ:"behover-fack",kod:i,meddelande:"Skanna facket först."}
;
let d=t.iFack.find(t=>t.serienr===i&&"i fack"===t.status);
if(d&&d.fack===t.fack)return t.seddaSession.add(i),P(t,t.fack,i),F(t,i),t.bananShot&&M(t),{typ:"redan",kod:i,fack:d.fack,meddelande:`${i} ligger redan i fack ${d.fack}.`}
;
if(d&&d.fack!==t.fack){if(t.inventering){let e=d.fack;
return d.fack=t.fack,t.seddaSession.add(i),P(t,t.fack,i),F(t,i),t.bananShot&&M(t),{typ:"flyttad",rad:d,fran:e,kod:i}
}
return{typ:"dubblett",kod:i,fack:d.fack,meddelande:`Dubblett: ${i} ligger redan i fack ${d.fack} — inget ändrat`}
}
if(t.seddaSession.has(i))return{typ:"tyst",orsak:"session"}
;
l&&!t.serieFormat&&(t.serieFormat=l),t.seddaSession.add(i),P(t,t.fack,i),t.hanteraSen=t.hanteraSen.filter(t=>t.kod!==i);
let u=!c,p={tid:n,fack:t.fack,ordernr:c?c.ordernr:"",pos:c?c.pos:"",id:c?c.id:"",serienr:i,status:"i fack",uttagen_tid:"",flagga:u?"ej-lista":""}
;
t.iFack.push(p),F(t,i);
let f=t.fack;
return t.bananShot&&M(t),u?{typ:"sparad",rad:p,utanfor:!0,varning:`Ej på plocklista (sparad i fack ${f})`}
:{typ:"sparad",rad:p}
}
function j(t,{serienr:e,ordernr:a,pos:n,fack:r,nu:i}
){let o=m(a,n),s=g(e);
if(!o||!s)return null;
let l={serienr:s,ordernr:g(a),pos:g(n),id:o}
;
t.mappning.set(s,l),t.hanteraSen=t.hanteraSen.filter(t=>t.kod!==s);
let c=null,d=g(r)||t.fack,u=t.iFack.find(t=>t.serienr===s&&"i fack"===t.status);
return u&&!u.id?(u.ordernr=l.ordernr,u.pos=l.pos,u.id=o,u.flagga="",{post:l,rad:null,uppdaterad:u}
):(d&&!u&&(c={tid:i,fack:d,ordernr:l.ordernr,pos:l.pos,id:o,serienr:s,status:"i fack",uttagen_tid:"",flagga:""}
,t.iFack.push(c),t.seddaSession.add(s),P(t,d,s)),{post:l,rad:c}
)}
var O=new Set(["ordernr","ordernummer","order"]),N=new Set(["pos","position","positionsnr","posnr"]),D=new Set(["id","etikett","etikettid","nummer","ordernrpos"]),R=new Set(["serienr","serienummer","serial","serie","streckkod"]);
function _(t,e){let a=[],n="",r=!1,i=String(t);
for(let t=0;
t<i.length;
t+=1){let o=i[t];
r?'"'===o?'"'===i[t+1]?(n+='"',t+=1):r=!1:n+=o:'"'===o?r=!0:o===e?(a.push(n.trim()),n=""):n+=o}
return a.push(n.trim()),a}
function V(t){let e=/(?:^|\D)(\d{8})-(\d{2,3})(?!\d)/.exec(g(t));
return e?{ordernr:e[1],pos:e[2],id:`${e[1]}-${e[2]}`}
:null}
function K(t){let e=g(t);
return/^\d{8}$/.test(e)?e:""}
function U(t){let e=g(t);
return/^\d{2,3}$/.test(e)?e:""}
function z(t){let e=g(t);
return!e||e.length<2||e.length>80||V(e)||K(e)||U(e)||!/^[A-Za-z0-9][A-Za-z0-9._+/-]*$/.test(e)?"":e}
function H(t,e){for(let a of t){if(!a||a===e.id||a===e.ordernr||a===e.pos)continue;
let t=z(a);
if(t)return t}
return""}
function W(t,e,a){let n=a>=0?z(e[a]):"";
return{...t,serienr:n||(e?H(e,t):"")}
}
function q(t,e,a,n){let r=n.pos?n.id:`order:${n.ordernr}`,i={serienr:"",...n}
;
a.has(r)?e.push(`Dubblett i listan: ${i.id}`):(i.serienr&&a.has(`s:${i.serienr}`)&&e.push(`Serienumret ${i.serienr} finns på flera rader.`),a.add(r),i.serienr&&a.add(`s:${i.serienr}`),t.push(i))}
function G(t,e,a){let n=t.filter(t=>!t.pos).length;
return{ok:t.length>0,rader:t,varningar:e,ofullstandiga:n,meta:a||{}
}
}
function J(t){return/^ja$/i.test(g(t))}
function Q(t){let e=g(t),a=/^(\d+)\s*(?:[×xX]\s*\d+\s*[×xX]\s*\d+\s*)?([A-Za-z])?/.exec(e);
return a?a[2]?`${a[1]} ${a[2].toUpperCase()}`:a[1]:e}
function X(t){let e=g(t),a=/(?:L[åa]da\s*\([^)]*\)\s*:|Sammanfattning l[åa]dval:)\s*(\d+)\s*(?:[×xX]\s*|\s+)(\d+)\s*(?:[×xX]\s*|\s+)(\d+)(?:\s*mm)?\s*(?:[—–-]\s*h[öo]jdklass\s*)?([A-Za-z])?/i.exec(e);
if(!a)return null;
let n=(a[4]||"").toUpperCase();
return{lada:n?`${a[1]} × ${a[2]} × ${a[3]} ${n}`:`${a[1]} × ${a[2]} × ${a[3]}`,ladaKort:n?`${a[1]} ${n}`:a[1]}
}
function Z(t){let e=/^(\d{8})\s+(\d{2,3})\s+(\d{7})\s+(\d{10})\s+(.+?)\s+(Ja|Nej)\s*$/i.exec(g(t));
if(!e)return null;
let a=e[5].trim(),n=/^(.*\S)\s+(\d+(?:[.,]\d+)?)\s+(\d+(?:[.,]\d+)?)$/.exec(a);
return{ordernr:e[1],pos:e[2],id:`${e[1]}-${e[2]}`,serienr:e[3],beskrivning:n?n[1]:a,langd:n?n[2].replace(",","."):"",bredd:n?n[3].replace(",","."):"",vask:/^ja$/i.test(e[6])?"Ja":"Nej",lada:"",ladaKort:""}
}
function Y(t){let e=[],a=[],n=new Set,r=(t||[]).map(t=>(t||[]).map(t=>g(t))).filter(t=>t.some(t=>t));
if(!r.length)return{ok:!1,rader:[],varningar:["Ingen text att läsa."],ofullstandiga:0}
;
let i=0,o=-1,s=-1,l=-1,c=-1,d=-1,u=-1,p=-1,f=-1,k=-1;
(function(t){return t.some(t=>/[A-Za-zÅÄÖåäö]{2,}/.test(t))}
)(r[0])&&(i=1,r[0].forEach((t,e)=>{let a=function(t){return g(t).toLowerCase().replace(/[åä]/g,"a").replace(/ö/g,"o").replace(/[\s._\-]/g,"")}
(t).replace(/[()]/g,"");
R.has(a)&&c<0?c=e:D.has(a)&&l<0?l=e:O.has(a)&&o<0?o=e:N.has(a)&&s<0?s=e:("vask"===a||"vaska"===a)&&d<0?d=e:("lada"===a||"ladstorlek"===a)&&u<0?u=e:("beskrivning"===a||"text"===a)&&p<0?p=e:("langd"===a||"langdmm"===a||a.startsWith("langd"))&&f<0?f=e:("bredd"===a||"breddmm"===a||a.startsWith("bredd"))&&k<0&&(k=e)}
));
for(let t=i;
t<r.length;
t+=1){let i=r[t],h=[];
if(l>=0&&i[l]){let t=V(i[l]);
t?h.push(t):K(i[l])&&h.push({ordernr:i[l],pos:"",id:i[l]}
)}
else if(o>=0&&K(i[o])){let t=s>=0?U(i[s]):"",e=i[o];
h.push(t?{ordernr:e,pos:t,id:`${e}-${t}`}
:{ordernr:e,pos:"",id:e}
)}
else{let t=[];
if(i.forEach(e=>{let a=V(e);
a&&t.push(a)}
),t.length)h.push(...t);
else{let t="",a=-1;
if(i.forEach((e,n)=>{!t&&K(e)&&(t=e,a=n)}
),t){let e="";
for(let t=a+1;
t<i.length;
t+=1)if(U(i[t])){e=i[t];
break}
if(!e){let t=i.find((t,e)=>e!==a&&U(t));
t&&(e=t)}
h.push(e?{ordernr:t,pos:e,id:`${t}-${e}`}
:{ordernr:t,pos:"",id:t}
)}
else i.some(t=>/\d/.test(t))&&e.push(`Hoppar över rad: ${i.filter(Boolean).join(" ")}`)}
}
for(let t of h){let r=W(t,i,c);
d>=0&&i[d]&&(r.vask=J(i[d])?"Ja":/^nej$/i.test(i[d])?"Nej":g(i[d])),p>=0&&i[p]&&(r.beskrivning=i[p]),f>=0&&i[f]&&(r.langd=i[f]),k>=0&&i[k]&&(r.bredd=i[k]),u>=0&&i[u]&&(r.lada=i[u],r.ladaKort=Q(i[u])),q(a,e,n,r)}
}
return!a.length&&!e.length&&e.push("Inga ordernummer hittades."),G(a,e)}
function tt(t){let e,a=function(t){return String(t||"").split(/\r?\n/).map(t=>{let e=g(t).match(/^(\d{8})\s+(\d{2,3})$/);
return e?`${e[1]}-${e[2]}`:t}
).join("\n")}
(t),n=/(?:^|\D)(\d{8})-(\d{2,3})(?!\d)|(?:^|\D)(\d{8})(?!\d)/g,r=[];
for(;
e=n.exec(a);
)e[1]?r.push({index:e.index,ordernr:e[1],pos:e[2],id:`${e[1]}-${e[2]}`}
):r.push({index:e.index,ordernr:e[3],pos:"",id:e[3]}
);
return r}
function et(t){let e=String(t||"").replace(/^\uFEFF/,"").replace(/\u00a0/g," ").split(/\r?\n/).map(t=>t.trim()).filter(t=>t&&!t.startsWith("#"));
if(!e.length)return{ok:!1,rader:[],varningar:["Ingen text att läsa."],ofullstandiga:0}
;
let a=function(t){let e=function(t){let e=[];
for(let a=0;
a<t.length;
a+=1){let n=t[a],r=t[a+1]||"";
/^\d{8}\s+\d{2,3}\s+\d{7}\s+\d{10}\s+/.test(n)&&!/\s(Ja|Nej)$/i.test(n)&&/^(Ja|Nej)$/i.test(r)&&(n=`${n} ${r}`,a+=1),e.push(n)}
return e}
(t);
if(!e.some(t=>Z(t)))return null;
let a=[],n=[],r=new Set,i={plocklistenummer:"",leveransdatum:""}
,o="",s=new Map;
for(let t of e){let e=/Plocklistenummer\s+(\d+)/i.exec(t);
e&&(i.plocklistenummer=e[1]);
let l=/Leveransdatum\s+(\d{4}-\d{2}-\d{2})/i.exec(t);
l&&(i.leveransdatum=l[1]);
let c=/^Order\s+(\d{8})\b/i.exec(t);
c&&(o=c[1]);
let d=Z(t);
if(d){o=d.ordernr,q(n,a,r,d);
continue}
let u=X(t);
u&&o&&s.set(o,u)}
for(let t of n){let e=s.get(t.ordernr);
e&&(t.lada=e.lada,t.ladaKort=e.ladaKort)}
return n.length||a.push("Inga ordernummer hittades."),G(n,a,i)}
(e);
if(a)return a;
let n=function(t){let e=[";","\t",","],a="",n=0;
for(let r of e){let e=t.filter(t=>_(t,r).length>1).length;
e>n&&(n=e,a=r)}
return a?1===t.length?1===n?a:"":n>=Math.ceil(.6*t.length)?a:"":""}
(e);
if(n)return Y(e.map(t=>_(t,n)));
let r=[],i=[],o=new Set;
for(let t of e){let e=tt(t);
for(let a of e){let n=1===e.length?H(t.split(/[\s,;|\t]+/),a):"";
q(i,r,o,{ordernr:a.ordernr,pos:a.pos,id:a.id,serienr:n}
)}
}
return i.length||r.push("Inga ordernummer hittades."),G(i,r)}
function at(t){let e=[],a=new Map;
for(let n of t||[])if(n.iFack)for(let t of n.fack||[]){let r=a.get(t);
r||(r={fack:t,positioner:[],bitar:[]}
,a.set(t,r),e.push(r)),r.positioner.includes(n.pos)||(r.positioner.push(n.pos),r.bitar.push(n))}
return e}
function nt(t,e,a){return(t||[]).some(t=>"uttagen"===g(t.status)&&g(t.ordernr)===e&&g(t.pos)===a)}
function rt(t,e){let a=[],n=new Map,r="";
for(let e of t||[]){let t=g(e.ordernr);
if(!h(t))continue;
!r&&g(e.tid)&&(r=g(e.tid));
let i=n.get(t);
i||(i={ordernr:t,rader:[],lada:"",ladaKort:"",plockadAv:"",plockadTid:"",plockadIso:""}
,n.set(t,i),a.push(i)),!i.plockadAv&&g(e.plockad_av)&&(i.plockadAv=g(e.plockad_av),i.plockadTid=g(e.plockad_tid),i.plockadIso=g(e.plockad_iso)),!i.lada&&g(e.lada)&&(i.lada=g(e.lada),i.ladaKort=g(e.ladaKort)||Q(e.lada));
let o=g(e.pos);
o&&v(o)&&(i.rader.some(t=>t.pos===o)||i.rader.push({pos:o,id:m(t,o),serienr:g(e.serienr),beskrivning:g(e.beskrivning)||je(t,o,"beskrivning"),langd:g(e.langd)||je(t,o,"langd"),bredd:g(e.bredd)||je(t,o,"bredd"),vask:g(e.vask)}
))}
let i=a.map(t=>function(t,e){let a=!!t.plockadAv,n=t.rader.map(n=>{let r=function(t,e,a,n,r){let i=n||["i fack"],o=[],s=g(r);
for(let n of t){if(!i.includes(g(n.status)))continue;
let t=g(n.ordernr)===e&&g(n.pos)===a,r=s&&g(n.serienr)===s;
if(!t&&!r)continue;
let l=g(n.fack);
l&&!o.includes(l)&&o.push(l)}
return o}
(e,t.ordernr,n.pos,a?["i fack","plockad"]:["i fack"],n.serienr),i=r.length>0;
return{pos:n.pos,id:n.id||m(t.ordernr,n.pos),serienr:n.serienr||"",beskrivning:n.beskrivning||"",langd:n.langd||"",bredd:n.bredd||"",vask:J(n.vask),iFack:i,fack:r,uttagen:!i&&nt(e,t.ordernr,n.pos)}
}
),r=!1;
if(!n.length){r=!0;
let a=new Map;
for(let n of e||[]){if("i fack"!==g(n.status)||g(n.ordernr)!==t.ordernr)continue;
let e=g(n.pos);
if(!v(e))continue;
a.has(e)||a.set(e,[]);
let r=g(n.fack);
r&&!a.get(e).includes(r)&&a.get(e).push(r)}
for(let[e,r]of a)n.push({pos:e,id:`${t.ordernr}-${e}`,iFack:!0,fack:r,uttagen:!1}
)}
let i=n.filter(t=>t.iFack).length,o=n.filter(t=>t.vask),s=n.filter(t=>!t.vask),l=!r&&n.length>0&&0===s.length,c="ej";
a||!r&&l||!r&&s.length>0&&s.every(t=>t.iFack)?c="klar":i>0&&(c="delvis"),a||r||!l||(c="klar");
let d=t.lada||"",u={ordernr:t.ordernr,klass:c,okand:r,positioner:n,grupper:at(n),saknade:s.filter(t=>!t.iFack).map(t=>({pos:t.pos,uttagen:t.uttagen}
)),harVask:o.length>0,vaskPos:o.map(t=>t.pos),endastVask:l,lada:d,ladaKort:t.ladaKort||Q(d),typText:ct(n),plockad:a,plockadAv:t.plockadAv||"",plockadTid:t.plockadTid||"",plockadIso:t.plockadIso||""}
;
return u.sammanfattning=function(t){let e=(t.positioner||[]).filter(t=>t.iFack).map(t=>{let e=(t.fack||[]).join(" och ");
return`-${t.pos}: fack ${e}`}
),a=(t.positioner||[]).filter(t=>!t.iFack).map(t=>`-${t.pos}`),n=t.ordernr;
return e.length&&(n+=` – ${e.join(", ")}`),"ej"===t.klass?(a.length?n+=`${e.length?". ":" – "}inte skannade: ${a.join(", ")}`:t.okand&&(n+=" – inga positioner på listan"),n):(a.length&&(n+=`${e.length?". ":" – "}Saknas: ${a.join(", ")}`),t.okand&&"delvis"===t.klass&&(n+=". Okänt vad som fattas"),t.okand&&!e.length&&!a.length&&(n+=" – inga positioner på listan"),n)}
(u),u}
(t,e||[]));
return{tid:r,antal:i.length,klara:i.filter(t=>"klar"===t.klass).length,klaraKvar:i.filter(t=>"klar"===t.klass&&!t.plockad).length,plockade:i.filter(t=>t.plockad).length,delvis:i.filter(t=>"delvis"===t.klass).length,ej:i.filter(t=>"ej"===t.klass).length,ordrar:i}
}
function it(t,e,a){let n=[];
for(let r of t||[]){if(g(r.status)!==a||g(r.ordernr)!==e)continue;
let t=g(r.fack);
t&&!n.includes(t)&&n.push(t)}
return n}
function ot(t,e,a){let n=g(a&&a.ordernr),r=g(a&&a.operator);
if(!r)return{ok:!1,code:"operator",message:"Skriv namn eller initialer först."}
;
let i=(rt(e,t).ordrar||[]).find(t=>t.ordernr===n);
if(!i)return{ok:!1,code:"saknas",message:"Ordern finns inte på listan."}
;
if(i.plockad)return{ok:!1,code:"redan",message:"Ordern är redan plockad."}
;
if("klar"!==i.klass)return{ok:!1,code:"inte-klar",message:"Ordern är inte klar att plocka."}
;
let o=g(a&&a.nu)||"",s=g(a&&a.iso)||"",l=function(t){let e=/(\d{2}):(\d{2})/.exec(g(t));
return e?`${e[1]}:${e[2]}`:g(t)}
(o),c=it(t,n,"i fack");
for(let e of t||[])"i fack"!==g(e.status)||g(e.ordernr)!==n||(e.status="plockad",e.uttagen_tid=o);
for(let t of e||[])g(t.ordernr)===n&&(t.plockad_av=r,t.plockad_tid=l,t.plockad_iso=s);
return{ok:!0,logg:{tid:o,plocklistenr:g(a&&a.plocklistenr),ordernr:n,handelse:"PLOCKAD",operator:r,fack:c.join(", ")}
}
}
function st(t,e,a){let n=g(a&&a.ordernr),r=g(a&&a.operator);
if(!r)return{ok:!1,code:"operator",message:"Skriv namn eller initialer först."}
;
let i=(rt(e,t).ordrar||[]).find(t=>t.ordernr===n);
if(!i||!i.plockad)return{ok:!1,code:"saknas",message:"Ordern är inte plockad."}
;
let o=g(a&&a.nu)||"",s=it(t,n,"plockad");
for(let e of t||[])"plockad"!==g(e.status)||g(e.ordernr)!==n||(e.status="i fack",e.uttagen_tid="");
for(let t of e||[])g(t.ordernr)===n&&(t.plockad_av="",t.plockad_tid="",t.plockad_iso="");
return{ok:!0,logg:{tid:o,plocklistenr:g(a&&a.plocklistenr),ordernr:n,handelse:"ÅNGRAD",operator:r,fack:s.join(", ")}
}
}
function lt(t){let e=g(t).toLowerCase();
if(!e)return"";
if(e.includes("bakpanel")||e.includes("panel"))return"BP";
if(e.includes("bänkskiva")||e.includes("bankskiva")||e.includes("skiva"))return"BS";
let a=g(t).split(/\s+/).filter(Boolean).pop()||"";
return a?a.length>8?"Övr":a:"Övr"}
function ct(t){let e=0,a=0,n=new Map;
for(let r of t||[]){let t=g(r.beskrivning).toLowerCase();
t&&(t.includes("bakpanel")?a+=1:t.includes("bänkskiva")||t.includes("bankskiva")?e+=1:n.set(t,(n.get(t)||0)+1))}
let r=[];
1===e?r.push("1 bänkskiva"):e>1&&r.push(`${e} bänkskivor`),1===a?r.push("1 bakpanel"):a>1&&r.push(`${a} bakpaneler`);
for(let[t,e]of n)r.push(1===e?t:`${e} ${t}`);
return r.join(" · ")}
function dt(t,e,a,n){let r=rt(e,t),i=[...new Set((a||[]).map(t=>g(t)).filter(Boolean))],o=new Set((e||[]).map(t=>g(t.serienr)).filter(Boolean)),s=i.filter(t=>!o.has(t)).length,l=(r.ordrar||[]).filter(t=>"klar"===t.klass&&!t.plockad);
return{skivor:i.length,fack:n||0,klara:l.length,sparade:s,klaraOrdrar:l,text:`${i.length} skivor i ${n||0} fack · ${l.length} ordrar klara`}
}
var ut=Uint8Array,pt=Uint16Array,ft=Int32Array,kt=new ut([0,0,0,0,0,0,0,0,1,1,1,1,2,2,2,2,3,3,3,3,4,4,4,4,5,5,5,5,0,0,0,0]),gt=new ut([0,0,0,0,1,1,2,2,3,3,4,4,5,5,6,6,7,7,8,8,9,9,10,10,11,11,12,12,13,13,0,0]),ht=new ut([16,17,18,0,8,7,9,6,10,5,11,4,12,3,13,2,14,1,15]),vt=function(t,e){for(var a=new pt(31),n=0;
n<31;
++n)a[n]=e+=1<<t[n-1];
var r=new ft(a[30]);
for(n=1;
n<30;
++n)for(var i=a[n];
i<a[n+1];
++i)r[i]=i-a[n]<<5|n;
return{b:a,r:r}
}
,mt=vt(kt,2),yt=mt.b,bt=mt.r;
yt[28]=258,bt[258]=28;
var wt=vt(gt,0),$t=wt.b,St=(wt.r,new pt(32768));
for(Ct=0;
Ct<32768;
++Ct)xt=(61680&(xt=(52428&(xt=(43690&Ct)>>1|(21845&Ct)<<1))>>2|(13107&xt)<<2))>>4|(3855&xt)<<4,St[Ct]=((65280&xt)>>8|(255&xt)<<8)>>1;
var xt,At=function(t,e,a){for(var n=t.length,r=0,i=new pt(e);
r<n;
++r)t[r]&&++i[t[r]-1];
var o,s=new pt(e);
for(r=1;
r<e;
++r)s[r]=s[r-1]+i[r-1]<<1;
if(a){o=new pt(1<<e);
var l=15-e;
for(r=0;
r<n;
++r)if(t[r])for(var c=r<<4|t[r],d=e-t[r],u=s[t[r]-1]++<<d,p=u|(1<<d)-1;
u<=p;
++u)o[St[u]>>l]=c}
else for(o=new pt(n),r=0;
r<n;
++r)t[r]&&(o[r]=St[s[t[r]-1]++]>>15-t[r]);
return o}
,Bt=new ut(288);
for(Ct=0;
Ct<144;
++Ct)Bt[Ct]=8;
for(Ct=144;
Ct<256;
++Ct)Bt[Ct]=9;
for(Ct=256;
Ct<280;
++Ct)Bt[Ct]=7;
for(Ct=280;
Ct<288;
++Ct)Bt[Ct]=8;
var Ct,It=new ut(32);
for(Ct=0;
Ct<32;
++Ct)It[Ct]=5;
var Tt=At(Bt,9,1),Lt=At(It,5,1),Mt=function(t){for(var e=t[0],a=1;
a<t.length;
++a)t[a]>e&&(e=t[a]);
return e}
,Ft=function(t,e,a){var n=e/8|0;
return(t[n]|t[n+1]<<8)>>(7&e)&a}
,Pt=function(t,e){var a=e/8|0;
return(t[a]|t[a+1]<<8|t[a+2]<<16)>>(7&e)}
,Et=function(t){return(t+7)/8|0}
,jt=function(t,e,a){return(null==e||e<0)&&(e=0),(null==a||a>t.length)&&(a=t.length),new ut(t.subarray(e,a))}
,Ot=["unexpected EOF","invalid block type","invalid length/literal","invalid distance","stream finished","no stream handler",,"no callback","invalid UTF-8 data","extra field too long","date not in range 1980-2099","filename too long","stream finishing","invalid zip data"],Nt=function(t,e,a){var n=new Error(e||Ot[t]);
if(n.code=t,Error.captureStackTrace&&Error.captureStackTrace(n,Nt),!a)throw n;
return n}
,Dt=new ut(0),Rt=function(t,e){return t[e]|t[e+1]<<8}
,_t=function(t,e){return(t[e]|t[e+1]<<8|t[e+2]<<16|t[e+3]<<24)>>>0}
,Vt=function(t,e){return _t(t,e)+4294967296*_t(t,e+4)}
;
function Kt(t,e){return function(t,e,a,n){var r=t.length,i=n?n.length:0;
if(!r||e.f&&!e.l)return a||new ut(0);
var o=!a,s=o||2!=e.i,l=e.i;
o&&(a=new ut(3*r));
var c=function(t){var e=a.length;
if(t>e){var n=new ut(Math.max(2*e,t));
n.set(a),a=n}
}
,d=e.f||0,u=e.p||0,p=e.b||0,f=e.l,k=e.d,g=e.m,h=e.n,v=8*r;
do{if(!f){d=Ft(t,u,1);
var m=Ft(t,u+1,3);
if(u+=3,!m){var y=t[(L=Et(u)+4)-4]|t[L-3]<<8,b=L+y;
if(b>r){l&&Nt(0);
break}
s&&c(p+y),a.set(t.subarray(L,b),p),e.b=p+=y,e.p=u=8*b,e.f=d;
continue}
if(1==m)f=Tt,k=Lt,g=9,h=5;
else if(2==m){var w=Ft(t,u,31)+257,$=Ft(t,u+10,15)+4,S=w+Ft(t,u+5,31)+1;
u+=14;
for(var x=new ut(S),A=new ut(19),B=0;
B<$;
++B)A[ht[B]]=Ft(t,u+3*B,7);
u+=3*$;
var C=Mt(A),I=(1<<C)-1,T=At(A,C,1);
for(B=0;
B<S;
){var L,M=T[Ft(t,u,I)];
if(u+=15&M,(L=M>>4)<16)x[B++]=L;
else{var F=0,P=0;
for(16==L?(P=3+Ft(t,u,3),u+=2,F=x[B-1]):17==L?(P=3+Ft(t,u,7),u+=3):18==L&&(P=11+Ft(t,u,127),u+=7);
P--;
)x[B++]=F}
}
var E=x.subarray(0,w),j=x.subarray(w);
g=Mt(E),h=Mt(j),f=At(E,g,1),k=At(j,h,1)}
else Nt(1);
if(u>v){l&&Nt(0);
break}
}
s&&c(p+131072);
for(var O=(1<<g)-1,N=(1<<h)-1,D=u;
;
D=u){var R=(F=f[Pt(t,u)&O])>>4;
if((u+=15&F)>v){l&&Nt(0);
break}
if(F||Nt(2),R<256)a[p++]=R;
else{if(256==R){D=u,f=null;
break}
var _=R-254;
if(R>264){var V=kt[B=R-257];
_=Ft(t,u,(1<<V)-1)+yt[B],u+=V}
var K=k[Pt(t,u)&N],U=K>>4;
if(K||Nt(3),u+=15&K,j=$t[U],U>3&&(V=gt[U],j+=Pt(t,u)&(1<<V)-1,u+=V),u>v){l&&Nt(0);
break}
s&&c(p+131072);
var z=p+_;
if(p<j){var H=i-j,W=Math.min(j,z);
for(H+p<0&&Nt(3);
p<W;
++p)a[p]=n[H+p]}
for(;
p<z;
++p)a[p]=a[p-j]}
}
e.l=f,e.p=D,e.b=p,e.f=d,f&&(d=1,e.m=g,e.d=k,e.n=h)}
while(!d);
return p!=a.length&&o?jt(a,0,p):a.subarray(0,p)}
(t,{i:2}
,e&&e.out,e&&e.dictionary)}
var Ut=typeof TextDecoder<"u"&&new TextDecoder;
try{Ut.decode(Dt,{stream:!0}
)}
catch{}
function zt(t,e){if(e){for(var a="",n=0;
n<t.length;
n+=16384)a+=String.fromCharCode.apply(null,t.subarray(n,n+16384));
return a}
if(Ut)return Ut.decode(t);
var r=function(t){for(var e="",a=0;
;
){var n=t[a++],r=(n>127)+(n>223)+(n>239);
if(a+r>t.length)return{s:e,r:jt(t,a-1)}
;
r?3==r?(n=((15&n)<<18|(63&t[a++])<<12|(63&t[a++])<<6|63&t[a++])-65536,e+=String.fromCharCode(55296|n>>10,56320|1023&n)):e+=1&r?String.fromCharCode((31&n)<<6|63&t[a++]):String.fromCharCode((15&n)<<12|(63&t[a++])<<6|63&t[a++]):e+=String.fromCharCode(n)}
}
(t),i=r.s;
return(a=r.r).length&&Nt(8),i}
var Ht=function(t,e){return e+30+Rt(t,e+26)+Rt(t,e+28)}
,Wt=function(t,e,a){var n=Rt(t,e+28),r=zt(t.subarray(e+46,e+46+n),!(2048&Rt(t,e+8))),i=e+46+n,o=_t(t,e+20),s=a&&4294967295==o?qt(t,i):[o,_t(t,e+24),_t(t,e+42)],l=s[0],c=s[1],d=s[2];
return[Rt(t,e+10),l,c,r,i+Rt(t,e+30)+Rt(t,e+32),d]}
,qt=function(t,e){for(;
1!=Rt(t,e);
e+=4+Rt(t,e+2));
return[Vt(t,e+12),Vt(t,e+4),Vt(t,e+20)]}
;
function Gt(t){return String(t).replace(/&amp;/g,"&").replace(/&lt;/g,"<").replace(/&gt;/g,">").replace(/&quot;/g,'"').replace(/&apos;/g,"'")}
function Jt(t){return String(t).replace(/<(\/?)[A-Za-z0-9]+:/g,"<$1")}
function Qt(t){let e=/^([A-Z]+)/.exec(t||"");
if(!e)return null;
let a=0;
for(let t of e[1])a=26*a+(t.charCodeAt(0)-64);
return a-1}
function Xt(t,e,a){let n=/t="([^"]+)"/.exec(t),r=n?n[1]:"";
if("inlineStr"===r){let t,a=[],n=/<t\b[^>]*>([\s\S]*?)<\/t>/g;
for(;
t=n.exec(e);
)a.push(Gt(t[1]));
return a.join("")}
let i=/<v\b[^>]*>([\s\S]*?)<\/v>/.exec(e);
if(!i)return"";
let o=Gt(i[1]).trim();
if("s"===r){let t=Number(o);
return Number.isFinite(t)&&null!=a[t]?String(a[t]):""}
return/^\d+\.0+$/.test(o)?o.replace(/\.0+$/,""):o}
var Zt="fack-data-v1";
function Yt(t){let e=t||localStorage;
try{let t=JSON.parse(e.getItem(Zt)||"");
if(t&&Array.isArray(t.lager)&&Array.isArray(t.plock))return Array.isArray(t.mappning)||(t.mappning=[]),Array.isArray(t.plocklogg)||(t.plocklogg=[]),t}
catch{}
return{lager:[],plock:[],mappning:[],plocklogg:[]}
}
function te(t,e){(e||localStorage).setItem(Zt,JSON.stringify(t))}
async function ee(t,e){let a=e&&"rev"===e.action;a||(hf+=1,uf());try{let n;
try{n=await fetch(t,{method:"POST",redirect:"follow",headers:{"Content-Type":"text/plain;charset=utf-8"}
,body:JSON.stringify(e)}
)}
catch{throw new Error("Kunde inte nå kalkylbladet. Kontrollera nätet och försök igen.")}
let r=(await n.text()).trim();
if(!r||r.startsWith("<"))throw new Error("Webbappen svarade inte med data. Publicera den som Alla och använd länken som slutar med /exec.");
try{let t=JSON.parse(r);
return"function"==typeof window.PickrEfterSvar&&window.PickrEfterSvar(t,e&&e.action),t}
catch{throw new Error("Ogiltigt svar från kalkylbladet.")}
}finally{a||(hf=Math.max(0,hf-1),uf())}
}
function ae(t){let e=Number(t);
return e?String(e>=1e3?Math.round(e/10):e):""}
function ne(t){let e=g(t),a=/^(\d{3,5})\s*([SML])?/i.exec(e);
if(!a)return e;
let n=ae(a[1]);
return a[2]?n+" "+a[2].toUpperCase():n}
function re(t){let e=g(t&&(t.lada||t.ladaKort)||""),a=/^(\d{3,5})\b/.exec(e);
return a?ae(a[1]):""}
function ie(t,e,{fraga:a,filter:n,lada:r}
={}
){return(t||[]).filter(t=>!(!function(t,e,a){let n=g(a).replace(/\s/g,"");
if(!n)return!0;
let r=g(t&&t.ordernr);
if(r===n||r.endsWith(n)&&n.length>=4||r.includes(n)&&n.length>=4)return!0;
for(let e of t&&t.positioner||[])if(g(e.serienr)===n||(e.fack||[]).some(t=>g(t)===n))return!0;
return(e||[]).some(t=>g(t.ordernr)===r&&(g(t.serienr)===n||g(t.fack)===n))}
(t,e,a)||r&&"alla"!==r&&re(t)!==r||n&&"alla"!==n&&("plockade"===n?!t.plockad:"klar"===n?"klar"!==t.klass||t.plockad:"delvis"===n?"delvis"!==t.klass:"vantar"===n&&"ej"!==t.klass)))}
function oe(t){return String(t??"").replace(/[&<>"']/g,t=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}
[t]))}
function se(t){let e=String(t||"");
return 8===e.length?`${e.slice(0,4)} ${e.slice(4)}`:e}
function le(t){let e=String(t||"");
return 8===e.length?`<span class="order-nr"><span>${oe(e.slice(0,4))}</span> <strong>${oe(e.slice(4))}</strong></span>`:oe(e)}
function ce(t){return`<span class="nav-ikon">${{scanna:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 8V5h3M20 8V5h-3M4 16v3h3M20 16v3h-3M8 12h8"/></svg>',klar:'<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="8"/><path d="m8.5 12.5 2.5 2.5 4.5-5"/></svg>',hela:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 7h11M8 12h11M8 17h11M5 7h.01M5 12h.01M5 17h.01"/></svg>',fack:'<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="4" y="4" width="7" height="7" rx="1"/><rect x="13" y="4" width="7" height="7" rx="1"/><rect x="4" y="13" width="7" height="7" rx="1"/><rect x="13" y="13" width="7" height="7" rx="1"/></svg>',hem:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m4 11 8-7 8 7v9H4z"/></svg>',mer:'<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="6" cy="12" r="1.4"/><circle cx="12" cy="12" r="1.4"/><circle cx="18" cy="12" r="1.4"/></svg>',avsluta:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg>'}[t]||""}</span>`}
function de(t){return`<span class="mer-ikon" aria-hidden="true"><svg viewBox="0 0 24 24">${{ny:'<path d="M12 5v14M5 12h14"/>',ut:'<path d="M12 4v12M8 12l4 4 4-4M5 20h14"/>',sok:'<circle cx="11" cy="11" r="6"/><path d="m20 20-3.5-3.5"/>',inv:'<path d="M8 4h8v3H8zM7 6H6v14h12V6h-1"/><path d="m9 13 2 2 4-4"/>',inst:'<circle cx="12" cy="12" r="3"/><path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6l1.4 1.4M17 17l1.4 1.4M18.4 5.6 17 7M7 17l-1.4 1.4"/>',app:'<path d="M12 4v10M8 10l4 4 4-4M5 20h14"/>',op:'<circle cx="12" cy="8" r="3"/><path d="M5 19c1.5-3 4-4.5 7-4.5S17.5 16 19 19"/>',admin:'<path d="M4 7h16M4 12h16M4 17h10"/>',hist:'<path d="M4 19V5M4 19h16"/><path d="M8 15v-4M12 15V8M16 15v-6"/>',rensa:'<path d="M5 7h14M9 7V5h6v2M8 7l1 12h6l1-12"/>'}[t]||""}</svg></span>`}
function ue(t,e){let a=se(t);
return e?`${a}-${e}`:a}
function pe(){un.synkFelAntal=0,un.synkFel=!1}
function fe(){un.synkFelAntal=(un.synkFelAntal||0)+1,un.synkFel=(un.synkFelAntal||0)>=3}
function ke(){return typeof navigator<"u"&&!1===navigator.onLine?"Ingen täckning":(un.synkFelAntal||0)>=3?"Servern svarade inte":"Synkad"}
function ge(t){let e=t.ko||0,a=typeof navigator<"u"&&!1===navigator.onLine||(t.synkFelAntal||0)>=3||e>0;
return`<button type="button" class="synk-prick synk-pill${a?" varning":""}" data-akt="synk-status" aria-label="Synkstatus"><span class="prick"></span><span class="synk-pill-text">${a?ke():"Allt synkat"}</span>${e?`<span class="synk-antal">${e}</span>`:""}</button>`}
function he(t){return`<label class="falt sokfalt sokfalt-tyst"><input id="lista-sok" inputmode="search" autocomplete="off" placeholder="Sök ordernummer" value="${oe(t.listaSok||"")}"></label>`}
function ve(t,e){return`<div class="topp">${e?`<button type="button" class="tillbaka" data-akt="${e}">Tillbaka</button>`:"<span></span>"}</div><h1>${oe(t)}</h1>`}
function yh(t){t=t||5;let e="";for(let a=0;a<t;a+=1)e+='<div class="skel-rad" aria-hidden="true"><span class="skel-nr"></span><span class="skel-linjer"><i></i><i></i></span></div>';return'<div class="skel-lista" id="skel-lista">'+e+"</div>"}
function xh(){try{let t=Yt();return!!(t.plock&&t.plock.length||(t.lager||[]).some(t=>"i fack"===g(t.status)))}catch(t){return!1}}
function zh(){clearTimeout(cq),un.skeletonVisa=!1,cq=setTimeout(()=>{let t="historik"===un.vy?!un.historikData:!ln&&!xh();t&&("klar"===un.vy||"plock"===un.vy||"hela"===un.vy||"fackvy"===un.vy||"historik"===un.vy)&&(un.skeletonVisa=!0,mn())},150)}
function uf(){un.httpBusy=hf>0||!!(typeof window<"u"&&window.__pickrHttpSticky);let t=document.getElementById("synk-bar");t&&(t.hidden=!un.httpBusy)}
function Zf(t){return"laggIn"===t||"laggInBatch"===t||"taUt"===t||"sparaPlocklista"===t||"sparaMappning"===t||"flaggaSaknas"===t||"plockaOrder"===t||"angraPlock"===t||"angraScan"===t||"sparaInventering"===t||"rensaSenasteTimmen"===t||"rensaPlocklista"===t||"angraRensaPlocklista"===t||"rensaFack"===t}
function $f(){return qf>=3?30e3:10e3}
function Qf(){clearTimeout(Wf),Yf&&Se()&&(Wf=setTimeout(()=>{Kf()},$f()))}
async function Kf(){if(!Yf||Xf||!Se())return;if(typeof document<"u"&&document.hidden)return;
Xf=!0;try{let t=await rn.anropa({action:"rev"});
if(!t||"okand"===t.code||!1===t.ok&&/okänd|okand/i.test(String(t.message||""))){Yf=!1,qf=0;return}
if(!t.ok){qf+=1;return}
qf=0;let e=Number(t.rev);
if(!Number.isFinite(e))return;e=Math.floor(e);null==jf?jf=e:e!==jf&&(jf=e,await Gn(!0))}
catch{qf+=1}
finally{Xf=!1,Yf&&!(typeof document<"u"&&document.hidden)&&Qf()}
}
function me(t,e,a,n){return`<button type="button" class="${a}" data-akt="${t}"${n||""}>${e}</button>`}
function ye(){let t=["123","456","789"],e='<div class="knappsats">';
for(let a of t)for(let t of a)e+=`<button type="button" class="tangent" data-akt="siffra" data-siffra="${t}">${t}</button>`;
return e+='<button type="button" class="tangent" data-akt="radera">Sudda</button>',e+='<button type="button" class="tangent" data-akt="siffra" data-siffra="0">0</button>',e+="<span></span></div>",e}
function be(t){if("string"==typeof t||!t||"object"!=typeof t)return`<p class="bitrad"><span class="bitmatt">-${oe(t)}</span></p>`;
let e=lt(t.beskrivning),a=function(t){let e=lt(t&&t.beskrivning),a=g(t&&t.langd).replace(/[^\d]/g,""),n=g(t&&t.bredd).replace(/[^\d]/g,"");
return e&&a&&n?`${e} ${a}×${n}`:e&&a?`${e} ${a}`:t&&t.pos?`-${t.pos}`:""}
(t);
if(!e)return`<p class="bitrad"><span class="bitmatt">${oe(a)}</span></p>`;
let n=a.startsWith(`${e} `)?a.slice(e.length+1):a;
return`<p class="bitrad"><span class="bitkod ${"BP"===e?"bp":"BS"===e?"bs":"ovr"}">${oe(e)}</span><span class="bitmatt">${oe(n)}</span></p>`}
function we(t,e,a){let n="Banan"===String(t),r=n||String(t).length>6?" lang":"",i=(a&&a.length?a:e||[]).map(be).join("");
return`<div class="fackblock${n?" banan":""}"><div class="fack-tal"><span class="fack-etikett">${n?"Plats":"Fack"}</span><span class="fack-siffra${r}">${oe(t)}</span></div><div class="bitlista">${i}</div></div>`}
function $e(t,e){let a=(t.grupper||[]).map(t=>we(t.fack,t.positioner,t.bitar)).join(""),n="";
if("delvis"===t.klass&&t.saknade&&t.saknade.length&&(n=`<div class="saknasblock"><p class="saknas-rubrik">Saknas</p><p class="saknas-pos">${t.saknade.map(t=>`-${oe(t.pos)}${t.uttagen?" uttagen":""}`).join("  ")}</p></div>`),"ej"===t.klass){let e=(t.positioner||[]).filter(t=>!t.vask).map(t=>`-${oe(t.pos)}`).join("  ");
n=`<p class="ej-rubrik">${t.endastVask?"Endast vask (hämtas vid vask)":t.okand?"Inga positioner på listan":"Inte skannade"}</p>${e?`<p class="ej-pos">${e}</p>`:""}`}
let r=t.okand&&"delvis"===t.klass?'<p class="okand">Listan har inga positioner. Okänt vad som fattas.</p>':"",i=t.harVask?" har-vask":"",o=t.plockad?" plockad":"",s="";
"klar"===t.klass&&t.plockad?(s="",e&&e.angraOrder===t.ordernr?s+=`<div class="bekrafta-rad"><button type="button" class="prim" data-akt="angra-ja" data-ordernr="${oe(t.ordernr)}">Bekräfta ångra</button><button type="button" class="pappers" data-akt="angra-nej">Avbryt</button></div>`:s+=`<button type="button" class="pappers angra" data-akt="angra" data-ordernr="${oe(t.ordernr)}">Ångra</button>`):"klar"===t.klass&&(s=e&&e.operatorFraga===t.ordernr?`<label class="falt">Namn eller initialer<input id="operator-namn" maxlength="40" value="${oe(e.operatorUtkast||"")}"></label><button type="button" class="prim" data-akt="spara-operator" data-ordernr="${oe(t.ordernr)}">Spara namn</button>`:e&&e.bekraftaOrder===t.ordernr&&t.endastVask?`<div class="bekrafta-rad vask-bekrafta" id="vask-bekrafta"><p>Är vasken klar och hämtad?</p><button type="button" class="prim" data-akt="plocka-ja" data-ordernr="${oe(t.ordernr)}">Ja, markera plockad</button><button type="button" class="pappers" data-akt="plocka-nej">Avbryt</button></div>`:e&&e.bekraftaOrder===t.ordernr?`<div class="bekrafta-rad"><button type="button" class="prim" data-akt="plocka-ja" data-ordernr="${oe(t.ordernr)}">BEKRÄFTA PLOCKAD</button><button type="button" class="pappers" data-akt="plocka-nej">Avbryt</button></div>`:`<button type="button" class="prim plockad-knapp" data-akt="plocka" data-ordernr="${oe(t.ordernr)}">PLOCKAD</button>`);
let l=function(t){if(!t)return"";
if(t.plockad)return`✓ PLOCKAD · ${t.plockadAv||""} ${t.plockadTid||""}`.trim();
if("klar"===t.klass)return"KLAR";
if("delvis"===t.klass){let e=t.positioner||[];
return`DELVIS (${e.filter(t=>t.iFack).length}/${e.length})`}
return"VÄNTAR"}
(t),c=t.typText?`<p class="typ-badge">${oe(t.typText)}</p>`:"";
(t.grupper||[]).map(t=>`<span class="order-chip">${"Banan"===String(t.fack)?"Banan":"Fack "+oe(t.fack)} · ${(t.positioner||[]).map(t=>"-"+oe(t)).join(", ")}</span>`).join("");
const d=ne(t.ladaKort||t.lada||""),u=(t.positioner||[]).filter(t=>!t.vask).length||(t.grupper||[]).reduce((t,e)=>t+(e.positioner||[]).length,0),p=(t.grupper||[]).map(t=>`<span class="order-chip">${"Banan"===String(t.fack)?"Plats Banan":"Fack "+oe(t.fack)}</span>`).join(""),f=t.harVask?'<div class="vask-band"><strong>VASK SKA MED</strong><span>Hämtas separat</span></div>':"";
return`<article class="order${i}${o}${e&&"klar"===e.vy&&"klar"===t.klass&&!t.plockad?" order-oppna":""}" data-ordernr="${oe(t.ordernr)}"${e&&"klar"===e.vy&&"klar"===t.klass&&!t.plockad?' data-akt="oppna-plockorder"':""} data-klass="${oe(t.klass)}" data-plockad="${t.plockad?"ja":"nej"}" data-status="${oe(l)}" data-vask="${t.harVask?"ja":"nej"}" data-lada="${oe(d)}" data-sammanfattning="${oe(t.sammanfattning)}"><div class="order-topp"><h2>${le(t.ordernr)}</h2><span class="skiv-badge">${u} ${1===u?"skiva":"skivor"}</span></div>${t.plockad?'<p class="status-badge status-plockad">Plockad</p>':""}${e&&"klar"===e.vy&&!t.plockad?'<span class="order-pil" aria-hidden="true">›</span>':""}<div class="order-meta">${d?`<span class="lada-badge">${oe(d)}</span>`:""}${p}</div>${c}${s&&t.plockad?s:""}${f}${"klar"!==t.klass||e&&"klar"!==e.vy?a+n+r:""}${!s||t.plockad||e&&"klar"===e.vy?"":s}</article>`}
function Se(){return"function"==typeof window.PickrInloggad&&window.PickrInloggad()}
function xe(){return"function"==typeof window.PickrAnvandare?window.PickrAnvandare():null}
function Ae(t){let e=t.visaManuell?'<div class="manuell-sheet" id="manuell-sheet"><input id="manuell-kod" inputmode="text" autocomplete="off" autocapitalize="characters" placeholder="801, Banan eller 7044581"><button type="button" class="prim" data-akt="manuell-skicka">Använd</button><button type="button" class="textknapp" data-akt="visa-manuell">Stäng</button></div>':"",a=t.bananShot?"Skanna skivan till Banan":t.fack?t.varning||"":t.kameraFel||t.varning||"Skanna fackets streckkod",n=t.redanNotis?"":function(t){let e=t.senasteScan,a=function(t){return t?t.text?t.text:"fack"===t.typ?"Banan"===t.fack?"✓ Banan valt":`✓ Fack ${t.fack} valt`:t.serienr&&"Banan"===t.fack?`✓ ${t.serienr} → Banan`:t.serienr&&t.fack?`✓ ${t.serienr} → Fack ${t.fack}`:"":""}
(e);
if(!a)return"";
let n=e.angra?'<button type="button" class="senaste-angra" data-akt="angra-scan">Ångra</button>':"";
return`<div class="senaste-scan skann-toast visa${e.blek?" blek":""}${e.ut?" ut":""}" id="senaste-scan"><span>${oe(a)}</span>${n}</div>`}
(t);
return`<section class="skarm skann-skarm${n?" har-senaste":""}${t.inventeringLage?" har-inv":""}${t.bananShot?" har-banan":""}">\n    <div class="skann-krom"><span class="app-mark" aria-label="Pickr"><img src="icon-192.png" width="32" height="32" alt=""></span>${t.inloggad?ge(t):""}</div><div class="synk-bar" id="synk-bar"${t.httpBusy?"":" hidden"} aria-hidden="true"><span></span></div>${t.inventeringLage?`<div class="inv-slim" id="inv-bar"><span>INVENTERING PÅGÅR</span><span id="inv-raknare">${oe(t.invRaknare||"")}</span></div>`:function(t){if(!t)return"";let e=t.harVask?'<span class="vask-pill">⚠ VASK</span>':"",a=t.typText?`<span class="typ-pill">${oe(t.typText)}</span>`:"";return`<div class="klar-banner" id="klar-banner">\n    <button type="button" class="klar-yta" data-akt="nav-klar">\n      <span class="klar-rubrik">${oe(function(t){if(!t)return"";let e=(t.fack||[]).filter(Boolean),a=e.length?`Fack ${e.join(", ")}`:"Vask";return`✓ ${t.ordernr} KLAR · ${a}`}(t))}</span>\n      ${a}\n      ${e}\n    </button>\n  </div>`}(t.klarBanner)}${t.fack&&!t.bananShot&&!a?`<p class="aktiv-fack-pill" id="aktiv-fack-pill">Aktivt fack ${oe(t.fack)} · ${t.fackSkannade||0} skannade</p>`:""}\n    <div class="siktruta${"ok"===t.sikte?" traff":""}${"fel"===t.sikte?" fel":""}" id="siktruta" aria-hidden="true"></div>\n    ${t.zoomFinns?`<div class="zoom-pill" id="zoom-pill" role="group" aria-label="Zoom"><button type="button" data-akt="zoom" data-zoom="1"${1===Number(t.zoomNiva)?' class="vald"':""}>1x</button><button type="button" data-akt="zoom" data-zoom="1.5"${Math.abs(Number(t.zoomNiva)-1.5)<.05?' class="vald"':""}>1,5x</button><button type="button" data-akt="zoom" data-zoom="2"${2===Number(t.zoomNiva)?' class="vald"':""}>2x</button></div>`:""}\n    ${t.redanNotis?`<p class="redan-notis" id="redan-notis">${oe(t.redanNotis)} redan skannad</p>`:""}\n    ${a?`<p class="skann-hint" id="skann-varning">${oe(a)}</p>`:""}\n    ${n}\n    ${e}\n  </section>`}
function Be(){try{const t=JSON.parse(localStorage.getItem("pickr-klar-filter-v27")||"");
if(t&&"object"==typeof t)return t}
catch(t){}
return{vask:!1,langder:[],klasser:[],sort:"fack"}
}
function Ce(t){return re(t)}
function Ie(t){const e=g(t&&(t.ladaKort||t.lada)||""),a=/\b([SML])\b/i.exec(e);
return a?a[1].toUpperCase():""}
function Te(t){const e=[];
return t.vask&&e.push("Endast vask"),(t.langder||[]).forEach(t=>e.push(String(t))),(t.klasser||[]).forEach(t=>e.push(String(t))),e.join(", ")}
function Le(t){return`<section class="skarm">${ve("Ny plocklista","plock")}\n    <p class="led">Klistra in text, eller skicka PDF:en du fick. CSV och Excel går också. Varje rad ska ha ordernr-pos och serienummer.</p>\n    ${t&&t.fel?`<p class="fel">${oe(t.fel)}</p>`:""}\n    <textarea id="plocktext" placeholder="50162205-10 BS104928"></textarea>\n    ${me("plock-las","Läs texten","prim")}\n    ${me("plock-fil","PDF, CSV eller Excel","pappers")}\n    ${me("plock-bild","Foto av listan","pappers")}\n  </section>`}
function ah(t){const e=g(t&&t.beskrivning).toLowerCase();return e.includes("bakpanel")||e.includes("panel")}
function aj(t){if(!t)return"";const e=g(t.langd).replace(/[^\d.]/g,""),a=g(t.bredd).replace(/[^\d.]/g,"");return e&&a?e+" × "+a:e||""}
function ao(t,e){const a=new Map;for(const n of t||[]){const t=aj(n);if(!t)continue;a.set(t,(a.get(t)||0)+1)}return[...a.entries()].map(([t,a])=>a>1?t+" ×"+a:t).map(t=>e?"bakpanel "+t:t)}
function aq(t){const e=[],a=[];for(const n of t||[])(ah(n)?a:e).push(n);const n=ao(e,!1),r=ao(a,!0),i=[];return n.length&&i.push(oe(n.join(" · "))),r.length&&i.push('<span class="fack-bak-dim">'+oe(r.join(" · "))+"</span>"),i.join(" · ")}
function bd(t){const e=new Map,a=[];for(const n of t||[])n.iLista&&n.ordernr?(e.has(n.ordernr)||e.set(n.ordernr,[]),e.get(n.ordernr).push(n)):a.push(n);return[...e.entries()].map(([t,e])=>{const a=e.some(ah),n=aq(e),r=e.length;return'<li class="fack-order'+(a?" har-bakpanel":"")+'"><div class="fack-order-main"><strong class="fack-order-nr">'+oe(t)+"</strong>"+(n?'<span class="fack-order-dims">'+n+"</span>":"")+"</div>"+(r>1?'<span class="fack-antal-badge">×'+r+"</span>":"")+"</li>"}).join("")+a.map(t=>'<li class="fack-ej-lista"><div class="fack-order-main"><strong class="fack-serie">'+oe(t.serienr||t.id)+'</strong><span class="fack-ej-led">serienr</span></div><span class="fack-ej-pill">ej i lista</span></li>').join("")}
function Me(t){return`<section class="skarm taut-vy">\n    <div class="topp taut-topp"><button type="button" class="tillbaka" data-akt="hem">Tillbaka</button><h1>Ta ut</h1></div>\n    <input id="taut-kil" class="kil synlig" autocomplete="off" placeholder="Serie eller 50162205-10">\n    ${ye()}\n    ${me("taut-visa","Visa i fack","prim",8===t.inmatning.length||t.inmatning.length>=10?"":" disabled")}\n    ${t.fel?`<p class="fel">${oe(t.fel)}</p>`:""}\n    ${(t.tautTraffar||[]).map((t,e)=>`<button type="button" class="traff" data-akt="taut-val" data-index="${e}"><span class="fack-siffra liten">${oe(t.fack)}</span><span>${oe(t.id)} · ${oe(t.serienr)}</span></button>`).join("")}\n  </section>`}
function Fe(t){let e=[];
for(let a of t&&t.grupper||[]){let t=a.fack;
(a.bitar&&a.bitar.length?a.bitar:(a.positioner||[]).map(t=>({pos:t}
))).forEach((a,n)=>{let r=a&&a.pos||"",i=a&&(a.id||a.serienr)||"";
e.push({fack:t,pos:r,nyckel:String(t)+"|"+String(r||n)+"|"+String(i||n),bit:a}
)}
)}
return e}
function Pe(t,e){if(!e.length)return!0;
let a=t.plockBockade||{}
;
return e.every(t=>!!a[t.nyckel])}
function Ee(t){let e;
return e=t.upptagen?`<section class="skarm"><div class="import-kort" id="import-progress" role="status" aria-live="polite"><p class="import-text">${oe(t.upptagenText||"Läser plocklista…")}</p><div class="import-spar${null==t.importPct?" obestamd":""}"><span class="import-fyll"${null==t.importPct?"":` style="transform:scaleX(${Math.max(0,Math.min(1,(t.importPct||0)/100))})"`}></span></div></div></section>`:"inventering"===t.vy?Ae(t):"inventering-klar"===t.vy?function(t){let e=t.invSumma||{}
,a=(e.klaraOrdrar||[]).map(t=>`<article class="order${t.harVask?" har-vask":""}" data-ordernr="${oe(t.ordernr)}"><h2>${oe(se(t.ordernr))}</h2>${(t.grupper||[]).map(t=>we(t.fack,t.positioner,t.bitar)).join("")}${t.harVask?'<p class="vask-band"><strong>⚠ VASK</strong></p>':""}</article>`).join("");
return`<section class="skarm" id="inv-klar">\n    <h1>Inventering klar</h1>\n    <p class="summa" id="inv-summa">${oe(e.text||"")}</p>\n    <p class="led" id="inv-sparade">${e.sparade||0} sparade till nästa plocklista</p>\n    <div id="inv-klara">${a||'<p class="led">Inga nya klara ordrar.</p>'}</div>\n    ${me("nav-klar","Öppna Klar-listan","prim")}\n  </section>`}
(t):"hantera"===t.vy?function(t){let e=(t.hanteraSen||[]).map((t,e)=>`<button type="button" class="traff" data-akt="oppna-hantera" data-index="${e}"><strong>${oe(t.kod)}</strong><span>${oe("annat-fack"===t.orsak?`Ligger i fack ${t.fack}`:"inget-fack"===t.orsak?"Inget fack":"Okänd kod")}</span></button>`).join("");
return`<section class="skarm">${ve("Hantera sen","inventering")}<p class="led">Okända koder. Öppna en och skriv numret från etiketten.</p>${e||"<p>Inget att hantera.</p>"}</section>`}
(t):"manuell"===t.vy?function(t){let e=m(t.inmatning.slice(0,8),t.inmatning.slice(8));
return`<section class="skarm larm">\n    <div class="larm-blink"><h1>Osäker avläsning</h1><p>Numret sparades inte. Skriv det som står på etiketten.</p><p class="serie">Serie <strong id="serienr">${oe(t.valdKod)}</strong></p></div>\n    <div class="larm-kort">\n      ${function(t){let e=t.slice(0,8),a=t.slice(8,11),n=`<div class="slottrad" id="siffror" data-order="${oe(t)}" data-id="${oe(m(e,a)||"")}">`;for(let t=0;t<8;t+=1)n+=`<span class="slot${e[t]?"":" tom"}">${oe(e[t]||"")}</span>`,3===t&&(n+='<span class="grupp-gap"></span>');n+='<span class="bind">-</span>';for(let t=0;t<3;t+=1)n+=`<span class="slot pos${2===t?" liten":""}${a[t]?"":" tom"}">${oe(a[t]||"")}</span>`;return n+="</div>",n}(t.inmatning)}\n      ${me("spara-manuellt",e?`Spara ${oe(ue(e.slice(0,8),e.slice(9)))}`:"Spara","prim",e?"":" disabled")}\n      ${ye()}\n      ${me("hantera","Tillbaka till listan","textknapp")}\n    </div>\n  </section>`}
(t):"plockorder"===t.vy?function(t){if(t.plockKlarNotis)return`<section class="skarm plockorder-klar" id="plockorder-klar"><p class="plock-klar-banner" id="plock-klar-banner">Order ${oe(t.plockKlarNotis)} plockad ✓</p><button type="button" class="prim" data-akt="plockorder-tillbaka">Tillbaka till Klar</button></section>`;
let e=(t.plock&&t.plock.ordrar||[]).find(e=>e.ordernr===t.aktivOrdernr);
if(!e)return'<section class="skarm"><div class="topp"><button type="button" class="tillbaka" data-akt="klar">← Tillbaka</button></div><h1>Plocka</h1><p class="led">Ordern finns inte kvar i Klar.</p></section>';
let a=Fe(e),n=a.filter(e=>t.plockBockade&&t.plockBockade[e.nyckel]).length,r=!e.harVask||!!t.plockVaskBockad,i=Pe(t,a)&&r,o=Math.max(0,a.length-n),s=(a.length+(e.harVask?1:0)&&Math.round((n+(e.harVask&&t.plockVaskBockad?1:0))/(a.length+(e.harVask?1:0))*100),(e.grupper||[]).map(e=>{let n=e.fack,r=(String(n),a.filter(t=>t.fack===n)),i=r.filter(e=>t.plockBockade&&t.plockBockade[e.nyckel]).length,o=r.map(e=>{let a=!(!t.plockBockade||!t.plockBockade[e.nyckel]),n=e.bit||{}
,r=n.serienr||n.id||"",i=function(t){const e=g(t&&(t.beskrivning||t.typ||"")).toLowerCase();
return e.includes("bakpanel")||e.includes("panel")}
(n),o=function(t){if(!t)return"";
const e=g(t.langd).replace(/[^\d.]/g,""),a=g(t.bredd).replace(/[^\d.]/g,"");
return e&&a?e+" × "+a:e||""}
(n),s=i?"Bakpanel":g(n.beskrivning)||"Skiva";
return`<button type="button" class="plock-rad${a?" bockad":""}${i?" bakpanel":""}" data-akt="plock-bocka" data-nyckel="${oe(e.nyckel)}" aria-pressed="${a?"true":"false"}">${function(t){return`<span class="plock-kryss${t?" checked":""}" aria-hidden="true"><svg class="plock-bock-svg" viewBox="0 0 24 24"><path class="plock-bock-streck" d="M5 12.5 10 17.5 19 7"/></svg><span class="plock-kryss-tecken">${t?"✓":""}</span></span>`}(a)}<span class="plock-rad-text"><strong class="plock-serie">${oe(r)}</strong><span class="plock-matt">${oe(s)}${o?" · "+oe(o):""}</span></span><span class="plock-status">${a?"Bockad":"Bocka"}</span></button>`}
).join("");
return`<div class="plock-fackgrupp"><p class="plock-fackrubrik"><span>${"Banan"===String(n)?"PLATS BANAN":"FACK "+oe(n)}</span> <span>${i} av ${r.length}</span></p>${o}</div>`}
).join(""));
const l=e.ladaKort||e.lada||"",c=e.harVask?`<button type="button" class="vask-hamtad${t.plockVaskBockad?" bockad":""}" id="vask-hamtad" data-akt="plock-vask" aria-pressed="${t.plockVaskBockad?"true":"false"}"><span class="plock-kryss${t.plockVaskBockad?" checked":""}" aria-hidden="true"><svg class="plock-bock-svg" viewBox="0 0 24 24"><path class="plock-bock-streck" d="M5 12.5 10 17.5 19 7"/></svg></span><span><strong>VASK SKA MED</strong><span>${t.plockVaskBockad?"Vask hämtad":"1 vask hämtas separat vid vaskarna"}</span></span></button>`:"";
let d=t.plockBusy?'<div class="bekrafta-rad" id="plock-bekrafta"><button type="button" class="prim plockad-knapp" disabled><span class="knapp-spinner" aria-hidden="true"></span>Sparar…</button></div>':t.plockBekrafta?'<div class="bekrafta-rad" id="plock-bekrafta"><div class="plock-svep" id="plock-svep"><span class="plock-svep-etikett">Dra för att bekräfta →</span><button type="button" class="plock-svep-tumme" id="plock-svep-tumme" aria-label="Dra för att bekräfta">→</button></div><button type="button" class="pappers" data-akt="plockorder-nej">Avbryt</button></div>':`<button type="button" class="prim plockad-knapp" data-akt="plockorder-plocka"${i?"":" disabled"}>${o?"Plockad ("+o+(1===o?" skiva kvar)":" skivor kvar)"):i?"Plockad":"Plockad (vask kvar)"}</button>`;
const u=ne(l),p=a.length,f=n,k=p?Math.round(f/p*100):0;
return`<section class="skarm plockorder-skarm" id="plockorder"><div class="plock-nav"><button type="button" class="tillbaka" data-akt="klar">‹ Klar</button><h1>Plocka order</h1></div><div class="plock-hero"><div><p class="plock-order-etikett">ORDER</p><p class="plock-ordernr" id="plock-ordernr">${le(e.ordernr)}</p>${u?`<span class="lada-badge" id="plock-lada">${oe(u)}</span>`:""}</div><p class="plock-raknare" id="plock-bock-raknare"><strong>${f} / ${p}</strong><span>bockade</span></p><div class="plock-progress" id="plock-progress" aria-hidden="true"><span style="transform:scaleX(${k/100})"></span></div></div>${c}${s||'<p class="led">Inga bitar i fack.</p>'}<div class="plock-botten">${d}<p class="plock-nasta">Visning av nästa steg, när alla är bockade</p></div></section>`}
(t):"plock"===t.vy||"klar"===t.vy?function(t){if(!t.plock||!t.plock.antal)return t.skeletonVisa?`<section class="skarm"><h1>Klar</h1>${yh(5)}</section>`:`<section class="skarm"><h1>Klar</h1><p class="led">Ingen lista. Tryck Ny lista och välj PDF:en.</p>${me("plock-ny","Ny lista","prim")}</section>`;
let e=t.lager||[],a=(t.plock.ordrar||[]).filter(t=>"klar"===t.klass),n=t.klarFilter||Be(),r=function(t,e,a){const n=a.klarFilter||Be();
let r=ie(t,e,{fraga:a.listaSok}
);
r=r.filter(t=>!(n.vask&&!t.endastVask||n.langder&&n.langder.length&&n.langder.indexOf(Ce(t))<0||n.klasser&&n.klasser.length&&n.klasser.indexOf(Ie(t))<0));
const i=n.sort||"fack";
return r=r.slice().sort((t,e)=>{if("order"===i)return String(t.ordernr).localeCompare(String(e.ordernr),"sv",{numeric:!0}
);
if("storlek"===i){const a=Number(Ce(t)||0),n=Number(Ce(e)||0);
return a!==n?a-n:Ie(t).localeCompare(Ie(e))}
const a=(t.grupper||[])[0]&&(t.grupper||[])[0].fack||"￿",n=(e.grupper||[])[0]&&(e.grupper||[])[0].fack||"￿";
return String(a).localeCompare(String(n),"sv",{numeric:!0}
)||String(t.ordernr).localeCompare(String(e.ordernr),"sv",{numeric:!0}
)}
),r}
(a,e,t),i=[...new Set(a.map(Ce).filter(Boolean))].sort((t,e)=>Number(t)-Number(e)),o=["S","M","L"].filter(t=>a.some(e=>Ie(e)===t)),s=(n.vask?1:0)+(n.langder||[]).length+(n.klasser||[]).length;
const l=(t,e,a,n)=>`<button type="button" class="filterknapp${n?" vald":""}" data-akt="${t}" data-id="${oe(e)}" aria-pressed="${n?"true":"false"}">${a}</button>`;
let c=l("klar-filter-vask","vask","Endast vask",!!n.vask);
c+=i.map(t=>l("klar-filter-langd",t,t,(n.langder||[]).indexOf(t)>=0)).join(""),c+=o.map(t=>l("klar-filter-klass",t,t,(n.klasser||[]).indexOf(t)>=0)).join("");
const d=r.length?"":`<p class="led" id="klar-tom">${function(t){return!(!t||!(t.vask||t.langder&&t.langder.length||t.klasser&&t.klasser.length))}(n)||(t.listaSok||"").trim()?"Inga ordrar matchar: "+oe([Te(n),(t.listaSok||"").trim()].filter(Boolean).join(", ")):"Inga ordrar redo att plocka."}</p>`;
return`<section class="skarm klar-skarm"><div class="klar-huvud"><h1>Klar</h1><span class="klar-redo">${a.length} ordrar redo</span></div>\n    ${he(t)}\n    <div class="klar-verktyg"><div class="filter" id="klar-filter">${c}</div><div class="klar-filter-rad"><span id="klar-filter-antal">${s?"Filter ("+s+")":"Filter"}</span><div class="klar-sort" role="group" aria-label="Sortering"><button type="button" class="chip${"fack"===(n.sort||"fack")?" vald":""}" data-akt="klar-sort" data-sort="fack">Fack</button><button type="button" class="chip${"storlek"===n.sort?" vald":""}" data-akt="klar-sort" data-sort="storlek">Storlek</button><button type="button" class="chip${"order"===n.sort?" vald":""}" data-akt="klar-sort" data-sort="order">Ordernr</button></div><button type="button" class="textknapp" data-akt="klar-filter-rensa"${s?"":" disabled"}>Rensa</button></div></div>\n    <div id="plock-lista">${r.length?r.map(e=>$e(e,t)).join(""):d}</div>\n  </section>`}
(t):"hela"===t.vy?function(t){if(!t.plock||!t.plock.antal)return t.skeletonVisa?`<section class="skarm"><h1>Hela listan</h1>${yh(5)}</section>`:`<section class="skarm"><h1>Hela listan</h1><p class="led">Ingen lista. Tryck Ny lista.</p>${me("plock-ny","Ny lista","prim")}</section>`;
let e=t.helaFilter||"alla",a=ie(t.plock.ordrar,t.lager||[],{fraga:t.listaSok,filter:e}
),n=(t,a)=>`<button type="button" class="chip${e===t?" vald":""}" data-akt="hela-filter" data-filter="${t}">${a}</button>`;
return`<section class="skarm"><h1>Hela listan</h1>\n    ${he(t)}\n    <div class="chiprad">${n("alla","Alla")}${n("klar","Klar")}${n("delvis","Delvis")}${n("vantar","Väntar")}${n("plockade","Plockade")}</div>\n    <div id="plock-lista">${a.length?a.map(e=>$e(e,t)).join(""):'<p class="led">Ingen order matchar.</p>'}</div>\n  </section>`}
(t):"fackvy"===t.vy?function(t){let e=t.fackGrupper||[],a=(t.fackSok||"").trim(),n=e.filter(t=>!a||t.fack===a||t.skivor.some(t=>t.serienr===a||t.ordernr&&(t.ordernr.endsWith(a)||t.ordernr===a))),r=n.map(e=>{const a=t.oppetFack===e.fack,n="Banan"===e.fack,r=e.ordrar||[...new Set((e.skivor||[]).filter(t=>t.iLista&&t.ordernr).map(t=>t.ordernr))].length,i=a?`${e.antal} ${1===e.antal?"skiva":"skivor"} · ${r} ${1===r?"order":"ordrar"}`:e.antal?`${n?"Plats · ":""}${e.antal} ${1===e.antal?"skiva":"skivor"}`:"tomt",o=a?`<ul class="fack-skivor">${bd(e.skivor)}</ul>`:"";
return`<div class="fack-kort${a?" oppen":""}${n?" banan":""}"><button type="button" class="fackrad${n?" banan":""}${a?" oppen":""}" data-akt="oppna-fack" data-fack="${oe(e.fack)}"><span class="fack-siffra${n?" lang":""}">${oe(n?"Banan":e.fack)}</span><span class="fack-meta">${i}</span><span class="fack-chev" aria-hidden="true">${a?"▾":"›"}</span></button>${o}</div>`}
).join("");
const i=t.skeletonVisa?yh(5):a&&!n.length?`<p class="led">Inga fack matchar '${oe(a)}'.</p>`:'<p class="led">Inga skivor i fack.</p>';
return`<section class="skarm"><h1>Fack</h1>\n    <label class="falt sokfalt sokfalt-tyst"><input id="fack-sok" inputmode="search" autocomplete="off" placeholder="Sök fack, order eller serienr" value="${oe(t.fackSok||"")}"></label>\n    <div id="fack-lista">${r||i}</div>\n  </section>`}
(t):"plock-in"===t.vy?Le(t):"plock-forhands"===t.vy?function(t){let e=t.forhands;
if(!e)return Le(t);
let a=e.meta||{}
,n=[a.plocklistenummer?`Plocklista ${a.plocklistenummer}`:"",a.leveransdatum?`Leverans ${a.leveransdatum}`:""].filter(Boolean).join(" · "),r=(e.rader||[]).slice(0,80).map(t=>`<li>${oe(t.id)}${t.serienr?` · ${oe(t.serienr)}`:""}${"Ja"===t.vask?" · Vask":""}${t.ladaKort?` · ${oe(t.ladaKort)}`:""}</li>`).join(""),i=(e.varningar||[]).map(t=>`<li>${oe(t)}</li>`).join("");
return`<section class="skarm">${ve("Så lästes listan","plock-ny")}\n    <p class="led">${e.rader.length} rader, varav ${e.ofullstandiga||0} utan position.</p>\n    ${n?`<p class="led">${oe(n)}</p>`:""}\n    ${i?`<ul class="varningar">${i}</ul>`:""}\n    <ol class="forhands">${r}</ol>\n    ${e.rader.length>80?`<p>och ${e.rader.length-80} till</p>`:""}\n    ${me("plock-anvand","Använd listan","prim",e.ok?"":" disabled")}\n  </section>`}
(t):"taut"===t.vy?Me(t):"taut-bekrafta"===t.vy?function(t){let e=t.tautVal;
return e?`<section class="skarm">${ve("Ta ut","ta-ut")}<h1>${oe(ue(e.ordernr,e.pos))}</h1>${we(e.fack,[e.pos])}<p class="led">Serienummer ${oe(e.serienr)}</p>${me("taut-ja","Ta ut","mork")}${me("ta-ut","Avbryt","textknapp")}</section>`:Me(t)}
(t):"sok"===t.vy?function(t){let e=t.sokTraffar,a=Array.isArray(e)?e.map(t=>`<article class="order"><h2>${oe(ue(t.ordernr,t.pos))}</h2>${t.fack?we(t.fack,[t.pos||""]):""}<p>${oe(t.status||t.lage||"")}${t.flagga?` · ${oe(t.flagga)}`:""}</p><p class="led">${oe(t.serienr||"")}</p></article>`).join(""):"";
const n=t.sokKord;
return`<section class="skarm">${ve("Sök","hem")}<p class="led">Fyra sista siffrorna eller hela ordernumret.</p>\n    <div class="slottrad" id="sok-siffror">${t.inmatning}</div>\n    ${ye()}\n    ${me("sok-kor","Sök","prim",4===t.inmatning.length||8===t.inmatning.length?"":" disabled")}\n    ${n&&!a?'<p id="sok-tom">Ingen träff.</p>':a}\n  </section>`}
(t):"installningar"===t.vy?function(t){let e=xe(),a=!(!e||"admin"!==e.roll);
return`<section class="skarm">${ve("Inställningar","hem")}\n    <p class="led" id="app-version">Pickr v30 · backend ${oe(t.backendVersion||"okänd")}</p>\n    ${a?`<details class="install-avancerat"><summary>Avancerat (server)</summary>\n    <label class="falt">Webbappens adress<textarea id="script-url">${oe(t.scriptUrl||"")}</textarea></label>\n    ${me("spara-url","Spara adressen","prim")}\n    ${me("testa-url","Testa koppling","pappers")}\n    </details>`:""}\n    <p id="installningar-svar">${oe(t.installSvar||"")}</p>\n  </section>`}
(t):"installera"===t.vy?function(t){return`<section class="skarm">${ve("Installera Pickr","hem")}\n    <p class="led">Visa QR-koden. Nästa telefon skannar den och öppnar Pickr. Adressen till kalkylbladet följer med.</p>\n    <div id="qr" class="qr" aria-label="QR-kod till appen"></div>\n    <p class="led" id="app-url">${oe(t.appUrl||"")}</p>\n    ${t.kanInstallera?me("installera-nu","Installera app","prim"):""}\n    <div class="ios-guide">\n      <p class="saknas-rubrik">iPhone</p>\n      <p>1. Tryck på Dela-knappen.</p>\n      <p>2. Välj Lägg till på hemskärmen.</p>\n    </div>\n    <div class="ios-guide">\n      <p class="saknas-rubrik">Android</p>\n      <p>Tryck Installera app om knappen syns. Annars: menyn i Chrome, sedan Installera app eller Lägg till på startskärmen.</p>\n    </div>\n  </section>`}
(t):"operator"===t.vy?function(t){return`<section class="skarm">${ve("Vem plockar","hem")}\n    <label class="falt">Namn eller initialer<input id="operator-namn" maxlength="40" value="${oe(t.operatorUtkast||t.operator||"")}"></label>\n    ${me("spara-operator","Spara","prim")}\n  </section>`}
(t):"mer"===t.vy?function(t){const e=xe()&&"admin"===xe().roll,a=t.deadLetter||[];
return`<section class="skarm" id="mer-skarm"><h1>Mer</h1>\n      <h2 class="mer-grupp">Lista</h2>\n      <button type="button" class="mer-rad" data-akt="plock-ny">${de("ny")}<span>Ny lista</span></button>\n      <button type="button" class="mer-rad" data-akt="ta-ut">${de("ut")}<span>Ta ut</span></button>\n      <button type="button" class="mer-rad" data-akt="sok">${de("sok")}<span>Sök order</span></button>\n      <button type="button" class="mer-rad" data-akt="start-inventering">${de("inv")}<span>Inventering</span></button>\n      <h2 class="mer-grupp">App</h2>\n      <button type="button" class="mer-rad" data-akt="installningar">${de("inst")}<span>Inställningar</span></button>\n      <button type="button" class="mer-rad" data-akt="installera">${de("app")}<span>Installera</span></button>\n      <button type="button" class="mer-rad" data-akt="byt-operator">${de("op")}<span>Operatör (${t.operator?oe(t.operator):"Namn"})</span></button>\n      ${e?`<h2 class="mer-grupp">Admin</h2>\n      <button type="button" class="mer-rad" data-auth="admin">${de("admin")}<span>Admin</span></button>\n      <button type="button" class="mer-rad" data-akt="historik">${de("hist")}<span>Historik &amp; prestanda</span></button>\n      <button type="button" class="mer-rad mer-fara" data-akt="rensa-plocklista">${de("rensa")}<span>Rensa plocklista</span></button>\n      <button type="button" class="mer-rad mer-fara" data-akt="rensa-fack">${de("rensa")}<span>Rensa skivor i fack</span></button>`:""}\n      ${a.length?`<div class="dead-letter" id="dead-letter"><h2>Fastnade synkposter</h2>${a.map((t,e)=>`<p>${oe(t.typ)} · ${oe(t.orsak||"")}</p>`).join("")}<button type="button" class="pappers" data-akt="dead-rensa">Rensa fastnade</button></div>`:""}\n      ${t.rensaAngra?'<button type="button" class="pappers" data-akt="rensa-plock-angra">Ångra rensning av plocklistan</button>':""}\n      ${t.rensaToast?`<div class="app-toast visa" id="rensa-toast" role="status">${oe(t.rensaToast)}</div>`:""}\n      ${t.adminRensa?`<div class="rensa-dim" id="rensa-dim" data-akt="rensa-nej"></div>`:""}\n      ${"rensa-plocklista"===t.adminRensa?`<div class="rensa-sheet" id="rensa-plock-bekrafta" role="dialog" aria-modal="true"><p>Detta tar bort dagens lista med ${t.plock&&t.plock.antal||0} ordrar.</p>${t.rensaFel?`<p class="fel rensa-fel">${oe(t.rensaFel)}</p>`:""}<button type="button" class="prim fara" data-akt="rensa-plock-ja"${t.rensaBusy?" disabled":""}>${t.rensaBusy?'<span class="knapp-spinner" aria-hidden="true"></span>':""}Ja, rensa plocklistan</button><button type="button" class="pappers" data-akt="rensa-nej">Avbryt</button></div>`:""}\n      ${"rensa-fack"===t.adminRensa?`<div class="rensa-sheet" id="rensa-fack-bekrafta" role="dialog" aria-modal="true"><p>Detta tar bort skivor som ligger i fack. Plockad historik sparas.</p><label class="falt">Fack<select id="rensa-fack-val"${t.rensaBusy?" disabled":""}><option value="alla">Alla fack</option>${[...new Set((t.lager||[]).filter(t=>"i fack"===t.status&&t.fack).map(t=>t.fack))].map(t=>`<option value="${oe(t)}">${oe(t)}</option>`).join("")}</select></label>${t.rensaFel?`<p class="fel rensa-fel">${oe(t.rensaFel)}</p>`:""}<button type="button" class="prim fara" data-akt="rensa-fack-ja"${t.rensaBusy?" disabled":""}>${t.rensaBusy?'<span class="knapp-spinner" aria-hidden="true"></span>':""}Ja, rensa skivor</button><button type="button" class="pappers" data-akt="rensa-nej">Avbryt</button></div>`:""}\n    </section>`}
(t):"historik"===t.vy?function(t){const e=t.historikData;
if(!e)return'<section class="skarm" id="historik-skarm"><h1>Historik &amp; prestanda</h1>'+(t.skeletonVisa?yh(6):'')+'</section>';
const a=e.anvandare||[],n=Math.max(1,...a.map(t=>t.ordrar||0)),r=a.map(t=>`<div class="hist-rad"><span>${oe(t.namn)}</span><svg viewBox="0 0 100 8" aria-hidden="true"><rect width="${Math.round((t.ordrar||0)/n*100)}" height="8" rx="2"></rect></svg><strong>${t.ordrar}</strong></div>`).join(""),i=(e.historik||[]).slice(0,80).map(t=>`<article class="hist-post"><strong>${oe(t.ordernr)}</strong><span>${oe(t.operator)} · ${oe(t.tid)}</span><span>${t.sekunder?oe(t.sekunder)+" s":"–"}</span></article>`).join("");
return`<section class="skarm" id="historik-skarm"><h1>Historik &amp; prestanda</h1>\n      <label class="falt">Sök order, namn eller datum<input id="historik-admin-q" value="${oe(t.historikQ||"")}"></label>\n      <div class="hist-filter"><input id="historik-fran" type="date" value="${oe(t.historikFran||"")}"><input id="historik-till" type="date" value="${oe(t.historikTill||"")}"><button type="button" class="prim" data-akt="historik-sok">Visa</button></div>\n      <div class="hist-chart" id="hist-chart">${r||'<p class="led">Ingen plockhistorik i urvalet.</p>'}</div>\n      <div id="hist-lista">${i||'<p class="led">Inga träffar.</p>'}</div>\n    </section>`}
(t):function(t){let e=xe(),a='<section class="skarm hem-skarm" id="hem-skarm"><div class="hem-topp"><h1 class="app-mark" aria-label="Pickr"><img src="icon-192.png" width="36" height="36" alt=""><span class="sr-only">Pickr</span></h1><div class="hem-topp-hoger">';
if(e&&(a+=ge(t)),a+='</div></div><div class="hem-rubrik"><h2>Utlastning</h2></div>',e){let t="admin"===e.roll?"Admin":"Användare";
a+=`<div class="hem-konto-kort"><span class="hem-avatar">${oe((e.namn||"?").slice(0,2).toUpperCase())}</span><div><strong>${oe(e.namn||"")} · ${t}</strong><span>Inloggad</span></div><button type="button" class="textknapp hem-logga-ut" data-auth="byt-person">Logga ut</button></div>`}
if(e){a+=`<button type="button" class="hem-klar-kort" data-akt="nav-klar"><span class="hem-antal">${t.klaraKvar||0}</span><span><strong>Klar</strong><span>Ordrar redo att plocka</span></span><span class="hem-pil" aria-hidden="true">→</span></button>`,a+='<button type="button" class="hem-inv-kort" data-akt="start-inventering"><span class="hem-inv-ikon" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M8 4h8v3H8zM7 6H6v14h12V6h-1"/><path d="m9 13 2 2 4-4"/></svg></span><span><strong>Inventering</strong><span>Kontrollera vad som står i varje fack</span></span><span class="hem-pil" aria-hidden="true">→</span></button>',a+='<div class="hem-snabb"><button type="button" data-akt="plock"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 4h10v16H7z"/><path d="M9 8h6M9 12h6M9 16h4"/></svg>Plocklista</button><button type="button" data-akt="sok"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="6"/><path d="m16 16 4 4"/></svg>Sök order</button><button type="button" data-akt="ta-ut"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 4v10"/><path d="m8 10 4 4 4-4"/><path d="M5 19h14"/></svg>Ta ut</button></div>',a+='<button type="button" class="hem-hero" data-akt="inventering"><span class="hem-hero-ikon" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M4 8V5h3M20 8V5h-3M4 16v3h3M20 16v3h-3M8 12h8"/></svg></span><span><strong>Scanna</strong><span>Skanna fack &amp; skivor</span></span><span class="hem-pil" aria-hidden="true">→</span></button>',a+=`<div class="hem-bottenrad">${xe()&&"admin"===xe().roll?'<button type="button" data-auth="admin">Admin</button>':""}<button type="button" data-akt="installningar">Inställningar</button></div>`}
else a+='<button type="button" class="hem-hero" data-akt="inventering"><span class="hem-hero-ikon" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M4 8V5h3M20 8V5h-3M4 16v3h3M20 16v3h-3M8 12h8"/></svg></span><span><strong>Scanna</strong><span>Skanna fack &amp; skivor</span></span><span class="hem-pil" aria-hidden="true">→</span></button>',a+='<button type="button" class="hem-login-kort" data-auth="login-oppna"><strong>Logga in</strong><span>6-siffrig kod</span></button><button type="button" class="hem-install" data-akt="installningar">Inställningar</button>';
return a+"</section>"}
(t),e+""+function(t){if("hem"===t.vy)return t.inloggad?`<div class="synk-bar synk-bar-hem" id="synk-bar"${t.httpBusy?"":" hidden"} aria-hidden="true"><span></span></div>`:"";
if(!t.inloggad&&"inventering"!==t.vy)return"";
let e="";
if("inventering"===t.vy){let a=t.inventeringLage?!1!==t.invLjud:!1!==t.skannLjud;
e=`<div class="skann-dock" id="skann-topp">\n    <div class="skann-fack">\n      <span class="fack-etikett">FACK</span>\n      <strong id="fack-id">${oe(t.fack||"—")}</strong>\n      <span class="skannade-ruta"><strong id="skannade">${t.skannade||0}</strong> skannade</span>\n      <span class="sr-only" id="plock-raknare">${oe(t.raknare||"")}</span>\n      <button type="button" class="ikonknapp skann-mini" data-akt="vaxla-ljud" aria-label="${a?"Ljud":"Vibration"}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 10v4h3l4 3V7L7 10H4z"/><path d="M16 9.5a4 4 0 0 1 0 5"/></svg><span>${a?"Ljud på":"Tyst"}</span></button>\n      <button type="button" class="ikonknapp skann-mini" data-akt="mer" aria-label="Meny"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 7h14M5 12h14M5 17h14"/></svg><span>Meny</span></button>\n    </div>\n    <div class="skann-ikoner">\n      <button type="button" class="banan-knapp${t.bananShot?" pa":""}" data-akt="banan" aria-pressed="${t.bananShot?"true":"false"}">Banan</button>\n      <button type="button" class="ikonknapp${t.ficklampa?" pa":""}" data-akt="ficklampa" aria-label="Ficklampa" ${!1===t.ficklampaFinns?"disabled":""}>Lampa</button>\n      <button type="button" class="ikonknapp" data-akt="visa-manuell" aria-label="Skriv nr">Skriv nr</button>\n    </div>\n  </div>`}
let a="";
return t.inloggad&&(a=`<div class="list-huvud">${t.vy,'<span class="app-mark" aria-label="Pickr"><img src="icon-192.png" width="32" height="32" alt=""></span>'}${ge(t)}</div>${"inventering"===t.vy?"":`<div class="synk-bar" id="synk-bar"${t.httpBusy?"":" hidden"} aria-hidden="true"><span></span></div>`}`),`<div class="docka${"inventering"===t.vy?" docka-skann":" docka-lista"}" id="docka">${a}${e}</div>`}
(t)+function(t){let e=t.klaraKvar||0,a="inventering"===t.vy?"skanna":"klar"===t.vy||"plock"===t.vy||"plockorder"===t.vy?"klar":"hela"===t.vy?"hela":"fackvy"===t.vy?"fack":"hem"===t.vy?"hem":"mer"===t.vy||"historik"===t.vy||"installningar"===t.vy||"installera"===t.vy||"operator"===t.vy?"mer":"";
return t.inloggad?`<nav class="botten botten-sex" id="bottenmeny">\n    <button type="button" class="navknapp nav-skanna${"skanna"===a?" vald avsluta":""}" data-akt="inventering">${ce("skanna"===a?"avsluta":"scanna")}<span>${"skanna"===a?"Avsluta":"Scanna"}</span></button>\n    <button type="button" class="navknapp${"klar"===a?" vald":""}" data-akt="nav-klar">${ce("klar")}<span>Klar</span> <span class="nav-badge" id="klar-badge">${e}</span></button>\n    <button type="button" class="navknapp${"hela"===a?" vald":""}" data-akt="nav-hela">${ce("hela")}<span>Hela</span></button>\n    <button type="button" class="navknapp${"fack"===a?" vald":""}" data-akt="nav-fack">${ce("fack")}<span>Fack</span></button>\n    <button type="button" class="navknapp${"hem"===a?" vald":""}" data-akt="hem">${ce("hem")}<span>Hem</span></button>\n    <button type="button" class="navknapp${"mer"===a?" vald":""}" data-akt="mer">${ce("mer")}<span>Mer</span></button>\n  </nav>`:`<nav class="botten botten-utloggad" id="bottenmeny">\n    <button type="button" class="navknapp nav-skanna${"skanna"===a?" vald avsluta":""}" data-akt="inventering">${ce("skanna"===a?"avsluta":"scanna")}<span>${"skanna"===a?"Avsluta":"Scanna"}</span></button>\n    <button type="button" class="navknapp${"hem"===a?" vald":""}" data-akt="hem">${ce("hem")}<span>Hem</span></button>\n  </nav>`}
(t)+function(t){if(!t.synkRutaOppen)return"";
let e=t.ko||0;
return`<div class="synk-bak" data-akt="synk-stang"></div><div class="synk-ruta" id="synk-ruta"><p>${ke()}</p>${e?`<p class="synk-ko">${e} i kö</p>`:""}<button type="button" class="prim" data-akt="synk-nu">Synka nu</button><button type="button" class="pappers" data-akt="synk-stang">Stäng</button></div>`}
(t)}
function je(t,e,a){try{const n=JSON.parse(localStorage.getItem("pickr-plock-meta-v27")||"{}")[t+"-"+e];
return n&&n[a]?n[a]:""}
catch(t){return""}
}
var Oe=0;
function Ne(t){let e=document.getElementById("skann-ok");
e||(e=document.createElement("div"),e.id="skann-ok",document.body.appendChild(e));
const a=t&&"Banan"===t.fack?"Banan":t&&t.fack?"Fack "+t.fack:"",n=t&&"fack"!==t.typ;
e.hidden=!1,e.className="skann-ok visa "+(n?"skiva":"fack"),e.setAttribute("aria-live","polite"),e.innerHTML=n?`<div class="skann-ok-kort"><svg class="skann-ok-ikon" viewBox="0 0 72 72" aria-hidden="true"><circle cx="36" cy="36" r="30"></circle><path d="M22 37.5 32 47.5 51 26"></path></svg><strong class="skann-ok-serie">${t.serienr||""}</strong><span class="skann-ok-fack">${a}</span></div>`:`<div class="skann-ok-kort"><strong class="skann-ok-facknr">${"Banan"===t.fack?"Banan":t.fack||""}</strong><span class="skann-ok-fack">Fack valt</span></div>`,clearTimeout(Oe),Oe=setTimeout(()=>{e.classList.remove("visa"),e.classList.add("ut"),Oe=setTimeout(()=>{e.hidden=!0,e.className="skann-ok"}
,160)}
,800)}
var De="pickr-dead-letter-v27";
function Re(){try{const t=JSON.parse(localStorage.getItem(De)||"[]");
return Array.isArray(t)?t:[]}
catch(t){return[]}
}
function _e(t,e){const a=Re();
a.push({typ:t&&t.typ||"okand",orsak:e||"",tid:Date.now(),item:t}
);
try{localStorage.setItem(De,JSON.stringify(a.slice(-40)))}
catch(t){}
}
var Ve="fack-ko-v1",Ke=[["Aztec","M"],["Codabar","L"],["Code39","L"],["Code93","L"],["Code128","L"],["DataBar","L"],["DataBarExpanded","L"],["DataMatrix","M"],["EAN-8","L"],["EAN-13","L"],["ITF","L"],["MaxiCode","M"],["PDF417","M"],["QRCode","M"],["UPC-A","L"],["UPC-E","L"],["MicroQRCode","M"],["rMQRCode","M"],["DXFilmEdge","L"],["DataBarLimited","L"]],Ue=Ke.map(([t])=>t),ze=Ue.filter((t,e)=>"L"===Ke[e][1]),He=Ue.filter((t,e)=>"M"===Ke[e][1]);
function We(t){switch(t){case"Linear-Codes":return ze.reduce((t,e)=>t|We(e),0);
case"Matrix-Codes":return He.reduce((t,e)=>t|We(e),0);
case"Any":return(1<<Ke.length)-1;
case"None":return 0;
default:return 1<<Ue.indexOf(t)}
}
function qe(t){if(0===t)return"None";
let e=31-Math.clz32(t);
return Ue[e]}
function Ge(t){return t.reduce((t,e)=>t|We(e),0)}
var Je=["LocalAverage","GlobalHistogram","FixedThreshold","BoolCast"];
function Qe(t){return Je.indexOf(t)}
var Xe=["Unknown","ASCII","ISO8859_1","ISO8859_2","ISO8859_3","ISO8859_4","ISO8859_5","ISO8859_6","ISO8859_7","ISO8859_8","ISO8859_9","ISO8859_10","ISO8859_11","ISO8859_13","ISO8859_14","ISO8859_15","ISO8859_16","Cp437","Cp1250","Cp1251","Cp1252","Cp1256","Shift_JIS","Big5","GB2312","GB18030","EUC_JP","EUC_KR","UTF16BE","UTF16BE","UTF8","UTF16LE","UTF32BE","UTF32LE","BINARY"];
function Ze(t){return"UnicodeBig"===t?Xe.indexOf("UTF16BE"):Xe.indexOf(t)}
var Ye=["Text","Binary","Mixed","GS1","ISO15434","UnknownECI"];
function ta(t){return Ye[t]}
var ea=["Ignore","Read","Require"];
function aa(t){return ea.indexOf(t)}
var na=["Plain","ECI","HRI","Hex","Escaped"];
function ra(t){return na.indexOf(t)}
var ia={formats:[],tryHarder:!0,tryRotate:!0,tryInvert:!0,tryDownscale:!0,tryDenoise:!1,binarizer:"LocalAverage",isPure:!1,downscaleFactor:3,downscaleThreshold:500,minLineCount:2,maxNumberOfSymbols:255,tryCode39ExtendedMode:!0,returnErrors:!1,eanAddOnSymbol:"Ignore",textMode:"HRI",characterSet:"Unknown"}
;
function oa(t){return{...t,formats:Ge(t.formats),binarizer:Qe(t.binarizer),eanAddOnSymbol:aa(t.eanAddOnSymbol),textMode:ra(t.textMode),characterSet:Ze(t.characterSet)}
}
function sa(t){return{...t,format:qe(t.format),contentType:ta(t.contentType),eccLevel:t.ecLevel}
}
var la={locateFile:(t,e)=>{let a=t.match(/_(.+?)\.wasm$/);
return a?`https://fastly.jsdelivr.net/npm/zxing-wasm@2.2.1/dist/${a[1]}/${t}`:e+t}
}
,ca=new WeakMap;
function da(t,e){return Object.is(t,e)||Object.keys(t).length===Object.keys(e).length&&Object.keys(t).every(a=>Object.hasOwn(e,a)&&t[a]===e[a])}
function ua(t,{overrides:e,equalityFn:a=da,fireImmediately:n=!1}
={}
){var r;
let i,[o,s]=null!=(r=ca.get(t))?r:[la],l=e??o;
if(n){if(s&&(i=a(o,l)))return s;
let e=t({...l}
);
return ca.set(t,[l,e]),e}
(i??a(o,l))||ca.set(t,[l])}
var pa=async function(t={}
){var e,a,n,r=t,i=new Promise((t,e)=>{a=t,n=e}
),o="object"==typeof window,s=typeof Bun<"u",l=typeof WorkerGlobalScope<"u";
"object"==typeof process&&null!==(e=process.versions)&&void 0!==e&&e.node&&process.type;
var c,d,u="./this.program",p="";
if(o||l||s){try{p=new URL(".",void 0).href}
catch{}
l&&(d=t=>{var e=new XMLHttpRequest;
return e.open("GET",t,!1),e.responseType="arraybuffer",e.send(null),new Uint8Array(e.response)}
),c=async t=>{var e=await fetch(t,{credentials:"same-origin"}
);
if(e.ok)return e.arrayBuffer();
throw new Error(e.status+" : "+e.url)}
}
var f,k,g,h,v,m,y,b,w,$,S=console.log.bind(console),x=console.error.bind(console),A=!1;
function B(){var t=k.buffer;
g=new Int8Array(t),v=new Int16Array(t),r.HEAPU8=h=new Uint8Array(t),m=new Uint16Array(t),y=new Int32Array(t),b=new Uint32Array(t),w=new Float32Array(t),$=new Float64Array(t)}
var C,I=0,T=null;
function L(t){var e;
null===(e=r.onAbort)||void 0===e||e.call(r,t),x(t="Aborted("+t+")"),A=!0,t+=". Build with -sASSERTIONS for more info.";
var a=new WebAssembly.RuntimeError(t);
throw n(a),a}
async function M(t,e,a){if(!t&&"function"==typeof WebAssembly.instantiateStreaming)try{var n=fetch(e,{credentials:"same-origin"}
);
return await WebAssembly.instantiateStreaming(n,a)}
catch(t){x(`wasm streaming compile failed: ${t}`),x("falling back to ArrayBuffer instantiation")}
return async function(t,e){try{var a=await async function(t){if(!f)try{var e=await c(t);
return new Uint8Array(e)}
catch{}
return function(t){if(t==C&&f)return new Uint8Array(f);
if(d)return d(t);
throw"both async and sync fetching of the wasm failed"}
(t)}
(t);
return await WebAssembly.instantiate(a,e)}
catch(t){x(`failed to asynchronously prepare wasm: ${t}`),L(t)}
}
(e,a)}
var F=t=>{for(;
t.length>0;
)t.shift()(r)}
,P=[],E=t=>P.push(t),j=[],O=t=>j.push(t),N=t=>$e(t),D=()=>Se(),R=[],_=0,V=0;
class K{constructor(t){this.excPtr=t,this.ptr=t-24}
set_type(t){b[this.ptr+4>>2]=t}
get_type(){return b[this.ptr+4>>2]}
set_destructor(t){b[this.ptr+8>>2]=t}
get_destructor(){return b[this.ptr+8>>2]}
set_caught(t){t=t?1:0,g[this.ptr+12]=t}
get_caught(){return 0!=g[this.ptr+12]}
set_rethrown(t){t=t?1:0,g[this.ptr+13]=t}
get_rethrown(){return 0!=g[this.ptr+13]}
init(t,e){this.set_adjusted_ptr(0),this.set_type(t),this.set_destructor(e)}
set_adjusted_ptr(t){b[this.ptr+16>>2]=t}
get_adjusted_ptr(){return b[this.ptr+16>>2]}
}
var U=t=>we(t),z=t=>{var e=V;
if(!e)return U(0),0;
var a=new K(e);
a.set_adjusted_ptr(e);
var n=a.get_type();
if(!n)return U(0),e;
for(var r of t){if(0===r||r===n)break;
var i=a.ptr+16;
if(Be(r,n,i))return U(r),e}
return U(n),e}
,H={}
,W=t=>{for(;
t.length;
){var e=t.pop();
t.pop()(e)}
}
;
function q(t){return this.fromWireType(b[t>>2])}
var G,J={}
,Q={}
,X={}
,Z=class extends Error{constructor(t){super(t),this.name="InternalError"}
}
,Y=t=>{throw new Z(t)}
,tt=(t,e,a)=>{function n(e){var n=a(e);
n.length!==t.length&&Y("Mismatched type converter count");
for(var r=0;
r<t.length;
++r)rt(t[r],n[r])}
t.forEach(t=>X[t]=e);
var r=new Array(e.length),i=[],o=0;
e.forEach((t,e)=>{Q.hasOwnProperty(t)?r[e]=Q[t]:(i.push(t),J.hasOwnProperty(t)||(J[t]=[]),J[t].push(()=>{r[e]=Q[t],++o===i.length&&n(r)}
))}
),0===i.length&&n(r)}
,et=t=>{for(var e="",a=t;
h[a];
)e+=G[h[a++]];
return e}
,at=class extends Error{constructor(t){super(t),this.name="BindingError"}
}
,nt=t=>{throw new at(t)}
;
function rt(t,e){return function(t,e){let a=arguments.length>2&&void 0!==arguments[2]?arguments[2]:{}
;
var n=e.name;
if(t||nt(`type "${n}" must have a positive integer typeid pointer`),Q.hasOwnProperty(t)){if(a.ignoreDuplicateRegistrations)return;
nt(`Cannot register type '${n}' twice`)}
if(Q[t]=e,delete X[t],J.hasOwnProperty(t)){var r=J[t];
delete J[t],r.forEach(t=>t())}
}
(t,e,arguments.length>2&&void 0!==arguments[2]?arguments[2]:{}
)}
var it=t=>({count:t.count,deleteScheduled:t.deleteScheduled,preservePointerOnDelete:t.preservePointerOnDelete,ptr:t.ptr,ptrType:t.ptrType,smartPtr:t.smartPtr,smartPtrType:t.smartPtrType}
),ot=t=>{nt(t.$$.ptrType.registeredClass.name+" instance already deleted")}
,st=!1,lt=t=>{}
,ct=t=>{t.count.value-=1,0===t.count.value&&(t=>{t.smartPtr?t.smartPtrType.rawDestructor(t.smartPtr):t.ptrType.registeredClass.rawDestructor(t.ptr)}
)(t)}
,dt=t=>typeof FinalizationRegistry>"u"?(dt=t=>t,t):(st=new FinalizationRegistry(t=>{ct(t.$$)}
),lt=t=>st.unregister(t),(dt=t=>{var e=t.$$;
if(e.smartPtr){var a={$$:e}
;
st.register(t,a,t)}
return t}
)(t));
function ut(){}
var pt=(t,e)=>Object.defineProperty(e,"name",{value:t}
),ft={}
,kt=(t,e,a)=>{if(void 0===t[e].overloadTable){var n=t[e];
t[e]=function(){for(var n=arguments.length,r=new Array(n),i=0;
i<n;
i++)r[i]=arguments[i];
return t[e].overloadTable.hasOwnProperty(r.length)||nt(`Function '${a}' called with an invalid number of arguments (${r.length}) - expects one of (${t[e].overloadTable})!`),t[e].overloadTable[r.length].apply(this,r)}
,t[e].overloadTable=[],t[e].overloadTable[n.argCount]=n}
}
,gt=(t,e,a)=>{r.hasOwnProperty(t)?((void 0===a||void 0!==r[t].overloadTable&&void 0!==r[t].overloadTable[a])&&nt(`Cannot register public name '${t}' twice`),kt(r,t,t),r[t].overloadTable.hasOwnProperty(a)&&nt(`Cannot register multiple overloads of a function with the same number of arguments (${a})!`),r[t].overloadTable[a]=e):(r[t]=e,r[t].argCount=a)}
;
function ht(t,e,a,n,r,i,o,s){this.name=t,this.constructor=e,this.instancePrototype=a,this.rawDestructor=n,this.baseClass=r,this.getActualType=i,this.upcast=o,this.downcast=s,this.pureVirtualFunctions=[]}
var vt=(t,e,a)=>{for(;
e!==a;
)e.upcast||nt(`Expected null or instance of ${a.name}, got an instance of ${e.name}`),t=e.upcast(t),e=e.baseClass;
return t}
,mt=t=>{if(null===t)return"null";
var e=typeof t;
return"object"===e||"array"===e||"function"===e?t.toString():""+t}
;
function yt(t,e){if(null===e)return this.isReference&&nt(`null is not a valid ${this.name}`),0;
e.$$||nt(`Cannot pass "${mt(e)}" as a ${this.name}`),e.$$.ptr||nt(`Cannot pass deleted object as a pointer of type ${this.name}`);
var a=e.$$.ptrType.registeredClass;
return vt(e.$$.ptr,a,this.registeredClass)}
function bt(t,e){var a;
if(null===e)return this.isReference&&nt(`null is not a valid ${this.name}`),this.isSmartPointer?(a=this.rawConstructor(),null!==t&&t.push(this.rawDestructor,a),a):0;
(!e||!e.$$)&&nt(`Cannot pass "${mt(e)}" as a ${this.name}`),e.$$.ptr||nt(`Cannot pass deleted object as a pointer of type ${this.name}`),!this.isConst&&e.$$.ptrType.isConst&&nt(`Cannot convert argument of type ${e.$$.smartPtrType?e.$$.smartPtrType.name:e.$$.ptrType.name} to parameter type ${this.name}`);
var n=e.$$.ptrType.registeredClass;
if(a=vt(e.$$.ptr,n,this.registeredClass),this.isSmartPointer)switch(void 0===e.$$.smartPtr&&nt("Passing raw pointer to smart pointer is illegal"),this.sharingPolicy){case 0:e.$$.smartPtrType===this?a=e.$$.smartPtr:nt(`Cannot convert argument of type ${e.$$.smartPtrType?e.$$.smartPtrType.name:e.$$.ptrType.name} to parameter type ${this.name}`);
break;
case 1:a=e.$$.smartPtr;
break;
case 2:if(e.$$.smartPtrType===this)a=e.$$.smartPtr;
else{var r=e.clone();
a=this.rawShare(a,_t.toHandle(()=>r.delete())),null!==t&&t.push(this.rawDestructor,a)}
break;
default:nt("Unsupporting sharing policy")}
return a}
function wt(t,e){if(null===e)return this.isReference&&nt(`null is not a valid ${this.name}`),0;
e.$$||nt(`Cannot pass "${mt(e)}" as a ${this.name}`),e.$$.ptr||nt(`Cannot pass deleted object as a pointer of type ${this.name}`),e.$$.ptrType.isConst&&nt(`Cannot convert argument of type ${e.$$.ptrType.name} to parameter type ${this.name}`);
var a=e.$$.ptrType.registeredClass;
return vt(e.$$.ptr,a,this.registeredClass)}
var $t=(t,e,a)=>{if(e===a)return t;
if(void 0===a.baseClass)return null;
var n=$t(t,e,a.baseClass);
return null===n?null:a.downcast(n)}
,St={}
,xt=(t,e)=>((!e.ptrType||!e.ptr)&&Y("makeClassHandle requires ptr and ptrType"),!!e.smartPtrType!=!!e.smartPtr&&Y("Both smartPtrType and smartPtr must be specified"),e.count={value:1}
,dt(Object.create(t,{$$:{value:e,writable:!0}
}
)));
function At(t,e,a,n,r,i,o,s,l,c,d){this.name=t,this.registeredClass=e,this.isReference=a,this.isConst=n,this.isSmartPointer=r,this.pointeeType=i,this.sharingPolicy=o,this.rawGetPointee=s,this.rawConstructor=l,this.rawShare=c,this.rawDestructor=d,r||void 0!==e.baseClass?this.toWireType=bt:n?(this.toWireType=yt,this.destructorFunction=null):(this.toWireType=wt,this.destructorFunction=null)}
var Bt,Ct=(t,e,a)=>{r.hasOwnProperty(t)||Y("Replacing nonexistent public symbol"),void 0!==r[t].overloadTable&&void 0!==a?r[t].overloadTable[a]=e:(r[t]=e,r[t].argCount=a)}
,It=[],Tt=t=>{var e=It[t];
return e||(It[t]=e=Bt.get(t)),e}
,Lt=function(t,e){var a=(t=et(t)).includes("j")?function(t,e){let a=arguments.length>2&&void 0!==arguments[2]&&arguments[2];
return function(){for(var n=arguments.length,r=new Array(n),i=0;
i<n;
i++)r[i]=arguments[i];
return function(t,e){let a=arguments.length>2&&void 0!==arguments[2]?arguments[2]:[];
return t.includes("j")?dynCallLegacy(t,e,a):Tt(e)(...a)}
(t,e,r,a)}
}
(t,e):Tt(e);
return"function"!=typeof a&&nt(`unknown function pointer with signature ${t}: ${e}`),a}
;
class Mt extends Error{}
var Ft=t=>{var e=he(t),a=et(e);
return ve(e),a}
,Pt=(t,e)=>{var a=[],n={}
;
throw e.forEach(function t(e){if(!n[e]&&!Q[e]){if(X[e])return void X[e].forEach(t);
a.push(e),n[e]=!0}
}
),new Mt(`${t}: `+a.map(Ft).join([", "]))}
,Et=(t,e)=>{for(var a=[],n=0;
n<t;
n++)a.push(b[e+4*n>>2]);
return a}
;
function jt(t,e,a,n,r,i){var o=e.length;
o<2&&nt("argTypes array size mismatch! Must at least get return value and 'this' types!");
var s=null!==e[1]&&null!==a,l=function(t){for(var e=1;
e<t.length;
++e)if(null!==t[e]&&void 0===t[e].destructorFunction)return!0;
return!1}
(e),c="void"!==e[0].name,d=o-2,u=new Array(d),p=[],f=[];
return pt(t,function(){var t;
f.length=0,p.length=s?2:1,p[0]=r,s&&(t=e[1].toWireType(f,this),p[1]=t);
for(var a=0;
a<d;
++a)u[a]=e[a+2].toWireType(f,a<0||arguments.length<=a?void 0:arguments[a]),p.push(u[a]);
return function(a){if(l)W(f);
else for(var n=s?1:2;
n<e.length;
n++){var r=1===n?t:u[n-2];
null!==e[n].destructorFunction&&e[n].destructorFunction(r)}
if(c)return e[0].fromWireType(a)}
(n(...p))}
)}
var Ot=t=>{let e=(t=t.trim()).indexOf("(");
return-1===e?t:t.slice(0,e)}
,Nt=[],Dt=[0,1,,1,null,1,!0,1,!1,1],Rt=t=>{t>9&&0===--Dt[t+1]&&(Dt[t]=void 0,Nt.push(t))}
,_t={toValue:t=>(t||nt(`Cannot use deleted val. handle = ${t}`),Dt[t]),toHandle:t=>{switch(t){case void 0:return 2;
case null:return 4;
case!0:return 6;
case!1:return 8;
default:{let e=Nt.pop()||Dt.length;
return Dt[e]=t,Dt[e+1]=1,e}
}
}
}
,Vt={name:"emscripten::val",fromWireType:t=>{var e=_t.toValue(t);
return Rt(t),e}
,toWireType:(t,e)=>_t.toHandle(e),argPackAdvance:8,readValueFromPointer:q,destructorFunction:null}
,Kt=(t,e)=>{switch(e){case 4:return function(t){return this.fromWireType(w[t>>2])}
;
case 8:return function(t){return this.fromWireType($[t>>3])}
;
default:throw new TypeError(`invalid float width (${e}): ${t}`)}
}
,Ut=(t,e,a)=>{switch(e){case 1:return a?t=>g[t]:t=>h[t];
case 2:return a?t=>v[t>>1]:t=>m[t>>1];
case 4:return a?t=>y[t>>2]:t=>b[t>>2];
default:throw new TypeError(`invalid integer width (${e}): ${t}`)}
}
,zt=Object.assign({optional:!0}
,Vt),Ht=(t,e,a)=>((t,e,a,n)=>{if(!(n>0))return 0;
for(var r=a,i=a+n-1,o=0;
o<t.length;
++o){var s=t.charCodeAt(o);
if(s>=55296&&s<=57343&&(s=65536+((1023&s)<<10)|1023&t.charCodeAt(++o)),s<=127){if(a>=i)break;
e[a++]=s}
else if(s<=2047){if(a+1>=i)break;
e[a++]=192|s>>6,e[a++]=128|63&s}
else if(s<=65535){if(a+2>=i)break;
e[a++]=224|s>>12,e[a++]=128|s>>6&63,e[a++]=128|63&s}
else{if(a+3>=i)break;
e[a++]=240|s>>18,e[a++]=128|s>>12&63,e[a++]=128|s>>6&63,e[a++]=128|63&s}
}
return e[a]=0,a-r}
)(t,h,e,a),Wt=t=>{for(var e=0,a=0;
a<t.length;
++a){var n=t.charCodeAt(a);
n<=127?e++:n<=2047?e+=2:n>=55296&&n<=57343?(e+=4,++a):e+=3}
return e}
,qt=typeof TextDecoder<"u"?new TextDecoder:void 0,Gt=function(t){let e=arguments.length>1&&void 0!==arguments[1]?arguments[1]:0;
for(var a=e+(arguments.length>2&&void 0!==arguments[2]?arguments[2]:NaN),n=e;
t[n]&&!(n>=a);
)++n;
if(n-e>16&&t.buffer&&qt)return qt.decode(t.subarray(e,n));
for(var r="";
e<n;
){var i=t[e++];
if(128&i){var o=63&t[e++];
if(192!=(224&i)){var s=63&t[e++];
if((i=224==(240&i)?(15&i)<<12|o<<6|s:(7&i)<<18|o<<12|s<<6|63&t[e++])<65536)r+=String.fromCharCode(i);
else{var l=i-65536;
r+=String.fromCharCode(55296|l>>10,56320|1023&l)}
}
else r+=String.fromCharCode((31&i)<<6|o)}
else r+=String.fromCharCode(i)}
return r}
,Jt=(t,e)=>t?Gt(h,t,e):"",Qt=typeof TextDecoder<"u"?new TextDecoder("utf-16le"):void 0,Xt=(t,e)=>{for(var a=t>>1,n=a+e/2,r=a;
!(r>=n)&&m[r];
)++r;
if(r-a>16&&Qt)return Qt.decode(m.subarray(a,r));
for(var i="",o=a;
!(o>=n);
++o){var s=m[o];
if(0==s)break;
i+=String.fromCharCode(s)}
return i}
,Zt=(t,e,a)=>{if(null!=a||(a=2147483647),a<2)return 0;
for(var n=e,r=(a-=2)<2*t.length?a/2:t.length,i=0;
i<r;
++i){var o=t.charCodeAt(i);
v[e>>1]=o,e+=2}
return v[e>>1]=0,e-n}
,Yt=t=>2*t.length,te=(t,e)=>{for(var a=0,n="";
!(a>=e/4);
){var r=y[t+4*a>>2];
if(0==r)break;
if(++a,r>=65536){var i=r-65536;
n+=String.fromCharCode(55296|i>>10,56320|1023&i)}
else n+=String.fromCharCode(r)}
return n}
,ee=(t,e,a)=>{if(null!=a||(a=2147483647),a<4)return 0;
for(var n=e,r=n+a-4,i=0;
i<t.length;
++i){var o=t.charCodeAt(i);
if(o>=55296&&o<=57343&&(o=65536+((1023&o)<<10)|1023&t.charCodeAt(++i)),y[e>>2]=o,(e+=4)+4>r)break}
return y[e>>2]=0,e-n}
,ae=t=>{for(var e=0,a=0;
a<t.length;
++a){var n=t.charCodeAt(a);
n>=55296&&n<=57343&&++a,e+=4}
return e}
,ne=[],re={}
,ie=()=>{if("object"==typeof globalThis)return globalThis;
function t(t){t.$$$embind_global$$$=t;
var e="object"==typeof $$$embind_global$$$&&t.$$$embind_global$$$==t;
return e||delete t.$$$embind_global$$$,e}
if("object"==typeof $$$embind_global$$$||("object"==typeof global&&t(global)?$$$embind_global$$$=global:"object"==typeof self&&t(self)&&($$$embind_global$$$=self),"object"==typeof $$$embind_global$$$))return $$$embind_global$$$;
throw Error("unable to get global object.")}
,oe=(t,e)=>{var a=Q[t];
return void 0===a&&nt(`${e} has unknown type ${Ft(t)}`),a}
,se=Reflect.construct,le=(t,e)=>Math.ceil(t/e)*e,ce=t=>{var e=(t-k.buffer.byteLength+65535)/65536|0;
try{return k.grow(e),B(),1}
catch{}
}
,de={}
,ue=()=>{if(!ue.strings){var t={USER:"web_user",LOGNAME:"web_user",PATH:"/",PWD:"/",HOME:"/home/web_user",LANG:("object"==typeof navigator&&navigator.languages&&navigator.languages[0]||"C").replace("-","_")+".UTF-8",_:u||"./this.program"}
;
for(var e in de)void 0===de[e]?delete t[e]:t[e]=de[e];
var a=[];
for(var e in t)a.push(`${e}=${t[e]}`);
ue.strings=a}
return ue.strings}
,pe=[null,[],[]],fe=(t,e)=>{var a=pe[t];
0===e||10===e?((1===t?S:x)(Gt(a)),a.length=0):a.push(e)}
;
(()=>{for(var t=new Array(256),e=0;
e<256;
++e)t[e]=String.fromCharCode(e);
G=t}
)(),(()=>{let t=ut.prototype;
Object.assign(t,{isAliasOf(t){if(!(this instanceof ut&&t instanceof ut))return!1;
var e=this.$$.ptrType.registeredClass,a=this.$$.ptr;
t.$$=t.$$;
for(var n=t.$$.ptrType.registeredClass,r=t.$$.ptr;
e.baseClass;
)a=e.upcast(a),e=e.baseClass;
for(;
n.baseClass;
)r=n.upcast(r),n=n.baseClass;
return e===n&&a===r}
,clone(){if(this.$$.ptr||ot(this),this.$$.preservePointerOnDelete)return this.$$.count.value+=1,this;
var t=dt(Object.create(Object.getPrototypeOf(this),{$$:{value:it(this.$$)}
}
));
return t.$$.count.value+=1,t.$$.deleteScheduled=!1,t}
,delete(){this.$$.ptr||ot(this),this.$$.deleteScheduled&&!this.$$.preservePointerOnDelete&&nt("Object already scheduled for deletion"),lt(this),ct(this.$$),this.$$.preservePointerOnDelete||(this.$$.smartPtr=void 0,this.$$.ptr=void 0)}
,isDeleted(){return!this.$$.ptr}
,deleteLater(){return this.$$.ptr||ot(this),this.$$.deleteScheduled&&!this.$$.preservePointerOnDelete&&nt("Object already scheduled for deletion"),this.$$.deleteScheduled=!0,this}
}
);
let e=Symbol.dispose;
e&&(t[e]=t.delete)}
)(),Object.assign(At.prototype,{getPointee(t){return this.rawGetPointee&&(t=this.rawGetPointee(t)),t}
,destructor(t){var e;
null===(e=this.rawDestructor)||void 0===e||e.call(this,t)}
,argPackAdvance:8,readValueFromPointer:q,fromWireType:function(t){var e=this.getPointee(t);
if(!e)return this.destructor(t),null;
var a=((t,e)=>(e=((t,e)=>{for(void 0===e&&nt("ptr should not be undefined");
t.baseClass;
)e=t.upcast(e),t=t.baseClass;
return e}
)(t,e),St[e]))(this.registeredClass,e);
if(void 0!==a){if(0===a.$$.count.value)return a.$$.ptr=e,a.$$.smartPtr=t,a.clone();
var n=a.clone();
return this.destructor(t),n}
function r(){return this.isSmartPointer?xt(this.registeredClass.instancePrototype,{ptrType:this.pointeeType,ptr:e,smartPtrType:this,smartPtr:t}
):xt(this.registeredClass.instancePrototype,{ptrType:this,ptr:t}
)}
var i,o=this.registeredClass.getActualType(e),s=ft[o];
if(!s)return r.call(this);
i=this.isConst?s.constPointerType:s.pointerType;
var l=$t(e,this.registeredClass,i.registeredClass);
return null===l?r.call(this):this.isSmartPointer?xt(i.registeredClass.instancePrototype,{ptrType:i,ptr:l,smartPtrType:this,smartPtr:t}
):xt(i.registeredClass.instancePrototype,{ptrType:i,ptr:l}
)}
}
),r.noExitRuntime&&r.noExitRuntime,r.print&&(S=r.print),r.printErr&&(x=r.printErr),r.wasmBinary&&(f=r.wasmBinary),r.arguments&&r.arguments,r.thisProgram&&(u=r.thisProgram);
var ke={s:t=>{var e=new K(t);
return e.get_caught()||(e.set_caught(!0),_--),e.set_rethrown(!1),R.push(e),Ae(t),ye(t)}
,w:()=>{be(0,0);
var t=R.pop();
xe(t.excPtr),V=0}
,a:()=>z([]),j:t=>z([t]),m:(t,e)=>z([t,e]),P:()=>{var t=R.pop();
t||L("no exception to throw");
var e=t.excPtr;
throw t.get_rethrown()||(R.push(t),t.set_rethrown(!0),t.set_caught(!1),_++),V=e}
,p:(t,e,a)=>{throw new K(t).init(e,a),_++,V=t}
,ga:()=>_,d:t=>{throw V||(V=t),V}
,ba:()=>L(""),ua:t=>{var e=H[t];
delete H[t];
var a=e.rawConstructor,n=e.rawDestructor,r=e.fields,i=r.map(t=>t.getterReturnType).concat(r.map(t=>t.setterArgumentType));
tt([t],i,t=>{var i={}
;
return r.forEach((e,a)=>{var n=e.fieldName,o=t[a],s=t[a].optional,l=e.getter,c=e.getterContext,d=t[a+r.length],u=e.setter,p=e.setterContext;
i[n]={read:t=>o.fromWireType(l(c,t)),write:(t,e)=>{var a=[];
u(p,t,d.toWireType(a,e)),W(a)}
,optional:s}
}
),[{name:e.name,fromWireType:t=>{var e={}
;
for(var a in i)e[a]=i[a].read(t);
return n(t),e}
,toWireType:(t,e)=>{for(var r in i)if(!(r in e)&&!i[r].optional)throw new TypeError(`Missing field: "${r}"`);
var o=a();
for(r in i)i[r].write(o,e[r]);
return null!==t&&t.push(n,o),o}
,argPackAdvance:8,readValueFromPointer:q,destructorFunction:n}
]}
)}
,aa:(t,e,a,n,r)=>{}
,pa:(t,e,a,n)=>{rt(t,{name:e=et(e),fromWireType:function(t){return!!t}
,toWireType:function(t,e){return e?a:n}
,argPackAdvance:8,readValueFromPointer:function(t){return this.fromWireType(h[t])}
,destructorFunction:null}
)}
,sa:(t,e,a,n,r,i,o,s,l,c,d,u,p)=>{d=et(d),i=Lt(r,i),s&&(s=Lt(o,s)),c&&(c=Lt(l,c)),p=Lt(u,p);
var f=(t=>{var e=(t=t.replace(/[^a-zA-Z0-9_]/g,"$")).charCodeAt(0);
return e>=48&&e<=57?`_${t}`:t}
)(d);
gt(f,function(){Pt(`Cannot construct ${d} due to unbound types`,[n])}
),tt([t,e,a],n?[n]:[],e=>{var a,r;
e=e[0],r=n?(a=e.registeredClass).instancePrototype:ut.prototype;
var o=pt(d,function(){if(Object.getPrototypeOf(this)!==l)throw new at(`Use 'new' to construct ${d}`);
if(void 0===g.constructor_body)throw new at(`${d} has no accessible constructor`);
for(var t=arguments.length,e=new Array(t),a=0;
a<t;
a++)e[a]=arguments[a];
var n=g.constructor_body[e.length];
if(void 0===n)throw new at(`Tried to invoke ctor of ${d} with invalid number of parameters (${e.length}) - expected (${Object.keys(g.constructor_body).toString()}) parameters instead!`);
return n.apply(this,e)}
),l=Object.create(r,{constructor:{value:o}
}
);
o.prototype=l;
var u,k,g=new ht(d,o,l,p,a,i,s,c);
g.baseClass&&(null!==(k=(u=g.baseClass).__derivedClasses)&&void 0!==k||(u.__derivedClasses=[]),g.baseClass.__derivedClasses.push(g));
var h=new At(d,g,!0,!1,!1),v=new At(d+"*",g,!1,!1,!1),m=new At(d+" const*",g,!1,!0,!1);
return ft[t]={pointerType:v,constPointerType:m}
,Ct(f,o),[h,v,m]}
)}
,ra:(t,e,a,n,r,i)=>{var o=Et(e,a);
r=Lt(n,r),tt([],[t],t=>{var a=`constructor ${(t=t[0]).name}`;
if(void 0===t.registeredClass.constructor_body&&(t.registeredClass.constructor_body=[]),void 0!==t.registeredClass.constructor_body[e-1])throw new at(`Cannot register multiple constructors with identical number of parameters (${e-1}) for class '${t.name}'! Overload resolution is currently only performed using the parameter count, not actual type info!`);
return t.registeredClass.constructor_body[e-1]=()=>{Pt(`Cannot construct ${t.name} due to unbound types`,o)}
,tt([],o,n=>(n.splice(1,0,null),t.registeredClass.constructor_body[e-1]=jt(a,n,null,r,i),[])),[]}
)}
,H:(t,e,a,n,r,i,o,s,l,c)=>{var d=Et(a,n);
e=et(e),e=Ot(e),i=Lt(r,i),tt([],[t],t=>{var n=`${(t=t[0]).name}.${e}`;
function r(){Pt(`Cannot call ${n} due to unbound types`,d)}
e.startsWith("@@")&&(e=Symbol[e.substring(2)]),s&&t.registeredClass.pureVirtualFunctions.push(e);
var l=t.registeredClass.instancePrototype,c=l[e];
return void 0===c||void 0===c.overloadTable&&c.className!==t.name&&c.argCount===a-2?(r.argCount=a-2,r.className=t.name,l[e]=r):(kt(l,e,n),l[e].overloadTable[a-2]=r),tt([],d,r=>{var s=jt(n,r,t,i,o);
return void 0===l[e].overloadTable?(s.argCount=a-2,l[e]=s):l[e].overloadTable[a-2]=s,[]}
),[]}
)}
,na:t=>rt(t,Vt),V:(t,e,a)=>{rt(t,{name:e=et(e),fromWireType:t=>t,toWireType:(t,e)=>e,argPackAdvance:8,readValueFromPointer:Kt(e,a),destructorFunction:null}
)}
,W:(t,e,a,n,r,i,o,s)=>{var l=Et(e,a);
t=et(t),t=Ot(t),r=Lt(n,r),gt(t,function(){Pt(`Cannot call ${t} due to unbound types`,l)}
,e-1),tt([],l,a=>{var n=[a[0],null].concat(a.slice(1));
return Ct(t,jt(t,n,null,r,i),e-1),[]}
)}
,x:(t,e,a,n,r)=>{e=et(e);
let i=t=>t;
if(0===n){var o=32-8*a;
i=t=>t<<o>>>o,r=i(r)}
rt(t,{name:e,fromWireType:i,toWireType:(t,e)=>e,argPackAdvance:8,readValueFromPointer:Ut(e,a,0!==n),destructorFunction:null}
)}
,t:(t,e,a)=>{var n=[Int8Array,Uint8Array,Int16Array,Uint16Array,Int32Array,Uint32Array,Float32Array,Float64Array][e];
function r(t){var e=b[t>>2],a=b[t+4>>2];
return new n(g.buffer,a,e)}
rt(t,{name:a=et(a),fromWireType:r,argPackAdvance:8,readValueFromPointer:r}
,{ignoreDuplicateRegistrations:!0}
)}
,ta:(t,e)=>{rt(t,zt)}
,oa:(t,e)=>{rt(t,{name:e=et(e),fromWireType(t){for(var e,a=b[t>>2],n=t+4,r=n,i=0;
i<=a;
++i){var o=n+i;
if(i==a||0==h[o]){var s=Jt(r,o-r);
void 0===e?e=s:(e+="\0",e+=s),r=o+1}
}
return ve(t),e}
,toWireType(t,e){e instanceof ArrayBuffer&&(e=new Uint8Array(e));
var a,n="string"==typeof e;
n||ArrayBuffer.isView(e)&&1==e.BYTES_PER_ELEMENT||nt("Cannot pass non-string to std::string"),a=n?Wt(e):e.length;
var r=me(4+a+1),i=r+4;
return b[r>>2]=a,n?Ht(e,i,a+1):h.set(e,i),null!==t&&t.push(ve,r),r}
,argPackAdvance:8,readValueFromPointer:q,destructorFunction(t){ve(t)}
}
)}
,Q:(t,e,a)=>{var n,r,i,o;
a=et(a),2===e?(n=Xt,r=Zt,o=Yt,i=t=>m[t>>1]):4===e&&(n=te,r=ee,o=ae,i=t=>b[t>>2]),rt(t,{name:a,fromWireType:t=>{for(var a,r=b[t>>2],o=t+4,s=0;
s<=r;
++s){var l=t+4+s*e;
if(s==r||0==i(l)){var c=n(o,l-o);
void 0===a?a=c:(a+="\0",a+=c),o=l+e}
}
return ve(t),a}
,toWireType:(t,n)=>{"string"!=typeof n&&nt(`Cannot pass non-string to C++ string type ${a}`);
var i=o(n),s=me(4+i+e);
return b[s>>2]=i/e,r(n,s+4,i+e),null!==t&&t.push(ve,s),s}
,argPackAdvance:8,readValueFromPointer:q,destructorFunction(t){ve(t)}
}
)}
,I:(t,e,a,n,r,i)=>{H[t]={name:et(e),rawConstructor:Lt(a,n),rawDestructor:Lt(r,i),fields:[]}
}
,va:(t,e,a,n,r,i,o,s,l,c)=>{H[t].fields.push({fieldName:et(e),getterReturnType:a,getter:Lt(n,r),getterContext:i,setterArgumentType:o,setter:Lt(s,l),setterContext:c}
)}
,qa:(t,e)=>{rt(t,{isVoid:!0,name:e=et(e),argPackAdvance:0,fromWireType:()=>{}
,toWireType:(t,e)=>{}
}
)}
,da:(t,e,a,n)=>(t=ne[t])(null,e=_t.toValue(e),a,n),wa:Rt,D:t=>0===t?_t.toHandle(ie()):(t=(t=>{var e=re[t];
return void 0===e?et(t):e}
)(t),_t.toHandle(ie()[t])),ma:(t,e,a)=>{var n=((t,e)=>{for(var a=new Array(t),n=0;
n<t;
++n)a[n]=oe(b[e+4*n>>2],`parameter ${n}`);
return a}
)(t,e),r=n.shift();
t--;
var i=new Array(t),o=`methodCaller<(${n.map(t=>t.name).join(", ")}) => ${r.name}>`;
return(t=>{var e=ne.length;
return ne.push(t),e}
)(pt(o,(e,o,s,l)=>{for(var c=0,d=0;
d<t;
++d)i[d]=n[d].readValueFromPointer(l+c),c+=n[d].argPackAdvance;
var u=1===a?se(o,i):o.apply(e,i);
return((t,e,a)=>{var n=[],r=t.toWireType(n,a);
return n.length&&(b[e>>2]=_t.toHandle(n)),r}
)(r,s,u)}
))}
,X:t=>{t>9&&(Dt[t+1]+=1)}
,Y:t=>{var e=_t.toValue(t);
W(e),Rt(t)}
,U:(t,e)=>{var a=(t=oe(t,"_emval_take_value")).readValueFromPointer(e);
return _t.toHandle(a)}
,ca:(t,e,a,n)=>{var r=(new Date).getFullYear(),i=new Date(r,0,1),o=new Date(r,6,1),s=i.getTimezoneOffset(),l=o.getTimezoneOffset(),c=Math.max(s,l);
b[t>>2]=60*c,y[e>>2]=+(s!=l);
var d=t=>{var e=t>=0?"-":"+",a=Math.abs(t);
return`UTC${e}${String(Math.floor(a/60)).padStart(2,"0")}${String(a%60).padStart(2,"0")}`}
,u=d(s),p=d(l);
l<s?(Ht(u,a,17),Ht(p,n,17)):(Ht(u,n,17),Ht(p,a,17))}
,ha:t=>{var e=h.length,a=2147483648;
if((t>>>=0)>a)return!1;
for(var n=1;
n<=4;
n*=2){var r=e*(1+.2/n);
r=Math.min(r,t+100663296);
var i=Math.min(a,le(Math.max(t,r),65536));
if(ce(i))return!0}
return!1}
,ea:(t,e)=>{var a=0,n=0;
for(var r of ue()){var i=e+a;
b[t+n>>2]=i,a+=Ht(r,i,1/0)+1,n+=4}
return 0}
,fa:(t,e)=>{var a=ue();
b[t>>2]=a.length;
var n=0;
for(var r of a)n+=Wt(r)+1;
return b[e>>2]=n,0}
,ia:t=>52,_:function(t,e,a,n,r){return 70}
,S:(t,e,a,n)=>{for(var r=0,i=0;
i<a;
i++){var o=b[e>>2],s=b[e+4>>2];
e+=8;
for(var l=0;
l<s;
l++)fe(t,h[o+l]);
r+=s}
return b[n>>2]=r,0}
,K:function(t,e,a,n){var r=D();
try{return Tt(t)(e,a,n)}
catch(t){if(N(r),t!==t+0)throw t;
be(1,0)}
}
,C:function(t,e,a,n,r,i){var o=D();
try{return Tt(t)(e,a,n,r,i)}
catch(t){if(N(o),t!==t+0)throw t;
be(1,0)}
}
,M:function(t,e,a,n,r){var i=D();
try{return Tt(t)(e,a,n,r)}
catch(t){if(N(i),t!==t+0)throw t;
be(1,0)}
}
,R:function(t,e,a,n){var r=D();
try{return Tt(t)(e,a,n)}
catch(t){if(N(r),t!==t+0)throw t;
be(1,0)}
}
,q:function(t){var e=D();
try{return Tt(t)()}
catch(t){if(N(e),t!==t+0)throw t;
be(1,0)}
}
,b:function(t,e){var a=D();
try{return Tt(t)(e)}
catch(t){if(N(a),t!==t+0)throw t;
be(1,0)}
}
,E:function(t,e,a,n){var r=D();
try{return Tt(t)(e,a,n)}
catch(t){if(N(r),t!==t+0)throw t;
be(1,0)}
}
,ka:function(t,e,a){var n=D();
try{return Tt(t)(e,a)}
catch(t){if(N(n),t!==t+0)throw t;
be(1,0)}
}
,c:function(t,e,a){var n=D();
try{return Tt(t)(e,a)}
catch(t){if(N(n),t!==t+0)throw t;
be(1,0)}
}
,ja:function(t,e,a,n,r){var i=D();
try{return Tt(t)(e,a,n,r)}
catch(t){if(N(i),t!==t+0)throw t;
be(1,0)}
}
,h:function(t,e,a,n){var r=D();
try{return Tt(t)(e,a,n)}
catch(t){if(N(r),t!==t+0)throw t;
be(1,0)}
}
,i:function(t,e,a,n,r){var i=D();
try{return Tt(t)(e,a,n,r)}
catch(t){if(N(i),t!==t+0)throw t;
be(1,0)}
}
,r:function(t,e,a,n,r,i){var o=D();
try{return Tt(t)(e,a,n,r,i)}
catch(t){if(N(o),t!==t+0)throw t;
be(1,0)}
}
,O:function(t,e,a,n,r,i,o){var s=D();
try{return Tt(t)(e,a,n,r,i,o)}
catch(t){if(N(s),t!==t+0)throw t;
be(1,0)}
}
,v:function(t,e,a,n,r,i,o){var s=D();
try{return Tt(t)(e,a,n,r,i,o)}
catch(t){if(N(s),t!==t+0)throw t;
be(1,0)}
}
,F:function(t,e,a,n,r,i,o,s){var l=D();
try{return Tt(t)(e,a,n,r,i,o,s)}
catch(t){if(N(l),t!==t+0)throw t;
be(1,0)}
}
,L:function(t,e,a,n,r,i,o,s,l){var c=D();
try{return Tt(t)(e,a,n,r,i,o,s,l)}
catch(t){if(N(c),t!==t+0)throw t;
be(1,0)}
}
,z:function(t,e,a,n,r,i,o,s,l,c){var d=D();
try{return Tt(t)(e,a,n,r,i,o,s,l,c)}
catch(t){if(N(d),t!==t+0)throw t;
be(1,0)}
}
,J:function(t,e,a,n,r,i,o,s,l,c,d,u){var p=D();
try{return Tt(t)(e,a,n,r,i,o,s,l,c,d,u)}
catch(t){if(N(p),t!==t+0)throw t;
be(1,0)}
}
,$:function(t,e,a,n,r,i,o){var s=D();
try{return Ce(t,e,a,n,r,i,o)}
catch(t){if(N(s),t!==t+0)throw t;
be(1,0)}
}
,Z:function(t,e,a,n,r){var i=D();
try{return Ie(t,e,a,n,r)}
catch(t){if(N(i),t!==t+0)throw t;
be(1,0)}
}
,k:function(t){var e=D();
try{Tt(t)()}
catch(t){if(N(e),t!==t+0)throw t;
be(1,0)}
}
,f:function(t,e){var a=D();
try{Tt(t)(e)}
catch(t){if(N(a),t!==t+0)throw t;
be(1,0)}
}
,e:function(t,e,a){var n=D();
try{Tt(t)(e,a)}
catch(t){if(N(n),t!==t+0)throw t;
be(1,0)}
}
,g:function(t,e,a,n){var r=D();
try{Tt(t)(e,a,n)}
catch(t){if(N(r),t!==t+0)throw t;
be(1,0)}
}
,N:function(t,e,a,n,r,i,o){var s=D();
try{Tt(t)(e,a,n,r,i,o)}
catch(t){if(N(s),t!==t+0)throw t;
be(1,0)}
}
,l:function(t,e,a,n,r){var i=D();
try{Tt(t)(e,a,n,r)}
catch(t){if(N(i),t!==t+0)throw t;
be(1,0)}
}
,la:function(t,e,a,n,r,i,o,s){var l=D();
try{Tt(t)(e,a,n,r,i,o,s)}
catch(t){if(N(l),t!==t+0)throw t;
be(1,0)}
}
,o:function(t,e,a,n,r,i){var o=D();
try{Tt(t)(e,a,n,r,i)}
catch(t){if(N(o),t!==t+0)throw t;
be(1,0)}
}
,B:function(t,e,a,n,r,i,o){var s=D();
try{Tt(t)(e,a,n,r,i,o)}
catch(t){if(N(s),t!==t+0)throw t;
be(1,0)}
}
,u:function(t,e,a,n,r,i,o,s){var l=D();
try{Tt(t)(e,a,n,r,i,o,s)}
catch(t){if(N(l),t!==t+0)throw t;
be(1,0)}
}
,T:function(t,e,a,n,r,i,o,s,l){var c=D();
try{Tt(t)(e,a,n,r,i,o,s,l)}
catch(t){if(N(c),t!==t+0)throw t;
be(1,0)}
}
,A:function(t,e,a,n,r,i,o,s,l,c){var d=D();
try{Tt(t)(e,a,n,r,i,o,s,l,c)}
catch(t){if(N(d),t!==t+0)throw t;
be(1,0)}
}
,n:function(t,e,a,n,r,i,o,s,l,c,d){var u=D();
try{Tt(t)(e,a,n,r,i,o,s,l,c,d)}
catch(t){if(N(u),t!==t+0)throw t;
be(1,0)}
}
,G:function(t,e,a,n,r,i,o,s,l,c,d,u,p,f,k,g){var h=D();
try{Tt(t)(e,a,n,r,i,o,s,l,c,d,u,p,f,k,g)}
catch(t){if(N(h),t!==t+0)throw t;
be(1,0)}
}
,y:t=>t}
,ge=await async function(){function t(t,e){return ge=t.exports,k=ge.xa,B(),Bt=ge.Ba,function(){var t;
if(I--,null===(t=r.monitorRunDependencies)||void 0===t||t.call(r,I),0==I&&T){var e=T;
T=null,e()}
}
(),ge}
!function(){var t;
I++,null===(t=r.monitorRunDependencies)||void 0===t||t.call(r,I)}
();
var e,a={a:ke}
;
if(r.instantiateWasm)return new Promise((e,n)=>{r.instantiateWasm(a,(a,n)=>{e(t(a))}
)}
);
null!=C||(C=function(){return t="zxing_reader.wasm",r.locateFile?r.locateFile(t,p):p+t;
var t}
());
try{return t((e=await M(f,C,a)).instance)}
catch(e){return n(e),Promise.reject(e)}
}
();
ge.ya;
var he=ge.za,ve=r._free=ge.Aa,me=r._malloc=ge.Ca,ye=ge.Da,be=ge.Ea,we=ge.Fa,$e=ge.Ga,Se=ge.Ha,xe=ge.Ia,Ae=ge.Ja,Be=ge.Ka;
r.dynCall_viijii=ge.La;
var Ce=r.dynCall_iiijj=ge.Ma;
r.dynCall_jiji=ge.Na;
var Ie=r.dynCall_jiiii=ge.Oa;
return r.dynCall_iiiiij=ge.Pa,r.dynCall_iiiiijj=ge.Qa,r.dynCall_iiiiiijj=ge.Ra,function(){if(r.preInit)for("function"==typeof r.preInit&&(r.preInit=[r.preInit]);
r.preInit.length>0;
)r.preInit.shift()()}
(),function t(){function e(){var t;
r.calledRun=!0,!A&&(ge.ya(),a(r),null===(t=r.onRuntimeInitialized)||void 0===t||t.call(r),function(){if(r.postRun)for("function"==typeof r.postRun&&(r.postRun=[r.postRun]);
r.postRun.length;
)E(r.postRun.shift());
F(P)}
())}
I>0?T=t:(function(){if(r.preRun)for("function"==typeof r.preRun&&(r.preRun=[r.preRun]);
r.preRun.length;
)O(r.preRun.shift());
F(j)}
(),I>0?T=t:r.setStatus?(r.setStatus("Running..."),setTimeout(()=>{setTimeout(()=>r.setStatus(""),1),e()}
,1)):e())}
(),i}
;
var fa=["Code128","Code39","QRCode","DataMatrix","EAN-13","EAN-8","ITF","Codabar","PDF417","Aztec","UPC-A","UPC-E"],ka={code128:"Code128",code39:"Code39",qrcode:"QRCode",datamatrix:"DataMatrix",ean13:"EAN-13",ean8:"EAN-8",itf:"ITF",codabar:"Codabar",pdf417:"PDF417",aztec:"Aztec",upca:"UPC-A",upce:"UPC-E"}
,ga=["code_128","code_39","qr_code"],ha=!1,va=!1,ma=null,ya=!1,ba=[],wa=0;
function $a(){return{formats:[...new Set(["QRCode","Code128","Code39",...ba.length?ba:fa])],tryHarder:!1,tryRotate:!1,tryInvert:!1,tryDownscale:!0,binarizer:"LocalAverage",maxNumberOfSymbols:1}
}
function Sa(){return{...$a(),tryRotate:!0}
}
function xa(){return{...$a(),binarizer:"GlobalHistogram",tryInvert:!0,tryHarder:!0}
}
async function Aa(){ya||typeof document>"u"||(ya=!0,ua(pa,{overrides:{locateFile:(t,e)=>String(t).endsWith(".wasm")?new URL("vendor/zxing/zxing_reader.wasm",document.baseURI).href:e+t}
}
))}
function Ba(t,e){let a=t.videoWidth||640,n=t.videoHeight||480,r=e&&a>e?e/a:1,i=document.createElement("canvas");
return i.width=Math.max(1,Math.round(a*r)),i.height=Math.max(1,Math.round(n*r)),i.getContext("2d").drawImage(t,0,0,i.width,i.height),i}
function Ca(t){let e=document.createElement("canvas");
e.width=t.width,e.height=t.height;
let a=e.getContext("2d");
a.drawImage(t,0,0);
let n=a.getImageData(0,0,e.width,e.height),r=n.data,i=255,o=0;
for(let t=0;
t<r.length;
t+=4){let e=77*r[t]+150*r[t+1]+29*r[t+2]>>8;
e<i&&(i=e),e>o&&(o=e)}
let s=Math.max(1,o-i);
for(let t=0;
t<r.length;
t+=4){let e=77*r[t]+150*r[t+1]+29*r[t+2]>>8,a=Math.max(0,Math.min(255,Math.round(255*(e-i)/s)));
r[t]=r[t+1]=r[t+2]=a}
return a.putImageData(n,0,0),e}
async function Ia(t,e){let a=t.getContext("2d").getImageData(0,0,t.width,t.height),n=performance.now(),r=await async function(t,e){return async function(t,e,a=ia){let n,r,i={...ia,...a}
,o=await ua(t,{fireImmediately:!0}
);
if("width"in e&&"height"in e&&"data"in e){let{data:t,data:{byteLength:a}
,width:s,height:l}
=e;
r=o._malloc(a),o.HEAPU8.set(t,r),n=o.readBarcodesFromPixmap(r,s,l,oa(i))}
else{let t,a;
if("buffer"in e)[t,a]=[e.byteLength,e];
else if("byteLength"in e)[t,a]=[e.byteLength,new Uint8Array(e)];
else{if(!("size"in e))throw new TypeError("Invalid input type");
[t,a]=[e.size,new Uint8Array(await e.arrayBuffer())]}
r=o._malloc(t),o.HEAPU8.set(a,r),n=o.readBarcodesFromImage(r,t,oa(i))}
o._free(r);
let s=[];
for(let t=0;
t<n.size();
++t)s.push(sa(n.get(t)));
return s}
(pa,t,e)}
(a,!0===e?Sa():e&&"object"==typeof e?e:$a()),i=performance.now()-n,o=(r||[]).find(t=>t&&t.text&&!1!==t.isValid);
return o?{text:String(o.text).trim(),format:o.format||"",ms:i}
:null}
var Ta=!1,La=1.5,Ma=1,Fa=1,Pa=!1;
function Ea(){let t=document.getElementById("video"),e=t&&t.srcObject;
return e?e.getVideoTracks()[0]:null}
function ja(t){let e=Number(t);
return Number.isFinite(e)||(e=1.5),Math.min(Fa,Math.max(Ma,e))}
async function Oa(t){let e=Ea();
if(!e||!Ta)return!1;
let a=ja(t);
try{return await e.applyConstraints({advanced:[{zoom:a}
]}
),La=a,un.zoomNiva=a,!0}
catch{return!1}
}
function Na(){let t=Ea(),e=t&&t.getCapabilities?t.getCapabilities():null;
return!(!e||!e.torch)}
function Da(t){t&&(t.style.position="fixed",t.style.inset="0",t.style.top="0",t.style.left="0",t.style.right="0",t.style.bottom="0",t.style.width="100vw",t.style.height="100dvh",t.style.objectFit="cover")}
function Ra(t){t&&(t.removeAttribute("width"),t.removeAttribute("height"),Da(t))}
function _a(){let t=document.getElementById("kamera"),e=document.getElementById("video");
!t||t.hidden||!e||!e.srcObject||(Da(t),Ra(e),e.paused&&e.play().catch(()=>{}
))}
function Va(){"function"==typeof window.PickrTorchKameraStop&&window.PickrTorchKameraStop(),ha=!0,va=!1;
let t=document.getElementById("video"),e=t&&t.srcObject;
if(e)for(let t of e.getTracks())t.stop();
t&&(t.pause(),t.srcObject=null,t.removeAttribute("src"),t.load());
let a=document.getElementById("kamera");
a&&(a.hidden=!0,a.removeAttribute("style")),t&&t.removeAttribute("style")}
async function Ka(t){Va(),ha=!1;
let e=document.getElementById("kamera"),a=document.getElementById("video");
e.hidden=!1,Da(e);
let n=null;
try{let t=await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:"environment"}
,width:{ideal:1920}
,height:{ideal:1080}
}
,audio:!1}
);
a.srcObject=t,Ra(a),a.addEventListener("loadedmetadata",()=>Ra(a),{once:!0}
),await a.play(),Ra(a),await async function(){let t=Ea();
if(Ta=!1,Pa=!1,un.zoomFinns=!1,un.zoomNiva=1,!t)return;
let e=null;
try{e=t.getCapabilities?t.getCapabilities():null}
catch{e=null}
if(e&&e.focusMode&&e.focusMode.indexOf("continuous")>=0){try{await t.applyConstraints({advanced:[{focusMode:"continuous"}
]}
)}
catch{}
Pa=!0}
else e&&e.focusMode&&e.focusMode.length&&(Pa=!0);
if(e&&e.zoom&&Number.isFinite(e.zoom.min)&&Number.isFinite(e.zoom.max)&&e.zoom.max>e.zoom.min){Ma=e.zoom.min,Fa=e.zoom.max,Ta=!0,un.zoomFinns=!0;
let t=ja(1.5);
await Oa(t),un.zoomNiva=La}
else Ta=!1,un.zoomFinns=!1}
(),"function"==typeof window.PickrTorchKameraStart&&window.PickrTorchKameraStart()}
catch{throw e.hidden=!0,new Error("Kameran gick inte att öppna. Skanner och tangentbord fungerar ändå.")}
if("function"==typeof BarcodeDetector)try{n=new BarcodeDetector({formats:ga}
)}
catch{n=null}
n||await Aa();
let r=async()=>{if(ha)return;
if(va||!a.videoWidth)return void i();
va=!0;
let e=performance.now();
try{if(n){let r=await n.detect(a),i=r&&r[0];
i&&i.rawValue&&t({text:String(i.rawValue).trim(),format:i.format||"",ms:performance.now()-e,canvas:Ba(a)}
)}
else{let e=Ba(a,960),n=await Ia(e);
n||((wa+=1)%2==0&&(n=await Ia(Ca(e),xa())),n||wa%3!=0||(n=await Ia(e,!0))),n&&n.text&&t({...n,canvas:e}
)}
}
catch{}
va=!1,i()}
;
function i(){ha||(a.requestVideoFrameCallback?a.requestVideoFrameCallback(()=>{r()}
):requestAnimationFrame(()=>{r()}
))}
i()}
async function Ua(t,e,a){let n=await async function(){return ma||(ma=(async()=>{if(window.Tesseract||await new Promise((t,e)=>{const a=document.createElement("script");
a.src=new URL("vendor/tesseract/tesseract.min.js",document.baseURI).href,a.onload=t,a.onerror=()=>e(new Error("Sifferläsningen saknas.")),document.head.appendChild(a)}
),!window.Tesseract)throw new Error("Sifferläsningen saknas.");
let t=document.baseURI;
return window.Tesseract.createWorker("eng",1,{workerPath:new URL("vendor/tesseract/worker.min.js",t).href,corePath:new URL("vendor/tesseract/",t).href,langPath:new URL("vendor/tessdata",t).href,workerBlobURL:!1}
)}
)()),ma}
();
await n.setParameters({user_defined_dpi:"300",tessedit_char_whitelist:e,tessedit_pageseg_mode:a}
);
let{data:r}
=await n.recognize(t);
return function(t){let e=(t.words||[]).map(t=>({text:t.text,confidence:t.confidence}
)),a=[];
for(let e of t.words||[])for(let t of e.symbols||[])a.push({symbol:t.text,confidence:t.confidence}
);
return{text:t.text||"",confidence:t.confidence,tecken:a,ord:e}
}
(r)}
async function za(t){return(await Ua(t,"0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz-.,;: ","6")).text||""}
async function Ha(t){let e=function(t,e,a){let n=Math.max(1,Math.round(t)),r=Math.max(1,Math.round(e)),i={x:0,y:0,w:n,h:Math.max(8,Math.round(.45*r))}
,o=function(t){if(!t||t.length<2)return null;
let e=1/0,a=1/0,n=-1/0,r=-1/0;
for(let i of t)e=Math.min(e,i.x),a=Math.min(a,i.y),n=Math.max(n,i.x),r=Math.max(r,i.y);
return Number.isFinite(a)?{minX:e,minY:a,maxX:n,maxY:r}
:null}
(a);
if(!o)return i;
let s=Math.max(8,o.maxY-o.minY),l=Math.max(4,Math.round(.12*s)),c=Math.round(o.minY-l);
return c<16?i:{x:0,y:0,w:n,h:Math.min(c,r)}
}
(t.width,t.height,function(t){return t?("number"==typeof t.length?Array.from(t):[]).map(t=>({x:"function"==typeof t.getX?t.getX():t.x,y:"function"==typeof t.getY?t.getY():t.y}
)).filter(t=>Number.isFinite(t.x)&&Number.isFinite(t.y)):[]}
([])),a=function(t,e){let a=document.createElement("canvas");
a.width=Math.max(1,e.w),a.height=Math.max(1,e.h);
let n=a.getContext("2d");
return n.fillStyle="#fff",n.fillRect(0,0,a.width,a.height),n.drawImage(t,e.x,e.y,e.w,e.h,0,0,a.width,a.height),a}
(t,e);
try{return function(t,e){let a=$(t&&t.text),n=$(e&&e.text);
if(!a||!n||a.id!==n.id)return{saker:!1,id:"",ordernr:"",pos:"",orsak:"ingen",orsak:a&&n&&a.id!==n.id?"olika":"osaker"}
;
if(x(t.confidence)<70||x(e.confidence)<70)return{saker:!1,id:a.id,ordernr:a.ordernr,pos:a.pos,orsak:"osaker"}
;
let r=S(t.tecken,a.id),i=S(e.tecken,a.id),o=r&&r.length===a.id.length,s=i&&i.length===a.id.length;
if(o&&s){let t=B(r,a.id.length),e=B(i,a.id.length);
return t>=90&&e>=90?{saker:!0,id:a.id,ordernr:a.ordernr,pos:a.pos,orsak:""}
:{saker:!1,id:a.id,ordernr:a.ordernr,pos:a.pos,orsak:"tecken"}
}
return A(t.ord,a.id)&&A(e.ord,a.id)?{saker:!0,id:a.id,ordernr:a.ordernr,pos:a.pos,orsak:""}
:{saker:!1,id:a.id,ordernr:a.ordernr,pos:a.pos,orsak:"tecken"}
}
(await Ua(a,"0123456789-","7"),await Ua(a,"0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz-","7"))}
catch{return{saker:!1,id:"",ordernr:"",pos:"",orsak:"ocr"}
}
}
function Wa(t){let e=t.slice().sort((t,e)=>t.x-e.x),a="",n=null;
for(let t of e){let e=String(t.str||"");
if(!e)continue;
let r=Number.isFinite(t.bredd)?t.bredd:6*e.length;
null!=n&&t.x-n>6&&(a+=" "),a+=e,n=t.x+r}
return a.trim()}
function qa(t){let e=(t||[]).map(t=>({str:String(t.str||""),x:Number(t.x)||0,y:Number(t.y)||0,bredd:Number(t.bredd)||0}
)).filter(t=>t.str.trim());
e.sort((t,e)=>e.y-t.y||t.x-e.x);
let a=[],n=[],r=null;
for(let t of e)null==r||Math.abs(t.y-r)>3?(n.length&&a.push(Wa(n)),n=[t],r=t.y):n.push(t);
return n.length&&a.push(Wa(n)),a.filter(Boolean).join("\n")}
var Ga,Ja=null;
function Qa(t){return(t||[]).map(t=>({str:t.str,x:t.transform?t.transform[4]:0,y:t.transform?t.transform[5]:0,bredd:t.width||0}
))}
function Xa(){let t=window.AudioContext||window.webkitAudioContext;
if(!t)return null;
Ga||(Ga=new t),"suspended"===Ga.state&&Ga.resume();
try{let t=Ga.createBuffer(1,1,Ga.sampleRate||22050),e=Ga.createBufferSource();
e.buffer=t,e.connect(Ga.destination),e.start(0)}
catch{}
return Ga}
function Za(t,e,a,n,r){let i=t.createOscillator(),o=t.createGain();
i.type=r||"sine",i.frequency.value=e,o.gain.setValueAtTime(1e-4,t.currentTime+a),o.gain.exponentialRampToValueAtTime(.12,t.currentTime+a+.02),o.gain.exponentialRampToValueAtTime(1e-4,t.currentTime+a+n),i.connect(o),o.connect(t.destination),i.start(t.currentTime+a),i.stop(t.currentTime+a+n+.02)}
function Ya(){let t=Xa();
t&&Za(t,988,0,.08)}
function tn(){let t=Xa();
t&&(Za(t,1174,0,.09),Za(t,1568,.12,.14))}
function en(){let t=Xa();
t&&Za(t,140,0,.24,"square")}
function an(){navigator.vibrate&&navigator.vibrate(40)}
function nn(){navigator.vibrate&&navigator.vibrate([200,100,200,100,280])}
var rn=function(){let t=typeof localStorage<"u"?localStorage:null,e=typeof window<"u"&&window.FACK_CONFIG||{}
;
return function(t){return{url:t,anropa:e=>ee(t,e)}
}
(g((t?t.getItem("fack-script-url"):null)||e&&e.scriptUrl||""))}
(),on=function(t){let e=[];
try{let a=JSON.parse(t.getItem(Ve)||"[]");
Array.isArray(a)&&(e=a)}
catch{e=[]}
let a=0,n=!1,r=0;
function i(){t.setItem(Ve,JSON.stringify(e))}
function o(t){clearTimeout(a),a=setTimeout(()=>{s()}
,t)}
async function s(){let t=rn;
if(!t)return{ok:!0,lokal:!0}
;
if(typeof navigator<"u"&&!1===navigator.onLine)return{ok:!1,offline:!0}
;
if(!e.length||n)return{ok:!0}
;
n=!0;
let a=e.splice(0,25);
i();
try{let i=a.filter(t=>"angraScan"===t.typ);
for(let e of i){let a=await t.anropa({action:"angraScan",serienr:e.serienr,typ:e.scanTyp,fran:e.fran}
);
if(!a||!a.ok){if(a&&("okand"===a.code||"validering"===a.code)){_e(e,a&&a.message||"Kunde inte ångra");
continue}
throw new Error("Kunde inte ångra skanningen.")}
}
let s=a.filter(t=>"inventering"===t.typ);
for(let e of s){let a=await t.anropa({action:"sparaInventering",besokta:e.besokta,rader:e.rader}
);
if(!a||!a.ok)throw new Error("Kunde inte spara inventeringen.")}
let l=a.filter(t=>"in"===t.typ).map(t=>t.rad),c=a.filter(t=>"mappning"===t.typ).map(t=>t.rad),d=a.filter(t=>"saknas"===t.typ);
if(l.length){let e=await t.anropa({action:"laggInBatch",rader:l}
);
if(!e||!e.ok)throw new Error(e&&e.message||"Kunde inte spara bunten.")}
if(c.length){let e=await t.anropa({action:"sparaMappning",rader:c}
);
if(!e||!e.ok)throw new Error("Kunde inte spara mappningen.")}
for(let e of d){let a=await t.anropa({action:"flaggaSaknas",fack:e.fack,sedda:e.sedda}
);
if(!a||!a.ok)throw new Error("Kunde inte markera saknade.")}
for(let e of a.filter(t=>"plocka"===t.typ||"angra"===t.typ)){let a=await t.anropa({action:"plocka"===e.typ?"plockaOrder":"angraPlock",ordernr:e.ordernr,operator:e.operator,nu:e.nu,iso:e.iso,plocklistenr:e.plocklistenr}
);
if(!a||!a.ok)throw new Error(a&&a.message||"Kunde inte spara plocket.")}
return r=0,n=!1,e.length&&o(150),{ok:!0}
}
catch(t){const s=String(t&&t.message||"");
return/Okänd åtgärd|Ogiltig|ska vara|Högst/.test(s)?(a.forEach(t=>_e(t,s)),n=!1,i(),e.length&&o(150),{ok:!0}
):(e=a.concat(e),i(),r+=1,n=!1,o(Math.min(2e4,400*2**r)),{ok:!1}
)}
}
return typeof window<"u"&&(window.addEventListener("online",()=>o(200)),window.setInterval(()=>{e.length&&s()}
,8e3),document.addEventListener("visibilitychange",()=>{"hidden"===document.visibilityState&&s()}
)),{lagg:function(t){e.push(t),i(),o(350)}
,flush:s,langd:()=>e.length,ko:()=>e.slice(),behall(t){e=e.filter(t),i()}
}
}
(localStorage),sn=null,ln=!1,cn=!1,dn=0,un={vy:"hem",fel:"",upptagen:!1,upptagenText:"",importPct:null,httpBusy:!1,skeletonVisa:!1,plockBusy:!1,fack:"",bevapnad:!1,skannade:0,hanteraAntal:0,hanteraSen:[],ko:0,senasteMs:0,saknasNotis:null,valdKod:"",inmatning:"",plock:null,filter:"klar",forhands:null,sokTraffar:null,tautTraffar:null,tautVal:null,inloggad:!1,scriptUrl:"",installSvar:"",klarBanner:null,varning:"",operator:"",operatorUtkast:"",operatorFraga:"",bekraftaOrder:"",angraOrder:"",raknare:"",appUrl:"",kanInstallera:!1,listaSok:"",helaSok:"",fackSok:"",klarFilter:null,sokKord:!1,plockVaskBockad:!1,plockStartIso:"",backendVersion:"",historikData:null,historikQ:"",historikFran:"",historikTill:"",deadLetter:[],adminRensa:"",rensaAngra:!1,rensaBusy:!1,rensaFel:"",rensaToast:"",ladaFilter:"alla",helaFilter:"alla",oppetFack:"",visaManuell:!1,manuellKod:"",ficklampa:!1,ficklampaFinns:!0,kameraFel:"",klaraKvar:0,lager:[],fackGrupper:[],inventeringLage:!1,redanNotis:"",zoomFinns:!1,zoomNiva:1.5,skannLjud:!0,menyOppen:!1,sikte:"",invLjud:!0,invRaknare:"",invSumma:null,senasteScan:null,synkLage:"lokal",synkFel:!1,synkFelAntal:0,synkRutaOppen:!1,bananShot:!1,foreSkanna:"klar",aktivOrdernr:"",plockBockade:{}
,plockBekrafta:!1,plockKlarNotis:"",fackSkannade:0}
,pn=0,fn=null,kn=null,gn=new Set,hn=!1;
function vn(){un.inloggad=Se(),un.ko=on.langd(),typeof navigator<"u"&&!1===navigator.onLine?un.synkLage="offline":(un.synkFelAntal||0)>=3||un.ko?un.synkLage="fel":un.synkLage="synkad",un.operator=function(){let t=localStorage||(typeof localStorage<"u"?localStorage:null);
return t?String(t.getItem("fack-operator")||"").trim():""}
(),un.appUrl=location.href.split("#")[0];
let t=Yt(),e=rt(t.plock,t.lager);
if(un.raknare=function(t){let e=t&&t.antal||0;
return`${t&&t.plockade||0}/${e} plockade · ${t&&t.klaraKvar||0} klara`}
(e),un.plock=e,un.klaraKvar=e.klaraKvar||0,un.lager=t.lager,un.fackGrupper=function(t,e){let a=new Map,n=new Map,r=new Map;
for(let t of e||[]){a.set(t.ordernr,t);for(let e of t.positioner||[])r.set(t.ordernr+"-"+e.pos,e),g(e.serienr)&&n.set(g(e.serienr),{order:t,pos:e})}
let i=new Map;for(let e of t||[]){if("i fack"!==g(e.status))continue;let t=g(e.fack);if(!t)continue;i.has(t)||i.set(t,[]);
let o=g(e.serienr),s=g(e.ordernr),l=g(e.pos),c=o&&n.get(o)||null,d=c?c.order:a.get(s),u=c?c.pos:r.get(s+"-"+l)||null,p=!!d,f="ej på plocklista";
d&&d.plockad?f="plockad":d&&"klar"===d.klass?f="klar":d&&"delvis"===d.klass?f="delvis":d&&(f="väntar"),i.get(t).push({ordernr:p?g(d.ordernr):s,pos:u?g(u.pos):l,id:g(e.id)||o,serienr:o,beskrivning:u&&u.beskrivning||"",langd:u&&u.langd||"",bredd:u&&u.bredd||"",lage:f,iLista:p})}
return[...i.entries()].sort((t,e)=>t[0].localeCompare(e[0],"sv",{numeric:!0})).map(([t,e])=>({fack:t,antal:e.length,ordrar:[...new Set(e.filter(t=>t.iLista&&t.ordernr).map(t=>t.ordernr))].length,skivor:e}))}
(t.lager,e.ordrar),sn&&sn.inventering){let t=sn.invBesokta.size;
un.invRaknare=`Fack ${sn.fack||"—"} · ${sn.seddaSession.size} skannade i ${t} fack`}
sn&&(un.fack=sn.fack,un.bananShot=!!sn.bananShot,un.bevapnad=sn.vantarFack,un.skannade=sn.seddaSession.size,un.hanteraAntal=sn.hanteraSen.length,un.hanteraSen=sn.hanteraSen.slice()),un.fackSkannade=sn&&sn.fack?(sn.seddaIFack.get(sn.fack)||new Set).size:0,un.klarFilter||(un.klarFilter=Be()),un.deadLetter=Re()}
function mn(){var t,e;
vn(),!un.inloggad&&(t=un.vy,e=un.inventeringLage,"inventering"===t?e:"klar"===t||"plockorder"===t||"plock"===t||"hela"===t||"fackvy"===t||"taut"===t||"taut-bekrafta"===t||"sok"===t||"inventering-klar"===t||"plock-in"===t||"plock-forhands"===t||"operator"===t||"mer"===t||"historik"===t)&&(un.vy="hem",un.inventeringLage=!1,un.menyOppen=!1),document.body.classList.toggle("inventering","inventering"===un.vy),document.getElementById("app").innerHTML=Ee(un),function(){let t=document.getElementById("qr");
if(!t)return;
let e=k(0,"M");
e.addData(un.appUrl||location.href),e.make(),t.innerHTML=e.createSvgTag(6,2)}
(),wn=!1,Sn=0,An=!1,Bn(0,!1);
let a=document.getElementById("kil");
a&&document.activeElement===a&&a.blur()}
function yn(){if(vn(),"fackvy"===un.vy){let t=document.getElementById("fack-lista");
return t?void(t.innerHTML=function(){let t=un.fackGrupper||[],e=(un.listaSok||"").trim();
return t.filter(t=>!e||t.fack===e||t.skivor.some(t=>t.serienr===e||t.ordernr.endsWith(e)||t.ordernr===e)).map(t=>{let e=un.oppetFack===t.fack?`<ul class="fack-skivor">${t.skivor.map(t=>`<li><strong>${oe(t.id)}</strong><span>${oe(t.serienr)}${t.beskrivning?` · ${oe(t.beskrivning)}`:""} · ${oe(t.lage)}</span></li>`).join("")}</ul>`:"",a="Banan"===t.fack;
return`<button type="button" class="fackrad${a?" banan":""}" data-akt="oppna-fack" data-fack="${oe(t.fack)}"><span class="fack-siffra${a?" lang":""}">${oe(a?"Banan":t.fack)}</span><span>${a?"Plats · ":""}${t.antal} ${1===t.antal?"skiva":"skivor"}</span></button>${e}`}
).join("")||'<p class="led">Inga skivor i fack.</p>'}
()):void mn()}
let t=document.getElementById("plock-lista");
t?t.innerHTML=function(){if("klar"===un.vy||"plock"===un.vy){if(!un.plock||!un.plock.antal)return"";
let t=un.lager||[],e=(un.plock.ordrar||[]).filter(t=>"klar"===t.klass),a=un.ladaFilter||"alla",n=ie(e,t,{fraga:un.listaSok,lada:a}
);
return n.length?n.map(t=>$e(t,un)).join(""):'<p class="led">Inga ordrar i det här urvalet.</p>'}
if("hela"===un.vy){if(!un.plock||!un.plock.antal)return"";
let t=un.helaFilter||"alla",e=ie(un.plock.ordrar,un.lager||[],{fraga:un.listaSok,filter:t}
);
return e.length?e.map(t=>$e(t,un)).join(""):'<p class="led">Ingen order matchar.</p>'}
return""}
():mn()}
var bn=0,wn=!1,$n=0,Sn=0,xn=0,An=!1;
function Bn(t,e){let a=document.getElementById("plock-svep-tumme");
a&&(a.classList.toggle("fjadrar",!!e),a.style.transform="translate3d("+t+"px,0,0)")}
function Cn(t){return t.touches&&t.touches[0]?t.touches[0].clientX:t.changedTouches&&t.changedTouches[0]?t.changedTouches[0].clientX:t.clientX}
function In(t){let e=t.target&&t.target.closest&&t.target.closest("#plock-svep");
if(e&&!An){if(wn=!0,xn=function(){let t=document.getElementById("plock-svep"),e=document.getElementById("plock-svep-tumme");
return t&&e?Math.max(0,t.clientWidth-e.offsetWidth-12):0}
(),$n=Cn(t)-Sn,t.pointerId,e.setPointerCapture&&null!=t.pointerId)try{e.setPointerCapture(t.pointerId)}
catch(t){}
t.preventDefault()}
}
function Tn(t){if(!wn||An)return;
let e=Math.max(0,Math.min(xn,Cn(t)-$n));
Sn=e,Bn(e,!1),t.preventDefault()}
function Ln(t){if(wn)return wn=!1,xn>0&&Sn>=.84*xn?(An=!0,Bn(xn,!1),void qn()):(Sn=0,void Bn(0,!0))}
function Mn(t){return function(t){let e=new Map;
for(let a of t&&t.mappning||[]){let t=L(a);
t&&e.set(t.serienr,t)}
for(let a of t&&t.plock||[]){let t=L(a);
t&&e.set(t.serienr,t)}
let a=(t&&t.iFack||[]).filter(t=>"i fack"===g(t.status||"i fack")).map(t=>({tid:g(t.tid),fack:g(t.fack),ordernr:g(t.ordernr),pos:g(t.pos),id:g(t.id),serienr:g(t.serienr),status:"i fack",uttagen_tid:"",flagga:g(t.flagga)}
)),n=new Set(t&&t.fack||[]);
for(let t of a)t.fack&&n.add(t.fack);
return{fack:"",vantarFack:!1,fackFormat:"",serieFormat:"",mappning:e,kandaFack:n,iFack:a,seddaSession:new Set,seddaIFack:new Map,hanteraSen:[],ignoreraTill:new Map,inventering:!(!t||!t.inventering),invBesokta:new Map,bananShot:!1,bananFore:""}
}
({plock:t.plock,mappning:t.mappning,iFack:t.lager.filter(t=>"i fack"===t.status),fack:[...new Set(t.lager.map(t=>t.fack).filter(Boolean))],inventering:un.inventeringLage}
)}
function Fn(t){let e=Yt(),a=e.lager.findIndex(e=>"i fack"===e.status&&e.serienr===t.serienr);
a>=0?e.lager[a]={...e.lager[a],...t,fack:e.lager[a].fack}
:e.lager.push(t),te(e),a<0&&!un.inventeringLage&&on.lagg({typ:"in",rad:t}
)}
function Pn(t){let e=Yt();
e.mappning.some(e=>e.serienr===t.serienr)||(e.mappning.push({...t,tid:y()}
),te(e)),on.lagg({typ:"mappning",rad:{...t,tid:y()}
}
)}
function En(t,e,a){let n=document.getElementById("flash");
n.className="fel"===t?"flash-fel":"flash-ok",n.hidden=!1,n.replaceChildren();
let r=document.createElement("p");
r.className="flash-rubrik",r.textContent=e;
let i=document.createElement("p");
i.className="flash-id",i.textContent=a,n.append(r,i),clearTimeout(dn),dn=setTimeout(()=>{n.hidden=!0}
,"fel"===t?1400:340)}
function jn(){let t=Yt();
return rt(t.plock,t.lager).ordrar.filter(t=>"klar"===t.klass)}
function On(t){let e=jn(),a=new Set(e.map(t=>t.ordernr)),n=null;
return n=t&&a.has(t)&&!gn.has(t)?e.find(e=>e.ordernr===t):e.find(t=>!gn.has(t.ordernr))||null,gn=a,!!n&&(un.klarBanner=function(t){if(!t||"klar"!==t.klass)return null;
let e=[];
for(let a of t.positioner||[])if(a.iFack)for(let t of a.fack||[])t&&!e.includes(t)&&e.push(t);
return{ordernr:t.ordernr,fack:e,lada:t.ladaKort||t.lada||"",ladaFull:t.lada||"",typText:t.typText||"",harVask:!!t.harVask,vaskPos:t.vaskPos||[],vaskIFack:(t.positioner||[]).filter(t=>t.vask&&t.iFack).map(t=>({pos:t.pos,fack:t.fack}
))}
}
(n),clearTimeout(pn),pn=setTimeout(()=>{un.klarBanner=null,"inventering"===un.vy&&mn()}
,5e3),!0)}
var Nn=0;
function Dn(t){un.sikte=t,clearTimeout(Nn),Nn=setTimeout(()=>{un.sikte="","inventering"===un.vy&&mn()}
,420)}
var Rn=0,bq=0,hf=0,cq=0,jf=null,qf=0,Wf=0,Xf=!1,Yf=!0;
function _n(t){un.senasteScan={...t,tidMs:Date.now(),angra:"sparad"===t.typ||"flyttad"===t.typ,blek:!1,ut:!1}
,clearTimeout(Rn),Rn=setTimeout(()=>{if(!un.senasteScan)return;
un.senasteScan.ut=!0;
let t=document.getElementById("senaste-scan");
t&&(t.classList.remove("visa"),t.classList.add("ut")),Rn=setTimeout(()=>{un.senasteScan&&un.senasteScan.ut&&(un.senasteScan=null,"inventering"===un.vy&&mn())}
,140)}
,1500)}
function Vn(t,e){if(!sn)return;
sn.seddaSession.delete(t),sn.ignoreraTill.delete(t);
let a=sn.seddaIFack.get(e);
if(a&&a.delete(t),sn.inventering){let a=sn.invBesokta.get(e);
a&&a.delete(t)}
}
function Kn(t,e,a,m){if(!sn)return;
let n=performance.now(),r=E(sn,{text:t,format:e,nu:y(),nuMs:performance.now(),manuell:!!m}
),i=Math.round(performance.now()-n);
if(window.__FACK_MS=i,un.senasteMs=i,e&&function(t){let e=ka[String(t||"").toLowerCase().replace(/[^a-z0-9]/g,"")];
!e||ba.includes(e)||(ba.push(e),ba.length>2&&(ba=ba.slice(-2)))}
(e),"tyst"===r.typ||"tom"===r.typ)return;
if("flyttad"===r.typ){let t=Yt(),e=t.lager.find(t=>"i fack"===t.status&&t.serienr===r.kod);
return e&&(e.fack=r.rad.fack),te(t),Ne({typ:"sparad",serienr:r.kod,fack:r.rad.fack}
),Zn()&&Ya(),an(),_n({typ:"flyttad",serienr:r.kod,fack:r.rad.fack,fran:r.fran,ordernr:r.rad.ordernr||""}
),void mn()}
if("sparad"===r.typ){if(Ne({typ:"sparad",serienr:r.rad.serienr,fack:r.rad.fack}
),Fn(r.rad),_n({typ:"sparad",serienr:r.rad.serienr,fack:r.rad.fack,ordernr:r.rad.ordernr||""}
),un.inventeringLage)return un.varning=r.utanfor?r.varning:"",function(){if(un.invLjud)return Ya(),void an();
navigator.vibrate&&navigator.vibrate(40),document.body.classList.add("inv-blixt"),setTimeout(()=>document.body.classList.remove("inv-blixt"),180)}
(),Dn(r.utanfor?"fel":"ok"),void mn();
let t=!!r.rad.ordernr&&On(r.rad.ordernr);
r.utanfor?(un.varning=r.varning,Zn()&&en(),nn(),Dn("fel")):(un.varning="",t?tn():Ya(),an(),Dn("ok"))}
else"fack"===r.typ?(un.varning="",Ne({typ:"fack",fack:sn.fack}
),Zn()&&function(){let t=Xa();
t&&Za(t,880,0,.08)}
(),an(),_n({typ:"fack",fack:sn.fack}
),r.saknas&&r.saknas.sedda&&r.saknas.sedda.length?(function(t,e){if(!e||!e.length)return;
let a=new Set(e),n=Yt();
for(let e of n.lager)e.fack!==t||"i fack"!==e.status||!e.serienr||(e.flagga=a.has(e.serienr)?"":"saknas?");
te(n),on.lagg({typ:"saknas",fack:t,sedda:e}
)}
(r.saknas.fack,r.saknas.sedda),un.saknasNotis=r.saknas):un.saknasNotis=null,Dn("ok")):"redan"===r.typ?function(){const t=document.getElementById("skann-ok");
t&&(t.hidden=!0,t.className="skann-ok"),function(t){un.varning="",un.redanNotis=t||"",clearTimeout(Yn),Yn=setTimeout(()=>{un.redanNotis="","inventering"===un.vy&&mn()}
,1100),Zn()&&function(){let t=Xa();
t&&Za(t,660,0,.06)}
(),an(),Dn("ok"),document.body.classList.add("inv-blixt"),clearTimeout(tr),tr=setTimeout(()=>document.body.classList.remove("inv-blixt"),180)}
(r.kod)}
():"dubblett"===r.typ||"behover-fack"===r.typ?(un.varning=r.meddelande,Zn()&&en(),nn(),Dn("fel"),En("fel","dubblett"===r.typ?"Dubblett":"Obs",r.meddelande)):"hantera"===r.typ&&(Zn()&&en(),nn(),En("fel","Okänd kod",r.kod),a&&"okand"===r.orsak&&async function(t,e){if(!cn){cn=!0;
try{let a=await Ha(e);
if(!a.saker||!sn||!sn.hanteraSen.some(e=>e.kod===t))return;
let n=j(sn,{serienr:t,ordernr:a.ordernr,pos:a.pos,fack:sn.fack,nu:y()}
);
if(!n)return;
Pn(n.post),n.rad&&(Fn(n.rad),Ya(),En("ok","Sparat",n.rad.id)),mn()}
finally{cn=!1}
}
}
(r.kod,a));
var o;
mn(),un.varning&&(o=document.getElementById("skann-varning"))&&(o.classList.remove("skaka"),o.offsetWidth,o.classList.add("skaka"));
let s=document.getElementById("aktiv-fack-pill");
s&&(s.classList.remove("pop"),s.offsetWidth,s.classList.add("pop"))}
function Un(t){let e=Yt();
if(t.plock&&(e.plock=t.plock),t.mappning){let a=new Set(e.mappning.map(t=>t.serienr));
for(let n of t.mappning)a.has(n.serienr)||e.mappning.push(n)}
let a=new Map((t.iFack||[]).map(t=>[t.serienr,t])),n=on.ko(),r=[];
for(let t of n){if("in"!==t.typ||!t.rad){r.push(t);
continue}
let e=a.get(t.rad.serienr);
e&&e.fack!==t.rad.fack||r.push(t)}
on.behall(t=>r.includes(t));
let i=function(t,e){let a=(t||[]).map(t=>({...t}
));
for(let t of e||[])"in"===t.typ&&t.rad&&(a.some(e=>g(e.serienr)===t.rad.serienr&&"i fack"===g(e.status))||a.push(t.rad));
return a}
(t.iFack||[],r);
for(let t of on.ko())if("angraScan"===t.typ)if("flyttad"===t.scanTyp&&t.fran){let e=i.find(e=>e.serienr===t.serienr);
e&&(e.fack=t.fran)}
else i=i.filter(e=>e.serienr!==t.serienr);
let o=e.lager.filter(t=>"i fack"!==t.status&&"plockad"!==t.status);
e.lager=o.concat(i).concat(t.plockade||[]),t.plocklogg&&(e.plocklogg=t.plocklogg);
for(let t of on.ko())"plocka"===t.typ&&ot(e.lager,e.plock,t),"angra"===t.typ&&st(e.lager,e.plock,t);
if(te(e),sn){let t={fack:sn.fack,seddaSession:sn.seddaSession,seddaIFack:sn.seddaIFack,hanteraSen:sn.hanteraSen,bananShot:sn.bananShot,bananFore:sn.bananFore,vantarFack:sn.vantarFack,invBesokta:sn.invBesokta,inventering:sn.inventering,ignoreraTill:sn.ignoreraTill,fackFormat:sn.fackFormat,serieFormat:sn.serieFormat,kandaFack:sn.kandaFack}
;
(sn=Mn(e)).fack=t.fack,sn.seddaSession=t.seddaSession,sn.seddaIFack=t.seddaIFack,sn.hanteraSen=t.hanteraSen,sn.bananShot=t.bananShot,sn.bananFore=t.bananFore,sn.vantarFack=t.vantarFack,sn.invBesokta=t.invBesokta,sn.inventering=t.inventering,sn.ignoreraTill=t.ignoreraTill,sn.fackFormat=t.fackFormat,sn.serieFormat=t.serieFormat;
for(let e of t.kandaFack||[])sn.kandaFack.add(e)}
}
var zn="",Hn=0;
function Wn(){clearTimeout(Hn),Hn=0,un.plockKlarNotis="",un.aktivOrdernr="",un.plockBockade={}
,un.plockBekrafta=!1,un.vy="klar",rr()}
async function qn(){let t=un.aktivOrdernr;
if(!t)return;
if(!un.operator)return un.operatorFraga=t,un.operatorUtkast="",un.vy="klar",void mn();
await Xn(t,"plocka");
let e=(un.plock&&un.plock.ordrar||[]).find(e=>e.ordernr===t);
e&&e.plockad&&(un.vy="plockorder",un.plockKlarNotis=t,un.plockBekrafta=!1,mn(),clearTimeout(Hn),Hn=setTimeout(()=>{un.plockKlarNotis===t&&Wn()}
,1100))}
async function Gn(t){if(Se())try{let e=await rn.anropa({action:"synk",mappHash:localStorage.getItem("pickr-mapp-hash")||""}
);
if(e&&"okand"!==e.code&&"auth"!==e.code||(e=await rn.anropa({action:"startInventering"}
)),!e||!e.ok)throw new Error("inget svar");
e.mappHash&&localStorage.setItem("pickr-mapp-hash",e.mappHash),null==e.mappning&&(e.mappning=Yt().mappning||[]),e.backend&&(un.backendVersion=e.backend),null!=e.rev&&(jf=Number(e.rev)||0);
let a=JSON.stringify({lager:[e.iFack||[],e.plockade||[]],plock:e.plock||[],mappning:e.mappning||[]}
),n=a===zn,r=ln,i=un.fel,o=(un.synkFelAntal||0)>=3;
pe();
let s=(un.synkFelAntal||0)>=3;
if(t&&n&&r&&!i&&o===s)return;
i&&(un.fel=""),Un(e),zn=a,ln=!0,un.skeletonVisa=!1,hn&&"inventering"===un.vy&&On()&&tn(),"plock"===un.vy&&(un.plock=rt(Yt().plock,Yt().lager)),("inventering"===un.vy||"plock"===un.vy||"klar"===un.vy||"hela"===un.vy||"fackvy"===un.vy||"plockorder"===un.vy||"hem"===un.vy)&&mn()}
catch{fe(),t||(un.fel="Ingen kontakt. Skannar mot det som finns i telefonen."),mn()}
}
async function Jn(){Xa(),Va(),un.fel="",un.upptagen=!1,un.upptagenText="",un.vy="inventering",sn=Mn(Yt()),gn=new Set(jn().map(t=>t.ordernr)),hn=!0,un.saknasNotis=null,un.varning="",un.redanNotis="",un.kameraFel="",un.ficklampa=!1,mn(),async function(){try{navigator.wakeLock&&navigator.wakeLock.request&&(fn=await navigator.wakeLock.request("screen"))}
catch{fn=null}
}
(),Gn(!0);
try{if(await Ka(t=>Kn(t.text,t.format,t.canvas)),"inventering"!==un.vy)return;
un.ficklampaFinns=Na(),mn()}
catch(t){if("inventering"!==un.vy)return;
un.kameraFel="Kameran är inte tillgänglig. Skriv koden eller använd skannern.",un.fel=t.message,un.ficklampaFinns=!1,mn()}
let t=document.getElementById("kil");
t&&t.blur()}
async function Qn(t,e){let a=t.name.toLowerCase();
if(a.endsWith(".xls")&&!a.endsWith(".xlsx"))throw new Error("Gamla .xls-filer stöds inte. Spara som .xlsx eller .csv.");
return a.endsWith(".pdf")||"application/pdf"===t.type?async function(t,e){let a,n=await(Ja||(Ja=(async()=>{let t=document.baseURI,e=await(import(new URL("vendor/pdfjs/pdf.min.mjs",t).href));
return e.GlobalWorkerOptions.workerSrc=new URL("vendor/pdfjs/pdf.worker.min.mjs",t).href,e}
)()),Ja),r=document.baseURI;
try{a=await n.getDocument({data:t instanceof Uint8Array?t:new Uint8Array(t),cMapUrl:new URL("vendor/pdfjs/cmaps/",r).href,cMapPacked:!0,standardFontDataUrl:new URL("vendor/pdfjs/standard_fonts/",r).href}
).promise}
catch{throw new Error("Kunde inte läsa PDF-filen.")}
e&&e("Läser plocklista…",null);
let i=await async function(t,e){let a=Math.min(t.numPages,100),n=[];
for(let r=1;
r<=a;
r+=1){e&&e(null,Math.round(r/a*100));
let i=await(await t.getPage(r)).getTextContent();
n.push(qa(Qa(i.items)))}
return{text:n.filter(Boolean).join("\n"),trunkerad:t.numPages>a,antal:t.numPages}
}
(a,e),o=et(i.text);
if(!o.ok){e&&e("Läser plocklista…",null);
let t=await async function(t,e){let a=Math.min(t.numPages,8),n=[];
for(let r=1;
r<=a;
r+=1){e&&e(null,Math.round(r/a*100));
let i=await t.getPage(r),o=i.getViewport({scale:1.6}
),s=document.createElement("canvas");
s.width=Math.ceil(o.width),s.height=Math.ceil(o.height),await i.render({canvasContext:s.getContext("2d"),viewport:o}
).promise,n.push(await za(s))}
return n.filter(Boolean).join("\n")}
(a,e),n=et(t);
(n.ok||n.rader.length)&&(o=n)}
return i.trunkerad&&(o.varningar=o.varningar||[],o.varningar.push("Bara de första 100 sidorna lästes.")),!o.ok&&!(o.varningar||[]).length&&(o.varningar=["Inga ordernummer hittades i PDF-filen."]),o}
(await t.arrayBuffer(),e):a.endsWith(".xlsx")||t.type&&t.type.includes("spreadsheet")?(e&&e("Läser plocklista…",null),Y(function(t){let e;
try{e=function(t,e){for(var a={}
,n=t.length-22;
101010256!=_t(t,n);
--n)(!n||t.length-n>65558)&&Nt(13);
var r=Rt(t,n+8);
if(!r)return{}
;
var i=_t(t,n+16),o=4294967295==i||65535==r;
if(o){var s=_t(t,n-12);
(o=101075792==_t(t,s))&&(r=_t(t,s+32),i=_t(t,s+48))}
for(var l=e,c=0;
c<r;
++c){var d=Wt(t,i,o),u=d[0],p=d[1],f=d[2],k=d[3],g=d[4],h=d[5],v=Ht(t,h);
i=g,(!l||l({name:k,size:p,originalSize:f,compression:u}
))&&(u?8==u?a[k]=Kt(t.subarray(v,v+p),{out:new ut(f)}
):Nt(14,"unknown compression type "+u):a[k]=jt(t,v,v+p))}
return a}
(t instanceof Uint8Array?t:new Uint8Array(t))}
catch{throw new Error("Kunde inte läsa Excel-filen. Prova CSV.")}
let a=Object.keys(e),n=a.find(t=>"xl/worksheets/sheet1.xml"===t)||a.find(t=>/^xl\/worksheets\/sheet\d+\.xml$/.test(t));
if(!n)throw new Error("Hittade inget blad i Excel-filen.");
let r=e["xl/sharedStrings.xml"]?function(t){let e,a=Jt(t),n=[],r=/<si\b[^>]*>([\s\S]*?)<\/si>/g;
for(;
e=r.exec(a);
){let t,a=[],r=/<t\b[^>]*>([\s\S]*?)<\/t>/g;
for(;
t=r.exec(e[1]);
)a.push(Gt(t[1]));
n.push(a.join(""))}
return n}
(zt(e["xl/sharedStrings.xml"])):[];
return function(t,e){let a,n=Jt(t),r=[],i=/<row\b([^>]*)>([\s\S]*?)<\/row>/g;
for(;
a=i.exec(n);
){let t,n=/r="(\d+)"/.exec(a[1]),i=n?Number(n[1]):r.length+1,o=[],s=/<c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g;
for(;
t=s.exec(a[2]);
){if(t[0].endsWith("/>"))continue;
let a=/r="([A-Z]+\d+)"/.exec(t[1]),n=a?Qt(a[1]):o.length;
null!=n&&(o[n]=Xt(t[1],t[2]||"",e))}
let l=o.length,c=[];
for(let t=0;
t<l;
t+=1)c.push(null==o[t]?"":String(o[t]));
r.push({nr:i,celler:c}
)}
return r.sort((t,e)=>t.nr-e.nr),r.map(t=>t.celler)}
(zt(e[n]),r)}
(new Uint8Array(await t.arrayBuffer())))):t.type&&t.type.startsWith("image/")||/\.(png|jpe?g|webp|gif)$/.test(a)?et(await async function(t){let e=await function(t){return new Promise((e,a)=>{let n=URL.createObjectURL(t),r=new Image;
r.onload=()=>{let t=document.createElement("canvas");
t.width=r.naturalWidth||r.width,t.height=r.naturalHeight||r.height,t.getContext("2d").drawImage(r,0,0),URL.revokeObjectURL(n),e(t)}
,r.onerror=()=>{URL.revokeObjectURL(n),a(new Error("Kunde inte läsa bilden."))}
,r.src=n}
)}
(t);
return(await Ua(e,"0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz-","6")).text||""}
(t)):et(await t.text())}
async function Xn(t,e){if(un.plockBusy)return;un.plockBusy=!0,mn();try{let a=Yt(),n=y(),r=(new Date).toISOString(),i=a.plockMeta&&a.plockMeta.plocklistenummer||"",o=("plocka"===e?ot:st)(a.lager,a.plock,{ordernr:t,operator:un.operator,nu:n,iso:r,plocklistenr:i}
);
if(!o.ok)return un.fel=o.message,void mn();
a.plocklogg=a.plocklogg||[],a.plocklogg.push(o.logg),te(a),un.bekraftaOrder="",un.angraOrder="",un.plock=rt(a.plock,a.lager),sn&&(sn=Mn(a)),mn();
try{let a=await rn.anropa({action:"plocka"===e?"plockaOrder":"angraPlock",ordernr:t,operator:un.operator,nu:n,iso:r,plocklistenr:i,startIso:un.plockStartIso||""}
);
if(!a||!a.ok)throw new Error(a&&a.message||"Kunde inte spara.");
Un(a),un.plock=rt(Yt().plock,Yt().lager),mn()}
catch{on.lagg({typ:e,ordernr:t,operator:un.operator,nu:n,iso:r,plocklistenr:i}
)}
}finally{un.plockBusy=!1,An=!1,mn()}
}
function Zn(){return un.inventeringLage?!1!==un.invLjud:!1!==un.skannLjud}
var Yn=0,tr=0;
async function er(){if(!sn||!sn.inventering)return;
let t=Yt(),e=y(),a={}
,n=[];
for(let[t,e]of sn.invBesokta)a[t]=[...e],n.push(...e);
(function(t,e,a){let n=e instanceof Map?e:new Map(Object.entries(e||{}
).map(([t,e])=>[t,new Set(e||[])])),r=0;
for(let e of t||[]){if("i fack"!==g(e.status))continue;
let t=g(e.fack);
!n.has(t)||(n.get(t)||new Set).has(g(e.serienr))||(e.status="rensad",e.uttagen_tid=a||"",r+=1)}
}
)(t.lager,a,e),te(t);
let r=t.lager.filter(t=>"i fack"===t.status&&a[t.fack]&&a[t.fack].includes(t.serienr));
un.invSumma=dt(t.lager,t.plock,n,Object.keys(a).length),un.inventeringLage=!1,ar(),un.vy="inventering-klar",mn();
try{Zn()&&Ya(),an()}
catch(t){}
try{let t=await rn.anropa({action:"sparaInventering",besokta:a,rader:r}
);
t&&t.ok&&Un(t)}
catch{on.lagg({typ:"inventering",besokta:a,rader:r}
),fe(),un.fel="Inventeringen finns i telefonen men nådde inte kalkylbladet."}
let i=Yt();
un.invSumma=dt(i.lager,i.plock,n,Object.keys(a).length),un.inventeringLage=!1,ar(),un.vy="inventering-klar",mn()}
function ar(){Va(),fn&&(fn.release().catch(()=>{}
),fn=null),un.ficklampa=!1,un.zoomFinns=!1,un.visaManuell=!1;
let t=document.getElementById("kil");
t&&(t.value="",t.blur())}
function nr(){if(ar(),un.inventeringLage=!1,un.menyOppen=!1,!Se())return un.vy="hem",void mn();
let t="hela"===un.foreSkanna||"fackvy"===un.foreSkanna?un.foreSkanna:"klar";
un.vy=t,"klar"===t?rr():mn()}
function rr(){let t=Yt();
un.plock=rt(t.plock,t.lager),"hela"!==un.vy&&"fackvy"!==un.vy&&(un.vy="klar"),mn()}
function ir(t){let e=Yt(),a=/^(\d{8})-(\d{2,3})$/.exec(g(t)),n=I(e.lager,a?{ordernr:a[1],pos:a[2]}
:{serienr:g(t)}
,y());
"flera"===n.code?(un.tautTraffar=n.traffar,un.fel=n.message):n.ok||n.rad?(un.tautVal=n.rad,un.vy="taut-bekrafta",un.fel=""):n.traffar&&1===n.traffar.length?(un.tautVal=n.traffar[0],un.vy="taut-bekrafta"):un.fel=n.message||"Ingen träff.",mn()}
function or(t,e){if(Xa(),"hem"===t)return ar(),un.menyOppen=!1,un.vy="hem",un.fel="",void mn();
if(!Se()&&("start-inventering"===t||"plock"===t||"plock-klar"===t||"nav-klar"===t||"nav-hela"===t||"nav-fack"===t||"ta-ut"===t||"sok"===t||"plock-ny"===t||"byt-operator"===t||"oppna-meny"===t))return un.vy="hem",un.menyOppen=!1,mn(),void(window.PickrVisaLogin&&window.PickrVisaLogin("Logga in för att fortsätta."));
if("inventering"===t)return"inventering"===un.vy?void(un.inventeringLage?er():nr()):("klar"===un.vy||"hela"===un.vy||"fackvy"===un.vy?un.foreSkanna=un.vy:un.foreSkanna||(un.foreSkanna="klar"),un.inventeringLage=!1,void Jn());
if("start-inventering"===t)return"klar"===un.vy||"hela"===un.vy||"fackvy"===un.vy?un.foreSkanna=un.vy:un.foreSkanna||(un.foreSkanna="klar"),un.menyOppen=!1,un.inventeringLage=!0,un.invLjud="0"!==localStorage.getItem("fack-inv-ljud"),void Jn();
if("inv-ljud"===t)return un.invLjud=!0,localStorage.setItem("fack-inv-ljud","1"),void mn();
if("inv-tyst"===t)return un.invLjud=!1,localStorage.setItem("fack-inv-ljud","0"),void mn();
if("avsluta-inventering"!==t){if("nav-klar"===t||"klar"===t)return ar(),clearTimeout(Hn),un.plockKlarNotis="",un.aktivOrdernr="",un.plockBockade={}
,un.plockBekrafta=!1,un.vy="klar",un.listaSok=un.listaSok||"",zh(),void rr();
if("plockorder-tillbaka"!==t){if("oppna-plockorder"===t){if(!Se())return un.vy="hem",mn(),void(window.PickrVisaLogin&&window.PickrVisaLogin("Logga in för att fortsätta."));
let t=e.dataset.ordernr||"",a=(un.plock&&un.plock.ordrar||[]).find(e=>e.ordernr===t);
if(!a||"klar"!==a.klass||a.plockad)return;
return un.vy="plockorder",un.aktivOrdernr=t,un.plockBockade={}
,un.plockVaskBockad=!1,un.plockStartIso=(new Date).toISOString(),un.plockBekrafta=!1,un.plockKlarNotis="",void mn()}
if("plock-bocka"===t){let t=e.dataset.nyckel||"";
if(!t)return;
return un.plockBockade=un.plockBockade||{}
,un.plockBockade[t]=!un.plockBockade[t],un.plockBekrafta=!1,void(function(t){let e=function(t){let e=document.getElementById("plockorder");
if(!e)return null;
let a=e.querySelectorAll(".plock-rad");
for(let e=0;
e<a.length;
e++)if(a[e].getAttribute("data-nyckel")===t)return a[e];
return null}
(t);
if(!e)return!1;
let a=!(!un.plockBockade||!un.plockBockade[t]);
e.classList.toggle("bockad",a),e.setAttribute("aria-pressed",a?"true":"false");
let n=e.querySelector(".plock-status");
n&&(n.textContent=a?"Bockad":"Bocka");
let r=e.querySelector(".plock-kryss");
if(r){r.classList.toggle("checked",a),r.classList.remove("rita"),a&&(r.offsetWidth,r.classList.add("rita"));
let t=r.querySelector(".plock-kryss-tecken");
t&&(t.textContent=a?"✓":"")}
let i=Fe((un.plock&&un.plock.ordrar||[]).find(t=>t.ordernr===un.aktivOrdernr)),o=i.filter(t=>un.plockBockade&&un.plockBockade[t.nyckel]).length,s=document.getElementById("plock-bock-raknare");
s&&(s.innerHTML="<strong>"+o+" / "+i.length+"</strong><span>bockade</span>",s.classList.remove("pop"),s.offsetWidth,s.classList.add("pop"));
let l=e.closest(".plock-fackgrupp");
if(l){let t=l.querySelectorAll(".plock-rad").length,e=l.querySelectorAll(".plock-rad.bockad").length,a=l.querySelector(".plock-fackrubrik span:last-child");
a&&(a.textContent=e+" av "+t)}
let c=document.querySelector("#plock-progress span");
c&&(c.style.transform="scaleX("+(i.length?o/i.length:0)+")");
let d=document.querySelector('#plockorder [data-akt="plockorder-plocka"]');
if(d){let t=(un.plock&&un.plock.ordrar||[]).find(t=>t.ordernr===un.aktivOrdernr),e=Pe(un,i)&&(!t||!t.harVask||!!un.plockVaskBockad);
u=Math.max(0,i.length-o),d.disabled=!e,d.textContent=u>0?`Plockad (${u} ${1===u?"skiva":"skivor"} kvar)`:e?"Plockad":"Plockad (vask kvar)"}
var u;
return!0}
(t)||mn())}
if("plockorder-plocka"===t){let t=(un.plock&&un.plock.ordrar||[]).find(t=>t.ordernr===un.aktivOrdernr),e=Fe(t);
if(!Pe(un,e))return;
if(t&&t.harVask&&!un.plockVaskBockad)return;
return un.plockBekrafta=!0,void mn()}
if("plockorder-nej"===t)return un.plockBekrafta=!1,void mn();
if("plockorder-ja"!==t){if("nav-hela"===t)return ar(),un.vy="hela",zh(),void mn();
if("nav-fack"===t)return ar(),un.vy="fackvy",zh(),void mn();
if("lada-filter"===t)return un.ladaFilter=e.dataset.lada,void mn();
if("mer"===t)return ar(),un.vy="mer",un.adminRensa="",void mn();
if("klar-filter-vask"===t||"klar-filter-langd"===t||"klar-filter-klass"===t||"klar-sort"===t||"klar-filter-rensa"===t){const a=Object.assign({vask:!1,langder:[],klasser:[],sort:"fack"}
,un.klarFilter||Be());
if(a.langder=(a.langder||[]).slice(),a.klasser=(a.klasser||[]).slice(),"klar-filter-rensa"===t)a.vask=!1,a.langder=[],a.klasser=[];
else if("klar-filter-vask"===t)a.vask=!a.vask;
else if("klar-sort"===t)a.sort=e.dataset.sort||"fack";
else{const n="klar-filter-langd"===t?"langder":"klasser",r=e.dataset.id,i=a[n].indexOf(r);
i>=0?a[n].splice(i,1):a[n].push(r)}
return un.klarFilter=a,function(t){try{localStorage.setItem("pickr-klar-filter-v27",JSON.stringify(t))}
catch(t){}
}
(a),void mn()}
if("plock-vask"===t)return un.plockVaskBockad=!un.plockVaskBockad,un.plockBekrafta=!1,void mn();
if("historik"===t){const t=xe();
if(!t||"admin"!==t.roll)return;
return ar(),un.vy="historik",un.historikData=null,zh(),mn(),void rn.anropa({action:"historikStats",q:un.historikQ||"",fran:un.historikFran||"",till:un.historikTill||""}
).then(t=>{un.historikData=t&&t.ok?t:{historik:[],anvandare:[]},un.skeletonVisa=!1,"historik"===un.vy&&mn()}
).catch(()=>{un.historikData={historik:[],anvandare:[]},un.skeletonVisa=!1,"historik"===un.vy&&mn()}
)}
if("historik-sok"===t){const t=document.getElementById("historik-admin-q"),e=document.getElementById("historik-fran"),a=document.getElementById("historik-till");
return un.historikQ=t?t.value:"",un.historikFran=e?e.value:"",un.historikTill=a?a.value:"",un.historikData=null,zh(),mn(),void rn.anropa({action:"historikStats",q:un.historikQ,fran:un.historikFran,till:un.historikTill}
).then(t=>{un.historikData=t&&t.ok?t:{historik:[],anvandare:[]},un.skeletonVisa=!1,mn()}
).catch(()=>{un.historikData={historik:[],anvandare:[]},un.skeletonVisa=!1,mn()}
)}
if("dead-rensa"===t){try{localStorage.removeItem("pickr-dead-letter-v27")}
catch(t){}
return un.deadLetter=[],void mn()}
if("rensa-plocklista"===t||"rensa-fack"===t){const e=xe();
if(!e||"admin"!==e.roll)return;
return un.adminRensa=t,un.rensaFel="",un.rensaBusy=!1,un.vy="mer",void mn()}
if("rensa-nej"===t)return un.adminRensa="",un.rensaFel="",un.rensaBusy=!1,void mn();
if("rensa-plock-ja"===t){const t=xe();
if(!t||"admin"!==t.roll||un.rensaBusy)return;
return un.rensaBusy=!0,un.rensaFel="",mn(),void rn.anropa({action:"rensaPlocklista"}
).then(t=>{un.rensaBusy=!1,t&&t.ok?(Un(t),un.adminRensa="",un.rensaFel="",un.rensaAngra=!0,un.rensaToast="Plocklistan rensad",clearTimeout(bq),bq=setTimeout(()=>{un.rensaToast="",("mer"===un.vy)&&mn()},2200)):un.rensaFel=t&&t.message||"Kunde inte rensa listan.",mn()}
).catch(()=>{un.rensaBusy=!1,un.rensaFel="Kunde inte rensa listan.",mn()}
)}
if("rensa-plock-angra"!==t){if("rensa-fack-ja"===t){const t=xe();
if(!t||"admin"!==t.roll||un.rensaBusy)return;
const e=document.getElementById("rensa-fack-val"),a=e?e.value:"alla";
return un.rensaBusy=!0,un.rensaFel="",mn(),void rn.anropa({action:"rensaFack",fack:a}
).then(t=>{un.rensaBusy=!1,t&&t.ok?(Un(t),un.adminRensa="",un.rensaFel="",un.rensaToast="Skivor rensade",clearTimeout(bq),bq=setTimeout(()=>{un.rensaToast="",("mer"===un.vy)&&mn()},2200)):un.rensaFel=t&&t.message||"Kunde inte rensa facket.",mn()}
).catch(()=>{un.rensaBusy=!1,un.rensaFel="Kunde inte rensa facket.",mn()}
)}
if("hela-filter"===t)return un.helaFilter=e.dataset.filter,void mn();
if("oppna-fack"===t)return un.oppetFack=un.oppetFack===e.dataset.fack?"":e.dataset.fack,void mn();
if("visa-manuell"!==t){if("oppna-meny"===t)return un.menyOppen=!0,void mn();
if("stang-meny"===t)return un.menyOppen=!1,void mn();
if("vaxla-ljud"===t)return un.inventeringLage?(un.invLjud=!un.invLjud,localStorage.setItem("fack-inv-ljud",un.invLjud?"1":"0")):(un.skannLjud=!un.skannLjud,localStorage.setItem("fack-skann-ljud",un.skannLjud?"1":"0")),void mn();
if("manuell-skicka"===t){let t=document.getElementById("manuell-kod"),e=(t&&t.value||"").trim();
return un.visaManuell=!1,un.manuellKod="",void(e?Kn(e,"",null,!0):mn())}
if("banan"===t){if(!sn)return;
return function(t){t&&(t.bananShot||"Banan"===t.fack?(t.fack=t.bananFore&&"Banan"!==t.bananFore?t.bananFore:"",t.bananShot=!1,t.bananFore="",t.fack):(t.bananFore=t.fack||"",t.bananShot=!0,t.fack="Banan",t.vantarFack=!1,t.kandaFack.add("Banan"),t.seddaIFack.has("Banan")||t.seddaIFack.set("Banan",new Set),t.bananFore))}
(sn),un.varning="",un.senasteScan=null,void mn()}
if("zoom"===t)return void Oa(Number(e.dataset.zoom)).then(()=>mn());
if("ficklampa"===t)return un.ficklampa=!un.ficklampa,void async function(t){let e=Ea();
if(!e||!Na())return!1;
try{return await e.applyConstraints({advanced:[{torch:!!t}
]}
),!0}
catch{return!1}
}
(un.ficklampa).then(t=>{t||(un.ficklampa=!1,un.ficklampaFinns=!1),mn()}
);
if("bevapna"===t)return sn&&(sn.vantarFack=!sn.vantarFack),void mn();
if("hantera"===t)return Va(),un.vy="hantera",void mn();
if("oppna-hantera"===t){let t=sn.hanteraSen[Number(e.dataset.index)];
if(!t)return;
return un.valdKod=t.kod,un.inmatning="",un.vy="manuell",void mn()}
if("siffra"===t){let t="sok"===un.vy?8:11;
if(un.inmatning.length>=t)return;
return un.inmatning+=e.dataset.siffra,void mn()}
if("radera"===t)return un.inmatning=un.inmatning.slice(0,-1),void mn();
if("spara-manuellt"!==t){if("plock"===t||"plock-klar"===t)return ar(),un.vy="hela",void rr();
if("stang-banner"===t)return un.klarBanner=null,clearTimeout(pn),void mn();
if("byt-operator"===t)return un.menyOppen=!1,ar(),un.operatorUtkast=un.operator,un.vy="operator",void mn();
if("spara-operator"===t){let t=document.getElementById("operator-namn"),a=(t&&t.value||"").trim();
if(!a)return;
un.operator=function(t,e){let a=t||(typeof localStorage<"u"?localStorage:null),n=String(e||"").trim();
return a&&n?(a.setItem("fack-operator",n),n):""}
(localStorage,a);
let n=e.dataset.ordernr||"";
return un.operatorFraga="",n?(un.bekraftaOrder=n,un.vy="klar",un.filter="klar"):un.vy="hem",void mn()}
if("plocka"===t)return un.operator?(un.bekraftaOrder=e.dataset.ordernr,un.angraOrder="",void mn()):(un.operatorFraga=e.dataset.ordernr,un.operatorUtkast="",void mn());
if("plocka-nej"===t)return un.bekraftaOrder="",void mn();
if("plocka-ja"!==t){if("angra"===t)return un.angraOrder=e.dataset.ordernr,un.bekraftaOrder="",void mn();
if("angra-nej"===t)return un.angraOrder="",void mn();
if("angra-ja"!==t)if("angra-scan"!==t){if("synk-status"===t)return un.synkRutaOppen=!0,void mn();
if("synk-stang"===t)return un.synkRutaOppen=!1,void mn();
if("synk-nu"!==t){if("installera"===t)return un.menyOppen=!1,Va(),un.vy="installera",void mn();
if("installera-nu"!==t){if("plock-ny"===t)return un.menyOppen=!1,ar(),un.vy="plock-in",un.fel="",void mn();
if("plock-las"===t){let t=document.getElementById("plocktext").value;
return un.forhands=et(t),un.vy="plock-forhands",void mn()}
if("plock-fil"!==t)if("plock-bild"!==t)if("plock-anvand"!==t){if("filter"===t)return un.filter=e.dataset.filter,Gn(!0),void mn();
if("ta-ut"===t)return un.menyOppen=!1,ar(),un.vy="taut",un.inmatning="",un.tautTraffar=null,un.fel="",void mn();
if("taut-visa"===t){let t=un.inmatning;
if(t.length>=10)ir(`${t.slice(0,8)}-${t.slice(8)}`);
else if(8===t.length){let e=I(Yt().lager,{ordernr:t}
,y());
un.tautTraffar=e.traffar||[],un.fel=e.ok?"":e.message||"",e.ok&&(un.tautVal=e.rad,un.vy="taut-bekrafta"),mn()}
return}
if("taut-val"===t)return un.tautVal=(un.tautTraffar||[])[Number(e.dataset.index)],un.vy="taut-bekrafta",void mn();
if("taut-ja"!==t){if("sok"===t)return un.menyOppen=!1,ar(),un.vy="sok",un.inmatning="",un.sokTraffar=null,void mn();
if("sok-kor"===t){const t=String(un.inmatning||""),e=function(t,e){let a,n=g(e).replace(/\s/g,"");
if(/^\d{4}$/.test(n))a=(t||[]).filter(t=>g(t.ordernr).endsWith(n));
else if(/^\d{8}$/.test(n))a=(t||[]).filter(t=>g(t.ordernr)===n);
else{if(!/^\d{8}-\d{2,3}$/.test(n))return w("validering","Skriv de fyra sista siffrorna eller hela ordernumret (8 siffror).");
a=(t||[]).filter(t=>g(t.id)===n)}
return a=a.map(b).sort((t,e)=>{let a="i fack"===t.status?0:1,n="i fack"===e.status?0:1;
return a!==n?a-n:C(t,e)}
),{ok:!0,traffar:a}
}
(Yt().lager,t),a=(un.plock&&un.plock.ordrar||[]).filter(e=>4===t.length?String(e.ordernr).endsWith(t):String(e.ordernr)===t).map(t=>({ordernr:t.ordernr,pos:"",serienr:"",status:"klar"===t.klass?"klar":t.klass,fack:((t.grupper||[])[0]||{}
).fack||""}
)),n=(e.ok?e.traffar:[]).concat(a),r=new Set;
return un.sokTraffar=n.filter(t=>{const e=(t.ordernr||"")+"|"+(t.pos||"")+"|"+(t.serienr||"");
return!r.has(e)&&(r.add(e),!0)}
),un.sokKord=!0,un.fel="",void mn()}
if("installningar"===t)return un.menyOppen=!1,ar(),un.vy="installningar",un.scriptUrl=localStorage.getItem("fack-script-url")||window.FACK_CONFIG&&window.FACK_CONFIG.scriptUrl||"",void mn();
if("testa-url"===t){let t=xe();
if(!t||"admin"!==t.roll)return;
let e=document.getElementById("script-url");
if(!e)return;
let a=e.value.trim();
return T(a)?void ee(a,{action:"ping"}
).then(t=>{un.installSvar=t.ok?`Svarar. ${t.namn||""} ${null!=t.rader?`${t.rader} rader`:""}`:t.message||"Inget svar",mn()}
).catch(t=>{un.installSvar=t.message,mn()}
):(un.installSvar="Adressen ska sluta med /exec.",void mn())}
if("spara-url"===t){let t=xe();
if(!t||"admin"!==t.roll)return;
let e=document.getElementById("script-url");
if(!e)return;
let a=e.value.trim();
return T(a)?(localStorage.setItem("fack-script-url",a),void location.reload()):(un.installSvar="Adressen ska sluta med /exec.",void mn())}
}
else!async function(){if(!un.tautVal)return;
let t=un.tautVal,e=await rn.anropa({action:"taUt",serienr:t.serienr,ordernr:t.ordernr,pos:t.pos,tid:t.tid,fack:t.fack}
);
if(!e.ok)return un.fel=e.message,void mn();
let a=Yt(),n=a.lager.findIndex(e=>"i fack"===e.status&&e.serienr===t.serienr&&e.fack===t.fack&&e.tid===t.tid);
n>=0&&(a.lager[n]=e.rad),te(a),un.vy="hem",un.tautVal=null,mn(),En("ok","Uttagen",e.rad.id||"")}
()}
else!function(){if(!un.forhands||!un.forhands.ok)return;
let t=Yt(),e=y();
t.plock=un.forhands.rader.map((t,a)=>({rad:String(a+1),...t,tid:e}
)),t.plockMeta=un.forhands.meta||{}
,function(t){const e={}
;
(t||[]).forEach(t=>{t&&t.ordernr&&t.pos&&(e[t.ordernr+"-"+t.pos]={beskrivning:t.beskrivning||"",langd:t.langd||"",bredd:t.bredd||"",lada:t.lada||"",ladaKort:t.ladaKort||""}
)}
);
try{localStorage.setItem("pickr-plock-meta-v27",JSON.stringify(e))}
catch(t){}
}
(t.plock),te(t),un.plock=rt(t.plock,t.lager),un.vy="klar",un.forhands=null,un.klarBanner=null,gn=new Set,hn=!0,rn.anropa({action:"sparaPlocklista",rader:t.plock}
).then(()=>Gn(!0)).catch(()=>{un.fel="Listan finns i telefonen men nådde inte kalkylbladet. Försök igen på nätet.",mn()}
),mn()}
();
else document.getElementById("fil-bild").click();
else document.getElementById("fil-plock").click()}
else kn&&kn.prompt()}
else on.flush().then(()=>Gn()).then(()=>{un.synkRutaOppen=!0,mn()}
)}
else!function(){let t=un.senasteScan;
if(!t||!t.angra||!t.serienr)return;
let e=Yt();
if(function(t,e){if(!e||!e.serienr)return{ok:!1}
;
let a=(t||[]).find(t=>g(t.serienr)===g(e.serienr)&&"i fack"===g(t.status));
return a?"flyttad"===e.typ?(a.fack=g(e.fran),{ok:!0,rad:a}
):(a.status="angrad",a.uttagen_tid=e.nu||"",{ok:!0,rad:a}
):{ok:!1}
}
(e.lager,{serienr:t.serienr,typ:t.typ,fran:t.fran,nu:y()}
).ok){if(te(e),sn)if("flyttad"===t.typ){let e=sn.iFack.find(e=>e.serienr===t.serienr&&"i fack"===e.status);
e&&(e.fack=t.fran),Vn(t.serienr,t.fack),t.fran&&sn.inventering&&sn.invBesokta.has(t.fran)&&sn.invBesokta.get(t.fran).add(t.serienr)}
else sn.iFack=sn.iFack.filter(e=>e.serienr!==t.serienr),Vn(t.serienr,t.fack);
if(!un.inventeringLage){let e=on.ko().some(e=>"in"===e.typ&&e.rad&&e.rad.serienr===t.serienr);
on.behall(e=>!("in"===e.typ&&e.rad&&e.rad.serienr===t.serienr)),(!e||"flyttad"===t.typ)&&on.lagg({typ:"angraScan",serienr:t.serienr,scanTyp:t.typ,fran:t.fran||""}
)}
t.ordernr&&gn.delete(t.ordernr),un.klarBanner=null,un.varning="",un.senasteScan={text:"Ångrad",angra:!1,blek:!1,tidMs:Date.now()}
,clearTimeout(Rn),Rn=setTimeout(()=>{un.senasteScan&&"Ångrad"===un.senasteScan.text&&(un.senasteScan=null),"inventering"===un.vy&&mn()}
,1600),mn()}
}
();
else Xn(e.dataset.ordernr,"angra")}
else Xn(e.dataset.ordernr,"plocka")}
else!function(){let t=m(un.inmatning.slice(0,8),un.inmatning.slice(8));
if(!t||!un.valdKod||!sn)return;
let e=j(sn,{serienr:un.valdKod,ordernr:t.slice(0,8),pos:t.slice(9),fack:sn.fack,nu:y()}
);
e&&(Pn(e.post),e.rad&&Fn(e.rad),un.inmatning="",un.vy="inventering",Ya(),an(),mn(),async function(){if("inventering"===un.vy)try{await Ka(t=>Kn(t.text,t.format,t.canvas))}
catch(t){un.fel=t.message,mn()}
}
())}
()}
else if(un.visaManuell=!un.visaManuell,un.menyOppen=!1,mn(),un.visaManuell){let t=document.getElementById("manuell-kod");
t&&t.focus()}
}
else rn.anropa({action:"angraRensaPlocklista"}
).then(t=>{t&&t.ok&&(Un(t),un.rensaAngra=!1),mn()}
).catch(()=>mn())}
else qn()}
else Wn()}
else er()}
typeof window<"u"&&(window.PickrKamera={lasRuta:async function(t){let e=await Ia(t);
return e||(e=await Ia(Ca(t),xa()),e||await Ia(t,!0))}
,installning:$a,installningRoterad:Sa,installningGlare:xa,fullRam:!0,sattZoom:Oa,zoomLage:()=>({finns:Ta,niva:La,min:Ma,max:Fa}
),ritaQr:function(t){let e=k(0,"M");
e.addData(String(t||"")),e.make();
let a=e.getModuleCount(),n=document.createElement("canvas");
n.width=n.height=8*(a+8);
let r=n.getContext("2d");
r.fillStyle="#fff",r.fillRect(0,0,n.width,n.height),r.fillStyle="#000";
for(let t=0;
t<a;
t++)for(let n=0;
n<a;
n++)e.isDark(t,n)&&r.fillRect(8*(n+4),8*(t+4),8,8);
return n}
}
),function(){un.skannLjud="0"!==localStorage.getItem("fack-skann-ljud"),un.invLjud="0"!==localStorage.getItem("fack-inv-ljud"),Aa(),window.addEventListener("beforeinstallprompt",t=>{t.preventDefault(),kn=t,un.kanInstallera=!0}
),"serviceWorker"in navigator&&(()=>{let t=!!navigator.serviceWorker.controller,e=!t,a=!1;
navigator.serviceWorker.addEventListener("controllerchange",()=>{if(e)return e=!1,void(t=!0);
t&&!a&&(a=!0,location.reload())}
),navigator.serviceWorker.register("sw.js",{updateViaCache:"none"}
).then(t=>{let e=()=>{try{t.update()}
catch{}
}
;
e(),document.addEventListener("visibilitychange",()=>{"visible"===document.visibilityState&&e()}
)}
).catch(()=>{}
)}
)();
for(let t of["pointerdown","touchstart","keydown"])window.addEventListener(t,()=>Xa(),{passive:!0}
);
window.addEventListener("online",()=>{pe(),on.flush().then(()=>Gn(!0)),Yf?Kf():null,mn()}
),window.addEventListener("offline",()=>{un.synkLage="offline",mn()}
),window.setInterval(()=>{on.flush().then(t=>{t&&!1===t.ok&&fe(),Gn(!0)}
)}
,3e4);
let t=()=>{"inventering"===un.vy?nr():Va()}
;
document.addEventListener("visibilitychange",()=>{document.hidden||"hidden"===document.visibilityState?(clearTimeout(Wf),t()):"visible"===document.visibilityState&&(Yf?Kf():Gn(!0))}
),Qf(),window.addEventListener("pagehide",t),window.addEventListener("resize",()=>{"inventering"===un.vy&&_a()}
),window.addEventListener("focusout",()=>{"inventering"===un.vy&&setTimeout(_a,50)}
),window.visualViewport&&window.visualViewport.addEventListener("resize",()=>{"inventering"===un.vy&&_a()}
),document.getElementById("app").addEventListener("input",t=>{if("fack-sok"===t.target.id)return un.fackSok=t.target.value,clearTimeout(bn),void(bn=setTimeout(yn,70));
"lista-sok"===t.target.id&&("hela"===un.vy?un.helaSok=t.target.value:un.listaSok=t.target.value,clearTimeout(bn),bn=setTimeout(yn,70))}
),document.getElementById("app").addEventListener("pointerdown",In),document.getElementById("app").addEventListener("pointermove",Tn),document.getElementById("app").addEventListener("pointerup",Ln),document.getElementById("app").addEventListener("pointercancel",Ln),document.getElementById("app").addEventListener("touchstart",function(t){window.PointerEvent||In(t)}
,{passive:!1}
),document.getElementById("app").addEventListener("touchmove",function(t){window.PointerEvent||Tn(t)}
,{passive:!1}
),document.getElementById("app").addEventListener("touchend",function(t){window.PointerEvent||Ln()}
),document.getElementById("app").addEventListener("click",t=>{let e=t.target.closest("[data-akt]");
!e||e.disabled||or(e.dataset.akt,e)}
),document.getElementById("kil").addEventListener("keydown",t=>{if("inventering"!==un.vy||"Enter"!==t.key)return;
let e=t.target.value.trim();
t.target.value="",t.preventDefault(),e&&Kn(e,"",null)}
),document.getElementById("app").addEventListener("keydown",t=>{"taut-kil"===t.target.id&&"Enter"===t.key&&(ir(t.target.value),t.target.value="",t.preventDefault())}
),window.addEventListener("keydown",t=>{if(!("inventering"!==un.vy||t.target&&"kil"===t.target.id||t.target&&t.target.closest&&t.target.closest("input, textarea")))if("Enter"===t.key){let e=document.getElementById("kil"),a=e.value.trim();
e.value="",a&&Kn(a,"",null),t.preventDefault()}
else 1===t.key.length&&!t.metaKey&&!t.ctrlKey&&!t.altKey&&(document.getElementById("kil").value+=t.key)}
),document.getElementById("fil-plock").addEventListener("change",async t=>{let e=t.target.files&&t.target.files[0];
if(t.target.value="",e){un.upptagen=!0,un.upptagenText="Läser plocklista…",un.importPct=null,un.fel="",mn();
try{un.forhands=await Qn(e,(t,e)=>{null==e?(un.importPct=null,un.upptagenText=t||"Läser plocklista…"):(un.importPct=e,un.upptagenText="Läser plocklista "+Math.round(e)+"%"),mn()}
),un.vy="plock-forhands"}
catch(t){un.fel=t.message,un.vy="plock-in"}
un.upptagen=!1,un.importPct=null,mn()}
}
),document.getElementById("fil-bild").addEventListener("change",async t=>{let e=t.target.files&&t.target.files[0];
if(t.target.value="",e){un.upptagen=!0,un.upptagenText="Läser plocklista…",un.importPct=null,mn();
try{un.forhands=await Qn(e,(t,e)=>{null==e?(un.importPct=null,un.upptagenText=t||"Läser plocklista…"):(un.importPct=e,un.upptagenText="Läser plocklista "+Math.round(e)+"%"),mn()}
),un.vy="plock-forhands"}
catch(t){un.fel=t.message,un.vy="plock-in"}
un.upptagen=!1,un.importPct=null,mn()}
}
),window.PickrTestImport=function(t){t=t||{};if(t.done)return un.upptagen=!1,un.importPct=null,un.upptagenText="",t.ok?(un.fel="",un.forhands=un.forhands||{ok:!0,rader:[],ofullstandiga:0,varningar:[],meta:{}},un.vy="plock-forhands"):(un.fel=t.message||"Kunde inte läsa listan.",un.vy="plock-in"),void mn();un.upptagen=!0,un.importPct=null==t.pct?null:t.pct,un.upptagenText=t.text||(null==t.pct?"Läser plocklista…":"Läser plocklista "+Math.round(t.pct)+"%"),un.fel="",mn()};
(function(){let t=window.PickrEfterSvar;window.PickrEfterSvar=function(e,a){t&&t(e,a),e&&e.ok&&("rev"!==a&&null!=e.rev&&(jf=Number(e.rev)||jf),Zf(a)&&Gn(!0))}})();
window.PickrForceSynk=function(){return rn.anropa({action:"synk"})};
window.PickrForceRev=function(){return Kf()};
window.PickrForceGn=function(t){return Gn(!0===t||void 0===t||t)};
window.PickrRevState=function(){return{rev:jf,fel:qf,busy:Xf,stod:Yf,intervall:$f()}};
window.PickrSetHttpBusy=function(t){window.__pickrHttpSticky=!!t,hf=t?Math.max(1,hf||0):0,uf(),mn()};
window.PickrEfterLogin=function(){un.vy="hem",un.inventeringLage=!1,un.menyOppen=!1,mn(),Gn(!0),Yf&&Qf()}
,document.addEventListener("pointerdown",t=>{"inventering"!==un.vy||!t||t.target&&t.target.closest&&t.target.closest("button, input, a, .docka, .botten, .zoom-pill, .manuell-sheet, .meny-sheet")||async function(t){let e=Ea();
if(!e||!Pa)return;
let a=document.getElementById("video");
if(!a)return;
let n=a.getBoundingClientRect();
if(!n.width||!n.height)return;
let r=Math.min(1,Math.max(0,(t.clientX-n.left)/n.width)),i=Math.min(1,Math.max(0,(t.clientY-n.top)/n.height));
try{let t=e.getCapabilities?e.getCapabilities():null,a={}
;
if(t&&t.focusMode&&t.focusMode.indexOf("single-shot")>=0?a.focusMode="single-shot":t&&t.focusMode&&t.focusMode.indexOf("continuous")>=0&&(a.focusMode="continuous"),t&&t.pointsOfInterest&&(a.pointsOfInterest=[{x:r,y:i}
]),!Object.keys(a).length)return;
await e.applyConstraints({advanced:[a]}
),"single-shot"===a.focusMode&&t.focusMode.indexOf("continuous")>=0&&setTimeout(()=>{e.applyConstraints({advanced:[{focusMode:"continuous"}
]}
).catch(()=>{}
)}
,700)}
catch{}
}
(t)}
,!0),mn()}
()}
)();
