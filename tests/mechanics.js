() => {
    const results={};
    const check=(name,ok,value=true)=>{
        if (!ok) throw Error(name+' '+JSON.stringify(value));
        results[name]=value;
    };
    const [p,q,h,z,k]=Game.players;
    for(const player of Game.players) { player.ai=null; player.era=6; }
    Game.units=[]; Game.buildings=[]; SH.clear(); BH.dirty=true;
    Sim.active.obs.clear(); Sim.active.H.fill(10);
    const unit=(id,owner,x=0)=>{
        const u=spawnUnit(id,owner,x,0);
        SH.insert(u);
        return u;
    };
    const jet=unit('void_fighter',p), leo=unit('recon_sat',q,100), geo=unit('laser_sat',q,100);
    const fleet=unit('orbital_bs',p,-5000), enemy=unit('simurgh',q,5000);
    check('target layers',jet.canTarget(leo) && !jet.withinRange(leo) && !jet.canTarget(geo)
        && !jet.canTarget(enemy) && !jet.spec.bonus.orb && fleet.canTarget(geo)
        && fleet.canTarget(enemy) && jet.spec.desc.includes('静止衛星・軌道艦には届かない'));
    leo.y=jet.y;
    check('ascending satellite',jet.withinRange(leo));
    const asat=unit('killer_sat',p);
    check('ASAT',asat.canTarget(leo) && !asat.canTarget(geo) && !asat.canTarget(enemy));
    enemy.vx=3200;
    fleet.fire(enemy);
    check('beam hit',enemy.hp===enemy.maxHp-fleet.spec.atk*(1-enemy.spec.armor.energy),enemy.maxHp-enemy.hp);
    const escort=unit('guard_sat',q);
    escort.skyVis=true;
    check('escort',satDamageMul(leo)===.5);
    const gun=unit('mlrs',p), tank=unit('mbt',q,1000);
    check('minimum range',gun.withinRange(tank) && !gun.withinRange(tank,990,0));
    gun.fire(tank);
    check('salvo',Game.proj.length===6,Game.proj.length);
    for(let i=0;i<200;i++) updateProjectiles(.5);
    check('impact',tank.hp<tank.maxHp,tank.maxHp-tank.hp);
    const rifle=unit('rifleman',p), target=unit('stone_spear',q,10);
    let hits=0;
    for(let i=0;i<200;i++) {
        target.hp=target.maxHp;
        rifle.fire(target);
        updateProjectiles(.5);
        if(target.hp<target.maxHp) hits++;
    }
    check('bullet hits of 200',hits>0 && hits<200,hits);
    const priest=unit('monk',q,11);
    target.hp=10; priest.healTick(1);
    check('healing',target.hp===14 && !priest.canTarget(rifle));
    const psion=unit('psion',h,3000), victim=unit('spearman',q,3010);
    h.vis.fill(1);
    for(let i=0;i<12;i++) exoticTick(psion,.5);
    check('conversion',!psion.canTarget(rifle) && victim.owner===h);
    const queen=unit('nano_queen',p,6000), before={...p.res};
    for(let i=0;i<1680;i++) exoticTick(queen,.5);
    check('free spawn cap',Game.units.filter(u=>u.home===queen).length===6 &&
        RES.every(r=>p.res[r]===before[r]));
    check('class bonuses',unit('spearman',p).attackCd()===9*.85 && rifle.attackCd()===rifle.spec.cd &&
        unit('archer',q).range()===UNITS.archer.range*1.1 &&
        unit('horseman',q).hp===UNITS.horseman.hp*1.2 && unit('horseman',k).speed()===6*1.15);
    check('descriptions',q.c.bonus.some(s=>s.includes('投射武器を持つ射撃兵')) &&
        h.c.bonus.some(s=>s.includes('中近世から固有')) && unitEra(2,'fire_lance')===2 &&
        unitEra(2,'chukonu')===2 && !civCanUse(2,'crossbowman'));
    const tower=new Building('tower',z,8000,0,true);
    z.era=3;
    check('airfield',!tower.towerStats().aa && BLD.airfield.era===3 &&
        BLD.airfield.trains.includes('biplane'));
    z.era=4;
    check('modern tower',tower.towerStats().aa);
    const field=registerField(new Building('forcefield',q,300,0,true));
    check('interceptor ownership',fieldInterceptor(300,0,p)===field && !fieldInterceptor(300,0,q));
    const silo=new Building('silo',p,-10000,0,true);
    silo.warheads=1;
    launchNuke(silo,300,0);
    for(let i=0;i<180;i++) { updateMissiles(.5); Orbs.update(.5); }
    check('interception',!Game.missiles.length && field.up && !silo.warheads && target.alive);
    Game.fields.length=0;
    const ark=new Building('ark',p,8500,0,true);
    ark.ark={t:30};
    const net=unit('watch_net',q);
    ark.update(1);
    check('ark held',ark.ark.held && ark.ark.t===30);
    for(let i=0;i<4000 && net.alive;i++) updateNets(.5);
    ark.update(1);
    check('ark resumed',!net.alive && !ark.ark.held && ark.ark.t===29);
    return results;
}
