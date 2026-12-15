// Gene-driven centipede surface appearance. Pure drawing: no simulation state is mutated.
const clamp = (value, min = 0, max = 1) => Math.max(min, Math.min(max, Number(value) || 0));

export function centipedeAppearancePalette(hue = 195, appearance = {}) {
  const saturation = clamp(appearance.saturation ?? .65);
  const lightness = clamp(appearance.lightness ?? .48, .15, .85);
  const contrast = clamp(appearance.contrast ?? .5);
  const shift = clamp(appearance.seasonalShift ?? 0) * 24;
  const baseHue = ((Number(hue) || 195) + shift + 360) % 360;
  return Object.freeze({
    base: `hsl(${baseHue} ${Math.round(saturation * 100)}% ${Math.round(lightness * 100)}%)`,
    dark: `hsl(${baseHue} ${Math.round(saturation * 100)}% ${Math.round(Math.max(.08, lightness * (1 - .62 * contrast)) * 100)}%)`,
    light: `hsl(${(baseHue + 18) % 360} ${Math.round(Math.min(1, saturation + .18) * 100)}% ${Math.round(Math.min(.92, lightness + .24) * 100)}%)`,
    glow: `hsla(${(baseHue + 42) % 360} ${Math.round(Math.min(1, saturation + .25) * 100)}% 72% / .8)`
  });
}

export function drawCentipedeSurface(ctx, {
  radius = 2, hue = 195, appearance = {}, index = 0, tick = 0, head = false
} = {}) {
  if (!ctx || !Number.isFinite(radius) || radius <= 0) return;
  const a = appearance || {};
  const palette = centipedeAppearancePalette(hue, a);
  const rx = radius * (head ? 1.35 : 1.08);
  const ry = radius * (head ? .9 : .78);
  const stripes = clamp(a.stripeDensity);
  const spots = clamp(a.spotDensity);
  const complexity = clamp(a.complexity);
  const contrast = clamp(a.contrast, 0, 1);
  const counter = clamp(a.countershading);
  const iridescence = clamp(a.iridescence);
  const bio = clamp(a.bioluminescence);
  const fluorescence = clamp(a.fluorescence);
  const warning = clamp(a.warningColour);
  const camouflage = clamp(a.camouflage);

  ctx.save();
  ctx.beginPath();
  ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
  ctx.clip();

  // A restrained pigment glaze makes inherited saturation/lightness visible
  // even when the underlying segment is a detailed sprite.
  ctx.globalAlpha = .12 + camouflage * .12 + warning * .1;
  ctx.fillStyle = palette.base;
  ctx.fillRect(-rx, -ry, rx * 2, ry * 2);

  if (counter > 0) {
    const gradient = ctx.createLinearGradient(0, -ry, 0, ry);
    gradient.addColorStop(0, `rgba(245,255,255,${counter * .22})`);
    gradient.addColorStop(.48, "rgba(0,0,0,0)");
    gradient.addColorStop(1, `rgba(3,8,18,${counter * .7})`);
    ctx.globalAlpha = 1;
    ctx.fillStyle = gradient;
    ctx.fillRect(-rx, -ry, rx * 2, ry * 2);
  }

  if (stripes > .02) {
    ctx.globalAlpha = (.12 + contrast * .48) * stripes;
    ctx.strokeStyle = warning > .35 ? palette.light : palette.dark;
    ctx.lineWidth = Math.max(.35, radius * (.12 + stripes * .13));
    const spacing = Math.max(radius * .34, radius * (1.25 - stripes * .72));
    const count = Math.ceil((rx * 2) / spacing) + 2;
    for (let stripe = -count; stripe <= count; stripe++) {
      const x = stripe * spacing + ((index % 2) * spacing * .5);
      ctx.beginPath();
      ctx.moveTo(x - ry * .45, -ry);
      ctx.lineTo(x + ry * .45, ry);
      ctx.stroke();
    }
  }

  if (spots > .02) {
    ctx.globalAlpha = (.18 + contrast * .58) * spots;
    ctx.fillStyle = warning > .35 ? palette.light : palette.dark;
    const count = Math.min(8, 1 + Math.round(spots * 7 + complexity * 2));
    for (let spot = 0; spot < count; spot++) {
      const phase = spot * 2.399963 + index * .73;
      const x = Math.cos(phase) * rx * .55;
      const y = Math.sin(phase) * ry * .48;
      const size = radius * (.07 + spots * .12) * (head ? .8 : 1);
      ctx.beginPath();
      ctx.ellipse(x, y, size * (1 + (spot % 2) * .45), size, phase, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  if (iridescence > .02) {
    const gradient = ctx.createLinearGradient(-rx, -ry, rx, ry);
    gradient.addColorStop(0, `rgba(80,245,230,${iridescence * .06})`);
    gradient.addColorStop(.45, `rgba(210,105,255,${iridescence * .3})`);
    gradient.addColorStop(1, `rgba(255,220,110,${iridescence * .08})`);
    ctx.globalAlpha = 1;
    ctx.fillStyle = gradient;
    ctx.fillRect(-rx, -ry, rx * 2, ry * 2);
  }

  if (bio > .02 || fluorescence > .02) {
    ctx.globalAlpha = 1;
    ctx.shadowColor = palette.glow;
    ctx.shadowBlur = radius * (bio * 2.4 + fluorescence * 1.2);
    ctx.strokeStyle = palette.glow;
    ctx.lineWidth = Math.max(.3, radius * (.07 + bio * .12));
    ctx.beginPath();
    ctx.ellipse(0, 0, rx * .88, ry * .78, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.shadowBlur = 0;
    if (bio > .05) {
      ctx.globalAlpha = bio * .48;
      ctx.fillStyle = palette.glow;
      ctx.beginPath();
      ctx.arc(0, 0, radius * .2, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  ctx.restore();
}
