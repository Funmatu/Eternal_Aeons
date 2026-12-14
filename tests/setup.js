async ({common, era=0}) => {
    Game.paused = true;
    if (common) {
        const generate = generateTheater;
        generateTheater = (_, ...args) => generate('japan', ...args);
        CIV_PERSONA.fill('BALANCED');
    }
    // Keep game initialization and spatial indices, skip scene decoration.
    buildSky = buildTerrain = buildFarTerrain = buildWater = buildClouds =
        buildRain = buildTrees = buildNodeVisuals = buildBridgeMeshes = showTheater = () => {};
    Sound.init = Sound.play = () => {};
    for (const k in Effects) if (typeof Effects[k] === 'function') Effects[k] = () => {};
    UnitRender.alloc = () => 0;
    UnitRender.release = () => {};
    await startGame({civ:0, diff:1, era, res:0, win:'all', diplo:'hostile', spec:true});
    window.cost = c => (c.food||0)+(c.wood||0)+1.3*(c.gold||0)+1.2*(c.stone||0);
    window.round = x => Math.round(x*1000)/1000;
}
