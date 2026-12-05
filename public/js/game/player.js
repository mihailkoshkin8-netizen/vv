/**
 * Builds the runner character out of simple boxes/spheres. The returned group
 * is added to the scene by the Game; `parts` are animated by the game loop.
 */
export function buildPlayer(skinId = 'default') {
  const T = window.THREE;
  const group = new T.Group();

  const isGold = String(skinId).includes('gold');
  const baseSkin = String(skinId).replace('_gold', '');

  const goldMat = () => new T.MeshLambertMaterial({ color: 0xffd700, emissive: 0x664400 });

  const skinMatDefault = new T.MeshLambertMaterial({ color: 0xe0ac8a });
  const hairMatDefault = new T.MeshLambertMaterial({ color: 0x2a1a0a });
  const shirtMat = new T.MeshLambertMaterial({ color: 0xffffff });
  const sweaterMat = new T.MeshLambertMaterial({ color: 0x1a2a4a });
  const tieMat = new T.MeshLambertMaterial({ color: 0x111122 });
  const pantsMat = new T.MeshLambertMaterial({ color: 0x1a1a2a });
  const shoeMat = new T.MeshLambertMaterial({ color: 0x222222 });
  const bagMat = new T.MeshLambertMaterial({ color: 0x1a1a2a });
  const strapMat = new T.MeshLambertMaterial({ color: 0xdd3333 });
  const darkSkinMat = new T.MeshLambertMaterial({ color: 0x6b4a3a });
  const darkHairMat = new T.MeshLambertMaterial({ color: 0x1a1008 });
  const chainMat = new T.MeshLambertMaterial({ color: 0xffcc00, emissive: 0x664400 });
  const manSkinMat = new T.MeshLambertMaterial({ color: 0x5c4033 });
  const manHairMat = new T.MeshLambertMaterial({ color: 0x111111 });
  const hoodieBlackMat = new T.MeshLambertMaterial({ color: 0x1a1a1a });
  const hoodieGrayMat = new T.MeshLambertMaterial({ color: 0x666666 });
  const stringMat = new T.MeshLambertMaterial({ color: 0x111111 });

  let bodyColor;
  let hairColor;
  let skinColor;
  let isSchool = false;
  let isGolda = false;
  let isMan = false;

  if (baseSkin === 'default') {
    isSchool = true;
    bodyColor = isGold ? goldMat() : sweaterMat;
    hairColor = isGold ? goldMat() : hairMatDefault;
    skinColor = isGold ? goldMat() : skinMatDefault;
  } else if (baseSkin === 'golda') {
    isGolda = true;
    skinColor = isGold ? goldMat() : darkSkinMat;
    bodyColor = skinColor;
    hairColor = isGold ? goldMat() : darkHairMat;
  } else if (baseSkin === 'man') {
    isMan = true;
    skinColor = isGold ? goldMat() : manSkinMat;
    hairColor = isGold ? goldMat() : manHairMat;
    bodyColor = isGold ? goldMat() : hoodieBlackMat;
  } else {
    isSchool = true;
    bodyColor = sweaterMat;
    hairColor = hairMatDefault;
    skinColor = skinMatDefault;
  }

  const torso = new T.Mesh(new T.BoxGeometry(0.75, 0.95, 0.38), bodyColor);
  torso.position.y = 1.45;
  torso.castShadow = true;
  group.add(torso);

  if (isSchool) {
    const collar = new T.Mesh(new T.BoxGeometry(0.6, 0.12, 0.36), isGold ? bodyColor : shirtMat);
    collar.position.y = 1.93;
    collar.castShadow = true;
    group.add(collar);

    const tie = new T.Mesh(new T.BoxGeometry(0.1, 0.5, 0.04), isGold ? bodyColor : tieMat);
    tie.position.set(0, 1.7, 0.2);
    group.add(tie);

    const tieKnot = new T.Mesh(new T.BoxGeometry(0.12, 0.1, 0.05), isGold ? bodyColor : tieMat);
    tieKnot.position.set(0, 1.92, 0.2);
    group.add(tieKnot);

    const bag = new T.Mesh(new T.BoxGeometry(0.55, 0.7, 0.25), isGold ? bodyColor : bagMat);
    bag.position.set(0, 1.5, -0.32);
    bag.castShadow = true;
    group.add(bag);

    const strapGeo = new T.BoxGeometry(0.08, 0.7, 0.04);
    const strapL = new T.Mesh(strapGeo, isGold ? bodyColor : strapMat);
    strapL.position.set(-0.25, 1.6, 0.2);
    const strapR = new T.Mesh(strapGeo, isGold ? bodyColor : strapMat);
    strapR.position.set(0.25, 1.6, 0.2);
    group.add(strapL, strapR);
  } else if (isGolda) {
    for (let i = 0; i < 9; i++) {
      const angle = (i / 9) * Math.PI * 2;
      const ring = new T.Mesh(new T.TorusGeometry(0.035, 0.012, 6, 10), isGold ? bodyColor : chainMat);
      ring.position.set(Math.cos(angle) * 0.12, 1.75 + Math.sin(angle) * 0.12, 0.19);
      ring.rotation.x = Math.PI / 2;
      group.add(ring);
    }
    const pendant = new T.Mesh(new T.CylinderGeometry(0.04, 0.04, 0.06, 8), isGold ? bodyColor : chainMat);
    pendant.position.set(0, 1.62, 0.19);
    group.add(pendant);
  } else if (isMan) {
    const hood = new T.Mesh(new T.BoxGeometry(0.65, 0.25, 0.4), bodyColor);
    hood.position.set(0, 1.9, -0.05);
    group.add(hood);

    const grayStripe = new T.Mesh(new T.BoxGeometry(0.76, 0.3, 0.39), isGold ? bodyColor : hoodieGrayMat);
    grayStripe.position.set(0, 1.15, 0);
    group.add(grayStripe);

    const stringGeo = new T.BoxGeometry(0.03, 0.25, 0.03);
    const stringL = new T.Mesh(stringGeo, isGold ? bodyColor : stringMat);
    stringL.position.set(-0.1, 1.75, 0.2);
    const stringR = new T.Mesh(stringGeo, isGold ? bodyColor : stringMat);
    stringR.position.set(0.1, 1.75, 0.2);
    group.add(stringL, stringR);
  }

  const head = new T.Mesh(new T.SphereGeometry(0.3, 16, 16), skinColor);
  head.position.y = 2.22;
  head.castShadow = true;
  group.add(head);

  const hair = new T.Mesh(new T.SphereGeometry(0.32, 16, 16, 0, Math.PI * 2, 0, Math.PI / 2.2), hairColor);
  hair.position.y = 2.27;
  group.add(hair);

  const earGeo = new T.SphereGeometry(0.06, 8, 8);
  const earL = new T.Mesh(earGeo, skinColor);
  earL.position.set(-0.3, 2.2, 0);
  const earR = new T.Mesh(earGeo, skinColor);
  earR.position.set(0.3, 2.2, 0);
  group.add(earL, earR);

  const eyeGeo = new T.SphereGeometry(0.04, 8, 8);
  const eyeMat = new T.MeshLambertMaterial({ color: 0x111111 });
  const eyeL = new T.Mesh(eyeGeo, eyeMat);
  eyeL.position.set(-0.1, 2.24, 0.27);
  const eyeR = new T.Mesh(eyeGeo, eyeMat);
  eyeR.position.set(0.1, 2.24, 0.27);
  group.add(eyeL, eyeR);

  const makeArm = (side) => {
    const arm = new T.Group();
    const upper = new T.Mesh(new T.BoxGeometry(0.18, 0.65, 0.18), bodyColor);
    upper.position.y = -0.32;
    upper.castShadow = true;
    const hand = new T.Mesh(new T.SphereGeometry(0.11, 8, 8), skinColor);
    hand.position.y = -0.7;
    arm.add(upper, hand);
    arm.position.set(side * 0.48, 1.8, 0);
    group.add(arm);
    return arm;
  };

  const makeLeg = (side) => {
    const leg = new T.Group();
    const thigh = new T.Mesh(new T.BoxGeometry(0.22, 0.85, 0.22), isGold ? bodyColor : pantsMat);
    thigh.position.y = -0.42;
    thigh.castShadow = true;
    const shoe = new T.Mesh(new T.BoxGeometry(0.28, 0.15, 0.42), isGold ? bodyColor : shoeMat);
    shoe.position.set(0, -0.9, 0.08);
    shoe.castShadow = true;
    leg.add(thigh, shoe);
    leg.position.set(side * 0.18, 0.9, 0);
    group.add(leg);
    return leg;
  };

  const armL = makeArm(-1);
  const armR = makeArm(1);
  const legL = makeLeg(-1);
  const legR = makeLeg(1);

  group.traverse((object) => {
    if (object.isMesh) object.castShadow = true;
  });

  return { group, armL, armR, legL, legR };
}
