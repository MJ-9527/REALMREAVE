'use strict';

/* ============================================================
   角色与怪物精灵：像素素材包
   - 旧素材：96x96 / 100x100 每动作单文件序列帧（FreeCharactersAnimationsAssetPack）
   - Minifolks Humans：32x32 单张多行精灵表（idle / walk / attack / hurt / death）
   ============================================================ */

const SPRITE_BASE = 'assets/characters/';
const MONSTER_SPRITE_BASE = 'assets/monsters/basic/Basic Monster Animations/';

// crop 为角色在单帧画布中的有效区域，统一按脚底对齐绘制
const SPRITE_DEFS = {
  shield: {
    cell: 96, crop: { x: 24, y: 26, w: 52, h: 35 },
    anims: {
      idle:   { file: 'shield_idle.png',    frames: 6,  fps: 6 },
      walk:   { file: 'shield_walk.png',    frames: 8,  fps: 10 },
      attack: { file: 'shield_attack1.png', frames: 8,  fps: 14 },
      hurt:   { file: 'shield_hurt.png',    frames: 4,  fps: 12 },
      death:  { file: 'shield_death.png',    frames: 10, fps: 12 }
    }
  },
  soldier: {
    cell: 100, crop: { x: 32, y: 27, w: 50, h: 34 },
    anims: {
      idle:   { file: 'soldier_idle.png',    frames: 6, fps: 6 },
      walk:   { file: 'soldier_walk.png',    frames: 8, fps: 10 },
      attack: { file: 'soldier_attack1.png', frames: 6, fps: 14 },
      hurt:   { file: 'soldier_hurt.png',    frames: 4, fps: 12 },
      death:  { file: 'soldier_death.png',   frames: 4, fps: 10 }
    }
  },
  orc: {
    cell: 100, crop: { x: 30, y: 29, w: 48, h: 38 },
    anims: {
      idle:   { file: 'orc_idle.png',    frames: 6, fps: 6 },
      walk:   { file: 'orc_walk.png',    frames: 8, fps: 10 },
      attack: { file: 'orc_attack1.png', frames: 6, fps: 14 },
      hurt:   { file: 'orc_hurt.png',    frames: 4, fps: 12 },
      death:  { file: 'orc_death.png',   frames: 4, fps: 10 }
    }
  },
  slime: {
    cell: 96, crop: { x: 32, y: 34, w: 50, h: 27 },
    anims: {
      idle:   { file: 'slime_idle.png',    frames: 6, fps: 6 },
      walk:   { file: 'slime_walk.png',    frames: 8, fps: 10 },
      attack: { file: 'slime_attack1.png', frames: 8, fps: 14 },
      hurt:   { file: 'slime_hurt.png',    frames: 4, fps: 12 },
      death:  { file: 'slime_death.png',   frames: 10, fps: 12 }
    }
  },
  arrow: {
    cell: 32, crop: { x: 0, y: 0, w: 32, h: 32 },
    anims: { fly: { file: 'arrow.png', frames: 1, fps: 1 } }
  },
  projectiles: {
    file: 'minifolks/HumansProjectiles.png', cell: 16
  }
};

const PROJECTILE_SPRITE_FRAMES = {
  arrow: [{ x: 0, y: 0 }, { x: 16, y: 0 }],
  magic: [{ x: 0, y: 16 }, { x: 16, y: 16 }]
};

/* Minifolks Humans：32px 单张多行精灵表，row 为动画所在行 */
Object.assign(SPRITE_DEFS, {
  swordman: {
    file: 'minifolks/MiniSwordMan.png', cell: 32,
    crop: { x: 1, y: 11, w: 28, h: 20 },
    anims: {
      idle:   { row: 0, frames: 4,  fps: 6 },
      walk:   { row: 1, frames: 6,  fps: 10 },
      attack: { row: 3, frames: 6,  fps: 16 },
      hurt:   { row: 4, frames: 3,  fps: 12 },
      death:  { row: 5, frames: 4,  fps: 10 }
    }
  },
  shieldman: {
    file: 'minifolks/MiniShieldMan.png', cell: 32,
    crop: { x: 1, y: 11, w: 28, h: 20 },
    anims: {
      idle:   { row: 0, frames: 4,  fps: 6 },
      walk:   { row: 1, frames: 6,  fps: 10 },
      attack: { row: 3, frames: 6,  fps: 16 },
      hurt:   { row: 5, frames: 3,  fps: 12 },
      death:  { row: 6, frames: 4,  fps: 10 }
    }
  },
  spearman: {
    file: 'minifolks/MiniSpearMan.png', cell: 32,
    crop: { x: 7, y: 11, w: 24, h: 20 },
    anims: {
      idle:   { row: 0, frames: 4,  fps: 6 },
      walk:   { row: 1, frames: 6,  fps: 10 },
      attack: { row: 3, frames: 7,  fps: 16 },
      hurt:   { row: 4, frames: 3,  fps: 12 },
      death:  { row: 5, frames: 5,  fps: 10 }
    }
  },
  halberdman: {
    file: 'minifolks/MiniHalberdMan.png', cell: 32,
    crop: { x: 6, y: 11, w: 26, h: 20 },
    anims: {
      idle:   { row: 0, frames: 4,  fps: 6 },
      walk:   { row: 1, frames: 6,  fps: 10 },
      attack: { row: 3, frames: 6,  fps: 16 },
      hurt:   { row: 4, frames: 3,  fps: 12 },
      death:  { row: 5, frames: 5,  fps: 10 }
    }
  },
  archerman: {
    file: 'minifolks/MiniArcherMan.png', cell: 32,
    crop: { x: 7, y: 11, w: 21, h: 20 },
    anims: {
      idle:   { row: 0, frames: 4,  fps: 6 },
      walk:   { row: 1, frames: 6,  fps: 10 },
      attack: { row: 3, frames: 11, fps: 16 },
      hurt:   { row: 5, frames: 3,  fps: 12 },
      death:  { row: 6, frames: 4,  fps: 10 }
    }
  },
  crossbowman: {
    file: 'minifolks/MiniCrossBowMan.png', cell: 32,
    crop: { x: 7, y: 11, w: 20, h: 20 },
    anims: {
      idle:   { row: 0, frames: 4,  fps: 6 },
      walk:   { row: 1, frames: 6,  fps: 10 },
      attack: { row: 3, frames: 10, fps: 16 },
      hurt:   { row: 5, frames: 3,  fps: 12 },
      death:  { row: 6, frames: 4,  fps: 10 }
    }
  },
  mage: {
    file: 'minifolks/MiniMage.png', cell: 32,
    crop: { x: 4, y: 11, w: 28, h: 20 },
    anims: {
      idle:   { row: 0, frames: 4,  fps: 6 },
      walk:   { row: 1, frames: 6,  fps: 10 },
      attack: { row: 3, frames: 11, fps: 16 },
      hurt:   { row: 6, frames: 2,  fps: 12 },
      death:  { row: 7, frames: 9,  fps: 10 }
    }
  },
  archmage: {
    file: 'minifolks/MiniArchMage.png', cell: 32,
    crop: { x: 4, y: 11, w: 28, h: 20 },
    anims: {
      idle:   { row: 0, frames: 4,  fps: 6 },
      walk:   { row: 1, frames: 6,  fps: 10 },
      attack: { row: 3, frames: 11, fps: 16 },
      hurt:   { row: 7, frames: 2,  fps: 12 },
      death:  { row: 8, frames: 9,  fps: 10 }
    }
  },
  horseman: {
    file: 'minifolks/MiniHorseMan.png', cell: 32,
    crop: { x: 2, y: 3, w: 30, h: 28 }, size: 1.25,
    anims: {
      idle:   { row: 0, frames: 8, fps: 6 },
      walk:   { row: 1, frames: 6, fps: 10 },
      attack: { row: 4, frames: 7, fps: 16 },
      hurt:   { row: 5, frames: 2, fps: 12 },
      death:  { row: 6, frames: 6, fps: 10 }
    }
  },
  cavalier: {
    file: 'minifolks/MiniCavalierMan.png', cell: 32,
    crop: { x: 4, y: 3, w: 28, h: 28 }, size: 1.25,
    anims: {
      idle:   { row: 0, frames: 8, fps: 6 },
      walk:   { row: 1, frames: 6, fps: 10 },
      attack: { row: 4, frames: 7, fps: 16 },
      hurt:   { row: 5, frames: 2, fps: 12 },
      death:  { row: 6, frames: 6, fps: 10 }
    }
  },
  kingman: {
    file: 'minifolks/MiniKingMan.png', cell: 32,
    crop: { x: 3, y: 11, w: 26, h: 20 },
    anims: {
      idle:   { row: 0, frames: 4,  fps: 6 },
      walk:   { row: 1, frames: 5,  fps: 10 },
      attack: { row: 4, frames: 10, fps: 16 },
      hurt:   { row: 5, frames: 3,  fps: 12 },
      death:  { row: 6, frames: 6,  fps: 10 }
    }
  },
  princeman: {
    file: 'minifolks/MiniPrinceMan.png', cell: 32,
    crop: { x: 2, y: 11, w: 27, h: 20 },
    anims: {
      idle:   { row: 0, frames: 4,  fps: 6 },
      walk:   { row: 1, frames: 6,  fps: 10 },
      attack: { row: 3, frames: 6,  fps: 16 },
      hurt:   { row: 4, frames: 3,  fps: 12 },
      death:  { row: 5, frames: 6,  fps: 10 }
    }
  }
});

/** Basic Asset Pack：每种怪物为 16x16、横向 4 帧的动画条。 */
const BASIC_MONSTER_SPRITES = [
  { id: 'blinded_grimlock', name: '盲眼格里姆洛克', file: 'Blinded Grimlock/BlindedGrimlock.png' },
  { id: 'bloodshot_eye', name: '血眼', file: 'Bloodshot Eye/BloodshotEye.png' },
  { id: 'brawny_ogre', name: '壮硕食人魔', file: 'Brawny Ogre/BrawnyOgre.png' },
  { id: 'crimson_slaad', name: '猩红史拉蟾', file: 'Crimson Slaad/CrimsonSlaad.png' },
  { id: 'crushing_cyclops', name: '碾压独眼巨人', file: 'Crushing Cyclops/CrushingCyclops.png' },
  { id: 'death_slime', name: '死亡史莱姆', file: 'Death Slime/DeathSlime.png' },
  { id: 'fungal_myconid', name: '真菌蕈人', file: 'Fungal Myconid/FungalMyconid.png' },
  { id: 'humongous_ettin', name: '巨型双头巨人', file: 'Humongous Ettin/HumongousEttin.png' },
  { id: 'murky_slaad', name: '阴影史拉蟾', file: 'Murky Slaad/MurkySlaad.png' },
  { id: 'ochre_jelly', name: '赭黄胶质怪', file: 'Ochre Jelly/OchreJelly.png' },
  { id: 'ocular_watcher', name: '眼魔守望者', file: 'Ocular Watcher/OcularWatcher.png' },
  { id: 'red_cap', name: '红帽精怪', file: 'Red Cap/RedCap.png' },
  { id: 'shrieker_mushroom', name: '尖啸蘑菇', file: 'Shrieker Mushroom/ShriekerMushroom.png' },
  { id: 'stone_troll', name: '石巨魔', file: 'Stone Troll/StoneTroll.png' },
  { id: 'swamp_troll', name: '沼泽巨魔', file: 'Swamp Troll/SwampTroll.png' }
];

BASIC_MONSTER_SPRITES.forEach(monster => {
  SPRITE_DEFS[monster.id] = {
    base: MONSTER_SPRITE_BASE,
    file: monster.file,
    cell: 16,
    crop: { x: 0, y: 0, w: 16, h: 16 },
    anims: {
      idle: { row: 0, frames: 4, fps: 6 },
      walk: { row: 0, frames: 4, fps: 8 },
      attack: { row: 0, frames: 4, fps: 10 },
      hurt: { row: 0, frames: 4, fps: 10 },
      death: { row: 0, frames: 4, fps: 8 }
    }
  };
});

/** 英雄与小兵使用哪张精灵表 */
const HERO_SPRITE = {
  warrior: 'princeman',
  knight: 'kingman',
  archer: 'crossbowman',
  assassin: 'spearman',
  merchant: 'swordman',
  elf: 'archerman',
  barbarian: 'halberdman',
  dragon: 'archmage'
};

const SOLDIER_SPRITE = {
  '重装': { normal: 'shieldman',   elite: 'kingman' },
  '近战': { normal: 'swordman',    elite: 'halberdman' },
  '远程': { normal: 'archerman',   elite: 'crossbowman' },
  '骑兵': { normal: 'horseman',    elite: 'cavalier' },
  '法术': { normal: 'mage',        elite: 'archmage' }
};

const SPRITE_IMGS = {};
let SPRITE_LOADED = 0;
let SPRITE_TOTAL = 0;

function loadSprites(onDone) {
  const pending = [];
  for (const id in SPRITE_DEFS) {
    const def = SPRITE_DEFS[id];
    const set = SPRITE_IMGS[id] = {};
    if (def.file) {
      const img = new Image();
      img.src = (def.base || SPRITE_BASE) + def.file;
      set.sheet = img;
      pending.push(img);
      continue;
    }
    for (const name in def.anims) {
      const img = new Image();
      img.src = SPRITE_BASE + def.anims[name].file;
      set[name] = img;
      pending.push(img);
    }
  }
  SPRITE_TOTAL = pending.length;
  SPRITE_LOADED = 0;
  let left = pending.length;
  if (!left) { if (onDone) onDone(); return; }
  pending.forEach(img => {
    let counted = false;
    const tick = () => {
      if (counted) return;
      counted = true;
      SPRITE_LOADED++;
      if (--left === 0 && onDone) onDone();
    };
    if (img.complete) { tick(); return; }
    img.addEventListener('load', tick, { once: true });
    img.addEventListener('error', tick, { once: true });
  });
}

function spritesReady() { return SPRITE_TOTAL > 0 && SPRITE_LOADED >= SPRITE_TOTAL; }

/** 单位使用的精灵：英雄按 heroId，怪物按自身 sprite，其余按职业与阶级 */
function unitSpriteId(u) {
  if (u.heroId && HERO_SPRITE[u.heroId]) return HERO_SPRITE[u.heroId];
  if (u.sprite) return u.sprite;
  const m = SOLDIER_SPRITE[u.cls];
  if (m) return m[u.tier] || m.normal;
  return u.cls === '重装' ? 'shield' : 'soldier';
}

/**
 * 画一帧精灵，脚底对齐 (cx, feetY)。
 * @returns {boolean} 素材未就绪时返回 false，交由调用方画占位图形
 */
function drawSprite(ctx, id, animName, timeMs, cx, feetY, height, flip) {
  const def = SPRITE_DEFS[id];
  const set = SPRITE_IMGS[id];
  if (!def || !set) return false;
  const anim = def.anims[animName] || def.anims.idle;
  const img = def.file ? set.sheet : (set[animName] || set.idle);
  if (!img || !img.complete || !img.naturalWidth) return false;

  const t = Math.max(0, timeMs);
  const raw = Math.floor(t / 1000 * anim.fps);
  const frame = animName === 'death' ? Math.min(anim.frames - 1, raw) : raw % anim.frames;

  const c = def.crop;
  const row = anim.row || 0;
  const scale = height / c.h;
  const dw = c.w * scale;
  const dh = height;
  const dx = cx - dw / 2;
  const dy = feetY - dh;

  ctx.save();
  ctx.imageSmoothingEnabled = false;
  if (flip) {
    ctx.translate(cx, 0);
    ctx.scale(-1, 1);
    ctx.translate(-cx, 0);
  }
  ctx.drawImage(img, frame * def.cell + c.x, row * def.cell + c.y, c.w, c.h, dx, dy, dw, dh);
  ctx.restore();
  return true;
}

/** 战斗中的远程投射物（箭） */
function drawProjectiles(ctx, list, now) {
  const atlas = SPRITE_IMGS.projectiles && SPRITE_IMGS.projectiles.sheet;
  const atlasReady = atlas && atlas.complete && atlas.naturalWidth;
  const fallback = SPRITE_IMGS.arrow && SPRITE_IMGS.arrow.fly;
  const fallbackReady = fallback && fallback.complete && fallback.naturalWidth;
  for (const pr of list) {
    const p = clamp((now - pr.t0) / pr.dur, 0, 1);
    const x = pr.x1 + (pr.x2 - pr.x1) * p;
    const y = pr.y1 + (pr.y2 - pr.y1) * p - Math.sin(Math.PI * p) * 12;
    const ang = Math.atan2(pr.y2 - pr.y1, pr.x2 - pr.x1);
    const frames = PROJECTILE_SPRITE_FRAMES[pr.sprite] || PROJECTILE_SPRITE_FRAMES.arrow;
    const frame = frames[Math.floor((now - pr.t0) / 120) % frames.length];
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(ang);
    ctx.imageSmoothingEnabled = false;
    if (atlasReady) {
      ctx.drawImage(atlas, frame.x, frame.y, 16, 16, -11, -11, 22, 22);
    } else if (fallbackReady) {
      ctx.drawImage(fallback, -11, -11, 22, 22);
    } else {
      ctx.strokeStyle = '#e8d9a0';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-8, 0);
      ctx.lineTo(8, 0);
      ctx.stroke();
    }
    ctx.restore();
  }
}
