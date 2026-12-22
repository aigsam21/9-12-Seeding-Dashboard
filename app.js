'use strict';

const months=[
  ['09','September-Seeding'],
  ['10','October-Seeding'],
  ['11','November-Seeding'],
  ['12','December-Seeding']
];

const base='https://aigsam21.github.io/';
const updateUrl='https://github.com/aigsam21/9-12-Seeding-Dashboard/actions/workflows/update-all-views.yml';

const root=document.querySelector('#report');
const fmt=n=>Number.isFinite(n)?n.toLocaleString('ko-KR'):'—';

const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({
  '&':'&amp;',
  '<':'&lt;',
  '>':'&gt;',
  '"':'&quot;',
  "'":'&#39;'
}[c]));

const updateButton=`
<a class="update-views-btn"
   href="${updateUrl}"
   target="_blank"
   rel="noopener noreferrer">
  <svg width="14" height="14" viewBox="0 0 24 24"
       fill="none" stroke="currentColor"
       stroke-width="2" stroke-linecap="round"
       stroke-linejoin="round" aria-hidden="true">
    <path d="M20 7v5h-5"/>
    <path d="M4 17v-5h5"/>
    <path d="M6.1 7a7 7 0 0 1 11.5-1L20 12"/>
    <path d="M4 12l2.4 6A7 7 0 0 0 17.9 17"/>
  </svg>
  Update views
</a>`;

const card=(label,n,cls='',extra='')=>`
<div class="metric ${cls}">
  <small>${label}</small>
  <strong>${fmt(n)}</strong>
  ${extra}
</div>`;

const section=(n,title,body)=>`
<section>
  <h2><b>${n}</b>${title}</h2>
  ${body}
</section>`;

const table=(heads,rows,kpi=false)=>`
<div class="scroll">
<table>
<thead>
<tr>
${heads.map((x,i)=>`
<th>${esc(x)}
${kpi&&i>0?'<small class="kpi-sub">콘텐츠 / 크리에이터</small>':''}
</th>`).join('')}
</tr>
</thead>
<tbody>
${rows.map(r=>`
<tr${r[0]==='TOTAL'?' class="total"':''}>
${r.map(x=>`<td>${esc(x)}</td>`).join('')}
</tr>`).join('')}
</tbody>
</table>
</div>`;

async function get(url){
  const r=await fetch(url,{cache:'no-store'});
  if(!r.ok)throw Error(r.status);
  return r;
}

function list(x){
  return Array.isArray(x)
    ?x
    :Array.isArray(x?.videos)
      ?x.videos
      :null;
}

async function monthData([month,repo]){

  const url=base+repo+'/';

  const result={
    month,
    repo,
    data:null,
    views:null
  };

  try{
    const raw=await (await get(url+'data.js')).text();

    const m=raw.match(
      /\b(?:const|let|var)\s+DATA\s*=\s*([\s\S]*?)\s*;?\s*$/
    );

    if(!m)throw Error('DATA');

    const d=JSON.parse(m[1].replace(/;\s*$/,''));

    if(!Array.isArray(d.total)||!d.total.every(Number.isFinite)){
      throw Error('total');
    }

    result.data=d;

  }catch(e){
    console.warn(repo,'data',e);
  }

  const metrics=await Promise.allSettled(
    ['metrics.json','instagram_metrics.json'].map(async file=>{

      const a=list(await (await get(url+file)).json());

      if(!a)throw Error('metrics format');

      const valid=a.filter(v=>
        typeof v.views==='number'&&
        Number.isFinite(v.views)&&
        v.views>=0
      );

      return {
        sum:valid.reduce((s,v)=>s+v.views,0),
        count:valid.length
      };

    })
  );

  const ok=metrics
    .filter(x=>x.status==='fulfilled')
    .map(x=>x.value);

  result.views=ok.some(x=>x.count)
    ?ok.reduce((s,x)=>s+x.sum,0)
    :null;

  result.partial=ok.length!==2;

  return result;
}

let generation=0;

async function show(month){

  const token=++generation;

  document.body.classList.toggle(
    'overview',
    month==='all'
  );

  document.querySelectorAll('nav button').forEach(b=>{

    b.classList.toggle(
      'active',
      b.dataset.month===month
    );

    b.setAttribute(
      'aria-pressed',
      String(b.dataset.month===month)
    );

  });

  if(month!=='all'){

    const entry=months.find(x=>x[0]===month);

    if(!entry)return;

    const url=base+entry[1]+'/';

    root.innerHTML=`
      <a class="report-link"
         href="${url}"
         target="_blank"
         rel="noopener">
         ${Number(month)}월 보고서 새 창에서 열기 ↗
      </a>
      <iframe class="report-frame"
              title="${Number(month)}월 시딩 보고서"
              src="${url}">
      </iframe>`;

    return;
  }

  root.textContent='데이터 로딩 중...';

  const results=await Promise.all(
    months.map(monthData)
  );

  if(token!==generation)return;

  const available=results.filter(x=>x.data);

  const sum=i=>available.length===months.length
    ?available.reduce((s,x)=>s+x.data.total[i],0)
    :null;

  const viewTotal=results.every(
    x=>x.views!==null&&!x.partial
  )
    ?results.reduce((s,x)=>s+x.views,0)
    :null;

  const rows=results.map(x=>[
    Number(x.month)+'월',
    fmt(x.data?.total?.[1]),
    fmt(x.data?.total?.[0]),
    fmt(x.views)+(x.partial&&x.views!==null?' *':'')
  ]);

  rows.push([
    'TOTAL',
    fmt(sum(1)),
    fmt(sum(0)),
    fmt(viewTotal)
  ]);

  const max=Math.max(
    1,
    ...available.map(x=>x.data.total[1])
  );

  const bars=results.map(x=>`
    <div class="barrow">
      <b>${Number(x.month)}월</b>
      <div class="track">
        <div class="fill"
             style="width:${(x.data?.total?.[1]??0)/max*100}%">
        </div>
      </div>
      <span>${fmt(x.data?.total?.[1])}</span>
    </div>
  `).join('');

  const viewMax=Math.max(
    1,
    ...results.map(x=>x.views??0)
  );

  const viewBars=results.map(x=>`
    <div class="barrow viewrow">
      <b>${Number(x.month)}월</b>
      <div class="track">
        <div class="fill gray"
             style="width:${(x.views??0)/viewMax*100}%">
        </div>
      </div>
      <span>
        ${fmt(x.views)}${x.partial&&x.views!==null?' *':''}
      </span>
    </div>
  `).join('');

  const owners=[
    '강미경',
    '신유',
    '유연식'
  ];

  const ownerRows=owners.map(name=>[
    name,
    ...results.map(x=>{
      const r=x.data?.owner?.find(r=>r[0]===name);
      return r?`${fmt(r[2])} / ${fmt(r[1])}`:'—';
    })
  ]);

  root.innerHTML=

    section(
      '01',
      '9–12월 통합 현황',
      `
      <div class="metrics">
        ${card('월별 콘텐츠 합계',sum(1),'black')}
        ${card('월별 크리에이터 합계',sum(0))}
        ${card('수집 조회수 합계',viewTotal,'views-card',updateButton)}
      </div>
      <p class="note">
        월별 합계 기준 · 월간 중복 크리에이터 및 콘텐츠는 제거하지 않음 · 조회수는 TikTok 및 Instagram 수집 데이터 기준
      </p>
      `
    )

    +`

    <div class="overview-grid">

      ${section(
        '02',
        '월별 콘텐츠 및 크리에이터 현황',
        table(
          ['월','콘텐츠','크리에이터','조회수'],
          rows
        )+`
        <p class="note">
          —: 데이터 미확인 또는 형식 불일치 · *: 일부 플랫폼 데이터만 확인
        </p>`
      )}

      <div class="chart-pair">

        ${section(
          '03',
          '월별 콘텐츠 추이',
          `<div class="chart bars">${bars}</div>`
        )}

        ${section(
          '04',
          '월별 조회수 추이',
          `<div class="chart bars">${viewBars}</div>`
        )}

      </div>

    </div>

    `

    +section(
      '05',
      '담당자별 월간 KPI',
      table(
        [
          '담당자',
          ...months.map(([m])=>Number(m)+'월')
        ],
        ownerRows,
        true
      )
    );

  if(available.length!==months.length){

    root.insertAdjacentHTML(
      'beforeend',
      '<p class="error">일부 월별 데이터 로드 실패. 월별 탭에서 원본 보고서를 확인해 주세요.</p>'
    );

  }

}

document.querySelectorAll('nav button').forEach(b=>
  b.addEventListener(
    'click',
    ()=>show(b.dataset.month)
  )
);

show('all');
