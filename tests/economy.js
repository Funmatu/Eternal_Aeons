({pair, policies, common=false, era=0, port=null}) => {
    const players = Game.players.filter(p=>!pair || pair.includes(p.id));
    for (const p of Game.players) if (!players.includes(p)) p.alive=false;
    Game.units = Game.units.filter(u=>u.owner.alive);
    Game.buildings = Game.buildings.filter(b=>b.owner.alive);
    const stats = players.map((p,i)=>{
        if (policies) {
            p.ai.pname=policies[i];
            p.ai.persona=PERSONA[policies[i]];
        }
        return {civ:p.id,policy:p.ai.pname,initial:p.pop,ages:{[era]:0},
            research:{},investment:0,naval:0,arrival:null};
    });
    if (port!==null) {
        const p=psAtHome(port);
        p.ai.base=p.capital;
        let site=p.ai.dockSpot();
        stats[pair.indexOf(port)].aiFoundPort=!!site;
        // A pre-built port isolates fleet selection from the AI's sparse placement search.
        for (let r=150; !site && r<16000; r+=15) for (let i=0;i<360;i++) {
            const x=p.capital.x+r*Math.cos(i*Math.PI/180), z=p.capital.z+r*Math.sin(i*Math.PI/180);
            if (!canPlace('dock',x,z,p)) continue;
            const w=findWaterNear(x,z,30);
            if (w && Path.compW[Path.cellOf(w.x,w.z)]===Path.ocean) { site={x,z}; break; }
        }
        if (!site) throw Error('no coast');
        Game.buildings.push(new Building('dock',p,site.x,site.z,true));
        bindTheater(Sim.active);
    }
    function psAtHome(civ) {
        const p=Game.players[civ];
        bindTheater(Sim.theaters[p.home]);
        return p;
    }
    if (common) Sim.active=null; // every theatre gets the same fixed step
    const enqueue=Building.prototype.enqueue;
    Building.prototype.enqueue=function(id) {
        const ok=enqueue.call(this,id), s=UNITS[id];
        if (ok && s.atk && !s.gather) {
            const row=stats[players.indexOf(this.owner)];
            row.investment+=cost(s.cost);
            if (s.naval) row.naval++;
        }
        return ok;
    };
    let outcome='timeout';
    const finish=endGame;
    endGame=(p,how,bloc)=>{
        outcome={how,winners:bloc?bloc.map(q=>q.id):p?[p.id]:[]};
        finish(p,how,bloc);
    };
    while (Game.t<4200 && !Game.over) {
        simStep(1);
        CityFabric.flush();
        players.forEach((p,i)=>{
            const r=stats[i];
            r.ages[p.era] ??= Game.t;
            if (p.ageUp) r.research[p.era+1] ??= Game.t;
            if (r.arrival===null && Game.units.some(u=>u.owner===p && u.alive && u.isMilitary()
                && players.some(q=>q!==p && u.th===q.home))) r.arrival=Game.t;
        });
    }
    players.forEach((p,i)=>{
        recomputePop(p);
        const troops=Game.units.filter(u=>u.alive && !u.dead && u.owner===p && u.isMilitary());
        Object.assign(stats[i],{investment:round(stats[i].investment),gathered:round(p.stats.gathered),
            population:p.pop,armyPop:troops.reduce((n,u)=>n+u.spec.pop,0),lost:p.stats.lost,
            kills:p.stats.kills,alive:p.alive,docks:Game.buildings.filter(b=>b.owner===p && b.type==='dock' && b.built && b.alive).length});
    });
    return {seed:Game.seed,port,common,era,seconds:Game.t,outcome,stats};
}
