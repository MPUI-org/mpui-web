"use strict";(()=>{var p="MPUIBUNDLE1";function f(e){let n=new TextEncoder().encode(JSON.stringify(e));if(n.length>8388608)throw new Error("Selection too large to embed");let t=new Uint8Array(new ArrayBuffer(p.length+4+n.length));for(let a=0;a<p.length;a+=1)t[a]=p.charCodeAt(a);return t[p.length]=n.length&255,t[p.length+1]=n.length>>>8&255,t[p.length+2]=n.length>>>16&255,t[p.length+3]=n.length>>>24&255,t.set(n,p.length+4),t}var y="https://raw.githubusercontent.com/MPUI-org/mpui-catalog/main";function v(){return(window.MPUI_PAYLOAD?.catalogUrl??new URLSearchParams(location.search).get("catalog")??y).replace(/\/+$/,"")}function b(){return window.MPUI_PAYLOAD?.templateUrl??new URLSearchParams(location.search).get("template")??"./api/template.php"}function r(e){return e.replace(/[&<>"']/g,n=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"})[n])}var u=document.getElementById("app");function m(e,n){return`<div class="head"><h1>${r(e)}</h1><p>${r(n)}</p></div>`}var P={done:["\u2713","ok"],failed:["\u2717","err"],skipped:["\u2013","wait"],installing:["\u25CF","run"],downloading:["\u25CF","run"],resolving:["\u25CB","wait"],waiting:["\u25CB","wait"]};function $(e){let n=e.apps.map(t=>{let[a,o]=P[t.phase]??["\u25CB","wait"];return`<div class="app"><span class="icon ${o}">${a}</span><span>${r(t.name)}</span><span class="msg">${r(t.message??"")}</span></div>`}).join("");u.innerHTML=`
    ${m(e.title,e.phase==="done"?e.ok?"All apps installed successfully.":"Finished with errors - see the list below.":"Installing... this window can be closed once the run finishes.")}
    <div class="wrap">
      <div class="card">
        ${n}
        <div class="bar"><i style="width:${e.overallPercent}%"></i></div>
        <div class="status">${r(e.message)} (${e.overallPercent}%)</div>
      </div>
    </div>`}async function A(){let e=async()=>{try{let n=await fetch(`state.json?_=${Date.now()}`);if(n.ok){let t=await n.json();t&&Array.isArray(t.apps)&&$(t)}}catch{}setTimeout(e,300)};await e()}async function U(){try{let e=await fetch(`state.json?_=${Date.now()}`);if(!e.ok)return!1;let n=await e.json();return!!(n&&Array.isArray(n.apps))}catch{return!1}}function h(e){return e.toLowerCase().replace(/[^a-z0-9]+/g,"-").replace(/^-+|-+$/g,"")||"apps"}async function I(){let e=await fetch(`${v()}/index.json`);if(!e.ok)throw new Error(`Catalog unavailable (${e.status})`);return(await e.json()).apps??[]}function k(e,n){let t=URL.createObjectURL(e),a=document.createElement("a");a.href=t,a.download=n,a.click(),URL.revokeObjectURL(t)}async function L(e,n){let t={};for(let i of e){let c=await fetch(`${v()}/apps/${i}.yaml`);if(!c.ok)throw new Error(`Manifest for "${i}" unavailable`);t[i]=await c.text()}let a=await fetch(b());if(!a.ok)throw new Error(`Installer template unavailable (${a.status}) - upload mpui-win-x64.exe to api/private/ (see README)`);let o=await a.arrayBuffer(),l=f({schemaVersion:1,kind:"mpui-bundle-trailer",name:n,createdAt:new Date().toISOString(),apps:e.map(i=>({id:i})),manifests:t});return new Blob([o,l],{type:"application/vnd.microsoft.portable-executable"})}function w(e,n){let t=new URL(location.href);return t.search="",t.searchParams.set("apps",e.join(",")),t.searchParams.set("name",n),t.toString()}async function M(){let e=new URLSearchParams(location.search),n=window.MPUI_PAYLOAD?.apps?.map(c=>c.id)??(e.get("apps")??"").split(",").filter(Boolean),t=window.MPUI_PAYLOAD?.name??e.get("name")??"MPUI Apps",a;try{a=await I()}catch(c){u.innerHTML=`${m("MPUI","Multi Platform Universal Installer")}
      <div class="wrap"><div class="card"><div class="note note--err">${r(c.message)}</div></div></div>`;return}let o=new Set(n),l="",i=()=>{let c=a.map(s=>{let d=o.has(s.id)?"checked":"";return`<label class="app"><input type="checkbox" data-id="${r(s.id)}" ${d}>
          <span><span class="title">${r(s.name)}</span>
          ${s.vendor?`<span class="vendor"> \u2014 ${r(s.vendor)}</span>`:""}
          <div class="desc">${r(s.description)}</div></span></label>`}).join(""),g=[...o];u.innerHTML=`
      ${m("MPUI","Pick your apps - get one installer for all of them.")}
      <div class="wrap">
        <div class="card">
          ${c||'<div class="desc">Catalog is empty.</div>'}
        </div>
        <div class="card">
          <div class="title">${g.length} app${g.length===1?"":"s"} selected</div>
          <div class="actions">
            <button class="btn btn--primary" id="get-exe" ${g.length?"":"disabled"}>Download installer (.exe)</button>
            <button class="btn" id="copy-link" ${g.length?"":"disabled"}>Copy share link</button>
            <a class="btn" href="./">Full app picker</a>
          </div>
          <div id="msg">${l}</div>
        </div>
      </div>`;for(let s of u.querySelectorAll("input[type=checkbox]"))s.addEventListener("change",()=>{let d=s.dataset.id??"";s.checked?o.add(d):o.delete(d),i()});u.querySelector("#get-exe")?.addEventListener("click",async()=>{let s=u.querySelector("#get-exe");s&&(s.disabled=!0),l='<div class="note">Building your installer...</div>',i();try{let d=await L(g,t);k(d,`MPUI-${h(t)}.exe`),l=`<div class="note note--ok">\u2713 MPUI-${r(h(t))}.exe downloaded - run it on any Windows PC.</div>`}catch(d){l=`<div class="note note--err">${r(d.message)}</div>`}i()}),u.querySelector("#copy-link")?.addEventListener("click",async()=>{try{await navigator.clipboard.writeText(w(g,t)),l='<div class="note note--ok">\u2713 share link copied</div>'}catch{l=`<div class="note">${r(w(g,t))}</div>`}i()})};i()}(async()=>await U()?await A():await M())();})();
