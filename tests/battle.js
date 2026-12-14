() => {
    const th=Sim.active, ps=Game.players, rows=[];
    for (const p of ps) p.ai=null;
    Game.aiPaused=true;
    Game.started=false; // no empires to eliminate in a skirmish
    Game.relics=[];
    Sim.theaters=[th];
    const common=['stone_spear','spearman','knight','rifleman','infantry','cyborg','drop_trooper'];
    const unique=[
        [null,null,'ashigaru',null,null,'mecha','amaterasu'],
        [null,'legionary','longbow','grenadier',null,'power_knight','grail_carrier'],
        [null,'han_xbow','fire_lance',null,null,'swarm_ai','tiangong'],
        [null,'war_elephant','mamluk',null,null,'jinn','simurgh'],
        [null,'horse_archer','keshig','cossack',null,'cyber_horse','blue_wolf']
    ];
    let terrain;
    function reset(map,seed) {
        Game.units=[]; Game.buildings=[]; Game.proj.length=0;
        th.obs.clear(); Path.queue.length=0; SH.clear(); BH.map.clear(); BH.dirty=true;
        if (terrain!==map) {
            terrain=map;
            th.H.fill(map==='sea'?-30:10);
            th.bridges.length=0;
            if (map==='river') for(let j=0;j<HM_RES;j++) for(let i=-1;i<=1;i++)
                th.H[hIdx((HM_RES-1)/2+i,j)]=-10;
            buildNav(); refreshCrossings(true);
            if (map==='river') completeBridge({span:{ax:-110,az:0,bx:110,bz:0,L:220}});
        }
        if (map==='wall') Obs.stampOBB(0,0,36,4,Math.PI/2,OBS_SOLID);
        Game.nextId=1; Game.t=0; Game.stepN=0;
        for (const p of ps) {
            p.pop=0; p.vis.fill(0); p.explored.fill(0); p.capital=null;
            p.stats={kills:0,lost:0,gathered:0};
        }
        srand(seed*7919); reseed(seed);
    }
    function fight(test,a,b,A,B,era,opts={}) {
        const {map='open',gap=60,spacing=3,n=2,lower=era}=opts;
        for (const [c,ids,e] of [[a,A,lower],[b,B,era]]) {
            ps[c].era=e;
            for(const id of ids) if (!Object.values(BLD).some(s=>s.era<=e &&
                Building.prototype.canTrain.call({spec:s,built:true,owner:ps[c]},id)))
                throw Error('invalid roster '+[test,c,id,e]);
        }
        const value=ids=>round(ids.reduce((t,id)=>t+cost(UNITS[id].cost),0));
        const initial=[value(A),value(B)];
        const key={test,a,b,lower,era,map,gap,spacing,A,B,initial};
        const games=[];
        function pair(seed) {
            for (const flip of [false,true]) {
                reset(map,seed);
                for (const side of flip?[1,0]:[0,1]) {
                    const ids=side?B:A, p=ps[side?b:a], sign=side===+flip?-1:1;
                    ids.forEach((id,i)=>spawnUnit(id,p,sign*gap/2,(i-(ids.length-1)/2)*spacing));
                    if (side && map==='defense') Game.buildings.push(new Building('tower',p,sign*(gap/2+20),0,true));
                }
                updateVisibilityBound();
                const alive=p=>Game.units.filter(u=>u.owner===p && u.alive && !u.dead);
                const engaged=Game.units.some(u=>Game.units.some(v=>u.canTarget(v)));
                if (!engaged && !Game.buildings.length) { games.push({seed,flip,result:'NA'}); continue; }
                // Attack-move across the contact line. Target acquisition still requires vision.
                for(const u of Game.units) u.moveTo(-u.x,u.z,true);
                let result='timeout';
                for (let i=0;i<(test==='fleet'?8000:1200);i++) {
                    Game.t+=0.5;
                    SH.clear();
                    for(const u of Game.units) if(u.alive) SH.insert(u);
                    Path.process(12);
                    for(const u of Game.units.slice()) if(u.alive) u.update(0.5);
                    for(const t of Game.buildings) if(t.alive) t.update(0.5);
                    updateProjectiles(0.5);
                    if(i%7===6) updateVisibilityBound();
                    const x=alive(ps[a]).length, y=alive(ps[b]).length;
                    if (!x || !y) {result=x?'A':y?'B':'draw';break;}
                }
                const remaining=[a,b].map(c=>alive(ps[c]));
                const lost=remaining.map((us,i)=>round(initial[i]-value(us.filter(u=>!u.home).map(u=>u.type))));
                const hp=remaining.map(us=>round(us.reduce((sum,u)=>sum+u.hp,0)));
                games.push({seed,flip,result,t:Game.t,lost,hp});
            }
        }
        for(let i=1;i<=n;i++) pair(i);
        const wins=()=>games.filter(g=>g.result==='A').length;
        const decided=games.filter(g=>['A','B'].includes(g.result)).length;
        if (test==='common' && decided && Math.abs(wins()/decided-.5)>.1)
            for(let i=n+1;i<=12;i++) pair(i);
        rows.push({...key,games});
    }
    const copies=(id,n)=>Array(n).fill(id);
    for (let e=0;e<7;e++) for(let a=0;a<5;a++) for(let b=a+1;b<5;b++) {
        const roster=()=>copies(common[e],4);
        fight('common',a,b,roster(),roster(),e);
        if(e && e<6) {
            const mix=c=>[common[e],unique[c][e]||common[e],e<3?'slinger':'rifleman'];
            fight('mixed',a,b,mix(a),mix(b),e);
        }
    }
    for(let a=0;a<5;a++) for(let b=a+1;b<5;b++)
        fight('fleet',a,b,[unique[a][6]],[unique[b][6]],6,{gap:12000,n:4});
    const line=['stone_spear','swordsman','pikeman',...common.slice(3)];
    for(let e=1;e<=6;e++) {
        const old=UNITS[line[e-1]], next=UNITS[line[e]];
        ps[3].era=e-1;
        const fee=cost(ps[3].eraCost());
        for(const mode of ['resource','population','time','investment']) {
            const price=u=>mode==='population'?u.pop:mode==='time'?u.time:cost(u.cost);
            const extra=mode==='investment'?fee:0;
            const budget=extra+4*price(next);
            fight(mode,4,3,copies(old.id,Math.floor(budget/price(old)+1e-8)),copies(next.id,4),e,{lower:e-1});
            Object.assign(rows.at(-1),{budget,extra,lead:ERAS[e].time*ps[3].mods().eraTime});
        }
    }
    for(const [a,b] of [['pikeman','knight'],['han_xbow','horseman'],['howitzer','biplane'],
        ['biplane','biplane'],['aa_vehicle','stone_spear'],['mbt','stone_spear'],
        ['aa_vehicle','biplane'],['mlrs','mbt'],['stone_spear','biplane'],['sam','mbt'],['sam','aa_vehicle'],
        ['void_fighter','orbital_bs'],['nano_queen','grav_tank'],['fire_lance','horseman']]) {
        const era=Math.max(UNITS[a].era,UNITS[b].era);
        for(const gap of [40,1000]) fight('matchup',2,3,[a],[b],era,{gap});
    }
    for(const map of ['wall','river','defense','open']) for(const spacing of [2,14])
        fight('terrain',2,3,copies('fire_lance',4),copies('pikeman',4),2,{map,spacing,gap:340});
    for(const e of [2,3,4]) fight('air-defense',2,3,['biplane'],[e===2?'pikeman':'rifleman'],e,
        {map:'defense',lower:3,gap:200});
    for (const map of ['sea']) {
        for(const spacing of [60,250]) fight('naval-mix',0,1,['carrier','destroyer'],['submarine','destroyer'],4,{map,spacing,gap:2000});
    }
    for(const [a,b] of [['war_canoe','canoe'],['trireme','war_canoe'],['destroyer','submarine'],['carrier','destroyer']])
        fight('sea',0,1,[a],[b],Math.max(UNITS[a].era,UNITS[b].era),{map:'sea',gap:150});
    return rows;
}
