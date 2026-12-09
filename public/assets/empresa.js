/* ============ helpers ============ */
const A = window.__APP__;
const IND = A.data.ind, YEARS = A.data.years;
const yLast = YEARS[YEARS.length-1], yPrev = YEARS[YEARS.length-2];
const nf = (n,d=1)=> (n==null||isNaN(n))?'—':n.toLocaleString('pt-BR',{minimumFractionDigits:d,maximumFractionDigits:d});
function fmt(kind,v){
 if(v==null||isNaN(v)) return '—';
 if(kind==='pct') return nf(v*100,1)+'%';
 if(kind==='x') return nf(v,2)+'×';
 if(kind==='days') return nf(v,0)+' d';
 if(kind==='num') return nf(v,(Math.abs(v)>=1000?0:2));
 if(kind==='money'){ const a=Math.abs(v);
   if(a>=1000) return 'R$ '+nf(v/1000,1)+' bi';
   return 'R$ '+nf(v,0)+' mi'; }
 return nf(v,1);
}
function fmtDelta(kind,cur,prev){
 if(cur==null||prev==null||isNaN(cur)||isNaN(prev)) return null;
 const d=cur-prev;
 let txt;
 if(kind==='pct') txt=(d>=0?'+':'')+nf(d*100,1)+' p.p.';
 else if(kind==='money'){const ad=Math.abs(d); txt=(d>=0?'+':'−')+(ad>=1000?nf(ad/1000,1)+' bi':nf(ad,0)+' mi');}
 else if(kind==='x') txt=(d>=0?'+':'')+nf(d,2)+'×';
 else if(kind==='days') txt=(d>=0?'+':'')+nf(d,0)+' d';
 else txt=(d>=0?'+':'')+nf(d,2);
 return {txt, dir:d>0?'up':(d<0?'down':'')};
}
const sv=(code)=>IND[code]?IND[code].v:{};
const availYears=(code)=>{const v=sv(code); return YEARS.filter(y=>(y in v)&&v[y]!=null);};
const last=(code)=>{const a=availYears(code); return a.length?sv(code)[a[a.length-1]]:undefined};
const prev=(code)=>{const a=availYears(code); return a.length>1?sv(code)[a[a.length-2]]:undefined};
const lastYear=(code)=>{const a=availYears(code); return a.length?a[a.length-1]:yLast};
function seriesArr(code){const v=sv(code); return YEARS.map(y=>({y, v:(y in v)?v[y]:null}));}

/* ============ tiny SVG charts ============ */
function sparkline(code){
 const a=seriesArr(code).filter(p=>p.v!=null); if(a.length<2) return '';
 const vs=a.map(p=>p.v),mn=Math.min(...vs),mx=Math.max(...vs),rng=(mx-mn)||1;
 const W=66,H=24,pad=2;
 const pts=a.map((p,i)=>{const x=pad+i*(W-2*pad)/(a.length-1);const yy=H-pad-((p.v-mn)/rng)*(H-2*pad);return [x,yy]});
 const d=pts.map((p,i)=>(i?'L':'M')+p[0].toFixed(1)+' '+p[1].toFixed(1)).join(' ');
 const up=vs[vs.length-1]>=vs[0];
 return `<svg class="spark" viewBox="0 0 ${W} ${H}"><path d="${d}" fill="none" stroke="${up?'var(--teal)':'var(--neg)'}" stroke-width="1.6"/><circle cx="${pts[pts.length-1][0].toFixed(1)}" cy="${pts[pts.length-1][1].toFixed(1)}" r="2" fill="${up?'var(--teal)':'var(--neg)'}"/></svg>`;
}
function chartFrame(w,h,inner){return `<svg viewBox="0 0 ${w} ${h}" width="100%" preserveAspectRatio="xMidYMid meet" style="max-height:${h}px">${inner}</svg>`}
function niceMax(m){const p=Math.pow(10,Math.floor(Math.log10(Math.abs(m)||1)));const n=m/p;let f;if(n<=1)f=1;else if(n<=2)f=2;else if(n<=5)f=5;else f=10;return f*p}

// combo: revenue bars (R$ bi) + margin lines (%)
function chartRevMargin(){
 const yr=YEARS;
 const rv=yr.map(y=>IND.receita.v[y]/1000); // R$ bi
 const mb=yr.map(y=>IND.mg_bruta.v[y]), me=yr.map(y=>IND.mg_ebitda.v[y]), ml=yr.map(y=>IND.mg_liq.v[y]);
 const W=680,H=260,L=44,Rr=40,T=16,B=30, pw=(W-L-Rr)/yr.length;
 const rmax=niceMax(Math.max(...rv)); const mmax=niceMax(Math.max(...mb,...me,...ml));
 const xY=y=> H-B-(y/rmax)*(H-T-B);
 const xM=v=> H-B-(v/mmax)*(H-T-B);
 let g='';
 for(let i=0;i<=4;i++){const gy=T+i*(H-T-B)/4;g+=`<line class="grid" x1="${L}" x2="${W-Rr}" y1="${gy}" y2="${gy}"/>`;
   g+=`<text class="axis" x="${L-6}" y="${gy+3}" text-anchor="end">${nf(rmax*(1-i/4),0)}</text>`;
   g+=`<text class="axis" x="${W-Rr+6}" y="${gy+3}" text-anchor="start">${nf(mmax*(1-i/4)*100,0)}%</text>`;}
 let bars='';
 yr.forEach((y,i)=>{const x=L+i*pw+pw*0.2,bw=pw*0.6,by=xY(rv[i]);
   bars+=`<rect x="${x.toFixed(1)}" y="${by.toFixed(1)}" width="${bw.toFixed(1)}" height="${(H-B-by).toFixed(1)}" fill="#cfe0dc" rx="1.5"/>`;
   bars+=`<text class="axis" x="${(L+i*pw+pw/2).toFixed(1)}" y="${H-B+15}" text-anchor="middle">${(''+y).slice(2)}</text>`;});
 function line(arr,color,dash){let d=arr.map((v,i)=>{const x=L+i*pw+pw/2;return (i?'L':'M')+x.toFixed(1)+' '+xM(v).toFixed(1)}).join(' ');
   let dots=arr.map((v,i)=>{const x=L+i*pw+pw/2;return `<circle cx="${x.toFixed(1)}" cy="${xM(v).toFixed(1)}" r="2.4" fill="${color}"/>`}).join('');
   return `<path d="${d}" fill="none" stroke="${color}" stroke-width="2" ${dash?'stroke-dasharray="4 3"':''}/>${dots}`;}
 return chartFrame(W,H,g+bars+line(mb,'var(--gold)',1)+line(me,'var(--teal)',0)+line(ml,'var(--ink)',0));
}
// grouped bars for arbitrary codes (R$ mi -> bi)
function chartBarsCodes(codes,colors,toBi){
 const W=680,H=250,L=48,Rr=14,T=16,B=30, n=YEARS.length, gw=(W-L-Rr)/n;
 let allv=[]; codes.forEach(c=>YEARS.forEach(y=>{let v=IND[c].v[y]; if(v!=null){allv.push(toBi?v/1000:v)}}));
 const mx=niceMax(Math.max(...allv,0)), mn=Math.min(...allv,0), mnN=mn<0?niceMax(-mn)*-1:0;
 const span=mx-mnN; const yb=v=> H-B-((v-mnN)/span)*(H-T-B);
 let g=''; for(let i=0;i<=4;i++){const val=mnN+span*(1-i/4);const gy=T+i*(H-T-B)/4;
   g+=`<line class="grid" x1="${L}" x2="${W-Rr}" y1="${gy}" y2="${gy}"/><text class="axis" x="${L-6}" y="${gy+3}" text-anchor="end">${nf(val,val>100?0:1)}</text>`;}
 const zero=yb(0);
 let bars=''; const bw=gw*0.7/codes.length;
 YEARS.forEach((y,i)=>{codes.forEach((c,j)=>{let v=IND[c].v[y]; if(v==null)return; if(toBi)v=v/1000;
    const x=L+i*gw+gw*0.15+j*bw; const yy=v>=0?yb(v):zero; const hh=Math.abs(yb(v)-zero);
    bars+=`<rect x="${x.toFixed(1)}" y="${yy.toFixed(1)}" width="${(bw*0.9).toFixed(1)}" height="${hh.toFixed(1)}" fill="${colors[j]}" rx="1.5"/>`;});
   bars+=`<text class="axis" x="${(L+i*gw+gw/2).toFixed(1)}" y="${H-B+15}" text-anchor="middle">${(''+y).slice(2)}</text>`;});
 bars+=`<line x1="${L}" x2="${W-Rr}" y1="${zero}" y2="${zero}" stroke="var(--ink3)" stroke-width="1"/>`;
 return chartFrame(W,H,g+bars);
}
// stacked 100% capital structure
function chartCapStruct(){
 const W=680,H=250,L=40,Rr=14,T=16,B=30,n=YEARS.length,gw=(W-L-Rr)/n;
 let g='';for(let i=0;i<=4;i++){const gy=T+i*(H-T-B)/4;g+=`<line class="grid" x1="${L}" x2="${W-Rr}" y1="${gy}" y2="${gy}"/><text class="axis" x="${L-6}" y="${gy+3}" text-anchor="end">${nf(100*(1-i/4),0)}%</text>`;}
 let bars='';const bw=gw*0.6;
 YEARS.forEach((y,i)=>{const t=IND.part_terc.v[y],p=IND.part_prop.v[y]; if(t==null||p==null)return;
   const x=L+i*gw+(gw-bw)/2; const ht=(t)*(H-T-B), hp=(p)*(H-T-B);
   bars+=`<rect x="${x.toFixed(1)}" y="${(T).toFixed(1)}" width="${bw.toFixed(1)}" height="${ht.toFixed(1)}" fill="#c7d3db"/>`;
   bars+=`<rect x="${x.toFixed(1)}" y="${(T+ht).toFixed(1)}" width="${bw.toFixed(1)}" height="${hp.toFixed(1)}" fill="var(--teal)"/>`;
   bars+=`<text class="val" x="${(x+bw/2).toFixed(1)}" y="${(T+ht+13).toFixed(1)}" text-anchor="middle" fill="#fff">${nf(p*100,0)}</text>`;
   bars+=`<text class="axis" x="${(L+i*gw+gw/2).toFixed(1)}" y="${H-B+15}" text-anchor="middle">${(''+y).slice(2)}</text>`;});
 return chartFrame(W,H,g+bars);
}
// diverging bars spread
function chartSpread(){
 const W=680,H=240,L=44,Rr=14,T=16,B=30,n=YEARS.length,gw=(W-L-Rr)/n;
 const vs=YEARS.map(y=>IND.spread.v[y]).filter(v=>v!=null);
 const mx=niceMax(Math.max(...vs.map(Math.abs)));const yb=v=>T+(H-T-B)/2-(v/mx)*((H-T-B)/2);
 let g='';for(let i=-2;i<=2;i++){const gy=T+(H-T-B)/2-(i/2)*((H-T-B)/2);g+=`<line class="grid" x1="${L}" x2="${W-Rr}" y1="${gy}" y2="${gy}"/><text class="axis" x="${L-6}" y="${gy+3}" text-anchor="end">${nf(mx*i/2*100,0)}%</text>`;}
 const zero=yb(0);let bars='';const bw=gw*0.55;
 YEARS.forEach((y,i)=>{const v=IND.spread.v[y];if(v==null)return;const x=L+i*gw+(gw-bw)/2;const yy=v>=0?yb(v):zero;const hh=Math.abs(yb(v)-zero);
   bars+=`<rect x="${x.toFixed(1)}" y="${yy.toFixed(1)}" width="${bw.toFixed(1)}" height="${Math.max(hh,0.5).toFixed(1)}" fill="${v>=0?'var(--teal)':'var(--neg)'}" rx="1.5"/>`;
   bars+=`<text class="axis" x="${(L+i*gw+gw/2).toFixed(1)}" y="${H-B+15}" text-anchor="middle">${(''+y).slice(2)}</text>`;});
 bars+=`<line x1="${L}" x2="${W-Rr}" y1="${zero}" y2="${zero}" stroke="var(--ink2)" stroke-width="1.2"/>`;
 return chartFrame(W,H,g+bars);
}
// generic lines for pct/x codes
function chartLines(codes,colors,kinds){
 const W=680,H=240,L=46,Rr=14,T=16,B=30,n=YEARS.length,gw=(W-L-Rr)/n;
 let allv=[];codes.forEach(c=>YEARS.forEach(y=>{let v=IND[c].v[y];if(v!=null)allv.push(v)}));
 const mx=niceMax(Math.max(...allv)),mn=Math.min(...allv,0),mnN=mn<0?niceMax(-mn)*-1:0,span=(mx-mnN)||1;
 const yb=v=>H-B-((v-mnN)/span)*(H-T-B);
 let g='';for(let i=0;i<=4;i++){const val=mnN+span*(1-i/4);const gy=T+i*(H-T-B)/4;const isPct=kinds&&kinds[0]==='pct';
   g+=`<line class="grid" x1="${L}" x2="${W-Rr}" y1="${gy}" y2="${gy}"/><text class="axis" x="${L-6}" y="${gy+3}" text-anchor="end">${isPct?nf(val*100,0)+'%':nf(val,1)}</text>`;}
 let xt='';YEARS.forEach((y,i)=>{xt+=`<text class="axis" x="${(L+i*gw+gw/2).toFixed(1)}" y="${H-B+15}" text-anchor="middle">${(''+y).slice(2)}</text>`;});
 let lines='';codes.forEach((c,j)=>{const pts=YEARS.map((y,i)=>({x:L+i*gw+gw/2,v:IND[c].v[y]})).filter(p=>p.v!=null);
   if(pts.length<1)return;const d=pts.map((p,i)=>(i?'L':'M')+p.x.toFixed(1)+' '+yb(p.v).toFixed(1)).join(' ');
   lines+=`<path d="${d}" fill="none" stroke="${colors[j]}" stroke-width="2"/>`+pts.map(p=>`<circle cx="${p.x.toFixed(1)}" cy="${yb(p.v).toFixed(1)}" r="2.3" fill="${colors[j]}"/>`).join('');});
 const zero=mnN<0?`<line x1="${L}" x2="${W-Rr}" y1="${yb(0)}" y2="${yb(0)}" stroke="var(--ink3)" stroke-width="1"/>`:'';
 return chartFrame(W,H,g+zero+lines+xt);
}
function legend(items){return `<div class="legend">`+items.map(it=>`<span><i style="background:${it.c}"></i>${it.l}</span>`).join('')+`</div>`}

/* ============ render KPIs ============ */
function kpiCard(code){
 const m=IND[code]; if(!m) return '';
 const cur=last(code), pv=prev(code);
 const av=availYears(code); const ly=av.length?av[av.length-1]:yLast; const py=av.length>1?av[av.length-2]:null;
 const d=fmtDelta(m.kind,cur,pv);
 const chip=d?`<span class="chip ${d.dir}">${d.txt}</span>`:'';
 const prevTxt=(pv!=null&&!isNaN(pv)&&py!=null)?`<span class="chip">${(''+py).slice(2)}: ${fmt(m.kind,pv)}</span>`:'';
 const staleTag=(ly!==yLast)?`<span class="chip" style="background:#f0e6cf;color:#8a6d2f" title="Indicador não recalculado para ${yLast}">${ly}</span>`:'';
 return `<div class="kpi">
   <div class="lab">${m.label}</div>
   <div class="val">${fmt(m.kind,cur)}${(m.unit&&m.kind==='num')?`<span class="u">${m.unit}</span>`:''}</div>
   <div class="row">${chip}${prevTxt}${staleTag}</div>
   ${sparkline(code)}
   ${m.formula?`<div class="fml">${m.formula}</div>`:''}
   ${m.desc?`<div class="kdesc">${m.desc}</div>`:''}
 </div>`;
}
function kpiGrid(codes){return `<div class="kpis">`+codes.map(kpiCard).join('')+`</div>`}
function kpiGroups(groups){return groups.map(g=>`<div class="kgroup">
   <div class="kgh"><span class="kgt">${g.t}</span><span class="kgline"></span></div>
   ${g.d?`<p class="kgd">${g.d}</p>`:''}
   ${kpiGrid(g.kpis)}
 </div>`).join('');}

/* factual readings (no judgement) */
function reading(items){ // items: [{code,label?}]
 const lis=items.map(it=>{const m=IND[it.code];const cur=last(it.code),pv=prev(it.code);const d=fmtDelta(m.kind,cur,pv);
   const av=availYears(it.code);const ly=av.length?av[av.length-1]:yLast;const py=av.length>1?av[av.length-2]:null;
   return `<li>${it.label||m.label}: <b>${fmt(m.kind,cur)}</b> em ${ly}${(pv!=null&&py!=null)?` <span style="color:var(--ink3)">(${py}: ${fmt(m.kind,pv)}${d?', '+d.txt:''})</span>`:''}</li>`}).join('');
 return `<div class="reading"><div class="rk">Leitura factual dos dados · ${A.data.years[0]}–${yLast}</div><ul>${lis}</ul></div>`;
}

/* ============ modules ============ */
function waccPanel(){
 return `<div class="waccbox" data-save-group="wacc">
   <div class="wt">Custo de capital (WACC) e criação de valor econômico · ${yLast}</div>
   <div class="ws">Parâmetros do CAPM editáveis (campos em destaque) — recalculam o WACC, o spread econômico e o EVA ao vivo, e são compartilhados com o grupo quando você clica em <b>Salvar</b>. Valores iniciais ilustrativos em base BRL; ajuste às premissas de aula.</div>
   <div class="wgrid">
     <label>Taxa livre de risco Rf (%)<input type="number" step="0.1" data-note="wacc_rf" value="${(A.meta.wacc&&A.meta.wacc.rf)||10.5}"></label>
     <label>Prêmio de risco de mercado (%)<input type="number" step="0.1" data-note="wacc_erp" value="${(A.meta.wacc&&A.meta.wacc.erp)||6.0}"></label>
     <label>Beta (β)<input type="number" step="0.05" data-note="wacc_beta" value="${(A.meta.wacc&&A.meta.wacc.beta)||0.65}"></label>
   </div>
   <div class="wout">
     <div class="wcell"><span class="wk">Ke — custo do capital próprio (CAPM)</span><span class="wv" id="w_ke">—</span></div>
     <div class="wcell"><span class="wk">Kd após IR</span><span class="wv" id="w_kd">—</span></div>
     <div class="wcell"><span class="wk">Pesos PL / Dívida (EV)</span><span class="wv" id="w_wts">—</span></div>
     <div class="wcell hl"><span class="wk">WACC</span><span class="wv" id="w_wacc">—</span></div>
     <div class="wcell"><span class="wk">ROIC</span><span class="wv" id="w_roic">—</span></div>
     <div class="wcell hl"><span class="wk">Spread econômico (ROIC − WACC)</span><span class="wv" id="w_spr">—</span></div>
     <div class="wcell hl2"><span class="wk">EVA · Lucro econômico</span><span class="wv" id="w_eva">—</span></div>
     <div class="wcell"><span class="wk">Capital investido (médio)</span><span class="wv" id="w_ci">—</span></div>
   </div>
   <div class="wnote" id="w_verdict">—</div>
   ${saveBar('wacc')}
 </div>`;
}
function computeWACC(){
 const box=document.getElementById('w_wacc'); if(!box) return;
 const gv=k=>{const el=document.querySelector('[data-note="'+k+'"]');return el?parseFloat((el.value+'').replace(',','.')):NaN;};
 const rf=gv('wacc_rf')/100, erp=gv('wacc_erp')/100, beta=gv('wacc_beta');
 const ke=rf+beta*erp;
 const kd=last('kd_pos'), we=last('equity_pct'), wd=last('debt_pct'), roic=last('roic'), nopat=last('nopat');
 const ci=(roic&&isFinite(roic))?nopat/roic:NaN;
 const wacc=we*ke+wd*kd;
 const spr=roic-wacc, eva=spr*ci;
 const p1=x=>isFinite(x)?nf(x*100,1)+'%':'—';
 const set=(id,t)=>{const e=document.getElementById(id);if(e)e.textContent=t;};
 set('w_ke',p1(ke)); set('w_kd',p1(kd));
 set('w_wts',isFinite(we)?nf(we*100,0)+'% / '+nf(wd*100,0)+'%':'—');
 set('w_wacc',p1(wacc)); set('w_roic',p1(roic)); set('w_spr',(spr>=0?'+':'')+p1(spr));
 set('w_eva',isFinite(eva)?'R$ '+nf(eva/1000,1)+' bi':'—');
 set('w_ci',isFinite(ci)?'R$ '+nf(ci/1000,1)+' bi':'—');
 const vd=document.getElementById('w_verdict');
 if(vd&&isFinite(spr)){
   const cria=spr>=0;
   vd.innerHTML=`Com esses parâmetros, o WACC é <b>${p1(wacc)}</b> e o ROIC é <b>${p1(roic)}</b>: o spread econômico é <b>${(spr>=0?'+':'')+p1(spr)}</b>, então a empresa <b>${cria?'cria':'destrói'} valor</b> sobre o capital investido. O EVA (lucro econômico) do período é de <b>R$ ${nf(eva/1000,1)} bi</b> — o retorno ${cria?'acima':'abaixo'} do custo de capital aplicado sobre R$ ${nf(ci/1000,1)} bi de capital investido.`;
 }
}
function moduleSection(mod){
 if(mod.id==='empresa') return empresaSection(mod);
 if(mod.id==='m8') return m8Section(mod);
 let chart='';
 if(mod.chart==='revmargin') chart=`<div class="chartcard"><div class="ct">Receita e margens ao longo do tempo</div><div class="cs">Barras: Receita Líquida (R$ bi, esc. esq.) · Linhas: margens (%, esc. dir.)</div>${chartRevMargin()}${legend([{c:'#cfe0dc',l:'Receita (R$ bi)'},{c:'var(--gold)',l:'Margem Bruta'},{c:'var(--teal)',l:'Margem EBITDA'},{c:'var(--ink)',l:'Margem Líquida'}])}</div>`;
 if(mod.chart==='cash') chart=`<div class="chartcard"><div class="ct">Conversão em caixa</div><div class="cs">EBITDA Ajustado × FCFF × FCFE (R$ bi)</div>${chartBarsCodes(['ebitda','fcff','fcfe'],['#c7d3db','var(--teal)','var(--gold)'],true)}${legend([{c:'#c7d3db',l:'EBITDA Aj.'},{c:'var(--teal)',l:'FCFF'},{c:'var(--gold)',l:'FCFE'}])}</div>`;
 if(mod.chart==='capstruct') chart=`<div class="chartcard"><div class="ct">Estrutura de capital</div><div class="cs">Composição do passivo+PL — Capital de Terceiros × Capital Próprio (%)</div>${chartCapStruct()}${legend([{c:'#c7d3db',l:'Terceiros'},{c:'var(--teal)',l:'Próprio'}])}</div>`;
 if(mod.chart==='dupont') chart=dupontCard();
 if(mod.chart==='spread') chart=`<div class="chartcard"><div class="ct">Spread econômico · ROIC − Kd (após IR)</div><div class="cs">Proxy de criação de valor sobre o capital de terceiros; acima de zero, o retorno supera o custo da dívida. Para o veredito completo, comparar ROIC ao WACC calculado em aula.</div>${chartSpread()}</div>`;
 if(mod.chart==='growth') chart=`<div class="chartcard"><div class="ct">Crescimento real × sustentável</div><div class="cs">Crescimento da Receita × g sustentável = ROE × (1 − payout) (%)</div>${chartLines(['cresc_rec','g_sust'],['var(--ink)','var(--teal)'],['pct'])}${legend([{c:'var(--ink)',l:'Cresc. Receita'},{c:'var(--teal)',l:'g sustentável'}])}</div>`;
 if(mod.chart==='leverage') chart=`<div class="chartcard"><div class="ct">Alavancagem × cobertura</div><div class="cs">Dívida Líquida/EBITDA (×) e Cobertura EBITDA/Juros (×)</div>${chartLines(['dl_ebitda','cob'],['var(--neg)','var(--teal)'],['x'])}${legend([{c:'var(--neg)',l:'DL/EBITDA'},{c:'var(--teal)',l:'Cobertura'}])}</div>`;
 return `<section class="section" id="${mod.id}" data-mx="${mod.mx}">
   <div class="eyebrow"><span class="mx">${mod.mx}</span><span class="tag">${mod.tag}</span><span class="rule"></span></div>
   <h2 class="sec-title">${mod.title}</h2>
   <p class="sec-sub">${mod.sub}</p>
   <div class="qgrid">
     <div class="qcard"><div class="qk">Pergunta central</div><div class="qt">${mod.central}</div></div>
     <div class="qcard exec"><div class="qk">Pergunta executiva</div><div class="qt">${mod.exec}</div></div>
   </div>
   <div class="panel-h"><span class="h">Painel de indicadores</span><span class="note">valor de ${yLast}; chip = variação vs ${yPrev}; minigráfico = ${A.data.years[0]}–${yLast}</span></div>
   ${mod.groups?kpiGroups(mod.groups):kpiGrid(mod.kpis)}
   ${mod.id==='m5'?waccPanel():''}
   ${chart}
   ${mod.reading?reading(mod.reading):''}
   ${notesBlock(mod.id,mod.prompt)}
 </section>`;
}

function dupontCard(){
 const ml=last('mg_liq'),g=last('giro'),al=last('alav'),roe=last('roe');
 const prod=(ml!=null&&g!=null&&al!=null)?ml*g*al:null;
 const gap=(prod!=null&&roe!=null)?`ROE reportado (lucro do controlador / PL médio): <b>${fmt('pct',roe)}</b>. A pequena diferença vem da definição de lucro (participação de minoritários) e do uso de médias — um bom ponto de discussão.`:'';
 return `<div class="chartcard"><div class="ct">Decomposição DuPont do ROE · ${yLast}</div><div class="cs">Onde nasce o retorno do acionista</div>
  <div class="dupont">
   <div class="f"><div class="fl">Margem Líquida</div><div class="fv">${fmt('pct',ml)}</div></div>
   <div class="op">×</div>
   <div class="f"><div class="fl">Giro dos Ativos</div><div class="fv">${fmt('x',g)}</div></div>
   <div class="op">×</div>
   <div class="f"><div class="fl">Alavancagem</div><div class="fv">${fmt('x',al)}</div></div>
   <div class="op">=</div>
   <div class="f res"><div class="fl">ROE (DuPont)</div><div class="fv">${fmt('pct',prod)}</div></div>
  </div>
  <div class="cs" style="margin-top:10px">Lê-se: rentabilidade (margem), eficiência no uso de ativos (giro) e uso de capital de terceiros (alavancagem). Um ROE alto sustentado por alavancagem carrega mais risco do que um ROE alto vindo de margem e giro. ${gap}</div>
 </div>`;
}

function empresaSection(mod){
 const e=A.meta.empresa;
 const facts=A.meta.facts.map(f=>`<div><span class="fl">${f[0]}</span><span class="fv">${f[1]}</span></div>`).join('');
 const qa=e.map(x=>`<div class="item"><div class="q"><span class="i">›</span>${x.q}</div><div class="a">${x.a}</div></div>`).join('');
 return `<section class="section" id="empresa" data-mx="00">
  <div class="eyebrow"><span class="mx">00</span><span class="tag">Entender o negócio</span><span class="rule"></span></div>
  <div class="emp-hero">
    <div class="tk">${A.meta.ticker}</div>
    <h2>${A.meta.name}</h2>
    <div class="desc">${A.meta.descricao}</div>
    <div class="emp-facts">${facts}</div>
  </div>
  <p class="sec-sub">Antes de qualquer cálculo, o grupo precisa compreender como a empresa realmente funciona. As respostas abaixo são um ponto de partida — revise, conteste e aprofunde com o relatório anual, releases e o formulário de referência.</p>
  <div class="qa">${qa}</div>
  ${notesBlock('empresa','Refine o entendimento do negócio: o que falta, o que muda a tese, quais premissas precisam ser checadas nas fontes primárias?')}
 </section>`;
}

/* M8 synthesis */
function scLine(dim,codes){
 const lines=codes.map(c=>`<div class="line"><span class="ml">${IND[c].label}</span><span class="mv">${fmt(IND[c].kind,last(c))}</span></div>`).join('');
 return `<div class="sc"><div class="d">${dim}</div>${lines}</div>`;
}
function m8Section(mod){
 const cards=[
  scLine('Resultado',['cresc_rec','mg_ebitda','mg_liq']),
  scLine('Caixa',['fcff','ciclo_caixa','capex_da']),
  scLine('Endividamento',['dl_ebitda','cob','part_terc']),
  scLine('Rentabilidade',['roic','roe','roa']),
  scLine('Valor',['spread','ev_ebitda','pvp']),
  scLine('Crescimento',['cresc_rec','g_sust','payout']),
 ].join('');
 const recs=[1,2,3].map(n=>`<div class="rec" data-save-group="m8_rec${n}"><div class="rh"><span class="rn">${n}</span><span class="rt">Recomendação estratégica ${n}</span></div>
   <p class="qtext">Descreva a decisão estratégica (ex.: reduzir ritmo de expansão; recomprar ações; migrar mix para premium…)</p>
   <textarea id="f_m8_rec${n}" data-note="m8_rec${n}" placeholder="Resposta do grupo…"></textarea>
   <div class="chain">
     <div class="c"><div class="ck">Decisão</div><input data-note="m8_r${n}_dec" placeholder="o que fazer"/></div>
     <div class="c"><div class="ck">Impacto operacional</div><input data-note="m8_r${n}_op" placeholder="volume, margem, capex…"/></div>
     <div class="c"><div class="ck">Impacto financeiro</div><input data-note="m8_r${n}_fin" placeholder="FCF, dívida, WACC…"/></div>
     <div class="c"><div class="ck">Impacto no valor</div><input data-note="m8_r${n}_val" placeholder="EV, múltiplo, risco"/></div>
   </div>
   ${saveBar('m8_rec'+n)}</div>`).join('');
 return `<section class="section" id="m8" data-mx="M8">
   <div class="eyebrow"><span class="mx">M8</span><span class="tag">Estratégia · Síntese</span><span class="rule"></span></div>
   <h2 class="sec-title">O que a empresa deveria fazer?</h2>
   <p class="sec-sub">Não introduza novas análises. Use tudo o que foi construído de M1 a M7 para montar e defender a tese diante do comitê.</p>
   <div class="panel-h"><span class="h">Onde a empresa está · placar ${yLast}</span><span class="note">leitura automática dos indicadores-chave</span></div>
   <div class="scorecard">${cards}</div>
   ${questionBlock('m8_onde','Síntese do comitê','1 · Onde a empresa está?','Resultado, caixa, endividamento, rentabilidade, valor, crescimento e riscos — em poucas linhas, o retrato atual.')}
   ${questionBlock('m8_como','Síntese do comitê','2 · Como chegou até aqui?','Quais decisões estratégicas (M&A, capex, mix, alavancagem, dividendos) explicam a situação atual?')}
   ${questionBlock('m8_para','Síntese do comitê','3 · Para onde parece estar indo?','Guidance, plano estratégico, capex anunciado, M&A, expansão, desalavancagem, dividendos, novos produtos e mercados.')}
   <div class="panel-h" style="margin-top:24px"><span class="h">4 · O que o grupo faria?</span><span class="note">no máximo três recomendações — cada uma com o encadeamento causal completo</span></div>
   ${recs}
   ${notesBlock('m8_tese','Tese final do comitê: em uma frase, compre / mantenha / evite — e por quê.')}
 </section>`;
}

function notesBlock(id,prompt){
 return questionBlock(id,'Análise do grupo',prompt||'Registre aqui a leitura do grupo.');
}
// Pergunta em cima, caixa de resposta embaixo, botão Salvar do campo.
function questionBlock(id,kicker,question,hint){
 return `<div class="notes" data-save-group="${id}">
   <div class="nk"><span class="dot"></span>${kicker}</div>
   <label class="qtext" for="f_${id}">${splitQuestions(question)}</label>
   ${hint?`<p class="qhint">${hint}</p>`:''}
   <textarea id="f_${id}" data-note="${id}" placeholder="Resposta do grupo…"></textarea>
   ${saveBar(id)}</div>`;
}
// "Pergunta A? Pergunta B? Obs." → lista de perguntas, uma por linha
function splitQuestions(t){
 const parts=String(t).split(/(?<=\?)\s+(?=[A-ZÁÉÍÓÚÂÊÔÃÕÇ0-9(“"])/).map(x=>x.trim()).filter(Boolean);
 if(parts.length<2) return `<span class="q1">${t}</span>`;
 return `<ol class="qlist">${parts.map(x=>`<li>${x}</li>`).join('')}</ol>`;
}
function saveBar(id){
 return `<div class="savebar"><span class="sstatus" id="st_${id}"></span><button type="button" class="btn-save" data-save="${id}">Salvar</button></div>`;
}

/* ============ boot ============ */
document.getElementById('coName').textContent=A.meta.name;
document.getElementById('coMeta').textContent=A.meta.ticker+' · '+A.meta.setor;
document.getElementById('yrBadge').textContent=yLast;
if(A.meta.nota2025){document.getElementById('footnote').innerHTML=A.meta.nota2025;}
document.title=A.meta.name+' · Racionalidade Financeira M1–M8';

const MODS=A.modules;
document.getElementById('main').innerHTML=MODS.map(moduleSection).join('');

// spine
const rail=document.getElementById('rail');
MODS.forEach(m=>{const b=document.createElement('button');b.className='station';b.dataset.target=m.id;
 b.innerHTML=`<span class="node">${m.mx==='00'?'0':(m.mx[0]==='M'?m.mx.slice(1):m.mx)}</span><span class="lbl"><span class="mx">${m.mx}</span><span class="nm">${m.nav}</span></span>`;
 b.onclick=()=>document.getElementById(m.id).scrollIntoView({behavior:'smooth',block:'start'});
 rail.appendChild(b);});
// mobile nav
const mob=document.getElementById('mobnav');
MODS.forEach(m=>{const b=document.createElement('button');b.dataset.target=m.id;b.textContent=(m.mx==='00'?'Empresa':m.mx+' · '+m.nav);
 b.onclick=()=>document.getElementById(m.id).scrollIntoView({behavior:'smooth',block:'start'});mob.appendChild(b);});

// scroll spy
const stations=[...document.querySelectorAll('.station')];
const mobbtns=[...mob.children];
const sections=MODS.map(m=>document.getElementById(m.id));
const railfill=document.getElementById('railfill');
function spy(){
 let idx=0;const y=window.scrollY+120;
 sections.forEach((s,i)=>{if(s.offsetTop<=y)idx=i;});
 stations.forEach((st,i)=>{st.classList.toggle('active',i===idx);st.classList.toggle('done',i<idx);});
 mobbtns.forEach((b,i)=>b.classList.toggle('active',i===idx));
 const node=stations[idx];if(node){const railTop=rail.getBoundingClientRect().top;const nb=node.querySelector('.node').getBoundingClientRect();
   railfill.style.height=Math.max(0,(nb.top+nb.height/2)-railTop-8)+'px';}
 const act=mobbtns[idx];if(act&&act.scrollIntoView)act.scrollIntoView({inline:'center',block:'nearest'});
}
// altura real do topo → trilha lateral e âncoras não ficam escondidas atrás dele
function setTopbarH(){const t=document.querySelector('.topbar');if(t)document.documentElement.style.setProperty('--tbh',t.offsetHeight+'px');}
setTopbarH();window.addEventListener('resize',setTopbarH);
window.addEventListener('scroll',spy,{passive:true});window.addEventListener('resize',spy);spy();

// notes persistence → ver Sync (final do arquivo)
document.getElementById('btnPrint').onclick=()=>window.print();

/* ============ Sincronização do grupo ============
 * Banco: Upstash Redis compartilhado com o app de inglês, sempre via /api/respostas
 * (o token fica só no servidor; ver docs/banco-de-dados-compartilhado.md).
 * - Cada bloco com [data-save-group] tem um botão "Salvar" que grava todos os
 *   campos [data-note] do bloco de uma vez.
 * - As páginas abertas buscam novidades a cada poucos segundos e mostram o que
 *   os colegas salvaram, sem recarregar.
 * - O que a pessoa digitou e ainda não salvou fica como rascunho no navegador
 *   (localStorage) e nunca é sobrescrito pela versão de um colega: nesse caso
 *   aparece o aviso "um colega salvou outra versão" com a opção de carregar.
 * - Sem banco configurado (ou sem rede), a página funciona como a original:
 *   salva só neste navegador.
 */
const Sync=(()=>{
 const API='/api/respostas';
 const POLL_ATIVO=window.__MONITORIA_POLL_MS||5000, POLL_OCIOSO=20000, OCIOSO_APOS=10*60*1000;
 const EMPRESA=A.meta.key;
 const qs=new URLSearchParams(location.search);
 const TURMA=(qs.get('turma')||'principal').trim().toLowerCase().replace(/[^a-z0-9_-]+/g,'-').slice(0,40)||'principal';
 const LS_DRAFT='ic_draft_'+EMPRESA+'_'+TURMA;   // edições não salvas
 const LS_CACHE='ic_notes_'+EMPRESA;              // mesmo nome da versão original (cópia local)
 const LS_AUTOR='ic_autor';
 const fields=[...document.querySelectorAll('[data-note]')];
 const byKey={};fields.forEach(el=>byKey[el.dataset.note]=el);
 const defaults={};fields.forEach(el=>defaults[el.dataset.note]=el.value);
 const groupOf=k=>{const g=byKey[k]&&byKey[k].closest('[data-save-group]');return g?g.dataset.saveGroup:null;};
 const keysOf=g=>[...document.querySelectorAll(`[data-save-group="${g}"] [data-note]`)].map(e=>e.dataset.note);
 const read=(k,fb)=>{try{return JSON.parse(localStorage.getItem(k)||'')||fb}catch(e){return fb}};
 const write=(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v))}catch(e){}};
 let drafts=read(LS_DRAFT,{});
 let lastDrafts={...drafts};
 // grava só o que ESTA aba mudou (outra aba da mesma pessoa pode ter rascunhos próprios)
 function persistDrafts(){
  const mudou=[...new Set([...Object.keys(drafts),...Object.keys(lastDrafts)])].filter(k=>drafts[k]!==lastDrafts[k]);
  if(!mudou.length) return;
  const cur=read(LS_DRAFT,{});
  mudou.forEach(k=>{if(k in drafts)cur[k]=drafts[k];else delete cur[k];});
  write(LS_DRAFT,cur);lastDrafts={...drafts};
 }
 let remote={};            // campo -> {valor, autor, updated_at}
 let cache=read(LS_CACHE,{});
 let mode='init';          // init | online | offline | local
 let lastActivity=Date.now(), timer=null;
 const online=()=>mode==='online';
 const pendingRemote={};   // grupo -> true quando um colega salvou por cima de um rascunho

 /* ---------- UI helpers ---------- */
 const $=id=>document.getElementById(id);
 const hhmm=t=>{try{return new Date(t).toLocaleTimeString('pt-BR',{hour:'2-digit',minute:'2-digit'})}catch(e){return ''}};
 const esc=t=>String(t==null?'':t).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
 function toast(msg){const t=$('toast');if(!t)return;t.innerHTML=msg;t.classList.add('show');clearTimeout(t._t);t._t=setTimeout(()=>t.classList.remove('show'),3200);}
 function setSync(state,label){const s=$('syncState');if(!s)return;s.dataset.state=state;s.querySelector('b').textContent=label;}
 function autor(){return ($('autor')&&$('autor').value.trim())||'';}
 function base(k){return remote[k]?remote[k].valor:(!online()&&k in cache?cache[k]:defaults[k]);}
 function valueOf(k){return k in drafts?drafts[k]:base(k);}
 function isDirty(g){return keysOf(g).some(k=>k in drafts);}
 function lastInfo(g){let best=null;keysOf(g).forEach(k=>{const r=remote[k];if(r&&r.updated_at&&(!best||r.updated_at>best.updated_at))best=r;});return best;}
 function renderStatus(g){
  const el=$('st_'+g), btn=document.querySelector(`[data-save="${g}"]`); if(!el||!btn) return;
  const dirty=isDirty(g); btn.classList.toggle('dirty',dirty); btn.disabled=!dirty;
  const box=btn.closest('[data-save-group]'); if(box) box.classList.toggle('is-dirty',dirty);
  if(pendingRemote[g]&&dirty){
   const r=lastInfo(g);
   el.className='sstatus warn';
   el.innerHTML=`⚠ ${esc((r&&r.autor)||'Um colega')} salvou outra versão${r?' às '+hhmm(r.updated_at):''}. <button type="button" class="linkbtn" data-load="${g}">Carregar versão do colega</button>`;
   return;
  }
  if(dirty){el.className='sstatus dirty';el.textContent=mode==='local'?'Alterações não salvas (modo local)':'Alterações não salvas';return;}
  const r=lastInfo(g);
  if(r&&online()){el.className='sstatus ok';el.textContent=`Salvo ✓ ${r.autor?'por '+r.autor+' ':''}às ${hhmm(r.updated_at)}`;}
  else if(!online()&&keysOf(g).some(k=>k in cache)){el.className='sstatus ok';el.textContent='Salvo neste navegador';}
  else{el.className='sstatus';el.textContent='';}
 }
 function renderAll(){[...new Set(fields.map(e=>groupOf(e.dataset.note)).filter(Boolean))].forEach(renderStatus);}
 function applyToField(k){const el=byKey[k];if(!el)return;const v=valueOf(k);if(v!=null&&el.value!==v)el.value=v;}
 function flashGroup(g){const box=document.querySelector(`[data-save-group="${g}"]`);if(!box)return;box.classList.remove('flash');void box.offsetWidth;box.classList.add('flash');}

 /* ---------- dados ---------- */
 // fromPeer: a versão veio de outra pessoa (aplica com aviso/destaque)
 function ingest(row,fromPeer){
  const k=row.campo; if(!(k in byKey)) return null;
  const prev=remote[k];
  if(prev&&prev.updated_at&&row.updated_at&&row.updated_at<=prev.updated_at&&prev.valor===row.valor) return null; // nada novo
  if(prev&&prev.updated_at&&row.updated_at&&row.updated_at<prev.updated_at) return null;                           // resposta antiga (cache)
  const changed=!prev||prev.valor!==row.valor;
  remote[k]={valor:row.valor,autor:row.autor,updated_at:row.updated_at};
  cache[k]=row.valor;
  const g=groupOf(k);
  if(k in drafts){
   if(drafts[k]===row.valor){delete drafts[k];}
   else if(fromPeer&&changed&&g){pendingRemote[g]=true;}
  }else{applyToField(k);if(fromPeer&&changed&&g)flashGroup(g);}
  if(k.startsWith('wacc_'))computeWACC();
  return changed?g:null;
 }
 let loading=false;
 async function loadAll(){
  if(loading||mode==='local') return; loading=true;
  try{
   const r=await fetch(`${API}?empresa=${encodeURIComponent(EMPRESA)}&turma=${encodeURIComponent(TURMA)}`,{headers:{accept:'application/json'}});
   if(r.status===404||r.status===503){ // sem API (site estático) ou banco não configurado
    if(mode==='init'){mode='local';setSync('local','Modo local (sem banco)');renderAll();}
    return;
   }
   if(!r.ok) throw new Error('HTTP '+r.status);
   const {rows}=await r.json();
   const first=mode!=='online'; mode='online';
   const changedGroups=new Set();
   rows.forEach(row=>{const g=ingest(row,!first);if(g)changedGroups.add(g);});
   if(first){fields.forEach(el=>applyToField(el.dataset.note));computeWACC();renderAll();}
   else changedGroups.forEach(g=>{renderStatus(g);});
   if(!first&&changedGroups.size){
    const quem=[...new Set([...changedGroups].map(g=>{const i=lastInfo(g);return i&&i.autor;}).filter(Boolean))];
    toast(`${esc(quem.join(', ')||'Um colega')} atualizou ${changedGroups.size>1?changedGroups.size+' blocos':'um bloco'}`);
   }
   persistDrafts();write(LS_CACHE,cache);
   setSync('ok','Sincronizado');
  }catch(err){
   console.warn('[monitoria] leitura falhou',err);
   if(mode!=='local'){ if(mode==='init')mode='offline'; setSync('warn','Sem conexão — tentando de novo'); }
  }finally{loading=false;}
 }
 function schedule(){
  clearTimeout(timer);
  if(mode==='local'||document.visibilityState!=='visible') return;
  const ocioso=Date.now()-lastActivity>OCIOSO_APOS;
  timer=setTimeout(async()=>{await loadAll();schedule();},ocioso?POLL_OCIOSO:POLL_ATIVO);
 }

 /* ---------- salvar um bloco ---------- */
 async function post(body){
  const r=await fetch(API,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(body)});
  const data=await r.json().catch(()=>({}));
  return {status:r.status,data};
 }
 async function saveGroup(g){
  const keys=keysOf(g).filter(k=>k in drafts); if(!keys.length) return;
  const btn=document.querySelector(`[data-save="${g}"]`);
  lastActivity=Date.now();
  if(mode==='local'){ // comportamento original: só neste navegador
   keys.forEach(k=>{cache[k]=drafts[k];delete drafts[k];});
   write(LS_CACHE,cache);persistDrafts();delete pendingRemote[g];renderStatus(g);
   toast('Salvo neste navegador.');
   return;
  }
  let nome=autor();
  if(!nome){nome=(prompt('Seu nome (aparece para o grupo quando você salva):')||'').trim().slice(0,60);
   if(nome){$('autor').value=nome;write(LS_AUTOR,nome);}}
  // já existe aviso de versão do colega na tela → confirmar antes de sobrescrever
  if(pendingRemote[g]){
   const r=lastInfo(g);
   if(!confirm(`${(r&&r.autor)||'Um colega'} salvou uma versão diferente deste bloco${r?' às '+hhmm(r.updated_at):''}.\n\nOK = substituir pela SUA versão\nCancelar = continuar editando (você pode carregar a versão do colega)`)) return;
  }
  btn.disabled=true;btn.textContent='Salvando…';
  try{
   const campos={},baseV={};
   keys.forEach(k=>{campos[k]=String(drafts[k]??'');baseV[k]=remote[k]?remote[k].updated_at:null;});
   const body={empresa:EMPRESA,turma:TURMA,autor:nome,campos,base:baseV,force:!!pendingRemote[g]};
   let {status,data}=await post(body);
   if(status===409){ // alguém salvou depois que você começou a editar
    const c=data.conflitos&&data.conflitos[0];
    c&&data.conflitos.forEach(x=>{remote[x.campo]={valor:x.valor,autor:x.autor,updated_at:x.updated_at};cache[x.campo]=x.valor;});
    const ok=confirm(`${(c&&c.autor)||'Um colega'} salvou uma versão diferente deste bloco${c?' às '+hhmm(c.updated_at):''}, depois que você começou a editar.\n\nOK = substituir pela SUA versão\nCancelar = manter a do colega (você pode carregá-la e mesclar)`);
    if(!ok){pendingRemote[g]=true;write(LS_CACHE,cache);return;}
    ({status,data}=await post({...body,force:true}));
   }
   if(status!==200) throw new Error('HTTP '+status);
   keys.forEach(k=>delete drafts[k]);
   (data.rows||[]).forEach(r=>ingest(r,false));
   delete pendingRemote[g];
   mode='online';setSync('ok','Sincronizado');
   persistDrafts();write(LS_CACHE,cache);
   toast('Salvo para todo o grupo ✓');
  }catch(err){
   console.warn('[monitoria] gravação falhou',err);
   toast('Não foi possível salvar no banco. Seu texto continua aqui como rascunho; tente de novo.');
  }finally{btn.textContent='Salvar';renderStatus(g);}
 }
 function discardGroup(g){keysOf(g).forEach(k=>{delete drafts[k];applyToField(k);});delete pendingRemote[g];persistDrafts();if(g==='wacc')computeWACC();renderStatus(g);}

 /* ---------- eventos da página ---------- */
 fields.forEach(el=>{
  const k=el.dataset.note;
  el.addEventListener('input',()=>{
   lastActivity=Date.now();
   if(el.value===base(k)) delete drafts[k]; else drafts[k]=el.value;
   persistDrafts();
   if(k.startsWith('wacc_'))computeWACC();
   const g=groupOf(k);if(g)renderStatus(g);
  });
  el.addEventListener('keydown',ev=>{if((ev.ctrlKey||ev.metaKey)&&ev.key==='Enter'){const g=groupOf(k);if(g){ev.preventDefault();saveGroup(g);}}});
 });
 document.addEventListener('click',ev=>{
  const s=ev.target.closest('[data-save]');if(s){saveGroup(s.dataset.save);return;}
  const l=ev.target.closest('[data-load]');if(l){discardGroup(l.dataset.load);toast('Versão do colega carregada.');}
 });
 window.addEventListener('beforeunload',ev=>{if(Object.keys(drafts).length){ev.preventDefault();ev.returnValue='';}});
 ['scroll','pointerdown','keydown'].forEach(t=>window.addEventListener(t,()=>{
  const estavaOcioso=Date.now()-lastActivity>OCIOSO_APOS; lastActivity=Date.now();
  if(estavaOcioso){loadAll();schedule();}
 },{passive:true}));
 document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible'){loadAll();schedule();}else clearTimeout(timer);});
 window.addEventListener('online',()=>{loadAll();schedule();});

 $('btnClear').onclick=()=>{
  const n=Object.keys(drafts).length;
  if(!n){toast('Não há rascunhos para descartar.');return;}
  if(confirm(`Descartar ${n} alteração(ões) que você ainda não salvou? O que já foi salvo pelo grupo não é afetado.`)){
   drafts={};persistDrafts();fields.forEach(el=>applyToField(el.dataset.note));Object.keys(pendingRemote).forEach(g=>delete pendingRemote[g]);computeWACC();renderAll();
  }
 };
 $('btnExport').onclick=()=>{
  const notas={};fields.forEach(el=>{const k=el.dataset.note;const v=valueOf(k);if(v!=null&&v!=='')notas[k]=v;});
  const payload={empresa:A.meta.name,ticker:A.meta.ticker,ano:yLast,turma:TURMA,exportado_em:new Date().toISOString(),notas};
  const blob=new Blob([JSON.stringify(payload,null,2)],{type:'application/json'});
  const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download='analise_'+EMPRESA+'.json';a.click();
 };
 const au=$('autor');
 if(au){au.value=read(LS_AUTOR,'')||'';au.addEventListener('change',()=>write(LS_AUTOR,au.value.trim()));}

 /* ---------- início ---------- */
 fields.forEach(el=>applyToField(el.dataset.note)); computeWACC(); renderAll();
 loadAll().then(schedule);
 return {saveGroup,loadAll,turma:TURMA};
})();
