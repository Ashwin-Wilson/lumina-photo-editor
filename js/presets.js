/**
 * Lumina Photo Editor - Curated Adobe Lightroom Style Presets
 */

export const PRESETS = [
  {
    id: 'default',
    name: 'Original / Neutral',
    category: 'Essential',
    description: 'Clean unedited baseline',
    settings: {
      exposure: 0, brightness: 0, contrast: 0, highlights: 0, shadows: 0, whites: 0, blacks: 0,
      temp: 0, tint: 0, vibrance: 0, saturation: 0,
      shadowsHue: 210, shadowsSat: 0, highlightsHue: 40, highlightsSat: 0, splitBalance: 0,
      clarity: 0, dehaze: 0, vignette: 0, sharpen: 0, grain: 0, autoEnhance: 0
    }
  },
  {
    id: 'vivid_punch',
    name: 'Vivid & Punchy',
    category: 'Color',
    description: 'High contrast and vibrant saturated colors',
    settings: {
      exposure: 6, brightness: 0, contrast: 24, highlights: -12, shadows: 14, whites: 10, blacks: -10,
      temp: 4, tint: 0, vibrance: 38, saturation: 14,
      shadowsHue: 210, shadowsSat: 0, highlightsHue: 40, highlightsSat: 0, splitBalance: 0,
      clarity: 20, dehaze: 8, vignette: -10, sharpen: 25, grain: 0, autoEnhance: 0
    }
  },
  {
    id: 'teal_orange',
    name: 'Teal & Orange',
    category: 'Cinematic',
    description: 'Classic blockbuster cinema split toning',
    settings: {
      exposure: 5, brightness: 0, contrast: 28, highlights: -20, shadows: 15, whites: 12, blacks: -14,
      temp: 8, tint: -4, vibrance: 25, saturation: 6,
      shadowsHue: 198, shadowsSat: 42, highlightsHue: 36, highlightsSat: 48, splitBalance: 5,
      clarity: 16, dehaze: 12, vignette: -18, sharpen: 20, grain: 6, autoEnhance: 0
    }
  },
  {
    id: 'moody_film',
    name: 'Moody Film',
    category: 'Analog',
    description: 'Muted highlights, lifted shadows, and analog film grain',
    settings: {
      exposure: -4, brightness: 2, contrast: 14, highlights: -35, shadows: 28, whites: -10, blacks: 22,
      temp: 14, tint: 6, vibrance: 12, saturation: -8,
      shadowsHue: 215, shadowsSat: 22, highlightsHue: 45, highlightsSat: 30, splitBalance: -10,
      clarity: 8, dehaze: 0, vignette: -25, sharpen: 14, grain: 22, autoEnhance: 0
    }
  },
  {
    id: 'matte_bw',
    name: 'Matte Monochrome',
    category: 'B&W',
    description: 'Punchy fine-art black and white with raised blacks',
    settings: {
      exposure: 8, brightness: 0, contrast: 36, highlights: -15, shadows: 18, whites: 18, blacks: 16,
      temp: 0, tint: 0, vibrance: -100, saturation: -100,
      shadowsHue: 0, shadowsSat: 0, highlightsHue: 0, highlightsSat: 0, splitBalance: 0,
      clarity: 28, dehaze: 14, vignette: -20, sharpen: 30, grain: 18, autoEnhance: 0
    }
  },
  {
    id: 'crisp_portrait',
    name: 'Crisp Portrait',
    category: 'Portrait',
    description: 'Flattering warm skin tones with soft highlight rolloff',
    settings: {
      exposure: 10, brightness: 4, contrast: 8, highlights: -18, shadows: 22, whites: 8, blacks: -4,
      temp: 8, tint: 2, vibrance: 24, saturation: 4,
      shadowsHue: 210, shadowsSat: 10, highlightsHue: 32, highlightsSat: 18, splitBalance: 12,
      clarity: 6, dehaze: 0, vignette: -8, sharpen: 22, grain: 0, autoEnhance: 0
    }
  },
  {
    id: 'golden_sunset',
    name: 'Golden Hour',
    category: 'Landscape',
    description: 'Warm glowing sunlight and rich golden highlights',
    settings: {
      exposure: 12, brightness: 2, contrast: 18, highlights: -10, shadows: 16, whites: 14, blacks: -8,
      temp: 34, tint: 8, vibrance: 32, saturation: 10,
      shadowsHue: 30, shadowsSat: 25, highlightsHue: 42, highlightsSat: 55, splitBalance: 15,
      clarity: 14, dehaze: 10, vignette: -12, sharpen: 18, grain: 0, autoEnhance: 0
    }
  },
  {
    id: 'vintage_polaroid',
    name: 'Vintage Polaroid',
    category: 'Analog',
    description: 'Faded retro look with warm green-yellow cast',
    settings: {
      exposure: 6, brightness: 6, contrast: -6, highlights: -25, shadows: 35, whites: -14, blacks: 30,
      temp: 18, tint: -10, vibrance: -6, saturation: -15,
      shadowsHue: 140, shadowsSat: 18, highlightsHue: 52, highlightsSat: 35, splitBalance: -5,
      clarity: -4, dehaze: -6, vignette: -30, sharpen: 10, grain: 30, autoEnhance: 0
    }
  },
  {
    id: 'cyberpunk_night',
    name: 'Cyberpunk Neon',
    category: 'Creative',
    description: 'Futuristic night grading with neon cyan and magenta',
    settings: {
      exposure: 8, brightness: -4, contrast: 42, highlights: 15, shadows: -12, whites: 20, blacks: -25,
      temp: -24, tint: 32, vibrance: 40, saturation: 18,
      shadowsHue: 275, shadowsSat: 55, highlightsHue: 178, highlightsSat: 60, splitBalance: 8,
      clarity: 32, dehaze: 20, vignette: -32, sharpen: 28, grain: 8, autoEnhance: 0
    }
  },
  {
    id: 'landscape_hdr',
    name: 'Dramatic HDR',
    category: 'Landscape',
    description: 'Maximum dynamic range, micro-contrast, and sky dehaze',
    settings: {
      exposure: 4, brightness: 0, contrast: 26, highlights: -50, shadows: 45, whites: 16, blacks: -16,
      temp: 6, tint: -2, vibrance: 34, saturation: 12,
      shadowsHue: 210, shadowsSat: 15, highlightsHue: 40, highlightsSat: 20, splitBalance: 0,
      clarity: 38, dehaze: 26, vignette: -15, sharpen: 35, grain: 0, autoEnhance: 0
    }
  }
];
