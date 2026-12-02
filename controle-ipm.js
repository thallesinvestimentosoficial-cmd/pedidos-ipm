(() => {
  "use strict";
  const URL="https://pthjfsjqkhzwqibvywxv.supabase.co";
  const KEY="sb_publishable_7NzwxzFq7-KI0W1wsfPxRA_6oX5bFUg";
  const $=(s,r=document)=>r.querySelector(s);
  const esc=v=>String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  const today=()=>new Date().toLocaleDateString("en-CA",{timeZone:"America/Sao_Paulo"});
  const monthNow=()=>today().slice(0,7);
  const n=v=>Number(String(v??"0").replace(",", "."))||0;
  const fmt=v=>n(v).toLocaleString("pt-BR",{maximumFractionDigits:2});
  const dateBR=v=>v?new Date(v+"T12:00:00").toLocaleDateString("pt-BR"):"—";
  const profile=()=>window.IPM_AUTH?.profile||{};
  const isAdmin=()=>["admin","gun"].includes(profile().role);
  const isManager=()=>["manager","gp","porteiro"].includes(profile().role);
  const canWrite=()=>isAdmin()||isManager();
  const roleName=()=>profile().display_name||profile().username||"Usuário";
  let tab="dashboard", kioskTab="inventory", overviewMode="DAILY", overviewWasteType="COMPLETO", overviewMonth=monthNow(), unit="CENTRO", periodMonth=monthNow(), inventoryDate=today(), wasteDate=today(), reportType="DAILY", reportDate=today(), reportMonth=monthNow(), reportHalf=1, reportStart="", reportEnd="", wasteTrendItem="ALL", showZeroLine=true, cache={}, loadErrors={}, busy=false;
  const tables={daily:"ipm_daily_entries",dailyItems:"ipm_daily_items",weekly:"ipm_weekly_controls",period:"ipm_period_closings",kioskItems:"ipm_kiosk_items",inventory:"ipm_kiosk_inventory",wasteItems:"ipm_kiosk_waste_items",waste:"ipm_kiosk_waste",audit:"ipm_control_audit"};
  async function api(table,method="GET",query="",body=null,prefer=""){
    const token=window.IPM_AUTH?.session?.access_token;
    if(!token)throw new Error("Sessão não encontrada. Entre novamente no IPM.");
    const res=await fetch(URL+"/rest/v1/"+table+(query?"?"+query:""),{method,headers:{apikey:KEY,Authorization:"Bearer "+token,"Content-Type":"application/json",Accept:"application/json",...(prefer?{Prefer:prefer}:{})},body:body?JSON.stringify(body):undefined});
    const raw=await res.text();let data=null;try{data=raw?JSON.parse(raw):null}catch{}
    if(!res.ok)throw new Error(data?.message||data?.details||data?.hint||raw||("Erro HTTP "+res.status));
    return data;
  }
  const notify=m=>{const t=$("#toast");if(t){t.textContent=m;t.classList.add("show");setTimeout(()=>t.classList.remove("show"),2800)}};
  const userId=()=>profile().user_id||window.IPM_AUTH?.session?.user?.id||null;
  async function audit(event,detail){try{await api("ipm_control_audit","POST","",{event_type:event,detail,actor_id:userId(),actor_name:roleName(),actor_role:profile().role||""},"return=minimal")}catch(e){console.warn("Auditoria do Controle IPM não foi gravada:",e.message)}}
  const select=(id,opts,val)=>'<select class="input" id="'+id+'">'+opts.map(o=>'<option value="'+esc(o[0])+'" '+(String(o[0])===String(val)?"selected":"")+'>'+esc(o[1])+'</option>').join("")+'</select>';
  const field=(label,id,value="",type="text",extra="")=>'<label class="cipm-field">'+label+'<input class="input" id="'+id+'" type="'+type+'" value="'+esc(value)+'" '+extra+'></label>';
  const btn=(label,action,kind="primary")=>'<button class="btn '+kind+'" type="button" data-cipm="'+action+'">'+label+'</button>';
  const card=(label,value,sub="")=>'<article class="cipm-kpi"><small>'+label+'</small><strong>'+value+'</strong><span>'+sub+'</span></article>';
  const section=(title,sub,actions="")=>'<div class="cipm-section-head"><div><h3>'+title+'</h3><p>'+sub+'</p></div><div class="cipm-actions">'+actions+'</div></div>';
  const table=(headers,rows)=>'<div class="table-wrap cipm-table"><table><thead><tr>'+headers.map(h=>'<th>'+h+'</th>').join("")+'</tr></thead><tbody>'+(rows.length?rows.join(""):'<tr><td colspan="'+headers.length+'" class="empty">Nenhum registro encontrado.</td></tr>')+'</tbody></table></div>';
  async function load(tableName,query="select=*"){
    const data=await api(tableName,"GET",query+"&order=created_at.desc");
    return Array.isArray(data)?data:[];
  }
  async function refreshAll(){
    const names=Object.keys(tables);
    const results=await Promise.allSettled(names.map(k=>load(tables[k],k==="daily"?"select=*": "select=*")));
    loadErrors={};
    names.forEach((k,i)=>{
      cache[k]=results[i].status==="fulfilled"?results[i].value:[];
      if(results[i].status==="rejected")loadErrors[k]=results[i].reason?.message||String(results[i].reason||"Falha ao consultar o banco");
    });
    const failed=results.filter(x=>x.status==="rejected");
    if(failed.length)console.warn("Algumas consultas do Controle IPM falharam:",loadErrors);
  }
  let dashboardMonth=monthNow();
  const dashboardMetrics=[
    {name:"MB%",target:70,direction:"min",unit:"%"},
    {name:"PERDA ALIMENTO",target:0.6,direction:"max",unit:"%"},
    {name:"PERDA PÃES",target:3,direction:"max",unit:"%"},
    {name:"PERDA CARNES",target:3,direction:"max",unit:"%"},
    {name:"RENDIMENTO DO ÓLEO",target:10.5,direction:"min",unit:"%"},
    {name:"GIRO DE ESTOQUE",target:12,direction:"min",unit:""}
  ];
  const dashboardIndicators=["COMPLETO","INCOMPLETO","BREAK","CONDIMENTOS","STAT","INDIRETOS","LUCRO POTENCIAL"];
  const monthLabel=value=>{const [y,m]=value.split("-").map(Number);return new Date(y,m-1,1).toLocaleDateString("pt-BR",{month:"long",year:"numeric"})};
  const svgText=(x,y,value,anchor="middle")=>'<text x="'+x+'" y="'+y+'" text-anchor="'+anchor+'" class="cipm-chart-label">'+esc(value)+'</text>';
  const palette={red:"#d93636",yellow:"#e2bd32",orange:"#ed9650",blue:"#4b8db8",teal:"#2f9d91",purple:"#8960c8",pink:"#df78a5",green:"#5b9b70",gray:"#89939f",lightBlue:"#72a9d1"};
  const colorFor=value=>{
    const key=String(value??"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase();
    if(key.includes("bacon")||key==="completo")return palette.red;
    if(key.includes("casquinha")||key.includes("condimentos"))return palette.yellow;
    if(key.includes("creme crocante")||key.includes("break"))return palette.orange;
    if(key.includes("refrigerante")||key.includes("incompleto"))return palette.pink;
    if(key.includes("molho big")||key.includes("stat"))return palette.blue;
    if(key.includes("cobertura")||key.includes("indiretos"))return palette.purple;
    if(key.includes("lucro potencial"))return palette.gray;
    return [palette.teal,palette.green,palette.lightBlue,palette.orange][Math.abs([...key].reduce((a,c)=>a+c.charCodeAt(0),0))%4];
  };
  function barChart(labels,series){
    const w=720,h=270,left=42,right=14,top=18,bottom=54,plotH=h-top-bottom,plotW=w-left-right;
    const values=series.flatMap(s=>s.data.map(n)).filter(Number.isFinite),max=Math.max(1,...values.map(Math.abs)),groups=Math.max(1,labels.length),groupW=plotW/groups,barW=Math.max(5,Math.min(28,groupW/(series.length+1)));
    let out='<svg viewBox="0 0 '+w+' '+h+'" role="img" aria-label="Gráfico de barras">';
    [0,.25,.5,.75,1].forEach(t=>{const y=top+plotH*t;out+='<line x1="'+left+'" y1="'+y+'" x2="'+(w-right)+'" y2="'+y+'" class="cipm-chart-grid"/>';out+=svgText(left-8,y+4,fmt(max*(1-t)),"end")});
    labels.forEach((label,i)=>{series.forEach((s,j)=>{const v=n(s.data[i]),bh=Math.abs(v)/max*plotH,x=left+i*groupW+(groupW-series.length*barW)/2+j*barW,y=top+plotH-bh;out+='<rect x="'+x+'" y="'+y+'" width="'+Math.max(3,barW-3)+'" height="'+bh+'" rx="3" class="cipm-chart-bar" style="fill:'+colorFor(s.label)+'"><title>'+esc(s.label)+': '+fmt(v)+'</title></rect>'});out+=svgText(left+i*groupW+groupW/2,h-25,label.length>12?label.slice(0,11)+"…":label)});out+='</svg>';return out;
  }
  function lineChart(labels,series){
    const w=720,h=290,left=42,right=16,top=20,bottom=48,plotH=h-top-bottom,plotW=w-left-right,values=series.flatMap(s=>s.data.map(n)).filter(Number.isFinite),min=Math.min(0,...values),max=Math.max(1,...values),range=max-min||1;
    let out='<svg viewBox="0 0 '+w+' '+h+'" role="img" aria-label="Gráfico de linhas">';
    [0,.25,.5,.75,1].forEach(t=>{const y=top+plotH*t;out+='<line x1="'+left+'" y1="'+y+'" x2="'+(w-right)+'" y2="'+y+'" class="cipm-chart-grid"/>';out+=svgText(left-8,y+4,fmt(max-range*t),"end")});
    series.forEach((s,j)=>{const pts=s.data.map((v,i)=>{const x=left+(labels.length<=1?plotW/2:i*plotW/(labels.length-1)),y=top+(max-n(v))/range*plotH;return [x,y]});if(pts.length){out+='<polyline points="'+pts.map(p=>p.join(",")).join(" ")+'" class="cipm-chart-line" style="stroke:'+colorFor(s.label)+'"/>';pts.forEach((p,i)=>out+='<circle cx="'+p[0]+'" cy="'+p[1]+'" r="3" class="cipm-chart-dot" style="fill:'+colorFor(s.label)+';stroke:'+colorFor(s.label)+'"><title>'+esc(s.label)+' · dia '+esc(labels[i])+': '+fmt(s.data[i])+'</title></circle>') }});
    const stride=Math.max(1,Math.ceil(labels.length/14));labels.forEach((x,i)=>{if(i%stride===0||i===labels.length-1)out+=svgText(left+(labels.length<=1?plotW/2:i*plotW/(labels.length-1)),h-18,x)});out+='</svg>';return out;
  }
  let dashboardProductMode="DAILY",dashboardWasteMode="ACCUMULATED",dashboardWasteUnit="CENTRO",dashboardWasteItem="",dashboardWasteType="COMPLETO";
  const dashboardWasteHidden=new Set();
  function dashboard(){
    const [year,monthNum]=dashboardMonth.split("-").map(Number),monthKey=dashboardMonth;
    const entries=(cache.daily||[]).filter(x=>String(x.entry_date||"").slice(0,7)===monthKey);
    const dailyReadError=loadErrors.daily?'<div class="cipm-alert cipm-alert-error">Não foi possível ler os lançamentos diários no banco: '+esc(loadErrors.daily)+'. Os indicadores desta página podem aparecer vazios. As outras páginas não foram alteradas.</div>':"";
    const weekly=(cache.weekly||[]).filter(x=>Number(x.year)===year&&Number(x.month)===monthNum);
    const periods=(cache.period||[]).filter(x=>Number(x.year)===year&&Number(x.month)===monthNum);
    const normalizeName=value=>String(value??"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").trim().toLocaleLowerCase("pt-BR");
    const catalog=(cache.dailyItems||[]).slice().sort((a,b)=>String(a.name).localeCompare(String(b.name),"pt-BR"));
    const productNames=[...new Map([...catalog.map(x=>x.name),...entries.map(x=>x.product_name)].filter(Boolean).map(name=>[normalizeName(name),String(name).trim()])).values()];
    const totals=productNames.map(name=>({name,total:entries.filter(x=>normalizeName(x.product_name)===normalizeName(name)).reduce((sum,x)=>sum+n(x.result_value),0)}));
    const byDate={};entries.forEach(x=>{const d=String(x.entry_date);byDate[d]??={};const key=productNames.find(name=>normalizeName(name)===normalizeName(x.product_name))||x.product_name;byDate[d][key]=(byDate[d][key]||0)+n(x.result_value)});
    const dates=Object.keys(byDate).sort();
    const dailySeries=productNames.map(name=>({label:name,data:dates.map(d=>byDate[d]?.[name]??0)}));
    const cumulativeSeries=productNames.map(name=>{let running=0;return {label:name,data:dates.map(d=>(running+=n(byDate[d]?.[name]??0)))}});
    const weeklySeries=dashboardIndicators.map(name=>({label:name,data:[1,2,3,4].map(week=>{const rows=weekly.filter(x=>Number(x.week)===week&&normalizeName(x.indicator)===normalizeName(name));return rows.length?rows.reduce((a,x)=>a+n(x.value),0)/rows.length:0})}));
    const cards='<div class="cipm-kpis">'+totals.map(x=>card(esc(x.name),fmt(x.total),"Acumulado do mês")).join("")+'</div>';
    const metricRows=dashboardMetrics.map(metric=>{
      const row=periods.find(x=>String(x.period_type).toUpperCase()==="QUINZENAL"&&Number(x.half||0)===1&&normalizeName(x.metric)===normalizeName(metric.name));
      const value=row?n(row.value):null;
      const gap=value===null?null:(metric.direction==="min"?value-metric.target:metric.target-value);
      return '<tr><td>'+esc(metric.name)+'</td><td>'+(metric.direction==="min"?"≥ ":"≤ ")+fmt(metric.target)+metric.unit+'</td><td>'+(value===null?"—":fmt(value)+metric.unit)+'</td><td class="'+(gap===null?"":gap>=0?"cipm-good":"cipm-bad")+'">'+(gap===null?"—":(gap>0?"+":"")+fmt(gap))+'</td></tr>';
    }).join("");
    const legend=items=>'<div class="cipm-chart-legend">'+items.map((x,i)=>'<span><i style="background:'+colorFor(x)+'"></i>'+esc(x)+'</span>').join("")+'</div>';
    const lastDates=dates.slice(-3);
    // O relatório de Rendimentos grava o sinal de ganho/perda em result_value.
    // loss_quantity é opcional e fica vazio nos registros importados; usá-lo zerava o gráfico.
    const lossesByDate={};
    entries.forEach(x=>{if(x.result_value===null||x.result_value===undefined||x.result_value==="")return;const d=String(x.entry_date),name=productNames.find(value=>normalizeName(value)===normalizeName(x.product_name))||x.product_name;lossesByDate[d]??={};lossesByDate[d][name]=(lossesByDate[d][name]||0)+n(x.result_value)});
    const lastThreeSeries=productNames.map(name=>({label:name,data:lastDates.map(d=>lossesByDate[d]?.[name]??0)}));
    const wasteRows=(cache.waste||[]).filter(x=>String(x.waste_date||"").slice(0,7)===monthKey&&String(x.unit||"").toUpperCase()===dashboardWasteUnit);
    const wasteNames=[...new Set([...(cache.wasteItems||[]).filter(x=>x.unit===dashboardWasteUnit).map(x=>x.name),...wasteRows.map(x=>x.item_name)].filter(Boolean))].sort((a,b)=>a.localeCompare(b,"pt-BR"));
    const wasteDates=[...new Set(wasteRows.map(x=>x.waste_date))].sort();
    if(!wasteNames.some(name=>normalizeName(name)===normalizeName(dashboardWasteItem)))dashboardWasteItem=wasteNames[0]||"";
    const wasteTypes=["COMPLETO","INCOMPLETO"];
    const wasteNamesByType=[...new Set([...(cache.wasteItems||[]).filter(x=>x.active&&String(x.unit||"").toUpperCase()===dashboardWasteUnit&&String(x.waste_type||"").toUpperCase()===dashboardWasteType).map(x=>String(x.name||"").trim()),...wasteRows.filter(x=>String(x.waste_type).toUpperCase()===dashboardWasteType).map(x=>String(x.item_name||"").trim())].filter(Boolean))].sort((a,b)=>a.localeCompare(b,"pt-BR"));
    const wasteSeries=wasteNamesByType.filter(name=>!dashboardWasteHidden.has(normalizeName(name))).map(name=>{let running=0;return {label:name,data:wasteDates.map(date=>{const value=wasteRows.filter(x=>x.waste_date===date&&String(x.waste_type).toUpperCase()===dashboardWasteType&&normalizeName(x.item_name)===normalizeName(name)).reduce((sum,x)=>sum+n(x.quantity),0);running+=value;return dashboardWasteMode==="ACCUMULATED"?running:value})}});
    const wasteTotal=wasteRows.filter(x=>String(x.waste_type).toUpperCase()===dashboardWasteType&&(!dashboardWasteHidden.size||!dashboardWasteHidden.has(normalizeName(x.item_name)))).reduce((sum,x)=>sum+n(x.quantity),0);
    const wasteLegend=wasteNamesByType.map(name=>'<button type="button" class="cipm-waste-legend-item '+(dashboardWasteHidden.has(normalizeName(name))?"is-muted":"")+'" data-cipm="dashboard-waste-item-toggle" data-item="'+esc(name)+'" aria-pressed="'+(!dashboardWasteHidden.has(normalizeName(name)))+'"><i style="background:'+colorFor(name)+'"></i>'+esc(name)+'</button>').join("");
    const wasteTypeTabs='<div class="cipm-waste-type-tabs"><button type="button" data-cipm="dashboard-waste-type" data-type="COMPLETO" class="'+(dashboardWasteType==="COMPLETO"?"active":"")+'">Itens completos</button><button type="button" data-cipm="dashboard-waste-type" data-type="INCOMPLETO" class="'+(dashboardWasteType==="INCOMPLETO"?"active":"")+'">Itens incompletos</button></div>';
    const toggle=(id,value,a,b)=>'<div class="cipm-chart-toggle"><button type="button" data-cipm="'+id+'" data-mode="'+a+'" class="'+(value===a?"active":"")+'">'+(a==="DAILY"?"Diário":"Diário")+'</button><button type="button" data-cipm="'+id+'" data-mode="'+b+'" class="'+(value===b?"active":"")+'">'+(b==="ACCUMULATED"?"Acumulado":"Acumulado")+'</button></div>';
    return dailyReadError+
      '<section class="card cipm-panel cipm-month-panel"><div><span class="cipm-kicker">PERÍODO DE ANÁLISE</span><h3>Mês de referência</h3><p>Selecione o mês para atualizar os indicadores e gráficos do painel.</p></div><label class="cipm-field">Consultar mês<input class="input" id="cipm-dashboard-month" type="month" value="'+esc(dashboardMonth)+'"></label></section>'+
      cards+
      '<section class="card cipm-panel">'+section("Evolução das perdas — últimos 3 dias","Período: "+(lastDates.length?lastDates.map(dateBR).join(" · "):"Sem lançamentos no mês"))+'<div class="cipm-chart">'+(lastDates.length?lineChart(lastDates.map(d=>d.slice(8,10)),lastThreeSeries):'<div class="cipm-empty">Não há lançamentos nos últimos dias deste mês.</div>')+'</div>'+legend(productNames)+'</section>'+
      '<section class="card cipm-panel">'+section("Resultado acumulado por produto","Resultado total de cada produto no mês")+'<div class="cipm-chart">'+(totals.length?barChart(totals.map(x=>x.name),[{label:"Resultado acumulado",data:totals.map(x=>x.total)}]):'<div class="cipm-empty">Nenhum lançamento neste mês.</div>')+'</div>'+legend(["Resultado acumulado"])+'</section>'+
      '<section class="card cipm-panel">'+section("Evolução dos produtos","Acompanhe o resultado diário ou o acumulado de cada produto",toggle("dashboard-product-mode",dashboardProductMode,"DAILY","ACCUMULATED"))+'<div class="cipm-chart">'+(dates.length?lineChart(dates.map(d=>d.slice(8,10)),dashboardProductMode==="DAILY"?dailySeries:cumulativeSeries):'<div class="cipm-empty">Nenhum lançamento neste mês.</div>')+'</div>'+legend(productNames)+'</section>'+
      '<section class="card cipm-panel">'+section("Média dos controláveis por semana","Média dos sete indicadores nas quatro semanas do mês")+'<div class="cipm-chart">'+(weekly.length?barChart(["Semana 1","Semana 2","Semana 3","Semana 4"],weeklySeries):'<div class="cipm-empty">Nenhum controlável lançado neste mês.</div>')+'</div>'+legend(dashboardIndicators)+'</section>'+
      '<section class="card cipm-panel">'+section("Fechamentos e metas","Resultado da primeira quinzena comparado à meta")+'<div class="cipm-table"><table><thead><tr><th>Indicador</th><th>Meta</th><th>1ª quinzena</th><th>Gap 1ª</th></tr></thead><tbody>'+metricRows+'</tbody></table></div></section>'+
      '<section class="card cipm-panel">'+section("Desperdício do Quiosque · todos os itens","Compare todos os produtos por quiosque, categoria e período",toggle("dashboard-waste-mode",dashboardWasteMode,"DAILY","ACCUMULATED"))+'<div class="cipm-form-grid"><label class="cipm-field">Quiosque'+select("cipm-dashboard-waste-unit",[["CENTRO","Centro"],["PATIO MIX","Pátio Mix"]],dashboardWasteUnit)+'</label></div>'+wasteTypeTabs+'<div class="cipm-waste-legend" aria-label="Filtrar itens no gráfico">'+wasteLegend+'</div><div class="cipm-chart">'+(wasteDates.length&&wasteSeries.length?lineChart(wasteDates.map(d=>d.slice(8,10)),wasteSeries):'<div class="cipm-empty">'+(!wasteDates.length?"Nenhum desperdício registrado nesta categoria para o mês selecionado.":"Todos os itens estão ocultos. Clique nos nomes para exibi-los.")+'</div>')+'</div><p class="cipm-chart-note">'+(dashboardWasteType==="COMPLETO"?"Itens completos":"Itens incompletos")+' · Total visível: '+fmt(wasteTotal)+' · '+(dashboardWasteMode==="ACCUMULATED"?"Acumulado":"Diário")+'</p></section>';;
  }
  function dailyPage(){
    const items=(cache.dailyItems||[]).filter(x=>x.active);
    const rows=[...(cache.daily||[])].sort((a,b)=>b.entry_date.localeCompare(a.entry_date)).map(x=>'<tr data-daily-row data-date="'+x.entry_date+'" data-product="'+esc(x.product_name.toLowerCase())+'"><td>'+dateBR(x.entry_date)+'</td><td>'+esc(x.product_name)+'</td><td>'+fmt(x.result_value)+' '+esc(x.unit)+'</td><td>'+esc(x.manager_name)+'</td><td>'+esc(x.notes||"")+'</td><td>'+(isAdmin()?'<button class="btn secondary" data-cipm="edit-daily" data-id="'+x.id+'">Editar</button>':'—')+'</td></tr>');
    const names=[...new Set((cache.daily||[]).map(x=>x.product_name))].sort();
    return '<section class="card cipm-panel">'+section("Diário","Preencha a data, o produto, o resultado e, se necessário, uma observação.")+'<form id="cipm-daily-form" class="cipm-daily-quick-form">'+field("Data","cipm-daily-date",today(),"date",isManager()&&!isAdmin()?'max="'+today()+'"':'')+'<label class="cipm-field">Produto'+select("cipm-daily-item",items.map(x=>[x.id,x.name]),items[0]?.id)+'</label>'+field("Resultado","cipm-daily-value","0","number",'step="any" required')+'<label class="cipm-field cipm-daily-observation">Observação (opcional)<textarea class="input" id="cipm-daily-notes" rows="2" placeholder="Digite uma observação, se necessário"></textarea></label><div class="cipm-form-actions"><button class="btn primary" type="submit" '+(!canWrite()?"disabled":"")+'>Salvar lançamento</button></div></form></section>'+periodPage()+weeklyEntryPage();
  }
  function itemsPage(){
    const rows=(cache.dailyItems||[]).map(x=>'<tr><td>'+esc(x.name)+'</td><td><span class="pill '+(x.active?"green":"amber")+'">'+(x.active?"Ativo":"Inativo")+'</span></td><td>'+(isAdmin()?'<button class="btn secondary" data-cipm="edit-daily-item" data-id="'+x.id+'">Editar</button> <button class="btn secondary" data-cipm="toggle-daily-item" data-id="'+x.id+'" data-active="'+x.active+'">'+(x.active?"Desativar":"Ativar")+'</button>':'—')+'</td></tr>');
    return '<section class="card cipm-panel">'+section("Itens diários","Catálogo administrado exclusivamente pelo GUN")+(isAdmin()?'<form id="cipm-item-form" class="cipm-inline-form">'+field("Nome do item","cipm-item-name")+'<button class="btn primary" type="submit">Adicionar item</button></form>':"")+table(["Item","Status","Ação"],rows)+'</section>';
  }
  const indicators=["COMPLETO","INCOMPLETO","BREAK","CONDIMENTOS","STAT","INDIRETOS","LUCRO POTENCIAL"];
  const controlTargets=[["COMPLETO",0.15],["INCOMPLETO",0.11],["BREAK",0.65],["CONDIMENTOS",0.75],["STAT",0.2],["INDIRETOS",0.5],["LUCRO POTENCIAL",2.4]];
  function weeklyEntryPage(){
    const [y,m]=periodMonth.split("-").map(Number);
    const monthRows=(cache.weekly||[]).filter(x=>Number(x.year)===y&&Number(x.month)===m);
    const weekOptions=[[1,"Semana 1 · dias 1–7"],[2,"Semana 2 · dias 8–14"],[3,"Semana 3 · dias 15–21"],[4,"Semana 4 · dias 22 até o fim"]];
    const editRows=indicators.map(k=>{const v=monthRows.find(x=>Number(x.week)===Number($("#cipm-week")?.value||1)&&String(x.indicator).toUpperCase().replace(/^#/,"")===k);return '<label class="cipm-field">'+esc(k==="STAT"?"#STAT":k)+'<input class="input" type="number" step="0.01" data-week-indicator="'+k+'" value="'+esc(v?.value??"")+'" placeholder="Valor"></label>'});
    return '<section class="card cipm-panel cipm-board-editor">'+section("Inserir lucro potencial e controláveis","Selecione a semana e informe os sete indicadores.")+'<div class="cipm-form-grid"><label class="cipm-field">Mês<input class="input" id="cipm-week-month" type="month" value="'+esc(periodMonth)+'"></label><label class="cipm-field">Semana'+select("cipm-week",weekOptions,1)+'</label>'+editRows.join("")+'</div><div class="cipm-form-actions"><button class="btn primary" data-cipm="save-week" '+(!canWrite()?"disabled":"")+'>Salvar controláveis</button></div></section>';
  }
  function weeklyPage(){
    const [y,m]=periodMonth.split("-").map(Number);
    const monthRows=(cache.weekly||[]).filter(x=>Number(x.year)===y&&Number(x.month)===m);
    const products=[...(cache.dailyItems||[])].map(x=>x.name);
    const productNames=[...new Map([...products,...(cache.daily||[]).filter(x=>String(x.entry_date||"").slice(0,7)===periodMonth).map(x=>x.product_name)].filter(Boolean).map(x=>[String(x).normalize("NFD").replace(/[\\u0300-\\u036f]/g,"").toLowerCase(),String(x)])).values()];
    const monthEntries=(cache.daily||[]).filter(x=>String(x.entry_date||"").slice(0,7)===periodMonth);
    const weekOf=date=>{const day=Number(String(date).slice(8,10));return day<=7?1:day<=14?2:day<=21?3:4};
    const productRows=productNames.map(name=>{
      const cells=[1,2,3,4].map(w=>{const found=monthEntries.filter(x=>weekOf(x.entry_date)===w&&String(x.product_name).normalize("NFD").replace(/[\\u0300-\\u036f]/g,"").toLowerCase()===name.normalize("NFD").replace(/[\\u0300-\\u036f]/g,"").toLowerCase());return found.length?fmt(found.reduce((sum,x)=>sum+n(x.result_value),0)):"—"});
      const total=monthEntries.filter(x=>String(x.product_name).normalize("NFD").replace(/[\\u0300-\\u036f]/g,"").toLowerCase()===name.normalize("NFD").replace(/[\\u0300-\\u036f]/g,"").toLowerCase()).reduce((sum,x)=>sum+n(x.result_value),0);
      return '<tr><th>'+esc(name)+'</th>'+cells.map(v=>'<td>'+v+'</td>').join("")+'<td class="cipm-highlight-cell"><b>'+fmt(total)+'</b></td></tr>';
    });
    const weeklyRows=indicators.map(k=>{
      const target=-Math.abs(controlTargets.find(x=>x[0]===k)?.[1]??0);
      const values=[1,2,3,4].map(w=>{const row=monthRows.find(x=>Number(x.week)===w&&normalizeControlName(x.indicator)===normalizeControlName(k));if(!row)return '<span class="cipm-muted">—</span>';const bad=n(row.value)<target;return '<span class="cipm-status-value '+(bad?"bad":"good")+'"><i></i>'+fmt(row.value)+'</span>'});
      return '<tr><th>'+esc(k==="STAT"?"#STAT":k)+'</th><td class="cipm-target-cell">'+fmt(target)+'</td>'+values.map(v=>'<td>'+v+'</td>').join("")+'</tr>';
    });
    const monthKeys=[-2,-1,0].map(offset=>{const d=new Date(y,m-1+offset,1);return d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0")});
    const monthTitle=key=>{const [yy,mm]=key.split("-").map(Number);return new Date(yy,mm-1,1).toLocaleDateString("pt-BR",{month:"short",year:"2-digit"}).replace(".","").toUpperCase()};
    const metricRows=dashboardMetrics.map(metric=>{
      const cells=monthKeys.map(key=>{const [yy,mm]=key.split("-").map(Number);const row=(cache.period||[]).find(x=>Number(x.year)===yy&&Number(x.month)===mm&&String(x.period_type).toUpperCase()==="MENSAL"&&normalizeControlName(x.metric)===normalizeControlName(metric.name))||(cache.period||[]).find(x=>Number(x.year)===yy&&Number(x.month)===mm&&String(x.period_type).toUpperCase()==="QUINZENAL"&&Number(x.half)===1&&normalizeControlName(x.metric)===normalizeControlName(metric.name));if(!row)return '<td>—</td>';const ok=metric.direction==="min"?n(row.value)>=metric.target:n(row.value)<=metric.target;return '<td><span class="cipm-month-status '+(ok?"good":"bad")+'"><i></i>'+fmt(row.value)+'</span></td>'});
      return '<tr><th>'+esc(metric.name==="MB%"?"MB (%)":metric.name+" (%)")+'</th><td class="cipm-target-cell">'+fmt(metric.target)+'</td>'+cells.join("")+'</tr>';
    });
    const monthlyControlRows=indicators.map(k=>{
      const target=-Math.abs((controlTargets.find(x=>x[0]===k)||[])[1]||0);
      const vals=monthKeys.map(key=>{const [yy,mm]=key.split("-").map(Number);const rows=(cache.weekly||[]).filter(x=>Number(x.year)===yy&&Number(x.month)===mm&&normalizeControlName(x.indicator)===normalizeControlName(k));if(!rows.length)return null;return rows.reduce((sum,x)=>sum+n(x.value),0)/rows.length});
      return '<tr><th>'+esc(k==="STAT"?"#STAT":k)+'</th><td class="cipm-target-cell">'+fmt(target)+'</td>'+vals.map(v=>v===null?'<td>—</td>':'<td><span class="cipm-month-status '+(v<target?"bad":"good")+'"><i></i>'+fmt(v)+'</span></td>').join("")+'</tr>';
    });
    return '<div class="cipm-control-board"><section class="card cipm-panel cipm-board-header"><div><span class="cipm-kicker">EVOLUÇÃO QUINZENAL E MENSAL</span><h3>Comparativo dos últimos 3 meses</h3><p>Na 1ª quinzena mostra o fechamento parcial; após o fechamento mensal, apresenta o total do mês.</p></div><label class="cipm-field">Mês mais recente<input class="input" id="cipm-week-month" type="month" value="'+esc(periodMonth)+'"></label></section>'+
      '<section class="card cipm-panel">'+section("Análise semanal · Produtos críticos","Comparação dos resultados semana a semana, com acumulado do mês.")+'<div class="cipm-table cipm-board-table"><table><thead><tr><th>Produto</th><th>1ª <small>01 a 07</small></th><th>2ª <small>08 a 14</small></th><th>3ª <small>15 a 21</small></th><th>4ª <small>22 ao fim</small></th><th>Acumulado</th></tr></thead><tbody>'+(productRows.length?productRows.join(""):'<tr><td colspan="6">Nenhum lançamento no mês.</td></tr>')+'</tbody></table></div></section>'+
      '<section class="card cipm-panel">'+section("Análise semanal · Lucro potencial e controláveis","Valores registrados por semana comparados às metas.")+'<div class="cipm-table cipm-board-table"><table><thead><tr><th>Indicador</th><th>Meta</th><th>1ª <small>01 a 07</small></th><th>2ª <small>08 a 14</small></th><th>3ª <small>15 a 21</small></th><th>4ª <small>22 ao fim</small></th></tr></thead><tbody>'+weeklyRows.join("")+'</tbody></table></div></section>'+
      '<section class="card cipm-panel">'+section("Indicadores operacionais · Evolução mensal","Comparação dos três meses, respeitando os fechamentos quinzenais e mensais.")+'<div class="cipm-table cipm-board-table"><table><thead><tr><th>Indicador</th><th>Meta</th>'+monthKeys.map(k=>'<th>'+monthTitle(k)+'</th>').join("")+'</tr></thead><tbody>'+metricRows.join("")+'</tbody></table></div></section>'+
      '<section class="card cipm-panel">'+section("Controláveis · Evolução mensal","Comparação dos três meses: média dos registros semanais disponíveis.")+'<div class="cipm-table cipm-board-table"><table><thead><tr><th>Indicador</th><th>Meta</th>'+monthKeys.map(k=>'<th>'+monthTitle(k)+'</th>').join("")+'</tr></thead><tbody>'+monthlyControlRows.join("")+'</tbody></table></div><div class="cipm-board-legend"><span><i class="good"></i>Dentro da meta</span><span><i class="bad"></i>Fora da meta</span><span>— Sem fechamento</span></div></section>'+
      '</div>';
  }
  const normalizeControlName=value=>String(value??"").normalize("NFD").replace(/[\\u0300-\\u036f]/g,"").trim().toUpperCase().replace(/^#/,"");
  const metrics=["MB%","PERDA ALIMENTO","PERDA PÃES","PERDA CARNES","RENDIMENTO DO ÓLEO","GIRO DE ESTOQUE"];
  function periodPage(){
    const [y,m]=periodMonth.split("-").map(Number);
    const half=Number($("#cipm-half")?.value||1),type=$("#cipm-period-type")?.value||"QUINZENAL";
    const rows=metrics.map(k=>{const v=(cache.period||[]).find(x=>x.year===y&&x.month===m&&x.period_type===type&&x.half===(type==="MENSAL"?0:half)&&x.metric===k);return '<label class="cipm-field">'+k+'<input class="input" type="number" step="0.01" data-period-metric="'+esc(k)+'" value="'+esc(v?.value??0)+'"></label>'});
    const targetRows=[["MB%","Meta mínima: 70%"],["PERDA ALIMENTO","Meta máxima: 0,6%"],["PERDA PÃES","Meta máxima: 3%"],["PERDA CARNES","Meta máxima: 3%"],["RENDIMENTO DO ÓLEO","Meta mínima: 10,5"],["GIRO DE ESTOQUE","Meta mínima: 12"]].map(x=>'<tr><td>'+x[0]+'</td><td>'+x[1]+'</td></tr>');
    const history=(cache.period||[]).filter(x=>x.year===y&&x.month===m).map(x=>'<tr><td>'+x.period_type+'</td><td>'+(x.half?x.half+"ª quinzena":"Mês")+'</td><td>'+esc(x.metric)+'</td><td>'+fmt(x.value)+'</td></tr>');
    return '<section class="card cipm-panel">'+section("Fechamentos quinzenais e mensais","Registre as metas e resultados do período")+'<div class="cipm-form-grid">'+field("Mês","cipm-period-month",periodMonth,"month")+'<label class="cipm-field">Tipo'+select("cipm-period-type",[["QUINZENAL","Quinzenal"],["MENSAL","Mensal"]],type)+'</label><label class="cipm-field" id="cipm-half-wrap" style="'+(type==="MENSAL"?"display:none":"")+'">Quinzena'+select("cipm-half",[[1,"1ª quinzena · dias 1–15"],[2,"2ª quinzena · dia 16 até o fim"]],half)+'</label>'+rows.join("")+'</div><div class="cipm-form-actions"><button class="btn primary" data-cipm="save-period" '+(!canWrite()?"disabled":"")+'>Salvar fechamento</button></div></section><section class="card cipm-panel">'+section("Histórico de fechamentos","Registros do mês selecionado")+table(["Tipo","Período","Indicador","Valor"],history)+section("Metas de referência","Indicadores e limites operacionais")+table(["Indicador","Meta"],targetRows)+'</section>';
  }
  function kioskPage(){
    const items=(cache.kioskItems||[]).filter(x=>x.unit===unit&&x.active).sort((a,b)=>a.position-b.position);
    const inv=(cache.inventory||[]).filter(x=>x.unit===unit&&x.count_date===inventoryDate);
    const allKioskItems=(cache.kioskItems||[]).filter(x=>x.unit===unit).sort((a,b)=>a.position-b.position);
    const kioskItemRows=allKioskItems.map((x,i)=>'<tr><td>'+esc(x.position)+'</td><td>'+esc(x.code)+'</td><td>'+esc(x.name)+'</td><td>'+(x.active?"Ativo":"Inativo")+'</td><td>'+(isAdmin()?'<button class="btn secondary" data-cipm="move-item" data-id="'+x.id+'" data-dir="-1" '+(i===0?"disabled":"")+' aria-label="Mover '+esc(x.name)+' para cima">↑</button> <button class="btn secondary" data-cipm="move-item" data-id="'+x.id+'" data-dir="1" '+(i===allKioskItems.length-1?"disabled":"")+' aria-label="Mover '+esc(x.name)+' para baixo">↓</button> <button class="btn secondary" data-cipm="edit-kiosk-item" data-id="'+x.id+'">Editar</button> <button class="btn secondary" data-cipm="toggle-kiosk-item" data-id="'+x.id+'" data-active="'+x.active+'">'+(x.active?"Desativar":"Ativar")+'</button>':"—")+'</td></tr>');
    const invRows=items.map(x=>{const v=inv.find(z=>z.item_id===x.id)||{};return '<tr><td data-label="Ingrediente"><div class="cipm-kiosk-product"><b>'+esc(x.code)+'</b><span>'+esc(x.name)+'</span></div></td><td data-label="Caixa ou bandeja"><input class="number-input" type="number" min="0" step="0.01" inputmode="decimal" data-inv="'+x.id+'" data-field="caixa" aria-label="Caixa ou bandeja de '+esc(x.name)+'" value="'+esc(v.caixa??0)+'"></td><td data-label="Tubo ou pacote"><input class="number-input" type="number" min="0" step="0.01" inputmode="decimal" data-inv="'+x.id+'" data-field="tubo" aria-label="Tubo ou pacote de '+esc(x.name)+'" value="'+esc(v.tubo??0)+'"></td><td data-label="Quantidade unitária"><input class="number-input" type="number" min="0" step="0.01" inputmode="decimal" data-inv="'+x.id+'" data-field="qtd_unit" aria-label="Quantidade unitária de '+esc(x.name)+'" value="'+esc(v.qtd_unit??0)+'"></td></tr>'});
    const allWasteItems=(cache.wasteItems||[]).filter(x=>x.unit===unit).sort((a,b)=>a.waste_type.localeCompare(b.waste_type)||a.name.localeCompare(b.name,"pt-BR"));
    const wasteItems=allWasteItems.filter(x=>x.active&&x.waste_type==="COMPLETO");
    const wasteItemRows=allWasteItems.map(x=>'<tr><td>'+esc(x.waste_type)+'</td><td>'+esc(x.name)+'</td><td>'+(x.active?"Ativo":"Inativo")+'</td><td>'+(isAdmin()?'<button class="btn secondary" data-cipm="edit-waste-item" data-id="'+x.id+'">Editar</button> <button class="btn secondary" data-cipm="toggle-waste-item" data-id="'+x.id+'" data-active="'+x.active+'">'+(x.active?"Desativar":"Ativar")+'</button>':"—")+'</td></tr>');
    const history=(cache.inventory||[]).filter(x=>x.unit===unit).sort((a,b)=>b.count_date.localeCompare(a.count_date)).slice(0,100);
    const invHistory=history.map(x=>'<tr><td>'+dateBR(x.count_date)+'</td><td>'+esc(x.item_name)+'</td><td>'+fmt(x.caixa)+'</td><td>'+fmt(x.tubo)+'</td><td>'+fmt(x.qtd_unit)+'</td><td>'+esc(x.user_name)+'</td></tr>');
    const wasteRows=(cache.waste||[]).filter(x=>x.unit===unit).sort((a,b)=>b.waste_date.localeCompare(a.waste_date)).slice(0,30).map(x=>'<tr><td>'+dateBR(x.waste_date)+'</td><td>'+esc(x.waste_type)+'</td><td>'+esc(x.item_name)+'</td><td>'+fmt(x.quantity)+'</td><td>'+esc(x.user_name)+'</td></tr>');
    const previousDates=[...new Set(history.map(x=>x.count_date).filter(d=>d<inventoryDate))].sort((a,b)=>b.localeCompare(a));
    const previousDate=previousDates[0]||"";
    const previous=history.filter(x=>x.count_date===previousDate);
    const currentMap=new Map(inv.map(x=>[x.item_id,x]));
    const prevMap=new Map(previous.map(x=>[x.item_id,x]));
    const days=previousDate?Math.max(1,Math.round((new Date(inventoryDate+"T12:00:00")-new Date(previousDate+"T12:00:00"))/86400000)):0;
    const analysisRows=items.map(item=>{
      const cur=currentMap.get(item.id),old=prevMap.get(item.id);
      if(!old||!cur)return '<tr><td>'+esc(item.name)+'</td><td colspan="9" class="cipm-muted">Necessário salvar duas contagens para calcular a variação.</td></tr>';
      const diffs=["caixa","tubo","qtd_unit"].map(key=>{const delta=Math.max(0,n(old[key])-n(cur[key]));return '<td>'+fmt(delta)+'</td><td>'+(days?fmt(delta/days):"—")+'</td><td>'+(days?fmt(delta/days*7):"—")+'</td>'});
      return '<tr><td>'+esc(item.name)+'</td>'+diffs.join("")+'</tr>';
    });
    const [overviewYear,overviewMonthNumber]=overviewMonth.split("-").map(Number);
    const overviewMonthKey=overviewMonth;
    const overviewMonthLabel=new Date(overviewYear,overviewMonthNumber-1,1).toLocaleDateString("pt-BR",{month:"long",year:"numeric"});
    const overviewRows=(cache.waste||[]).filter(x=>String(x.unit||"").toUpperCase()===unit&&String(x.waste_date||"").slice(0,7)===overviewMonthKey);
    const overviewDays=Array.from({length:new Date(overviewYear,overviewMonthNumber,0).getDate()},(_,i)=>overviewMonthKey+"-"+String(i+1).padStart(2,"0"));
    const overviewTypes=["COMPLETO","INCOMPLETO"];
    const overviewTypeRows=overviewRows.filter(x=>String(x.waste_type||"").toUpperCase()===overviewWasteType);
    const overviewProductNames=[...new Set([
      ...(cache.wasteItems||[]).filter(x=>x.active&&String(x.unit||"").toUpperCase()===unit&&String(x.waste_type||"").toUpperCase()===overviewWasteType).map(x=>String(x.name||"").trim()),
      ...overviewTypeRows.map(x=>String(x.item_name||"").trim())
    ].filter(Boolean))].sort((a,b)=>a.localeCompare(b,"pt-BR"));
    const overviewProductDaily=overviewProductNames.map(name=>({label:name,data:overviewDays.map(date=>overviewTypeRows.filter(x=>x.waste_date===date&&String(x.item_name||"").trim()===name).reduce((sum,x)=>sum+n(x.quantity),0))}));
    const overviewDaily=overviewDays.map(date=>overviewTypeRows.filter(x=>x.waste_date===date).reduce((sum,x)=>sum+n(x.quantity),0));
    const overviewTotal=overviewDaily.reduce((sum,x)=>sum+x,0);
    const overviewPeak=Math.max(0,...overviewDaily),overviewPeakIndex=overviewDaily.indexOf(overviewPeak);
    const overviewPeakDate=overviewPeak>0?dateBR(overviewDays[overviewPeakIndex]):"—";
    const overviewCumulativeByProduct=overviewProductDaily.map(s=>({...s,data:s.data.map((v,i)=>s.data.slice(0,i+1).reduce((sum,x)=>sum+x,0))}));
    const overviewSeries=overviewMode==="ACCUMULATED"?overviewCumulativeByProduct:overviewProductDaily;
    const overviewMaxDay=overviewDaily.filter(x=>x>0).length;
    const wasteType=unit==="CENTRO"?"COMPLETO":"COMPLETO";
    const wasteFormItems=allWasteItems.filter(x=>x.active);
    const isInventory=unit==="CENTRO"&&kioskTab==="inventory";
    const overviewTab='<button data-cipm="kiosk-tab" data-tab="overview" class="'+(kioskTab==="overview"?"active":"")+'">Visão geral</button>';
    const tabs='<div class="cipm-kiosk-tabs">'+(unit==="CENTRO"?'<button data-cipm="kiosk-tab" data-tab="inventory" class="'+(kioskTab==="inventory"?"active":"")+'">Contagem</button>':"")+'<button data-cipm="kiosk-tab" data-tab="waste" class="'+(kioskTab==="waste"?"active":"")+'">Desperdício</button>'+(unit==="CENTRO"?'<button data-cipm="kiosk-tab" data-tab="analysis" class="'+(kioskTab==="analysis"?"active":"")+'">Análises</button>':"")+overviewTab+(isAdmin()?'<button data-cipm="kiosk-tab" data-tab="items" class="'+(kioskTab==="items"?"active":"")+'">Itens</button>':"")+'</div>';
    let body="";
    if(isInventory){
      body='<section class="cipm-kiosk-sheet">'+section("Contagem diária","Informe as quantidades de cada ingrediente e salve para registrar no histórico.")+'<div class="cipm-kiosk-table-wrap"><table class="cipm-kiosk-count-table"><thead><tr><th>Código</th><th>Ingrediente</th><th>Caixa ou bandeja</th><th>Tubo ou pacote</th><th>Qtd. unit.</th></tr></thead><tbody>'+invRows.join("")+'</tbody></table></div><div class="cipm-form-actions cipm-kiosk-save-actions"><button class="btn primary" data-cipm="save-inventory" '+(!canWrite()?"disabled":"")+'>Salvar contagem</button><button class="btn secondary" data-cipm="print-inventory">Imprimir</button><button class="btn secondary" data-cipm="print-inventory">Salvar em PDF</button><button class="btn secondary" data-cipm="share-inventory">Compartilhar</button></div></section>';
    }else if(kioskTab==="waste"){
      body='<section class="cipm-kiosk-sheet">'+section("Registrar desperdício","Registre itens completos e incompletos do quiosque.")+'<form id="cipm-waste-form" class="cipm-form-grid">'+field("Data","cipm-waste-date",wasteDate,"date")+'<label class="cipm-field">Tipo'+select("cipm-waste-type",[[ "COMPLETO","Completo"],["INCOMPLETO","Incompleto"]],"COMPLETO")+'</label><label class="cipm-field">Item'+select("cipm-waste-item",wasteFormItems.map(x=>[x.id,x.name]),wasteFormItems[0]?.id)+'</label>'+field("Quantidade","cipm-waste-qty","1","number",'min="0.01" step="0.01"')+field("Responsável","cipm-waste-user",roleName(),"text","readonly")+field("Observação","cipm-waste-note")+'<div class="cipm-form-actions"><button class="btn primary" type="submit" '+(!canWrite()?"disabled":"")+'>Registrar desperdício</button></div></form></section>';
      if(isAdmin())body+='<section class="cipm-admin-waste">'+section("Administrar itens de desperdício","Cadastro dos itens disponíveis")+'<form id="cipm-waste-item-form" class="cipm-inline-form"><label class="cipm-field">Tipo'+select("cipm-waste-admin-type",[["COMPLETO","Completo"],["INCOMPLETO","Incompleto"]],"COMPLETO")+'</label>'+field("Novo item","cipm-waste-admin-name")+'<button class="btn primary" type="submit">Adicionar item</button></form>'+table(["Tipo","Item","Status","Ação"],wasteItemRows)+'</section>';
    }else if(kioskTab==="overview"){
      const typeTabs='<div class="cipm-overview-type-tabs"><button data-cipm="kiosk-overview-type" data-type="COMPLETO" class="'+(overviewWasteType==="COMPLETO"?"active":"")+'"><span class="cipm-overview-type-dot complete"></span>Itens completos</button><button data-cipm="kiosk-overview-type" data-type="INCOMPLETO" class="'+(overviewWasteType==="INCOMPLETO"?"active":"")+'"><span class="cipm-overview-type-dot incomplete"></span>Itens incompletos</button></div>';
      const mode='<div class="cipm-overview-mode"><button data-cipm="kiosk-overview-mode" data-mode="DAILY" class="'+(overviewMode==="DAILY"?"active":"")+'">Diário</button><button data-cipm="kiosk-overview-mode" data-mode="ACCUMULATED" class="'+(overviewMode==="ACCUMULATED"?"active":"")+'">Acumulado</button></div>';
      const legend=overviewSeries.map(s=>'<span><i style="background:'+colorFor(s.label)+'"></i>'+esc(s.label)+'</span>').join("");
      body='<section class="cipm-kiosk-sheet cipm-kiosk-overview">'+section("Visão geral do desperdício","Acompanhe cada produto separadamente e identifique os dias com maior desperdício.")+'<div class="cipm-overview-month-select">'+field("Mês de referência","cipm-kiosk-overview-month",overviewMonth,"month")+'</div>'+typeTabs+'<div class="cipm-overview-summary"><article><small>Total de '+(overviewWasteType==="COMPLETO"?"itens completos":"itens incompletos")+'</small><strong>'+fmt(overviewTotal)+'</strong><span>Quantidade no mês selecionado</span></article><article><small>Maior desperdício em um dia</small><strong>'+fmt(overviewPeak)+'</strong><span>'+overviewPeakDate+'</span></article><article><small>Dias com registros</small><strong>'+overviewMaxDay+'</strong><span>Dias com '+(overviewWasteType==="COMPLETO"?"itens completos":"itens incompletos")+'</span></article></div><div class="cipm-overview-chart-head"><div><b>Evolução por produto</b><small>'+esc(unit==="CENTRO"?"Quiosque Centro":"Quiosque Pátio Mix")+' · '+esc(overviewMonthLabel)+'</small></div>'+mode+'</div><div class="cipm-overview-legend">'+legend+'</div><div class="cipm-chart cipm-overview-chart">'+(overviewTypeRows.length?lineChart(overviewDays.map(d=>d.slice(8,10)),overviewSeries):'<div class="cipm-empty">Não há lançamentos de '+(overviewWasteType==="COMPLETO"?"itens completos":"itens incompletos")+' neste mês.</div>')+'</div><p class="cipm-muted">Cada linha representa um produto. No modo diário, veja a quantidade descartada por dia. No acumulado, acompanhe a soma progressiva de cada produto no mês.</p></section>';
    }else if(kioskTab==="analysis"){
      body='<section class="cipm-kiosk-sheet">'+section("Análise de consumo","Estimativa pela diferença entre a última contagem salva e a contagem de referência.")+'<p class="cipm-analysis-period">'+(previousDate?"Comparação: "+dateBR(previousDate)+" até "+dateBR(inventoryDate)+" · "+days+" dia(s)":"Ainda não há uma contagem anterior para comparação.")+'</p><div class="cipm-kiosk-table-wrap"><table class="cipm-kiosk-count-table"><thead><tr><th rowspan="2">Ingrediente</th><th colspan="3">Caixa / bandeja</th><th colspan="3">Tubo / pacote</th><th colspan="3">Unidade</th></tr><tr><th>Consumo</th><th>Diário médio</th><th>Semanal</th><th>Consumo</th><th>Diário médio</th><th>Semanal</th><th>Consumo</th><th>Diário médio</th><th>Semanal</th></tr></thead><tbody>'+analysisRows.join("")+'</tbody></table></div><p class="cipm-muted">A estimativa considera apenas reduções entre contagens. Reposição de estoque entre as datas pode alterar o consumo real; para maior precisão, registre as reposições.</p></section>';
    }else if(kioskTab==="items"&&isAdmin()){
      body='<section class="cipm-kiosk-sheet">'+section("Itens da contagem","Gerencie códigos, nomes e disponibilidade dos ingredientes.")+'<form id="cipm-kiosk-item-form" class="cipm-inline-form">'+field("Código","cipm-kiosk-code")+field("Nome do ingrediente","cipm-kiosk-name")+'<button class="btn primary" type="submit">Adicionar item</button></form>'+table(["Ordem","Código","Ingrediente","Status","Ação"],kioskItemRows)+'</section><section class="cipm-kiosk-sheet">'+section("Itens de desperdício","Gerencie itens completos e incompletos.")+'<form id="cipm-waste-item-form" class="cipm-inline-form"><label class="cipm-field">Tipo'+select("cipm-waste-admin-type",[["COMPLETO","Completo"],["INCOMPLETO","Incompleto"]],"COMPLETO")+'</label>'+field("Novo item","cipm-waste-admin-name")+'<button class="btn primary" type="submit">Adicionar item</button></form>'+table(["Tipo","Item","Status","Ação"],wasteItemRows)+'</section>';
    }
    return '<section class="card cipm-panel cipm-kiosk-page">'+section("Controle do Quiosque","Contagem, desperdício e acompanhamento de consumo")+'<div class="cipm-form-grid cipm-kiosk-filters"><label class="cipm-field">Unidade'+select("cipm-unit",[["CENTRO","Kiosk Centro"],["PATIO MIX","Kiosk Pátio Mix"]],unit)+'</label>'+field("Data de referência","cipm-inv-date",inventoryDate,"date")+'</div>'+tabs+body+'</section>';
  }
  function reportsPage(){
    const [y,m]=reportMonth.split("-").map(Number),lastDay=new Date(y,m,0).getDate();
    const iso=(day)=>reportMonth+"-"+String(day).padStart(2,"0");
    let from=reportDate,to=reportDate,periodError="";
    if(reportType==="WEEKLY"){
      const selected=reportStart||reportDate,day=Number(selected.slice(8,10)),start=day<=7?1:day<=14?8:day<=21?15:22,end=start===22?lastDay:Math.min(start+6,lastDay);
      from=iso(start);to=iso(end);
      if(reportStart&&reportEnd&&(reportStart!==from||reportEnd!==to))periodError="Para relatório semanal, selecione o período completo da semana: "+dateBR(from)+" a "+dateBR(to)+".";
    }else if(reportType==="BIWEEKLY"){
      const start=reportHalf===1?1:15,end=reportHalf===1?14:lastDay;from=iso(start);to=iso(end);
      if(reportStart&&reportEnd&&(reportStart!==from||reportEnd!==to))periodError="A quinzena deve respeitar o período de "+dateBR(from)+" a "+dateBR(to)+".";
    }else if(reportType==="MONTHLY"){from=iso(1);to=iso(lastDay)}
    const valid=!periodError;
    const entries=(cache.daily||[]).filter(x=>valid&&x.entry_date>=from&&x.entry_date<=to).sort((a,b)=>b.entry_date.localeCompare(a.entry_date));
    const selectedWeeks=reportType==="WEEKLY"?[Math.floor((Number(from.slice(8,10))-1)/7)+1]:reportType==="BIWEEKLY"?(reportHalf===1?[1,2]:[3,4]):reportType==="MONTHLY"?[1,2,3,4]:[];
    const weekly=(cache.weekly||[]).filter(x=>Number(x.year)===y&&Number(x.month)===m&&selectedWeeks.includes(Number(x.week))).sort((a,b)=>a.week-b.week);
    const periods=(cache.period||[]).filter(x=>Number(x.year)===y&&Number(x.month)===m&&(reportType==="BIWEEKLY"?x.period_type==="QUINZENAL"&&Number(x.half)===reportHalf:reportType==="MONTHLY"?x.period_type==="MENSAL":false));
    const waste=(cache.waste||[]).filter(x=>valid&&x.waste_date>=from&&x.waste_date<=to).sort((a,b)=>b.waste_date.localeCompare(a.waste_date));
    const totalWaste=waste.reduce((sum,x)=>sum+n(x.quantity),0);
    const rows=entries.map(x=>'<tr><td>'+dateBR(x.entry_date)+'</td><td>'+esc(x.manager_name)+'</td><td>'+esc(x.shift||"—")+'</td><td>'+esc(x.product_name)+'</td><td>'+fmt(x.result_value)+'</td><td>'+esc(x.unit||"—")+'</td><td>'+(x.expected_value==null?"—":fmt(x.expected_value))+'</td><td>'+(x.measured_quantity==null?"—":fmt(x.measured_quantity))+'</td><td>'+(x.loss_quantity==null?"—":fmt(x.loss_quantity))+'</td><td>'+(x.loss_percent==null?"—":fmt(x.loss_percent)+"%")+'</td><td>'+esc(x.notes||"—")+'</td><td>'+esc(x.status||"—")+'</td></tr>');
    const wrows=waste.map(x=>'<tr><td>'+dateBR(x.waste_date)+'</td><td>'+esc(x.unit)+'</td><td>'+esc(x.waste_type)+'</td><td>'+esc(x.item_name)+'</td><td>'+fmt(x.quantity)+'</td><td>'+esc(x.user_name)+'</td></tr>');
    const crows=weekly.map(x=>'<tr><td>'+x.week+'</td><td>'+esc(x.indicator)+'</td><td>'+fmt(x.value)+'</td></tr>');
    const prows=periods.map(x=>'<tr><td>'+x.period_type+'</td><td>'+(x.half?x.half+"ª quinzena":"Mensal")+'</td><td>'+esc(x.metric)+'</td><td>'+fmt(x.value)+'</td></tr>');
    let periodControls="";
    if(reportType==="DAILY")periodControls=field("Data do relatório","cipm-report-date",reportDate,"date");
    if(reportType==="WEEKLY")periodControls='<label class="cipm-field">Data de início<input class="input" id="cipm-report-start" type="date" value="'+esc(reportStart||from)+'"></label><label class="cipm-field">Data de final<input class="input" id="cipm-report-end" type="date" value="'+esc(reportEnd||to)+'"></label>';
    if(reportType==="BIWEEKLY")periodControls='<label class="cipm-field">Quinzena'+select("cipm-report-half",[[1,"1ª quinzena · dia 1 ao 14"],[2,"2ª quinzena · dia 15 ao último dia"]],reportHalf)+'</label><label class="cipm-field">Data de início<input class="input" id="cipm-report-start" type="date" value="'+esc(reportStart||from)+'"></label><label class="cipm-field">Data de final<input class="input" id="cipm-report-end" type="date" value="'+esc(reportEnd||to)+'"></label>';
    if(reportType==="MONTHLY")periodControls=field("Mês do relatório","cipm-report-month",reportMonth,"month");
    return '<section class="card cipm-panel">'+section("Relatórios","Relatórios dos lançamentos diários por período",btn("Imprimir / salvar PDF","print-report","secondary"))+'<div class="cipm-form-grid"><label class="cipm-field">Tipo de relatório'+select("cipm-report-type",[["DAILY","Diário"],["WEEKLY","Semanal"],["BIWEEKLY","Quinzenal"],["MONTHLY","Mensal"]],reportType)+'</label>'+periodControls+'</div>'+(periodError?'<div class="cipm-alert cipm-alert-error">'+esc(periodError)+'</div>':"")+'<div class="cipm-kpis">'+card("Lançamentos no período",valid?entries.length:0,"De "+dateBR(from)+" a "+dateBR(to))+card("Desperdício no período",valid?fmt(totalWaste):"—","Centro e Pátio Mix")+'</div>'+section("Relatório de rendimentos — Ganho/Perda","Detalhamento completo conforme o relatório enviado, preservando os valores positivos e negativos.")+table(["Data","Gerente responsável","Turno","Produto","Resultado / rendimento apurado","Unidade","Meta / esperado","Quantidade apurada","Perda informada","Perda % informada","Observações","Status do registro"],rows)+section("Quadro de controláveis","Registros dos controláveis no período de referência")+table(["Semana","Indicador","Valor"],crows)+section("Fechamentos","Fechamentos do período selecionado")+table(["Tipo","Período","Indicador","Valor"],prows)+'</section><section class="card cipm-panel">'+section("Desperdício dos quiosques","Registros do mesmo período")+table(["Data","Unidade","Tipo","Item","Quantidade","Responsável"],wrows)+'</section>';
  }
  function auditPage(){const rows=[...(cache.audit||[])].sort((a,b)=>b.created_at.localeCompare(a.created_at)).slice(0,300).map(x=>'<tr><td>'+new Date(x.created_at).toLocaleString("pt-BR") +'</td><td>'+esc(x.actor_name)+'</td><td>'+esc(x.actor_role)+'</td><td>'+esc(x.event_type)+'</td><td>'+esc(x.detail)+'</td></tr>');return '<section class="card cipm-panel">'+section("Auditoria do Controle IPM","Últimas 300 alterações e lançamentos")+table(["Data e hora","Usuário","Perfil","Evento","Detalhe"],rows)+'</section>'}
  function moduleHero(){return '<div class="cipm-hero"><div><span class="cipm-kicker">RESTAURANTE IPM · CONTROLE OPERACIONAL</span><h2>Controle IPM</h2><p>Lançamentos, controláveis, fechamentos e gestão dos quiosques em um só lugar.</p></div><span class="cipm-live">● CONECTADO AO SUPABASE</span></div>'}
  function tabs(){
    const items=[["dashboard","Visão geral"],["daily","Lançamentos"],...(isAdmin()?[["items","Itens diários"]]:[]),["weekly","Quadro de controláveis"],["kiosk","Quiosques"],["reports","Relatórios"]];if(isAdmin())items.push(["audit","Auditoria"]);
    return '<div class="cipm-module-tabs">'+items.map(x=>'<button class="'+(tab===x[0]?"active":"")+'" data-cipm="tab" data-tab="'+x[0]+'">'+x[1]+'</button>').join("")+'</div>';
  }
  function render(){
    const content=$("#content");if(!content)return;
    const views={dashboard,daily:dailyPage,items:itemsPage,weekly:weeklyPage,kiosk:kioskPage,reports:reportsPage,audit:auditPage};
    content.innerHTML='<div class="cipm-module">'+moduleHero()+'<div class="cipm-module-body">'+(busy?'<div class="cipm-loading">Atualizando dados do Controle IPM…</div>':(views[tab]||dashboard)())+'</div></div>';
    if(!isAdmin()&&tab==="items")content.querySelectorAll("#cipm-item-form").forEach(x=>x.remove());wire();
  }
  async function run(fn){
    try{await fn()}catch(e){console.error("Controle IPM:",e);notify("Não foi possível concluir: "+e.message)}
  }
  async function saveDaily(form){
    const date=$("#cipm-daily-date").value,itemId=$("#cipm-daily-item").value,item=(cache.dailyItems||[]).find(x=>x.id===itemId);
    if(!item)throw new Error("Selecione um produto válido.");
    if(isManager()&&!isAdmin()&&date!==today())throw new Error("O GP pode lançar somente na data atual.");
    const existing=(cache.daily||[]).find(x=>x.entry_date===date&&x.product_name.toLowerCase()===item.name.toLowerCase());
    const payload={entry_date:date,manager_name:roleName(),shift:"",daily_item_id:item.id,product_name:item.name,result_value:n($("#cipm-daily-value").value),unit:item.unit||"",notes:$("#cipm-daily-notes").value.trim(),expected_value:null,measured_quantity:null,loss_quantity:null,loss_percent:null,updated_by:userId(),updated_at:new Date().toISOString()};
    if(existing){
      const previous="Produto: "+existing.product_name+"\\nData: "+dateBR(existing.entry_date)+"\\nResultado atual: "+fmt(existing.result_value)+(existing.unit?" "+existing.unit:"")+(existing.notes?"\\nObservação: "+existing.notes:"");
      const confirmed=window.confirm("Este produto já possui um lançamento nesta data.\\n\\n"+previous+"\\n\\nDeseja realmente alterar esse registro?");
      if(!confirmed)return;
      if(!isAdmin()&&date!==today())throw new Error("Somente o GUN pode alterar lançamentos de datas anteriores.");
      await api(tables.daily,"PATCH","id=eq."+existing.id,payload,"return=minimal");
      await audit("ALTERACAO","Lançamento diário alterado após confirmação: "+item.name+" · "+date+" · resultado "+payload.result_value);
      notify("Lançamento atualizado na nuvem.");
    }else{
      await api(tables.daily,"POST","",payload,"return=minimal");
      await audit("CRIACAO","Lançamento diário: "+item.name+" · "+date+" · resultado "+payload.result_value);
      notify("Lançamento salvo na nuvem.");
    }
    await refreshAll();render();
  }
  async function saveWeekly(){
    const [year,month]=periodMonth.split("-").map(Number),week=Number($("#cipm-week").value);
    if(isManager()&&!isAdmin()&&(year!==Number(today().slice(0,4))||month!==Number(today().slice(5,7))))throw new Error("O GP pode lançar controláveis somente no mês atual.");
    const records=indicators.map(indicator=>({year,month,week,indicator,value:n($('[data-week-indicator="'+indicator+'"]').value),updated_by:userId(),updated_at:new Date().toISOString()}));
    if(!isAdmin()&&records.some(row=>(cache.weekly||[]).some(x=>x.year===year&&x.month===month&&x.week===week&&x.indicator===row.indicator)))throw new Error("Um ou mais indicadores desta semana já foram lançados. Apenas o GUN pode alterar registros existentes.");
    for(const row of records){const old=(cache.weekly||[]).find(x=>x.year===year&&x.month===month&&x.week===week&&x.indicator===row.indicator);if(old){if(!isAdmin())throw new Error("Somente o GUN pode corrigir um registro já salvo.");await api(tables.weekly,"PATCH","id=eq."+old.id,row,"return=minimal")}else await api(tables.weekly,"POST","",row,"return=minimal")}
    await audit("CONTROLAVEIS","Controláveis da semana "+week+" · "+month+"/"+year);notify("Controláveis salvos.");await refreshAll();render();
  }
  async function savePeriod(){
    const [year,month]=periodMonth.split("-").map(Number),type=$("#cipm-period-type").value,half=type==="MENSAL"?0:Number($("#cipm-half").value);
    if(isManager()&&!isAdmin()&&(year!==Number(today().slice(0,4))||month!==Number(today().slice(5,7))))throw new Error("O GP pode lançar fechamentos somente no mês atual.");
    if(!isAdmin()&&metrics.some(metric=>(cache.period||[]).some(x=>x.year===year&&x.month===month&&x.period_type===type&&x.half===half&&x.metric===metric)))throw new Error("Este fechamento já possui indicadores lançados. Apenas o GUN pode alterar registros existentes.");
    for(const metric of metrics){const old=(cache.period||[]).find(x=>x.year===year&&x.month===month&&x.period_type===type&&x.half===half&&x.metric===metric);const payload={period_type:type,year,month,half,metric,value:n($('[data-period-metric="'+metric+'"]').value),updated_by:profile().user_id||null};if(old){if(!isAdmin())throw new Error("Somente o GUN pode corrigir um fechamento já salvo.");await api(tables.period,"PATCH","id=eq."+old.id,payload,"return=minimal")}else await api(tables.period,"POST","",payload,"return=minimal")}
    await audit("FECHAMENTO","Fechamento "+type+" · "+month+"/"+year+" · período "+half);notify("Fechamento salvo.");await refreshAll();render();
  }
  async function saveInventory(){
    if(unit!=="CENTRO")throw new Error("O Pátio Mix não possui inventário cadastrado.");
    if(!/^\\d{4}-\\d{2}-\\d{2}$/.test(inventoryDate)||Number.isNaN(new Date(inventoryDate+"T12:00:00").getTime()))throw new Error("Selecione uma data válida para a contagem.");
    if(isManager()&&!isAdmin()){const diff=(new Date(today()+"T12:00:00")-new Date(inventoryDate+"T12:00:00"))/86400000;if(diff<0||diff>2)throw new Error("O GP pode lançar inventário de hoje e dos dois dias anteriores.")}
    const rows=[...document.querySelectorAll("[data-inv]")],groups=new Map();
    rows.forEach(el=>{const id=el.dataset.inv,field=el.dataset.field,value=Number(String(el.value??"").replace(",", "."));if(!id||!["caixa","tubo","qtd_unit"].includes(field))throw new Error("A lista de contagem contém um campo inválido.");if(!Number.isFinite(value)||value<0)throw new Error("Confira as quantidades: não são permitidos valores negativos ou inválidos.");groups.set(id,{...(groups.get(id)||{}),[field]:value})});
    if(!groups.size)throw new Error("Não há itens ativos para registrar nesta contagem.");
    const payload=[...groups].map(([id,vals])=>{const item=(cache.kioskItems||[]).find(x=>x.id===id&&x.unit===unit&&x.active);if(!item)throw new Error("Um ingrediente não está mais ativo no catálogo. Atualize a tela e tente novamente.");return {count_date:inventoryDate,unit,item_id:id,code:item.code||"",item_name:item.name||"",caixa:vals.caixa??0,tubo:vals.tubo??0,qtd_unit:vals.qtd_unit??0,user_name:roleName(),updated_by:userId(),updated_at:new Date().toISOString()}});
    await api(tables.inventory,"POST","on_conflict=count_date,unit,item_id",payload,"resolution=merge-duplicates,return=minimal");
    await audit("INVENTARIO","Inventário "+unit+" · "+inventoryDate+" · "+groups.size+" itens");
    notify("Contagem salva na nuvem.");
    await refreshAll();render();
  }
  async function saveWaste(form){
    const type=$("#cipm-waste-type").value,id=$("#cipm-waste-item").value,item=(cache.wasteItems||[]).find(x=>x.id===id);
    if(!item)throw new Error("Selecione um item de desperdício.");
    const payload={waste_date:$("#cipm-waste-date").value,unit,waste_type:type,quantity:n($("#cipm-waste-qty").value),note:$("#cipm-waste-note").value,user_name:$("#cipm-waste-user").value,item_id:id,item_name:item.name};
    await api(tables.waste,"POST","",payload,"return=minimal");await audit("DESPERDICIO","Desperdício "+unit+" · "+type+" · "+item.name+" · "+payload.quantity);notify("Desperdício registrado.");await refreshAll();render();
  }
  async function action(name,el){
    if(name==="dashboard-product-mode"){dashboardProductMode=el.dataset.mode==="ACCUMULATED"?"ACCUMULATED":"DAILY";render();return}
    if(name==="dashboard-waste-mode"){dashboardWasteMode=el.dataset.mode==="ACCUMULATED"?"ACCUMULATED":"DAILY";render();return}
    if(name==="dashboard-waste-type"){dashboardWasteType=el.dataset.type==="INCOMPLETO"?"INCOMPLETO":"COMPLETO";dashboardWasteHidden.clear();render();return}
    if(name==="dashboard-waste-item-toggle"){const key=String(el.dataset.item||"");const normalized=key.normalize("NFD").replace(/[\\u0300-\\u036f]/g,"").trim().toLocaleLowerCase("pt-BR");if(dashboardWasteHidden.has(normalized))dashboardWasteHidden.delete(normalized);else dashboardWasteHidden.add(normalized);render();return}
    if(name==="tab"){tab=el.dataset.tab;await refreshAll();render();return}
    if(name==="tab-daily"){tab="daily";render();return}
    if(name==="kiosk-tab"){if(unit!=="CENTRO"&&el.dataset.tab==="inventory")return;kioskTab=el.dataset.tab;render();return}
    if(name==="kiosk-overview-mode"){overviewMode=el.dataset.mode==="ACCUMULATED"?"ACCUMULATED":"DAILY";render();return}
    if(name==="kiosk-overview-type"){overviewWasteType=el.dataset.type==="INCOMPLETO"?"INCOMPLETO":"COMPLETO";render();return}
    if(name==="save-week")return saveWeekly();
    if(name==="save-period")return savePeriod();
    if(name==="save-inventory")return saveInventory();
    if(name==="print-inventory"){printInventory();return}
    if(name==="share-inventory"){shareInventory();return}
    if(name==="print-report"){window.print();return}
    if(name==="edit-daily-item"){if(!isAdmin())throw new Error("Somente o GUN pode gerenciar os itens.");const item=(cache.dailyItems||[]).find(x=>x.id===el.dataset.id);if(!item)return;const next=prompt("Nome do item:",item.name);if(next===null)return;if(!next.trim())throw new Error("Informe o nome do item.");await api(tables.dailyItems,"PATCH","id=eq."+item.id,{name:next.trim(),updated_by:userId(),updated_at:new Date().toISOString()},"return=minimal");await refreshAll();await audit("ITEM_DIARIO","Nome do item alterado: "+item.name+" → "+next.trim());render();notify("Item atualizado.");return}
    if(name==="toggle-daily-item"){if(!isAdmin())throw new Error("Somente o GUN pode gerenciar os itens.");await api(tables.dailyItems,"PATCH","id=eq."+el.dataset.id,{active:el.dataset.active!=="true"},"return=minimal");await refreshAll();await audit("ITEM_DIARIO","Status do item diário alterado: "+el.dataset.id);render();notify("Item atualizado.");return}
    if(name==="edit-kiosk-item"){if(!isAdmin())throw new Error("Somente o GUN pode gerenciar o catálogo.");const item=(cache.kioskItems||[]).find(x=>x.id===el.dataset.id);if(!item)return;const code=prompt("Código do produto:",item.code);if(code===null)return;const name=prompt("Nome do produto:",item.name);if(name===null)return;if(!name.trim())throw new Error("Informe o nome.");await api(tables.kioskItems,"PATCH","id=eq."+item.id,{code:code.trim(),name:name.trim(),updated_by:userId(),updated_at:new Date().toISOString()},"return=minimal");await refreshAll();await audit("ITEM_QUIOSQUE","Item editado: "+name.trim());render();return}
    if(name==="toggle-kiosk-item"){if(!isAdmin())throw new Error("Somente o GUN pode gerenciar o catálogo.");const item=(cache.kioskItems||[]).find(x=>x.id===el.dataset.id);if(!item)return;await api(tables.kioskItems,"PATCH","id=eq."+item.id,{active:el.dataset.active!=="true",updated_by:userId(),updated_at:new Date().toISOString()},"return=minimal");await refreshAll();await audit("ITEM_QUIOSQUE","Status alterado: "+item.name);render();return}
    if(name==="edit-waste-item"){if(!isAdmin())throw new Error("Somente o GUN pode gerenciar os itens.");const item=(cache.wasteItems||[]).find(x=>x.id===el.dataset.id);if(!item)return;const next=prompt("Nome do item de desperdício:",item.name);if(next===null)return;if(!next.trim())throw new Error("Informe o nome.");await api(tables.wasteItems,"PATCH","id=eq."+item.id,{name:next.trim(),updated_by:userId(),updated_at:new Date().toISOString()},"return=minimal");await refreshAll();await audit("ITEM_DESPERDICIO","Item alterado: "+item.name+" → "+next.trim());render();return}
    if(name==="toggle-waste-item"){if(!isAdmin())throw new Error("Somente o GUN pode gerenciar os itens.");const item=(cache.wasteItems||[]).find(x=>x.id===el.dataset.id);if(!item)return;await api(tables.wasteItems,"PATCH","id=eq."+item.id,{active:el.dataset.active!=="true",updated_by:userId(),updated_at:new Date().toISOString()},"return=minimal");await refreshAll();await audit("ITEM_DESPERDICIO","Status do item alterado: "+item.name);render();return}
    if(name==="move-item"){if(!isAdmin())return;const items=(cache.kioskItems||[]).filter(x=>x.unit===unit).sort((a,b)=>a.position-b.position),idx=items.findIndex(x=>x.id===el.dataset.id),next=items[idx+Number(el.dataset.dir)];if(!next)return;await api(tables.kioskItems,"PATCH","id=eq."+items[idx].id,{position:next.position},"return=minimal");await api(tables.kioskItems,"PATCH","id=eq."+next.id,{position:items[idx].position},"return=minimal");await refreshAll();await audit("ORDEM_QUIOSQUE","Ordem do inventário alterada.");render();return}
    if(name==="edit-daily"){if(!isAdmin())return;const row=(cache.daily||[]).find(x=>x.id===el.dataset.id);if(!row)return;const value=prompt("Novo resultado para "+row.product_name+":",row.result_value);if(value===null)return;await api(tables.daily,"PATCH","id=eq."+row.id,{result_value:n(value),updated_by:profile().user_id||null},"return=minimal");await refreshAll();await audit("EDICAO_HISTORICO","Lançamento histórico corrigido: "+row.product_name+" · "+row.entry_date);render();notify("Histórico corrigido pelo GUN.");}
  }
  function inventorySnapshot(){
    const values=new Map();document.querySelectorAll("[data-inv]").forEach(el=>{const id=el.dataset.inv;values.set(id,{...(values.get(id)||{}),[el.dataset.field]:n(el.value)})});
    const items=(cache.kioskItems||[]).filter(x=>x.unit===unit&&x.active).sort((a,b)=>a.position-b.position);
    return items.map(x=>({name:x.name,code:x.code,...(values.get(x.id)||{caixa:0,tubo:0,qtd_unit:0})}));
  }
  function printInventory(){
    const rows=inventorySnapshot().map(x=>"<tr><td>"+esc(x.code)+"</td><td>"+esc(x.name)+"</td><td>"+fmt(x.caixa)+"</td><td>"+fmt(x.tubo)+"</td><td>"+fmt(x.qtd_unit)+"</td></tr>").join("");
    const html='<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Inventário IPM</title><style>@page{size:A4 portrait;margin:9mm}*{box-sizing:border-box}body{font:10px Arial,sans-serif;color:#111;margin:0}.head{border-bottom:2px solid #111;padding-bottom:8px;margin-bottom:10px}.head h1{font-size:18px;margin:0 0 4px}.meta{display:flex;justify-content:space-between;gap:10px;font-size:10px}.meta b{font-size:11px}table{width:100%;border-collapse:collapse}th,td{border:1px solid #777;padding:4px 5px;text-align:left;font-size:9px}th{background:#eee!important;-webkit-print-color-adjust:exact;print-color-adjust:exact}.sign{display:flex;justify-content:space-between;gap:25px;margin-top:18px}.sign div{width:48%;border-top:1px solid #111;padding-top:5px;text-align:center;font-size:9px}@media print{body{print-color-adjust:exact}}</style></head><body><header class="head"><h1>RESTAURANTE IPM · INVENTÁRIO QUIOSQUE CENTRO</h1><div class="meta"><span>Data da contagem: <b>'+dateBR(inventoryDate)+'</b></span><span>Responsável: <b>'+esc(roleName())+'</b></span></div></header><table><thead><tr><th>Código</th><th>Produto</th><th>Caixas</th><th>Tubos</th><th>Qtd. unidade</th></tr></thead><tbody>'+rows+'</tbody></table><div class="sign"><div>Assinatura do responsável</div><div>Conferência / supervisão</div></div></body></html>';
    const win=window.open("","_blank");if(!win){notify("Permita pop-ups para imprimir o inventário.");return}win.document.open();win.document.write(html);win.document.close();win.onload=()=>{win.focus();win.print()};
  }
  async function shareInventory(){
    const rows=inventorySnapshot().map(x=>x.code+" · "+x.name+" | Caixa: "+fmt(x.caixa)+" | Tubo: "+fmt(x.tubo)+" | Unidade: "+fmt(x.qtd_unit));
    const message="Inventário Quiosque Centro · "+dateBR(inventoryDate)+"\nResponsável: "+roleName()+"\n\n"+rows.join("\n");
    if(navigator.share){try{await navigator.share({title:"Inventário IPM",text:message})}catch(e){if(e.name!=="AbortError")notify("Não foi possível compartilhar.")}}
    else if(navigator.clipboard?.writeText){await navigator.clipboard.writeText(message);notify("Inventário copiado para compartilhar.")}
    else notify("Compartilhamento não disponível neste aparelho.");
  }
  function wire(){
    const root=$("#content");if(!root)return;
    root.onclick=e=>{const el=e.target.closest("[data-cipm]");if(el)run(()=>action(el.dataset.cipm,el))};
    $("#cipm-dashboard-month")?.addEventListener("change",e=>{dashboardMonth=e.target.value||monthNow();render()});
    $("#cipm-dashboard-waste-unit")?.addEventListener("change",e=>{dashboardWasteUnit=e.target.value;render()});
    $("#cipm-dashboard-waste-item")?.addEventListener("change",e=>{dashboardWasteItem=e.target.value;render()});
    $("#cipm-daily-form")?.addEventListener("submit",e=>{e.preventDefault();run(()=>saveDaily(e.currentTarget))});
    $("#cipm-item-form")?.addEventListener("submit",e=>{e.preventDefault();run(async()=>{if(!isAdmin())throw new Error("Somente o GUN pode cadastrar itens.");const name=$("#cipm-item-name").value.trim();if(!name)throw new Error("Informe o nome do item.");await api(tables.dailyItems,"POST","",{name,active:true},"return=minimal");await refreshAll();await audit("ITEM_DIARIO","Item diário cadastrado: "+name);render();notify("Item cadastrado.")})});
    $("#cipm-waste-item-form")?.addEventListener("submit",e=>{e.preventDefault();run(async()=>{if(!isAdmin())throw new Error("Somente o GUN pode cadastrar itens.");const type=$("#cipm-waste-admin-type").value,name=$("#cipm-waste-admin-name").value.trim();if(!name)throw new Error("Informe o nome do item.");await api(tables.wasteItems,"POST","",{unit,waste_type:type,name,active:true},"return=minimal");await refreshAll();await audit("ITEM_DESPERDICIO","Item cadastrado: "+unit+" · "+type+" · "+name);render();notify("Item de desperdício cadastrado.")})});
    $("#cipm-kiosk-item-form")?.addEventListener("submit",e=>{e.preventDefault();run(async()=>{if(!isAdmin())throw new Error("Somente o GUN pode cadastrar itens.");const code=$("#cipm-kiosk-code").value.trim(),name=$("#cipm-kiosk-name").value.trim();if(!name)throw new Error("Informe o nome do produto.");if(!code)throw new Error("Informe o código do produto.");const position=Math.max(0,...(cache.kioskItems||[]).filter(x=>x.unit===unit).map(x=>x.position))+1;await api(tables.kioskItems,"POST","",{unit,code,name,active:true,position},"return=minimal");await refreshAll();await audit("ITEM_QUIOSQUE","Item cadastrado: "+unit+" · "+code+" · "+name);render();notify("Item do inventário cadastrado.")})});
    $("#cipm-waste-form")?.addEventListener("submit",e=>{e.preventDefault();run(()=>saveWaste(e.currentTarget))});
    $("#cipm-unit")?.addEventListener("change",e=>{unit=e.target.value;if(unit==="PATIO MIX")kioskTab="waste";else if(kioskTab==="waste")kioskTab="inventory";render()});
    $("#cipm-inv-date")?.addEventListener("change",e=>{inventoryDate=e.target.value;render()});
    $("#cipm-kiosk-overview-month")?.addEventListener("change",e=>{overviewMonth=e.target.value||monthNow();render()});
    $("#cipm-waste-date")?.addEventListener("change",e=>{wasteDate=e.target.value});
    $("#cipm-daily-item")?.addEventListener("change",()=>{});
    $("#cipm-period-type")?.addEventListener("change",()=>render());
    $("#cipm-half")?.addEventListener("change",()=>{});
    $("#cipm-week-month")?.addEventListener("change",e=>{periodMonth=e.target.value;render()});
    $("#cipm-report-type")?.addEventListener("change",e=>{reportType=e.target.value;reportStart="";reportEnd="";render()});
    $("#cipm-report-date")?.addEventListener("change",e=>{reportDate=e.target.value;render()});
    $("#cipm-report-start")?.addEventListener("change",e=>{reportStart=e.target.value;reportMonth=reportStart.slice(0,7);render()});
    $("#cipm-report-end")?.addEventListener("change",e=>{reportEnd=e.target.value;render()});
    $("#cipm-report-month")?.addEventListener("change",e=>{reportMonth=e.target.value;render()});
    $("#cipm-report-half")?.addEventListener("change",e=>{reportHalf=Number(e.target.value);reportStart="";reportEnd="";render()});
    $("#cipm-waste-report-item")?.addEventListener("change",e=>{wasteTrendItem=e.target.value;render()});
    $("#cipm-zero-line")?.addEventListener("change",e=>{showZeroLine=e.target.checked;render()});
    const filterDaily=()=>{const from=$("#cipm-filter-from")?.value||"",to=$("#cipm-filter-to")?.value||"",product=$("#cipm-filter-product")?.value||"";document.querySelectorAll("[data-daily-row]").forEach(row=>{const d=row.dataset.date;row.hidden=!!((from&&d<from)||(to&&d>to)||(product&&row.dataset.product!==product.toLowerCase()))})};
    ["cipm-filter-from","cipm-filter-to","cipm-filter-product"].forEach(id=>$("#"+id)?.addEventListener("change",filterDaily));
    $("#cipm-period-month")?.addEventListener("change",e=>{periodMonth=e.target.value;render()});
    $("#cipm-week")?.addEventListener("change",()=>render());
    $("#cipm-waste-type")?.addEventListener("change",e=>{const opts=(cache.wasteItems||[]).filter(x=>x.unit===unit&&x.active&&x.waste_type===e.target.value);$("#cipm-waste-item").innerHTML=opts.map(x=>'<option value="'+x.id+'">'+esc(x.name)+'</option>').join("")});
  }
  async function init(){
    // Mantém a escala fixa nos dispositivos móveis, sem gesto de pinça para ampliar/reduzir.
    if(!window.__ipmNoZoomBound){window.__ipmNoZoomBound=true;document.addEventListener("gesturestart",e=>e.preventDefault(),{passive:false});document.addEventListener("gesturechange",e=>e.preventDefault(),{passive:false});document.addEventListener("gestureend",e=>e.preventDefault(),{passive:false});document.addEventListener("wheel",e=>{if(e.ctrlKey)e.preventDefault()},{passive:false});document.addEventListener("keydown",e=>{if(e.ctrlKey&&["+","+","=","-","_","0"].includes(e.key))e.preventDefault()});}
    busy=true;render();try{await refreshAll();const availableMonths=(cache.daily||[]).map(x=>String(x.entry_date||"").slice(0,7)).filter(x=>/^\\d{4}-\\d{2}$/.test(x)).sort();if(availableMonths.length)dashboardMonth=availableMonths[availableMonths.length-1]}finally{busy=false;render()}}
  window.ControleIPM={render,wire,init,getTab:()=>tab,setTab:(next)=>{const allowed=["dashboard","daily",...(isAdmin()?["items"]:[]),"weekly","kiosk","reports",...(isAdmin()?["audit"]:[])];if(allowed.includes(next)){tab=next;render()}},refresh:()=>run(async()=>{busy=true;render();await refreshAll();busy=false;render()})};
})();