() => {
    const p = Game.players[3], q = Game.players[2];
    const scores = [];
    for (const [era,enemy] of [[3,'air'],[4,'inf'],[5,'inf'],[6,'orb']]) {
        p.era = era;
        p.ai.enemyComp = {[enemy]:1};
        const ranks = [];
        for (const [id,s] of Object.entries(UNITS)) {
            if (!s.atk || s.gather || s.sat || s.nuke || !civCanUse(p.civ,id) ||
                !Object.values(BLD).some(b=>b.era<=era && Building.prototype.canTrain.call(
                    {spec:b,owner:p,built:true},id))) continue;
            const t = {air:'biplane',inf:'stone_spear',orb:'orbital_bs'}[enemy];
            const u = new Unit(id,p,0,0);
            ranks.push({id,score:round(p.ai.unitScore(id)),can:u.canTarget(new Unit(t,q,0,0))});
        }
        scores.push({era,enemy,ranks:ranks.sort((a,b)=>b.score-a.score)});
    }
    const splash = {};
    for (const id of ['war_elephant','fire_lance']) {
        SH.clear();
        const a = new Unit(id,id==='fire_lance'?q:p,0,0);
        const b = Game.players[1];
        const targets = [0,1,3,1,1,1].map((z,i)=>new Unit(
            ['stone_spear','stone_spear','stone_spear','biplane','stone_spear','war_canoe'][i],
            i===4?a.owner:b,3,z));
        targets.forEach(t=>SH.insert(t));
        a.fire(targets[0]);
        splash[id] = targets.map(t=>round(t.maxHp-t.hp));
    }
    // Real supply queues, with enough resources for every candidate.
    bindTheater(Sim.theaters[p.home]);
    const factory=new Building('factory',p,0,0,true);
    const airfield=new Building('airfield',p,300,0,true);
    Game.buildings.push(factory,airfield);
    const firstOrders=[];
    for (const [era,enemy] of [[3,'air'],[4,'inf']]) {
        const counts={};
        for(let seed=1;seed<=32;seed++) {
            srand(seed*7919); reseed(seed);
            p.era=era; p.popCap=100;
            for(const r of RES) p.res[r]=100000;
            factory.queue=[]; airfield.queue=[];
            p.ai=new AIController(p);
            p.ai.refresh();
            p.ai.enemyComp={[enemy]:1};
            let first=null;
            for(const b of [factory,airfield]) b.enqueue=function(uid) {
                const ok=Building.prototype.enqueue.call(this,uid);
                if(ok) first ??= uid;
                return ok;
            };
            p.ai.military();
            counts[first]=(counts[first]||0)+1;
        }
        firstOrders.push({era,enemy,counts});
    }
    return {scores,splash,firstOrders};
}
