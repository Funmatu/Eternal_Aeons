({flip, mixed}) => {
    // Late-game contact fixture. Both capitals start inside enemy tank range.
    const th=Sim.active;
    th.obs.clear(); th.H.fill(10); th.bridges.length=0;
    buildNav(); refreshCrossings(true);
    Game.relics=[]; Game.units=[]; Game.buildings=[]; BH.dirty=true;
    const pair=Game.players.slice(2,4);
    for(const p of Game.players) p.alive=pair.includes(p);
    const sides=[];
    for (const p of flip?[...pair].reverse():pair) {
        const rush=p.id===2, sign=sides.length?1:-1;
        p.home=th.id; p.era=4; p.pop=0;
        for(const r of RES) p.res[r]=0;
        p.capital=new Building('tc',p,sign*550,0,true);
        Game.buildings.push(p.capital);
        const policy=rush?'RUSHER':'TURTLE';
        p.ai=new AIController(p);
        p.ai.pname=policy; p.ai.persona=PERSONA[policy];
        const ids=rush?(mixed?['mbt','mbt','mbt','mbt','infantry','infantry','infantry']:Array(5).fill('mbt')):
            ['mbt','mbt','mbt'];
        let investment=0;
        for (const [i,id] of ids.entries()) {
            const u=spawnUnit(id,p,sign*420,40*(i-2));
            investment+=cost(u.spec.cost);
        }
        if(!rush) for(const z of [-120,120]) {
            Game.buildings.push(new Building('tower',p,sign*520,z,true));
            investment+=cost(p.bldCost('tower'));
        }
        recomputePop(p);
        sides.push({civ:p.id,policy,ids,investment:round(investment)});
    }
    updateVisibility();
    let outcome='timeout';
    const finish=endGame;
    endGame=(p,how,bloc)=>{
        outcome={how,winners:bloc?bloc.map(q=>q.id):p?[p.id]:[]};
        finish(p,how,bloc);
    };
    while(!Game.over && Game.t<600) simStep(.5);
    return {seed:Game.seed,flip,mixed,seconds:Game.t,outcome,sides,
        end:pair.map(p=>({civ:p.id,lost:p.stats.lost,kills:p.stats.kills,hp:round(Math.max(0,p.capital?.hp||0))}))};
}
