export const ART={
  player:'car_green_1', red:'car_red_1', blue:'car_blue_1', yellow:'car_yellow_1',
  direction:'arrow_white', boostArrow:'arrow_yellow', barrel:'barrel_red',
  curbRed:'barrier_red_race', curbWhite:'barrier_white_race', cone:'cone_straight',
  tree:'tree_large', shrub:'tree_small', rock:'rock1', smallRock:'rock2', tent:'tent_blue',
  lamp:'light_yellow', mark:'skidmark_short_1', stand:'tribune_full',
  grass:'land_grass01', sand:'land_sand01', asphalt:'road_asphalt10', apron:'road_asphalt01'
};
export const AUDIO={
  engine:'spaceEngineLow_002', skid:'thrusterFire_001', impact:'impactMetal_003',
  boost:'forceField_000', tick:'computerNoise_001', finish:'forceField_004', menu:'computerNoise_003'
};
export const asset=(name,extension)=>`${import.meta.env.BASE_URL}assets/${name}.${extension}`;
