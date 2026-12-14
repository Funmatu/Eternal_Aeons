() => {
    const units=Object.values(UNITS);
    const [p,q]=Game.players;
    const targets=units.map(s=>new Unit(s.id,q,0,0));
    const sources=Object.values(BLD);
    for(const b of sources) if(new Set(b.trains).size!==b.trains.length) throw Error('duplicate '+b.id);
    const records=units.map(s=>{
        const facilities=sources.filter(b=>b.trains.includes(s.id));
        const category=s.hidden?'debug':s.civ===9?'wild':s.era>90?'summon':
            s.nuke||s.orbit==='strike'?'strategic':s.sat?'satellite':s.cap?'transport':
            s.gather||s.fisher?'civilian':!s.atk?'support':'combat';
        const variants=[];
        for(const owner of Game.players) {
            owner.era=6;
            const train=facilities.filter(b=>Building.prototype.canTrain.call({owner,built:true,spec:b},s.id));
            if (!train.length) continue;
            const u=new Unit(s.id,owner,0,0);
            const c=cost(owner.unitCost(s.id)), dps=s.atk*(s.salvo||1)/u.attackCd();
            const ehp=u.maxHp/Math.max(.04,1-(s.armor.energy||0)), power=Math.sqrt(dps*ehp);
            variants.push({civ:owner.id,era:Math.max(unitEra(owner.civ,s.id),Math.min(...train.map(b=>b.era))),
                hp:u.maxHp,range:u.range(),speed:u.speed(),cd:u.attackCd(),cost:round(c),dps:round(dps),
                energyHp:round(ehp),efficiency:[c,s.pop,s.time].map(x=>x?round(power/x):null)});
        }
        const src=new Unit(s.id,p,0,0);
        return {id:s.id,category,cls:s.cls,facilities:facilities.map(b=>b.id),cost:s.cost,time:s.time,
            pop:s.pop,armor:s.armor,bonus:s.bonus,damage:s.dmg,sight:s.sight,min:s.minRange,
            projectile:s.proj,salvo:s.salvo||1,splash:s.splash,variants,
            can:targets.map(t=>Number(src.canTarget(t))).join('')};
    });
    const ages=Game.players.map(owner=>ERAS.slice(1).map(e=>{
        owner.era=e.id-1;
        return {cost:owner.eraCost(),seconds:e.time*(owner.mods().eraTime||1)};
    }));
    return {replacement:SUPERSEDE,ages,records};
}
