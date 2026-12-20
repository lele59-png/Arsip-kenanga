import type { Direction, DoorDef, GhostEntity, InteractableObj, TileType } from './types';
import { TILE_SIZE } from './worldData';

// Deterministic hash for subtle tile texture variance
function hash(x: number, y: number): number {
  let n = x * 374761393 + y * 668265263;
  n = (n ^ (n >> 13)) * 1274126177;
  return (n ^ (n >> 16)) >>> 0;
}

export function drawTile(
  ctx: CanvasRenderingContext2D,
  tile: TileType,
  tx: number,
  ty: number,
  time: number,
): void {
  const x = tx * TILE_SIZE;
  const y = ty * TILE_SIZE;
  const h = hash(tx, ty);

  switch (tile) {
    case 0:
      ctx.fillStyle = '#07060a';
      ctx.fillRect(x, y, 16, 16);
      return;

    case 1: {
      // Rich aged wood plank floor
      ctx.fillStyle = h % 3 === 0 ? '#2f2018' : '#2a1d16';
      ctx.fillRect(x, y, 16, 16);
      // Plank seams
      ctx.fillStyle = '#1b120e';
      ctx.fillRect(x, y + 3, 16, 1);
      ctx.fillRect(x, y + 7, 16, 1);
      ctx.fillRect(x, y + 11, 16, 1);
      ctx.fillRect(x, y + 15, 16, 1);
      // Vertical joint offsets
      ctx.fillRect(x + ((h % 10) + 2), y, 1, 3);
      ctx.fillRect(x + (((h >> 3) % 10) + 4), y + 4, 1, 3);
      ctx.fillRect(x + (((h >> 5) % 9) + 1), y + 8, 1, 3);
      ctx.fillRect(x + (((h >> 7) % 10) + 3), y + 12, 1, 3);
      // Subtle grain highlight
      ctx.fillStyle = '#3c2a1f';
      ctx.fillRect(x + 2, y + 1, 4, 1);
      ctx.fillRect(x + 9, y + 9, 4, 1);
      return;
    }

    case 2: {
      // Worn corridor floorboards (cooler, duskier)
      ctx.fillStyle = h % 2 === 0 ? '#251e1e' : '#211b1b';
      ctx.fillRect(x, y, 16, 16);
      ctx.fillStyle = '#141011';
      ctx.fillRect(x, y + 4, 16, 1);
      ctx.fillRect(x, y + 9, 16, 1);
      ctx.fillRect(x, y + 14, 16, 1);
      ctx.fillRect(x + ((h % 12) + 2), y, 1, 4);
      ctx.fillRect(x + (((h >> 4) % 10) + 1), y + 5, 1, 4);
      // Occasional dust pixel
      if (h % 5 === 0) {
        ctx.fillStyle = '#322929';
        ctx.fillRect(x + (h % 13), y + ((h >> 2) % 13), 2, 1);
      }
      return;
    }

    case 3: {
      // Crimson vintage runner carpet
      ctx.fillStyle = '#4b1c24';
      ctx.fillRect(x, y, 16, 16);
      ctx.fillStyle = '#5c232d';
      ctx.fillRect(x + 1, y + 1, 14, 14);
      // Gold/faded woven motif
      ctx.fillStyle = '#755032';
      ctx.fillRect(x + 7, y + 3, 2, 2);
      ctx.fillRect(x + 7, y + 11, 2, 2);
      ctx.fillRect(x + 3, y + 7, 2, 2);
      ctx.fillRect(x + 11, y + 7, 2, 2);
      ctx.fillStyle = '#361319';
      ctx.fillRect(x + 6, y + 6, 4, 4);
      ctx.fillStyle = '#8b6340';
      ctx.fillRect(x + 7, y + 7, 2, 2);
      return;
    }

    case 4: {
      // Utility / stair stone slabs
      ctx.fillStyle = '#25262d';
      ctx.fillRect(x, y, 16, 16);
      ctx.fillStyle = '#18191e';
      ctx.fillRect(x, y + 7, 16, 1);
      ctx.fillRect(x, y + 15, 16, 1);
      ctx.fillRect(x + 7, y, 1, 7);
      ctx.fillRect(x + 15, y + 8, 1, 7);
      ctx.fillStyle = '#31333d';
      ctx.fillRect(x + 1, y + 1, 5, 1);
      ctx.fillRect(x + 9, y + 9, 5, 1);
      if (h % 4 === 0) {
        ctx.fillStyle = '#1c1d24';
        ctx.fillRect(x + 3, y + 3, 2, 2);
      }
      return;
    }

    case 5: {
      // Wall top cap / thick masonry
      ctx.fillStyle = '#131018';
      ctx.fillRect(x, y, 16, 16);
      ctx.fillStyle = '#1e1925';
      ctx.fillRect(x, y + 1, 16, 3);
      ctx.fillStyle = '#292233';
      ctx.fillRect(x + (h % 8), y + 1, 4, 1);
      ctx.fillStyle = '#0d0b11';
      ctx.fillRect(x, y + 14, 16, 2);
      return;
    }

    case 6: {
      // Aged Victorian green-slate wallpaper front face
      ctx.fillStyle = '#212628';
      ctx.fillRect(x, y, 16, 16);
      // Stripes
      ctx.fillStyle = '#282f31';
      ctx.fillRect(x + 2, y, 2, 11);
      ctx.fillRect(x + 8, y, 2, 11);
      ctx.fillRect(x + 14, y, 2, 11);
      // Baseboard trim
      ctx.fillStyle = '#35261e';
      ctx.fillRect(x, y + 11, 16, 2);
      ctx.fillStyle = '#1b120e';
      ctx.fillRect(x, y + 13, 16, 3);
      // Top shadow molding
      ctx.fillStyle = '#141719';
      ctx.fillRect(x, y, 16, 2);
      if (h % 6 === 0) {
        // Subtle peel / crack
        ctx.fillStyle = '#191414';
        ctx.fillRect(x + 5, y + 4, 1, 4);
        ctx.fillRect(x + 6, y + 7, 1, 2);
      }
      return;
    }

    case 7:
    case 8: {
      // Door threshold tile
      ctx.fillStyle = '#261c17';
      ctx.fillRect(x, y, 16, 16);
      ctx.fillStyle = '#16100d';
      ctx.fillRect(x, y + 14, 16, 2);
      if (tile === 8) {
        ctx.fillStyle = '#3c2c22';
        ctx.fillRect(x + 1, y + 1, 14, 13);
        ctx.fillStyle = '#1d1410';
        ctx.fillRect(x, y, 1, 16);
        ctx.fillRect(x + 15, y, 1, 16);
      }
      return;
    }

    case 9: {
      // Tall moonlit rain window
      ctx.fillStyle = '#1e1925';
      ctx.fillRect(x, y, 16, 16);
      ctx.fillStyle = '#0e1624';
      ctx.fillRect(x + 2, y + 1, 12, 12);
      // Moonlight tint
      ctx.fillStyle = '#243652';
      ctx.fillRect(x + 3, y + 2, 10, 10);
      // Crossbars
      ctx.fillStyle = '#1b151e';
      ctx.fillRect(x + 7, y + 1, 2, 12);
      ctx.fillRect(x + 2, y + 6, 12, 2);
      // Rain streak animation
      const drop = Math.floor(time * 28 + (h % 10)) % 10;
      ctx.fillStyle = '#6c90ba';
      ctx.fillRect(x + 4, y + 2 + drop, 1, 2);
      ctx.fillRect(x + 10, y + 2 + ((drop + 5) % 9), 1, 2);
      // Sill
      ctx.fillStyle = '#3b2c25';
      ctx.fillRect(x + 1, y + 13, 14, 2);
      return;
    }

    case 10: {
      // Cracked basement stone
      ctx.fillStyle = '#1b1920';
      ctx.fillRect(x, y, 16, 16);
      ctx.fillStyle = '#110f15';
      ctx.fillRect(x, y + 8, 16, 1);
      ctx.fillRect(x + 8, y, 1, 8);
      ctx.fillRect(x + 3, y + 9, 1, 7);
      if (h % 3 === 0) {
        ctx.fillStyle = '#25212c';
        ctx.fillRect(x + 2, y + 2, 4, 2);
        ctx.fillRect(x + 10, y + 11, 3, 2);
      }
      return;
    }

    case 11: {
      // Ritual chalk stone floor
      ctx.fillStyle = '#1f1a24';
      ctx.fillRect(x, y, 16, 16);
      const pulse = 0.45 + 0.35 * Math.sin(time * 2.5 + tx + ty);
      ctx.fillStyle = `rgba(176, 62, 82, ${pulse.toFixed(2)})`;
      if ((tx + ty) % 2 === 0) {
        ctx.fillRect(x + 3, y + 7, 10, 1);
        ctx.fillRect(x + 7, y + 3, 1, 10);
      } else {
        ctx.fillRect(x + 6, y + 6, 4, 1);
        ctx.fillRect(x + 6, y + 9, 4, 1);
      }
      return;
    }
  }
}

export function drawDoor(
  ctx: CanvasRenderingContext2D,
  door: DoorDef,
  unlockedVisual: boolean,
): void {
  if (!door.locked || unlockedVisual) return;
  const x = door.tx * TILE_SIZE;
  const y = door.ty * TILE_SIZE;
  // Iron-banded wooden door
  ctx.fillStyle = '#3a2218';
  ctx.fillRect(x, y + 1, 16, 14);
  ctx.fillStyle = '#26150e';
  ctx.fillRect(x + 2, y + 3, 5, 10);
  ctx.fillRect(x + 9, y + 3, 5, 10);
  // Metal lock bar
  ctx.fillStyle = '#606673';
  ctx.fillRect(x, y + 6, 16, 2);
  // Brass keyhole
  ctx.fillStyle = '#c89a4a';
  ctx.fillRect(x + 7, y + 6, 2, 4);
  ctx.fillStyle = '#140f0b';
  ctx.fillRect(x + 7, y + 7, 1, 2);
}

export function drawProp(
  ctx: CanvasRenderingContext2D,
  obj: InteractableObj,
  time: number,
  uvRevealAlpha: number,
  solved: boolean,
): void {
  if (obj.oneShot && obj.activated) return;

  const x = obj.tx * TILE_SIZE;
  const y = obj.ty * TILE_SIZE;
  const w = (obj.w ?? 1) * TILE_SIZE;

  // UV-hidden decals only draw when revealed by UV beam (or faint shimmer)
  if (obj.requiresUV && uvRevealAlpha <= 0.04) {
    if (obj.kind === 'portrait') {
      // Portrait itself is still visible; only UV rune glows on top
    } else {
      return;
    }
  }

  switch (obj.kind) {
    case 'clock': {
      // Tall antique grandfather clock
      ctx.fillStyle = 'rgba(0,0,0,0.45)';
      ctx.fillRect(x + 2, y + 13, 12, 4);
      ctx.fillStyle = '#3e2417';
      ctx.fillRect(x + 2, y - 6, 12, 21);
      ctx.fillStyle = '#5c3621';
      ctx.fillRect(x + 3, y - 5, 10, 19);
      // Clock face
      ctx.fillStyle = '#dfd4b8';
      ctx.fillRect(x + 4, y - 3, 8, 7);
      ctx.fillStyle = '#1e1612';
      // Hands (golden glow when solved)
      ctx.fillStyle = solved ? '#d9a05b' : '#1e1612';
      ctx.fillRect(x + 7, y - 2, 1, 3);
      ctx.fillRect(x + 7, y, 3, 1);
      // Pendulum window
      ctx.fillStyle = '#160d09';
      ctx.fillRect(x + 5, y + 6, 6, 7);
      const swing = Math.round(Math.sin(time * (solved ? 3.5 : 0.8)) * (solved ? 2 : 0));
      ctx.fillStyle = '#c89b4b';
      ctx.fillRect(x + 7 + swing, y + 7, 2, 4);
      break;
    }

    case 'piano': {
      // Grand pixel-art antique piano (2 tiles wide)
      ctx.fillStyle = 'rgba(0,0,0,0.5)';
      ctx.fillRect(x + 1, y + 13, w - 2, 4);
      ctx.fillStyle = '#141016';
      ctx.fillRect(x + 1, y - 2, w - 2, 16);
      ctx.fillStyle = '#2a222b';
      ctx.fillRect(x + 2, y - 1, w - 4, 8);
      // White keys
      ctx.fillStyle = '#e5dfcf';
      ctx.fillRect(x + 3, y + 8, w - 6, 4);
      // Black keys
      ctx.fillStyle = '#120f14';
      for (let kx = 5; kx < w - 5; kx += 4) {
        ctx.fillRect(x + kx, y + 8, 2, 2);
      }
      // Subtle glow if solved
      if (solved) {
        ctx.fillStyle = '#d9a05b';
        ctx.fillRect(x + 14, y + 2, 4, 2);
      }
      break;
    }

    case 'bookshelf': {
      ctx.fillStyle = 'rgba(0,0,0,0.45)';
      ctx.fillRect(x, y + 13, w, 4);
      ctx.fillStyle = '#331e14';
      ctx.fillRect(x, y - 4, w, 18);
      ctx.fillStyle = '#1d100a';
      ctx.fillRect(x + 2, y - 2, w - 4, 5);
      ctx.fillRect(x + 2, y + 5, w - 4, 5);
      // Colorful aged book spines
      const colors = ['#782e2e', '#325243', '#424768', '#8c6936', '#5c3c4f'];
      for (let bx = 3; bx < w - 3; bx += 3) {
        ctx.fillStyle = colors[(bx + obj.tx) % colors.length];
        ctx.fillRect(x + bx, y - 1, 2, 4);
        ctx.fillStyle = colors[(bx + obj.ty + 2) % colors.length];
        ctx.fillRect(x + bx, y + 6, 2, 4);
      }
      break;
    }

    case 'desk':
    case 'table': {
      ctx.fillStyle = 'rgba(0,0,0,0.42)';
      ctx.fillRect(x + 1, y + 12, w - 2, 4);
      ctx.fillStyle = '#4a2e1d';
      ctx.fillRect(x + 1, y + 2, w - 2, 10);
      ctx.fillStyle = '#633e27';
      ctx.fillRect(x + 2, y + 3, w - 4, 6);
      // Paper / book on desk
      ctx.fillStyle = '#dfd5c0';
      ctx.fillRect(x + 4, y + 4, 5, 4);
      ctx.fillStyle = '#735a42';
      ctx.fillRect(x + 5, y + 5, 3, 1);
      // Legs
      ctx.fillStyle = '#29180f';
      ctx.fillRect(x + 2, y + 12, 2, 3);
      ctx.fillRect(x + w - 4, y + 12, 2, 3);
      break;
    }

    case 'bed': {
      // Iron orphanage bed
      ctx.fillStyle = 'rgba(0,0,0,0.45)';
      ctx.fillRect(x + 1, y + 14, 14, 3);
      ctx.fillStyle = '#4d5059';
      ctx.fillRect(x + 1, y - 2, 14, 16);
      ctx.fillStyle = '#2d2f36';
      ctx.fillRect(x + 2, y - 1, 12, 2);
      // Pillow
      ctx.fillStyle = '#d3cbbd';
      ctx.fillRect(x + 3, y + 2, 10, 4);
      // Blanket
      ctx.fillStyle = '#465261';
      ctx.fillRect(x + 2, y + 6, 12, 8);
      ctx.fillStyle = '#5c6a7d';
      ctx.fillRect(x + 2, y + 6, 12, 2);
      break;
    }

    case 'portrait': {
      // Victorian wall portrait
      ctx.fillStyle = '#6e4e2a';
      ctx.fillRect(x + 2, y - 12, 12, 11);
      ctx.fillStyle = '#1f2326';
      ctx.fillRect(x + 4, y - 10, 8, 7);
      // Silhouette face
      ctx.fillStyle = '#9e8f84';
      ctx.fillRect(x + 6, y - 9, 4, 4);
      ctx.fillStyle = '#141114';
      ctx.fillRect(x + 7, y - 8, 1, 1);
      ctx.fillRect(x + 9, y - 8, 1, 1);
      if (obj.requiresUV && uvRevealAlpha > 0.05) {
        ctx.save();
        ctx.globalAlpha = uvRevealAlpha;
        ctx.fillStyle = '#b48bff';
        ctx.fillRect(x + 4, y - 1, 2, 4);
        ctx.fillRect(x + 8, y - 1, 2, 4);
        ctx.restore();
      }
      break;
    }

    case 'safe': {
      ctx.fillStyle = 'rgba(0,0,0,0.45)';
      ctx.fillRect(x + 2, y + 13, 12, 3);
      ctx.fillStyle = '#2f333a';
      ctx.fillRect(x + 2, y + 1, 12, 13);
      ctx.fillStyle = '#4a505c';
      ctx.fillRect(x + 3, y + 2, 10, 11);
      // Rotary dial
      ctx.fillStyle = solved ? '#64d191' : '#d9a05b';
      ctx.fillRect(x + 6, y + 5, 4, 4);
      ctx.fillStyle = '#1b1d21';
      ctx.fillRect(x + 7, y + 6, 2, 2);
      break;
    }

    case 'breaker': {
      ctx.fillStyle = '#2b2e35';
      ctx.fillRect(x + 2, y - 8, 12, 20);
      ctx.fillStyle = '#444a55';
      ctx.fillRect(x + 3, y - 7, 10, 18);
      // LED indicator
      const blink = Math.sin(time * 6) > 0;
      ctx.fillStyle = solved ? '#4fd18b' : blink ? '#e04f4f' : '#5e1e1e';
      ctx.fillRect(x + 6, y - 5, 4, 2);
      // Switch levers
      ctx.fillStyle = '#181a1f';
      ctx.fillRect(x + 4, y - 1, 8, 8);
      ctx.fillStyle = solved ? '#4fd18b' : '#c79b52';
      ctx.fillRect(x + 5, y + 1, 2, 4);
      ctx.fillRect(x + 9, y + 1, 2, 4);
      break;
    }

    case 'candle': {
      // Safe-zone warm oil lamp / candle stand
      ctx.fillStyle = 'rgba(0,0,0,0.4)';
      ctx.fillRect(x + 4, y + 12, 8, 4);
      ctx.fillStyle = '#3b2419';
      ctx.fillRect(x + 5, y + 6, 6, 8);
      ctx.fillStyle = '#c89b4b';
      ctx.fillRect(x + 6, y + 3, 4, 4);
      // Flickering flame
      const fl = Math.round(Math.sin(time * 14 + obj.tx) * 1);
      ctx.fillStyle = '#ffcb6b';
      ctx.fillRect(x + 7, y - 1 + fl, 2, 4);
      ctx.fillStyle = '#fff3cf';
      ctx.fillRect(x + 7, y + 1, 2, 2);
      break;
    }

    case 'fireplace': {
      ctx.fillStyle = '#2d292d';
      ctx.fillRect(x - 4, y - 8, 24, 22);
      ctx.fillStyle = '#403940';
      ctx.fillRect(x - 2, y - 6, 20, 4);
      ctx.fillStyle = '#120e12';
      ctx.fillRect(x + 2, y + 2, 12, 11);
      // Embers
      const f = Math.round(Math.sin(time * 12) * 1);
      ctx.fillStyle = '#b84226';
      ctx.fillRect(x + 3, y + 7 + f, 10, 5 - f);
      ctx.fillStyle = '#f2a449';
      ctx.fillRect(x + 5, y + 8, 6, 4);
      ctx.fillStyle = '#ffe59c';
      ctx.fillRect(x + 6, y + 10, 4, 2);
      break;
    }

    case 'mirror': {
      ctx.fillStyle = '#604a30';
      ctx.fillRect(x + 3, y - 10, 10, 20);
      ctx.fillStyle = '#3d4c5c';
      ctx.fillRect(x + 5, y - 8, 6, 16);
      // Glass shine + crack
      ctx.fillStyle = '#89a3bd';
      ctx.fillRect(x + 6, y - 7, 1, 6);
      ctx.fillStyle = '#1b2029';
      ctx.fillRect(x + 8, y - 2, 1, 5);
      ctx.fillRect(x + 7, y + 1, 1, 3);
      break;
    }

    case 'crate': {
      ctx.fillStyle = 'rgba(0,0,0,0.45)';
      ctx.fillRect(x + 1, y + 13, 14, 3);
      ctx.fillStyle = '#523824';
      ctx.fillRect(x + 1, y + 1, 14, 13);
      ctx.fillStyle = '#332215';
      ctx.fillRect(x + 2, y + 2, 12, 11);
      ctx.fillStyle = '#66462e';
      ctx.fillRect(x + 2, y + 2, 12, 2);
      ctx.fillRect(x + 2, y + 11, 12, 2);
      ctx.fillRect(x + 6, y + 4, 2, 7);
      break;
    }

    case 'altar': {
      // Grand ritual stone altar
      ctx.fillStyle = 'rgba(0,0,0,0.55)';
      ctx.fillRect(x - 2, y + 13, w + 4, 5);
      ctx.fillStyle = '#2d2833';
      ctx.fillRect(x, y, w, 14);
      ctx.fillStyle = '#433b4c';
      ctx.fillRect(x + 1, y + 1, w - 2, 6);
      // Crimson cloth runner
      ctx.fillStyle = '#73212c';
      ctx.fillRect(x + 10, y + 1, 12, 12);
      ctx.fillStyle = '#d9a05b';
      ctx.fillRect(x + 15, y + 3, 2, 7);
      ctx.fillRect(x + 13, y + 5, 6, 2);
      // Twin candles on altar
      const fl = Math.round(Math.sin(time * 13) * 1);
      ctx.fillStyle = '#ffcb6b';
      ctx.fillRect(x + 4, y - 3 + fl, 2, 3);
      ctx.fillRect(x + w - 6, y - 3 - fl, 2, 3);
      break;
    }

    case 'bench': {
      ctx.fillStyle = '#3f281b';
      ctx.fillRect(x + 1, y + 4, 14, 9);
      ctx.fillStyle = '#573724';
      ctx.fillRect(x + 2, y + 5, 12, 4);
      ctx.fillStyle = '#26170f';
      ctx.fillRect(x + 2, y + 13, 2, 2);
      ctx.fillRect(x + 12, y + 13, 2, 2);
      break;
    }

    case 'gramophone': {
      ctx.fillStyle = '#402619';
      ctx.fillRect(x + 3, y + 6, 10, 8);
      ctx.fillStyle = '#18141a';
      ctx.fillRect(x + 4, y + 4, 8, 2);
      // Brass horn
      ctx.fillStyle = '#b88d42';
      ctx.fillRect(x + 6, y - 2, 5, 6);
      ctx.fillStyle = '#e0bc6f';
      ctx.fillRect(x + 7, y - 4, 6, 3);
      break;
    }

    case 'front_door': {
      ctx.fillStyle = '#381e16';
      ctx.fillRect(x, y + 2, w, 14);
      ctx.fillStyle = '#24120c';
      ctx.fillRect(x + 3, y + 4, 10, 10);
      ctx.fillRect(x + 19, y + 4, 10, 10);
      // Glowing chains locking exit
      ctx.fillStyle = '#8b8d99';
      ctx.fillRect(x + 2, y + 8, w - 4, 2);
      ctx.fillStyle = '#d95757';
      ctx.fillRect(x + 14, y + 7, 4, 4);
      break;
    }

    case 'uv_stain': {
      ctx.save();
      ctx.globalAlpha = Math.max(0.25, uvRevealAlpha);
      ctx.fillStyle = '#b98cff';
      ctx.fillRect(x + 3, y + 5, 10, 2);
      ctx.fillRect(x + 5, y + 8, 6, 2);
      ctx.fillStyle = '#e8d6ff';
      ctx.fillRect(x + 6, y + 5, 2, 2);
      ctx.fillRect(x + 9, y + 8, 2, 1);
      ctx.restore();
      break;
    }

    case 'paper': {
      const bob = Math.round(Math.sin(time * 4 + obj.tx) * 1);
      ctx.fillStyle = '#e8dec6';
      ctx.fillRect(x + 4, y + 5 + bob, 8, 9);
      ctx.fillStyle = '#9c8b70';
      ctx.fillRect(x + 5, y + 7 + bob, 6, 1);
      ctx.fillRect(x + 5, y + 9 + bob, 5, 1);
      ctx.fillRect(x + 5, y + 11 + bob, 4, 1);
      break;
    }

    case 'battery': {
      const bob = Math.round(Math.sin(time * 5 + obj.tx) * 1);
      ctx.fillStyle = '#2d3138';
      ctx.fillRect(x + 5, y + 5 + bob, 6, 8);
      ctx.fillStyle = '#e8b956';
      ctx.fillRect(x + 5, y + 6 + bob, 6, 3);
      ctx.fillStyle = '#d1d5db';
      ctx.fillRect(x + 7, y + 3 + bob, 2, 2);
      break;
    }

    case 'pill': {
      const bob = Math.round(Math.sin(time * 4.5 + obj.ty) * 1);
      ctx.fillStyle = '#e8dfd5';
      ctx.fillRect(x + 5, y + 6 + bob, 6, 7);
      ctx.fillStyle = '#d15a5a';
      ctx.fillRect(x + 5, y + 4 + bob, 6, 2);
      ctx.fillStyle = '#47a889';
      ctx.fillRect(x + 7, y + 8 + bob, 2, 3);
      break;
    }

    case 'relic': {
      const bob = Math.round(Math.sin(time * 3.8) * 1.5);
      // Warm aura
      ctx.fillStyle = 'rgba(240, 198, 108, 0.35)';
      ctx.fillRect(x + 2, y + 2 + bob, 12, 12);
      ctx.fillStyle = '#6e2329';
      ctx.fillRect(x + 4, y + 3 + bob, 8, 10);
      ctx.fillStyle = '#e8c468';
      ctx.fillRect(x + 6, y + 5 + bob, 4, 6);
      ctx.fillStyle = '#fff5cf';
      ctx.fillRect(x + 7, y + 6 + bob, 2, 2);
      break;
    }

    case 'stairs_up': {
      // Wooden staircase ascending to 2nd floor
      ctx.fillStyle = '#1b120e';
      ctx.fillRect(x + 1, y, 14, 16);
      for (let i = 0; i < 4; i++) {
        const sy = y + 2 + i * 3;
        ctx.fillStyle = i === 0 ? '#6e4a31' : i === 1 ? '#5c3c27' : i === 2 ? '#4a2f1e' : '#3a2417';
        ctx.fillRect(x + 2, sy, 12, 2);
        ctx.fillStyle = '#24160e';
        ctx.fillRect(x + 2, sy + 2, 12, 1);
      }
      // Subtle upward arrow shimmer
      const glow = Math.sin(time * 4) > 0 ? '#ffd984' : '#b88b48';
      ctx.fillStyle = glow;
      ctx.fillRect(x + 7, y + 1, 2, 1);
      ctx.fillRect(x + 6, y + 2, 4, 1);
      // Side banisters
      ctx.fillStyle = '#7c5539';
      ctx.fillRect(x + 1, y, 1, 16);
      ctx.fillRect(x + 14, y, 1, 16);
      break;
    }

    case 'stairs_down': {
      // Wooden staircase descending back to 1st floor
      ctx.fillStyle = '#0d0b11';
      ctx.fillRect(x + 1, y, 14, 16);
      for (let i = 0; i < 4; i++) {
        const sy = y + 2 + i * 3;
        ctx.fillStyle = i === 3 ? '#61412b' : i === 2 ? '#4d3221' : i === 1 ? '#3b2518' : '#261810';
        ctx.fillRect(x + 2, sy, 12, 2);
      }
      // Downward arrow shimmer
      const glow = Math.sin(time * 4) > 0 ? '#ffd984' : '#b88b48';
      ctx.fillStyle = glow;
      ctx.fillRect(x + 6, y + 12, 4, 1);
      ctx.fillRect(x + 7, y + 13, 2, 1);
      ctx.fillStyle = '#6b4931';
      ctx.fillRect(x + 1, y, 1, 16);
      ctx.fillRect(x + 14, y, 1, 16);
      break;
    }

    case 'archive_cabinet': {
      // Wide antique iron-clasped Archive Diary Cabinet (2 tiles wide)
      ctx.fillStyle = 'rgba(0,0,0,0.5)';
      ctx.fillRect(x, y + 13, w, 4);
      ctx.fillStyle = '#241b1f';
      ctx.fillRect(x + 1, y - 6, w - 2, 20);
      ctx.fillStyle = '#382a2f';
      ctx.fillRect(x + 2, y - 5, w - 4, 18);
      // Center seam + two heavy doors
      ctx.fillStyle = '#181114';
      ctx.fillRect(x + 15, y - 4, 2, 16);
      // Horizontal archive drawers / file grooves
      ctx.fillStyle = '#261d21';
      for (let dy = -2; dy <= 8; dy += 5) {
        ctx.fillRect(x + 4, y + dy, 9, 3);
        ctx.fillRect(x + 19, y + dy, 9, 3);
        // Brass label plates
        ctx.fillStyle = '#9c7840';
        ctx.fillRect(x + 7, y + dy + 1, 3, 1);
        ctx.fillRect(x + 22, y + dy + 1, 3, 1);
        ctx.fillStyle = '#261d21';
      }
      // Heavy iron padlock / unlocked gleam in center
      ctx.fillStyle = solved ? '#64d19f' : '#e0a952';
      ctx.fillRect(x + 14, y + 2, 4, 5);
      ctx.fillStyle = solved ? '#1e4a36' : '#1b1412';
      ctx.fillRect(x + 15, y + 4, 2, 2);
      // Subtle top parchment stack
      ctx.fillStyle = '#dfd4b8';
      ctx.fillRect(x + 5, y - 8, 6, 2);
      ctx.fillStyle = '#a83b4a';
      ctx.fillRect(x + 21, y - 8, 5, 2);
      break;
    }
  }
}

export function drawPlayer(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  dir: Direction,
  walkFrame: number,
  flashlightMode: 'OFF' | 'NORMAL' | 'UV',
  hitFlash: boolean,
): void {
  const px = Math.round(x - 8);
  const py = Math.round(y - 12);
  const bob = walkFrame === 1 || walkFrame === 3 ? -1 : 0;
  const legOffset = walkFrame === 1 ? -1 : walkFrame === 3 ? 1 : 0;

  // Ground shadow
  ctx.fillStyle = 'rgba(0,0,0,0.45)';
  ctx.fillRect(px + 3, py + 15, 10, 3);

  // Boots
  ctx.fillStyle = '#1b1414';
  ctx.fillRect(px + 5, py + 13 + legOffset, 2, 3);
  ctx.fillRect(px + 9, py + 13 - legOffset, 2, 3);

  // Investigator trench coat
  ctx.fillStyle = hitFlash ? '#ff6b6b' : '#425259';
  ctx.fillRect(px + 4, py + 7 + bob, 8, 7);
  ctx.fillStyle = hitFlash ? '#ffffff' : '#2c373c';
  ctx.fillRect(px + 4, py + 11 + bob, 8, 2);

  // Warm scarf
  ctx.fillStyle = '#a64d3f';
  ctx.fillRect(px + 5, py + 6 + bob, 6, 2);

  // Head
  ctx.fillStyle = hitFlash ? '#ffd6d6' : '#e0bfa0';
  ctx.fillRect(px + 5, py + 2 + bob, 6, 4);

  // Hair / cap
  ctx.fillStyle = '#241b17';
  ctx.fillRect(px + 4, py + 0 + bob, 8, 3);

  // Eyes by direction
  ctx.fillStyle = '#141010';
  if (dir === 'down') {
    ctx.fillRect(px + 6, py + 4 + bob, 1, 1);
    ctx.fillRect(px + 9, py + 4 + bob, 1, 1);
  } else if (dir === 'left') {
    ctx.fillRect(px + 5, py + 4 + bob, 1, 1);
  } else if (dir === 'right') {
    ctx.fillRect(px + 10, py + 4 + bob, 1, 1);
  }

  // Flashlight in hand
  if (flashlightMode !== 'OFF') {
    const beamDot = flashlightMode === 'UV' ? '#b88cff' : '#ffd984';
    if (dir === 'right') {
      ctx.fillStyle = '#5c5e69';
      ctx.fillRect(px + 11, py + 9 + bob, 3, 2);
      ctx.fillStyle = beamDot;
      ctx.fillRect(px + 14, py + 9 + bob, 1, 2);
    } else if (dir === 'left') {
      ctx.fillStyle = '#5c5e69';
      ctx.fillRect(px + 2, py + 9 + bob, 3, 2);
      ctx.fillStyle = beamDot;
      ctx.fillRect(px + 1, py + 9 + bob, 1, 2);
    } else if (dir === 'down') {
      ctx.fillStyle = '#5c5e69';
      ctx.fillRect(px + 11, py + 9 + bob, 2, 3);
      ctx.fillStyle = beamDot;
      ctx.fillRect(px + 11, py + 12 + bob, 2, 1);
    } else {
      ctx.fillStyle = beamDot;
      ctx.fillRect(px + 11, py + 6 + bob, 2, 1);
    }
  }
}

export function drawGhost(
  ctx: CanvasRenderingContext2D,
  ghost: GhostEntity,
  time: number,
  isHallucination = false,
): void {
  if (ghost.variant === 'archivist') {
    const hover = Math.sin(time * 3.8 + ghost.animTime) * 2.5;
    const gx = Math.round(ghost.x - 9);
    const gy = Math.round(ghost.y - 18 + hover);
    const isStunned = ghost.state === 'STUNNED';
    const isNear = ghost.state === 'WINDUP' || ghost.state === 'CHASE';

    ctx.save();
    ctx.globalAlpha = ghost.alpha * (isHallucination ? 0.45 : 1);

    // Cold ink-mist ground pool
    ctx.fillStyle = isNear ? 'rgba(65, 195, 225, 0.25)' : 'rgba(20, 40, 58, 0.42)';
    ctx.fillRect(gx + 2, Math.round(ghost.y + 3), 14, 4);

    // Tall tattered Victorian archivist coat (slate-teal & ash)
    const coat = isStunned ? '#a8dfff' : isNear ? '#1e3342' : '#1b262e';
    const trim = isStunned ? '#e3f5ff' : isNear ? '#6ce5ff' : '#5e8899';
    ctx.fillStyle = coat;
    ctx.fillRect(gx + 4, gy + 6, 10, 15);
    ctx.fillStyle = trim;
    ctx.fillRect(gx + 5, gy + 6, 8, 2);
    ctx.fillRect(gx + 8, gy + 8, 2, 11); // high-collared sepia-cyan front seam

    // Floating ragged lower hem
    const sway = Math.round(Math.sin(time * 7 + ghost.animTime) * 1.5);
    ctx.fillStyle = coat;
    ctx.fillRect(gx + 3 + sway, gy + 20, 3, 4);
    ctx.fillRect(gx + 8 - sway, gy + 21, 3, 4);
    ctx.fillRect(gx + 12 + sway, gy + 19, 3, 4);

    // Elongated veiled head & ink-void faceless hollow
    ctx.fillStyle = '#0d141c';
    ctx.fillRect(gx + 4, gy - 1, 10, 9);
    ctx.fillStyle = isStunned ? '#d4f1ff' : '#9eb8c2';
    ctx.fillRect(gx + 5, gy + 0, 8, 7);
    // Faceless vertical ink smear over eyes
    ctx.fillStyle = '#070a10';
    ctx.fillRect(gx + 7, gy + 2, 4, 4);
    if (isNear || Math.sin(time * 6.5) > 0.35) {
      ctx.fillStyle = isNear ? '#7ef0ff' : '#d6f5ff';
      ctx.fillRect(gx + 7, gy + 3, 1, 1);
      ctx.fillRect(gx + 10, gy + 3, 1, 1);
    }

    // Orbiting floating archive pages (unique silhouette!)
    const pageAngle = time * 2.4 + ghost.animTime;
    for (let i = 0; i < 2; i++) {
      const a = pageAngle + i * Math.PI;
      const px = Math.round(ghost.x + Math.cos(a) * 10 - 2);
      const py = Math.round(ghost.y - 8 + Math.sin(a * 1.5) * 3);
      ctx.fillStyle = '#e8dfc9';
      ctx.fillRect(px, py, 4, 5);
      ctx.fillStyle = isNear ? '#3cb3c9' : '#6e5c52';
      ctx.fillRect(px + 1, py + 1, 2, 1);
      ctx.fillRect(px + 1, py + 3, 2, 1);
    }

    // Dread pulse aura frame when aggressively near
    if (isNear) {
      ctx.strokeStyle = `rgba(110, 232, 255, ${(0.3 + ghost.windupRatio * 0.45).toFixed(2)})`;
      ctx.lineWidth = 1;
      ctx.strokeRect(gx, gy - 3, 18, 28);
    }

    ctx.restore();
    return;
  }

  const hover = Math.sin(time * 5 + ghost.animTime) * 2;
  const gx = Math.round(ghost.x - 8);
  const gy = Math.round(ghost.y - 14 + hover);

  ctx.save();
  ctx.globalAlpha = ghost.alpha * (isHallucination ? 0.52 : 1);

  // Flickering spectral shadow pool
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.fillRect(gx + 3, Math.round(ghost.y + 3), 10, 3);

  // Tattered spectral shroud / long dress
  const isStunned = ghost.state === 'STUNNED';
  const isWindup = ghost.state === 'WINDUP';
  const bodyColor = isStunned
    ? '#b5a8ff'
    : isWindup
      ? '#4a1720'
      : '#262333';
  const edgeColor = isStunned
    ? '#e6ddff'
    : isWindup
      ? '#d44c5c'
      : '#6e7087';

  ctx.fillStyle = bodyColor;
  ctx.fillRect(gx + 3, gy + 5, 10, 12);
  ctx.fillStyle = edgeColor;
  ctx.fillRect(gx + 4, gy + 5, 8, 2);

  // Tattered bottom tendrils
  const sway = Math.round(Math.sin(time * 9) * 1.5);
  ctx.fillStyle = bodyColor;
  ctx.fillRect(gx + 2 + sway, gy + 16, 3, 4);
  ctx.fillRect(gx + 7 - sway, gy + 17, 3, 4);
  ctx.fillRect(gx + 11 + sway, gy + 15, 3, 4);

  // Head & long black hair
  ctx.fillStyle = '#0d0b12';
  ctx.fillRect(gx + 3, gy + 0, 10, 9);
  ctx.fillStyle = isStunned ? '#dfd6ff' : '#c9c4bf';
  ctx.fillRect(gx + 5, gy + 2, 6, 5);

  // Glowing haunting eyes (flare crimson on windup / chase!)
  const eyeColor =
    ghost.state === 'CHASE' || isWindup
      ? '#ff3d4a'
      : isStunned
        ? '#c7a4ff'
        : '#f2e8c9';
  ctx.fillStyle = eyeColor;
  ctx.fillRect(gx + 6, gy + 4, 1, 2);
  ctx.fillRect(gx + 9, gy + 4, 1, 2);

  // Windup telegraph ring
  if (isWindup) {
    ctx.strokeStyle = `rgba(255, 70, 82, ${(0.4 + ghost.windupRatio * 0.6).toFixed(2)})`;
    ctx.lineWidth = 1;
    ctx.strokeRect(gx - 2, gy - 2, 20, 22);
  }

  ctx.restore();
}
