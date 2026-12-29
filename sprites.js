// TOP CHIEF: The Culinary Showdown — Sprite Manager, Chromakey Processor & Illustrated 2D Art Renderer

class TopChiefSprites {
  constructor() {
    this.ready = false;
    this.sprites = {};
    this.keyArtUrl = '';
  }

  async loadAll() {
    const embedded = window.EMBEDDED_ASSETS || {};
    const defs = [
      { key: 'nour',  file: '../assets/chef_nour.jpg',  chroma: 'green' },
      { key: 'rex',   file: '../assets/rival_rex.jpg',  chroma: 'green' },
      { key: 'sly',   file: '../assets/sneaky_sly.jpg', chroma: 'green' },
      { key: 'ghost', file: '../assets/ghost_chef.jpg', chroma: 'magenta' },
      { key: 'big',   file: '../assets/big_chef.jpg',   chroma: 'magenta' },
    ];
    this.keyArtUrl = embedded.key_art || '../assets/key_art.jpg';

    await Promise.all(defs.map(async (d) => {
      const src = embedded[d.key] || d.file;
      try {
        const img = await this._loadImage(src);
        this.sprites[d.key] = this._chromaKeyAndTrim(img, d.chroma, 260);
      } catch (err) {
        console.warn('Sprite load fallback for', d.key, err);
        this.sprites[d.key] = null;
      }
    }));
    this.ready = true;
  }

  _loadImage(src) {
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => resolve(img);
      img.onerror = reject;
      img.src = src;
    });
  }

  // Flood-fill from borders + soft despill so interior tunic greens / cyan glows stay intact
  _chromaKeyAndTrim(img, mode, targetSize) {
    const w = targetSize;
    const h = targetSize;
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    const ctx = c.getContext('2d', { willReadFrequently: true });
    ctx.drawImage(img, 0, 0, w, h);

    const imgData = ctx.getImageData(0, 0, w, h);
    const d = imgData.data;

    const isBgStrong = (idx) => {
      const r = d[idx], g = d[idx + 1], b = d[idx + 2];
      if (mode === 'green') {
        return g > 140 && (g - Math.max(r, b)) > 55;
      } else {
        // magenta (#FF00FF)
        return r > 140 && b > 140 && (Math.min(r, b) - g) > 45;
      }
    };

    const isBgEdge = (idx) => {
      const r = d[idx], g = d[idx + 1], b = d[idx + 2];
      if (mode === 'green') {
        return g > 105 && (g - Math.max(r, b)) > 22;
      } else {
        return r > 110 && b > 110 && (Math.min(r, b) - g) > 16;
      }
    };

    // BFS flood fill from all border pixels
    const visited = new Uint8Array(w * h);
    const queue = new Int32Array(w * h);
    let qh = 0, qt = 0;

    const push = (x, y) => {
      const p = y * w + x;
      if (!visited[p]) {
        visited[p] = 1;
        queue[qt++] = p;
      }
    };

    for (let x = 0; x < w; x++) { push(x, 0); push(x, h - 1); }
    for (let y = 0; y < h; y++) { push(0, y); push(w - 1, y); }

    const bgMask = new Uint8Array(w * h);
    while (qh < qt) {
      const p = queue[qh++];
      const idx = p * 4;
      if (isBgStrong(idx)) {
        bgMask[p] = 1;
        d[idx + 3] = 0;
        const x = p % w;
        const y = (p - x) / w;
        if (x > 0) push(x - 1, y);
        if (x < w - 1) push(x + 1, y);
        if (y > 0) push(x, y - 1);
        if (y < h - 1) push(x, y + 1);
      }
    }

    // Soften 2-px boundary ring + despill green/magenta fringe on silhouette outline
    for (let pass = 0; pass < 2; pass++) {
      for (let y = 1; y < h - 1; y++) {
        for (let x = 1; x < w - 1; x++) {
          const p = y * w + x;
          if (bgMask[p]) continue;
          const touchesBg =
            bgMask[p - 1] || bgMask[p + 1] || bgMask[p - w] || bgMask[p + w] ||
            bgMask[p - w - 1] || bgMask[p - w + 1] || bgMask[p + w - 1] || bgMask[p + w + 1];
          if (!touchesBg) continue;
          const idx = p * 4;
          if (isBgEdge(idx)) {
            d[idx + 3] = 0;
            bgMask[p] = 1;
          } else {
            // Despill residual tint
            if (mode === 'green' && d[idx + 1] > Math.max(d[idx], d[idx + 2])) {
              d[idx + 1] = Math.round((d[idx] + d[idx + 2]) * 0.5);
            } else if (mode === 'magenta') {
              const avg = d[idx + 1];
              if (d[idx] > avg + 30 && d[idx + 2] > avg + 30) {
                d[idx] = Math.min(d[idx], avg + 22);
                d[idx + 2] = Math.min(d[idx + 2], avg + 22);
              }
            }
          }
        }
      }
    }

    // Also clear tiny enclosed bright-chroma holes (like between arm & torso)
    for (let p = 0; p < w * h; p++) {
      if (bgMask[p]) continue;
      const idx = p * 4;
      const r = d[idx], g = d[idx + 1], b = d[idx + 2];
      if (mode === 'green' && g > 195 && r < 95 && b < 95) {
        d[idx + 3] = 0;
      } else if (mode === 'magenta' && r > 195 && b > 195 && g < 85) {
        d[idx + 3] = 0;
      }
    }

    ctx.putImageData(imgData, 0, 0);

    // Find tight bounding box
    let minX = w, minY = h, maxX = 0, maxY = 0;
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        if (d[(y * w + x) * 4 + 3] > 20) {
          if (x < minX) minX = x;
          if (y < minY) minY = y;
          if (x > maxX) maxX = x;
          if (y > maxY) maxY = y;
        }
      }
    }
    if (maxX <= minX || maxY <= minY) return c;
    const pad = 4;
    minX = Math.max(0, minX - pad);
    minY = Math.max(0, minY - pad);
    maxX = Math.min(w - 1, maxX + pad);
    maxY = Math.min(h - 1, maxY + pad);
    const tw = maxX - minX + 1;
    const th = maxY - minY + 1;
    const out = document.createElement('canvas');
    out.width = tw;
    out.height = th;
    out.getContext('2d').drawImage(c, minX, minY, tw, th, 0, 0, tw, th);
    return out;
  }

  // --- ILLUSTRATED 2D INGREDIENT & DISH ICON RENDERER ---
  // Crisp cartoon cel-shaded illustrations with thick ink outlines
  drawIngredient(ctx, type, x, y, radius, chopped = false, seared = false) {
    ctx.save();
    ctx.translate(x, y);
    const r = radius;
    const ink = '#191412';
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';

    if (chopped && !seared) {
      // Draw neat pile of diced / sliced pieces
      const colors = {
        onion:  ['#f4e6cf', '#d79cc7', '#fffaf0'],
        beef:   ['#b83a34', '#d95b4f', '#f2b8a2'],
        chili:  ['#e33422', '#ff6433', '#ffd24c'],
        tomato: ['#e6392e', '#ff6654', '#ffe17d'],
        chicken:['#f5d2a4', '#e3b276', '#fff2dc'],
        garlic: ['#f8f3e4', '#e3d8bc', '#ffffff'],
        ghost:  ['#4ce6f5', '#9ef7ff', '#ffffff'],
      };
      const pal = colors[type] || ['#e8b95b', '#d98a38', '#fff4d9'];
      const offs = [
        [-r * 0.42, -r * 0.16, -0.35],
        [ r * 0.34, -r * 0.22,  0.42],
        [-r * 0.16,  r * 0.24,  0.18],
        [ r * 0.36,  r * 0.22, -0.25],
        [ 0,        -r * 0.04,  0.08],
      ];
      offs.forEach(([ox, oy, rot], i) => {
        ctx.save();
        ctx.translate(ox, oy);
        ctx.rotate(rot);
        ctx.fillStyle = pal[i % pal.length];
        ctx.strokeStyle = ink;
        ctx.lineWidth = Math.max(1.8, r * 0.11);
        ctx.beginPath();
        ctx.roundRect(-r * 0.34, -r * 0.22, r * 0.68, r * 0.44, r * 0.14);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      });
      ctx.restore();
      return;
    }

    if (seared) {
      // Sizzling golden-brown seared wok mix
      ctx.fillStyle = '#5c2c16';
      ctx.strokeStyle = ink;
      ctx.lineWidth = Math.max(2, r * 0.13);
      ctx.beginPath();
      ctx.ellipse(0, 0, r * 0.92, r * 0.72, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      const bits = [
        [-r * 0.36, -r * 0.18, '#b84b26', r * 0.28],
        [ r * 0.28, -r * 0.22, '#e68c32', r * 0.25],
        [-r * 0.14,  r * 0.22, '#cf3d24', r * 0.24],
        [ r * 0.34,  r * 0.18, '#f0c45d', r * 0.22],
        [ 0,        -r * 0.02, '#7d391b', r * 0.30],
      ];
      bits.forEach(([bx, by, col, br]) => {
        ctx.fillStyle = col;
        ctx.strokeStyle = ink;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(bx, by, br, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      });
      // Glossy glaze highlight
      ctx.fillStyle = 'rgba(255,244,200,0.6)';
      ctx.beginPath();
      ctx.ellipse(-r * 0.2, -r * 0.26, r * 0.25, r * 0.1, -0.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      return;
    }

    ctx.strokeStyle = ink;
    ctx.lineWidth = Math.max(2, r * 0.13);

    switch (type) {
      case 'onion': {
        // Purple-cream bulb onion with sprout tip
        ctx.fillStyle = '#c87eb5';
        ctx.beginPath();
        ctx.moveTo(0, -r * 0.95);
        ctx.bezierCurveTo(r * 0.85, -r * 0.45, r * 0.95, r * 0.75, 0, r * 0.88);
        ctx.bezierCurveTo(-r * 0.95, r * 0.75, -r * 0.85, -r * 0.45, 0, -r * 0.95);
        ctx.fill();
        ctx.stroke();
        // Inner warm rib highlight
        ctx.strokeStyle = '#f2d3e8';
        ctx.lineWidth = r * 0.11;
        ctx.beginPath();
        ctx.moveTo(-r * 0.28, -r * 0.32);
        ctx.quadraticCurveTo(-r * 0.45, r * 0.25, -r * 0.1, r * 0.65);
        ctx.stroke();
        // Green shoot
        ctx.strokeStyle = '#46b868';
        ctx.lineWidth = r * 0.18;
        ctx.beginPath();
        ctx.moveTo(0, -r * 0.88);
        ctx.lineTo(r * 0.16, -r * 1.12);
        ctx.stroke();
        break;
      }
      case 'beef': {
        // Marbled prime cut steak
        ctx.fillStyle = '#c23b32';
        ctx.beginPath();
        ctx.moveTo(-r * 0.85, -r * 0.25);
        ctx.bezierCurveTo(-r * 0.7, -r * 0.9, r * 0.65, -r * 0.85, r * 0.85, -r * 0.1);
        ctx.bezierCurveTo(r * 0.9, r * 0.65, -r * 0.1, r * 0.9, -r * 0.75, r * 0.55);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        // Fat rim & marbling
        ctx.strokeStyle = '#fae6cf';
        ctx.lineWidth = r * 0.14;
        ctx.beginPath();
        ctx.moveTo(-r * 0.45, -r * 0.15);
        ctx.quadraticCurveTo(0, -r * 0.35, r * 0.45, 0.05);
        ctx.moveTo(-r * 0.2, r * 0.22);
        ctx.quadraticCurveTo(r * 0.15, r * 0.1, r * 0.32, r * 0.36);
        ctx.stroke();
        break;
      }
      case 'chili': {
        // Curved bright red chili pepper
        ctx.fillStyle = '#e83420';
        ctx.beginPath();
        ctx.moveTo(-r * 0.65, -r * 0.55);
        ctx.quadraticCurveTo(r * 0.65, -r * 0.45, r * 0.78, r * 0.72);
        ctx.quadraticCurveTo(-r * 0.15, r * 0.52, -r * 0.65, -r * 0.55);
        ctx.fill();
        ctx.stroke();
        // Glossy sheen
        ctx.strokeStyle = '#ff9866';
        ctx.lineWidth = r * 0.12;
        ctx.beginPath();
        ctx.moveTo(-r * 0.22, -r * 0.26);
        ctx.quadraticCurveTo(r * 0.25, -r * 0.05, r * 0.42, r * 0.36);
        ctx.stroke();
        // Green stem
        ctx.strokeStyle = '#3da355';
        ctx.lineWidth = r * 0.19;
        ctx.beginPath();
        ctx.moveTo(-r * 0.62, -r * 0.54);
        ctx.lineTo(-r * 0.85, -r * 0.84);
        ctx.stroke();
        break;
      }
      case 'tomato': {
        ctx.fillStyle = '#e83c2c';
        ctx.beginPath();
        ctx.arc(0, r * 0.08, r * 0.82, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#ff8a75';
        ctx.beginPath();
        ctx.ellipse(-r * 0.28, -r * 0.18, r * 0.22, r * 0.12, -0.5, 0, Math.PI * 2);
        ctx.fill();
        // Star calyx
        ctx.fillStyle = '#3da355';
        ctx.beginPath();
        ctx.moveTo(0, -r * 0.86);
        ctx.lineTo(r * 0.28, -r * 0.55);
        ctx.lineTo(-r * 0.28, -r * 0.55);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        break;
      }
      case 'chicken': {
        // Golden drumstick
        ctx.fillStyle = '#f2e8d5';
        ctx.beginPath();
        ctx.roundRect(r * 0.1, -r * 0.18, r * 0.78, r * 0.32, r * 0.15);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#e69c4c';
        ctx.beginPath();
        ctx.ellipse(-r * 0.25, 0, r * 0.64, r * 0.52, -0.15, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#ffd18c';
        ctx.beginPath();
        ctx.ellipse(-r * 0.42, -r * 0.18, r * 0.22, r * 0.12, -0.4, 0, Math.PI * 2);
        ctx.fill();
        break;
      }
      case 'garlic': {
        ctx.fillStyle = '#f7f1e1';
        ctx.beginPath();
        ctx.moveTo(0, -r * 0.92);
        ctx.bezierCurveTo(r * 0.92, -r * 0.25, r * 0.88, r * 0.75, 0, r * 0.82);
        ctx.bezierCurveTo(-r * 0.88, r * 0.75, -r * 0.92, -r * 0.25, 0, -r * 0.92);
        ctx.fill();
        ctx.stroke();
        ctx.strokeStyle = '#d4c6a8';
        ctx.lineWidth = r * 0.1;
        ctx.beginPath();
        ctx.moveTo(-r * 0.22, -r * 0.48);
        ctx.quadraticCurveTo(-r * 0.32, r * 0.2, -r * 0.15, r * 0.72);
        ctx.moveTo(r * 0.22, -r * 0.48);
        ctx.quadraticCurveTo(r * 0.32, r * 0.2, r * 0.15, r * 0.72);
        ctx.stroke();
        break;
      }
      case 'fish_decoy': {
        // Decoy fish (NOT in recipe — tests reading Reference Card!)
        ctx.fillStyle = '#6b94ad';
        ctx.beginPath();
        ctx.ellipse(-r * 0.1, 0, r * 0.72, r * 0.45, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(r * 0.55, 0);
        ctx.lineTo(r * 0.95, -r * 0.4);
        ctx.lineTo(r * 0.95, r * 0.4);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(-r * 0.44, -r * 0.1, r * 0.14, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#111';
        ctx.beginPath();
        ctx.arc(-r * 0.46, -r * 0.1, r * 0.07, 0, Math.PI * 2);
        ctx.fill();
        break;
      }
      case 'mushroom_decoy': {
        // Decoy brown mushroom
        ctx.fillStyle = '#e8dcc5';
        ctx.beginPath();
        ctx.roundRect(-r * 0.28, 0, r * 0.56, r * 0.74, r * 0.18);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#8c6244';
        ctx.beginPath();
        ctx.arc(0, 0, r * 0.78, Math.PI, 0);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#f5e9cc';
        ctx.beginPath();
        ctx.arc(-r * 0.26, -r * 0.34, r * 0.12, 0, Math.PI * 2);
        ctx.arc(r * 0.22, -r * 0.28, r * 0.1, 0, Math.PI * 2);
        ctx.fill();
        break;
      }
      case 'ghost': {
        // Luminous Ghost Star-Anise / Spectral Spice
        ctx.shadowColor = '#4ce6f5';
        ctx.shadowBlur = 14;
        ctx.fillStyle = '#4ce6f5';
        ctx.beginPath();
        for (let i = 0; i < 12; i++) {
          const ang = (i * Math.PI) / 6 - Math.PI / 2;
          const rad = i % 2 === 0 ? r * 0.92 : r * 0.42;
          const px = Math.cos(ang) * rad;
          const py = Math.sin(ang) * rad;
          if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
        }
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(0, 0, r * 0.26, 0, Math.PI * 2);
        ctx.fill();
        break;
      }
      case 'golden_spice': {
        // Golden Spice Jar (Assignment 4 KYSS pickup)
        ctx.fillStyle = '#f2c94c';
        ctx.beginPath();
        ctx.roundRect(-r * 0.55, -r * 0.42, r * 1.1, r * 1.15, r * 0.24);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#c4962c';
        ctx.beginPath();
        ctx.roundRect(-r * 0.42, -r * 0.8, r * 0.84, r * 0.38, r * 0.12);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#fff9d6';
        ctx.beginPath();
        ctx.roundRect(-r * 0.36, -r * 0.14, r * 0.72, r * 0.52, r * 0.1);
        ctx.fill();
        break;
      }
    }
    ctx.restore();
  }

  // Draw a finished plated gourmet dish
  drawPlatedDish(ctx, x, y, r, hasGhost = false, scorePct = 1) {
    ctx.save();
    ctx.translate(x, y);
    // Ceramic plate
    ctx.fillStyle = '#f7f3e8';
    ctx.strokeStyle = '#1b1a18';
    ctx.lineWidth = Math.max(2, r * 0.1);
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.strokeStyle = hasGhost ? '#4ce6f5' : '#d4a84b';
    ctx.lineWidth = Math.max(1.5, r * 0.08);
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.78, 0, Math.PI * 2);
    ctx.stroke();

    // Seared center mound
    this.drawIngredient(ctx, 'beef', 0, r * 0.05, r * 0.52, false, true);
    // Garnish leaf & chili accents
    ctx.fillStyle = '#42b862';
    ctx.strokeStyle = '#191412';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.ellipse(-r * 0.24, -r * 0.26, r * 0.2, r * 0.1, -0.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    if (hasGhost) {
      ctx.fillStyle = '#4ce6f5';
      ctx.beginPath();
      ctx.arc(r * 0.28, -r * 0.24, r * 0.14, 0, Math.PI * 2);
      ctx.fill();
    }
    if (scorePct >= 0.85) {
      // Sparkle stars
      ctx.fillStyle = '#ffe566';
      this._drawStar(ctx, -r * 0.55, -r * 0.45, r * 0.16);
      this._drawStar(ctx, r * 0.52, r * 0.38, r * 0.13);
    }
    ctx.restore();
  }

  _drawStar(ctx, x, y, r) {
    ctx.beginPath();
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4;
      const rad = i % 2 === 0 ? r : r * 0.35;
      const px = x + Math.cos(a) * rad;
      const py = y + Math.sin(a) * rad;
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
  }
}

window.TopChiefSprites = TopChiefSprites;
