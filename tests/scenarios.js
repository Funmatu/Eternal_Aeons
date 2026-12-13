// Run in a disposable, paused game. Mutates the active map.
async () => {
    const results = {};
    const check = (name, test) => {
        if (!test) throw new Error(name);
        results[name] = true;
    };
    const p=Game.players[Game.human], th=Sim.active;
    for(let i=0;i<12;i++) simStep(0.5);
    check('five theatres',Sim.theaters.length===5 && Sim.bound===th);
    updateVisibilityBound();
    const mask=p.masks[th.id], vis=p.vis.slice(), stamp=mask.stamp;
    mask.stamp=null; updateVisibilityBound(); mask.stamp=stamp;
    check('fog equality',p.vis.every((v,i)=>vis[i]===v));
    results.wasm=!!stamp;
    for (const player of Game.players) {
        bindTheater(Sim.theaters[player.home]);
        player.era=2; CityFabric.rebuild(player);
        const {x,z}=player.capital;
        const soldier=Game.units.find(a=>a.owner===player && a.type==='stone_spear');
        for (let i=0; i<4; i++) {
            const a=player.cityAngle+i*Math.PI/2;
            const route=FinePath.find(soldier,soldier.x,soldier.z,x+320*Math.cos(a),z+320*Math.sin(a));
            check('city '+player.civ+' exit '+i,route?.reached);
        }
    }
    bindTheater(th);
    const u=spawnUnit('stone_spear',p,-80,60);
    const bow=spawnUnit('archer',p,-90,60);
    UI.select([bow,u]); UI.commandGround(120,60);
    check('front rank',u.order.x > bow.order.x+1);
    document.querySelector('[data-act=hold]').click();
    check('hold cancels queue',u.holdPosition && !u.pathPending);
    th.obs.clear(); th.pathQ.length=0; u._inQ=false; SH.clear(); BH.map.clear(); BH.dirty=false;
    th.H.fill(10); th.bridges.length=0; buildNav(); refreshCrossings(true);
    Obs.stampOBB(0,0,500,4,Math.PI/2,OBS_SOLID);
    Obs.stampOBB(0,0,10,4,Math.PI/2,OBS_GATE+p.id);
    check('owner gate',!blockedFor(u,0,0));
    check('foreign gate',blockedFor({spec:u.spec,owner:Game.gaia},0,0));
    const walk = (x,z) => {
        u.moveTo(x,z);
        for(let i=0;i<700 && u.state==='move';i++) {
            Game.t+=0.5; Path.process(12); u.update(0.5);
            check('passable steps',!blockedFor(u,u.x,u.z));
        }
        console.log('walk',u.x,u.z,u.state);
        return dist(u.x,u.z,x,z)<2;
    };
    check('gate exit',walk(80,60));
    const fast=spawnUnit('mbt',p,-10,40);
    fast.stepToward(100,40,3); check('no tunnelling',fast.x<0);
    th.obs.clear();
    for(let j=0;j<HM_RES;j++) for(let i=-1;i<=1;i++) th.H[hIdx((HM_RES-1)/2+i,j)]=-10;
    buildNav(); refreshCrossings(true);
    const point=()=>{u.x=-180;u.z=80;}; point();
    check('river separates',!reachable(u,180,80));
    const bridge={span:{ax:-110,az:0,bx:110,bz:0,L:220}};
    completeBridge(bridge);
    check('connected',reachable(u,180,80));
    check('bridge crossing',walk(180,80));
    removeBridge(bridge); point();
    check('disconnected',!reachable(u,180,80) && !th.pcache.size);
    for (const goal of [210,215]) {
        u.moveTo(goal,80);Path.process(12);
        check('shore '+goal,u.path.length && u.path.at(-1).x<0);
    }
    const boat=spawnUnit('trireme',p,0,0);
    check('water route',Path.find(0,0,0,500,'water').at(-1).z===500 && blockedFor(boat,180,80));
    const group=Array.from({length:1000},(_,i)=>spawnUnit('spearman',p,500+(i%40)*4,500+Math.floor(i/40)*4));
    SH.clear(); for (const a of group) SH.insert(a);
    let visits=0; const start=performance.now();
    for (const a of group) {SH.neighbours(a.x,a.z,6,()=>visits++);a.avoid(a.x,a.z);}
    results.visits=visits;results.ms=performance.now()-start;
    check('local candidates',visits<100000);
    UnitRender.begin(); for (const a of group) a.render(Gfx.camera.position); UnitRender.flush();
    check('packed',UnitRender.pools.spearman.mesh.count===1000);
    let baseline=0;
    for (const a of group) SH.query(a.x,a.z,6,()=>baseline++);
    results.coarseVisits=baseline;
    check('fewer candidates',visits < baseline/10);
    const oldHp=u.hp;
    UI.toggleDebug(); UI.cmdMode='debug_photon'; UI.execCmdMode(null,{x:u.x,z:u.z});
    Orbs.update(7); Effects.update(.2);
    check('preview only',Effects.rings.some(o=>o.burst) && u.hp===oldHp);
    const moon=spawnUnit('death_star',p,0,0);
    MoonSurface.load(); await MoonSurface.ready;
    results.surface=MoonSurface.backend;
    check('diameter',3200*moon.spec.vscale===moon.spec.len);
    deathStarShot(moon,th.id,0,0); Orbs.update(6); Effects.update(1);
    check('quantum',moon.alive && !u.alive && Effects.rings.some(o=>o.burst && o.R===30000));
    return results;
}
