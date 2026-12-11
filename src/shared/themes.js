// the theme registry. a theme is plain data, the renderer turns it into css
// custom properties, the main process only reads its scheme.
//
// a theme has:
//   label: the name shown in the settings
//   scheme: 'system' | 'light' | 'dark', electron's nativeTheme follows it
//   darkMode setting: 'auto' | 'light' | 'dark', resolve() folds it into the
//     mode a theme actually shows, single-mode themes always win
//   shape: corner, border, blur and shadow values shared by both modes
//   light / dark: palettes per mode, a mode without palette inherits the base
//
// a palette maps groups to values:
//   surface: page, header, sidebar, content, panel
//   text: dark, normal, light
//   border: dark, normal, light
//   widget: dark, normal, light
//   state: hover, select, accent, notify
//   shape: optional shape overrides for this mode
//   regions: palette overrides of one region, e.g. dark sidebars in a light theme
//
// parse() flattens a theme into custom properties:
//   surface.page            -> --surface-page
//   text.normal             -> --font-normal
//   border.dark             -> --border-dark
//   widget.dark             -> --widget-dark
//   state.hover             -> --color-hover
//   shape.radius            -> --radius
//   regions.sidebar.text    -> --sidebar-font-normal
//
// a region always carries the complete palette, so component css can swap the
// whole palette of a subtree with one alias block, see ui-window-library.js.

// the neutral ramp, every theme layers on top of it
const base = {
  light: {
    surface: {
      page: '#f5f5f5',
      header: '#d7d7d7',
      sidebar: '#f5f5f5',
      content: '#ffffff',
      panel: '#f5f5f5'
    },
    text: { dark: '#787878', normal: '#141414', light: '#000000' },
    border: { dark: '#b9b9b9', normal: '#c3c3c3', light: '#cdcdcd' },
    widget: { dark: '#d7d7d7', normal: '#ffffff', light: '#f5f5f5' },
    state: { hover: '#e6e6e6', select: '#d7d7d7', accent: '#c3d9f7', notify: '#3584e4' }
  },
  dark: {
    surface: {
      page: '#373737',
      header: '#2d2d2d',
      sidebar: '#373737',
      content: '#232323',
      panel: '#373737'
    },
    text: { dark: '#828282', normal: '#e6e6e6', light: '#ffffff' },
    border: { dark: '#141414', normal: '#1e1e1e', light: '#282828' },
    widget: { dark: '#282828', normal: '#323232', light: '#3c3c3c' },
    state: { hover: '#2d2d2d', select: '#1e1e1e', accent: '#2c3b50', notify: '#15539e' }
  }
}

// group name -> css property prefix
const groups = {
  surface: 'surface',
  text: 'font',
  border: 'border',
  widget: 'widget',
  state: 'color'
}

// regions a palette can override, the components opt in with an alias block,
// see ui-window-library.js and the metadata box of the sidebar
const regions = ['sidebar', 'content']

const themes = {
  // the plain neutral look, follows the system
  legacy: {
    label: 'Legacy',
    scheme: 'system',
    shape: {
      radius: '4px',
      'radius-sm': '2px',
      'border-width': '1px',
      shadow: '0 4px 14px rgba(0, 0, 0, 0.25)',
      blur: 'none'
    }
  },

  // the same ramp with softer corners, the default and initial theme
  rounded: {
    label: 'Default',
    scheme: 'system',
    shape: {
      radius: '10px',
      'radius-sm': '6px',
      'border-width': '1px',
      shadow: '0 8px 24px rgba(0, 0, 0, 0.18)',
      blur: 'none'
    }
  },

  // vista aero, translucent panels over a soft wallpaper gradient
  glass: {
    label: 'Glass',
    scheme: 'light',
    shape: {
      radius: '10px',
      'radius-sm': '5px',
      'border-width': '1px',
      shadow: '0 12px 34px rgba(20, 50, 90, 0.35)',
      blur: 'blur(22px) saturate(150%)',
      backdrop: 'linear-gradient(135deg, #1f5f9e 0%, #3f8fc4 25%, #56a9b8 50%, #3f7f6a 75%, #24506f 100%)'
    },
    light: {
      surface: {
        page: 'rgba(255, 255, 255, 0.28)',
        header: 'linear-gradient(180deg, rgba(255, 255, 255, 0.9), rgba(214, 232, 250, 0.72))',
        sidebar: 'rgba(242, 248, 255, 0.55)',
        content: 'rgba(255, 255, 255, 0.72)',
        panel: 'rgba(228, 242, 255, 0.76)'
      },
      text: { dark: '#5d6b7a', normal: '#17222e', light: '#000000' },
      border: {
        dark: 'rgba(110, 150, 195, 0.55)',
        normal: 'rgba(140, 175, 215, 0.6)',
        light: 'rgba(190, 215, 240, 0.65)'
      },
      widget: {
        dark: 'rgba(205, 226, 248, 0.9)',
        normal: 'rgba(255, 255, 255, 0.88)',
        light: 'rgba(255, 255, 255, 0.55)'
      },
      state: {
        hover: 'rgba(205, 228, 252, 0.55)',
        select: 'rgba(175, 210, 246, 0.75)',
        accent: 'rgba(110, 175, 240, 0.35)',
        notify: '#2f7fd0'
      }
    }
  },

  // macos, frosted panels and system blue, follows the system
  cupertino: {
    label: 'Cupertino',
    scheme: 'system',
    shape: {
      radius: '12px',
      'radius-sm': '7px',
      'border-width': '1px',
      shadow: '0 18px 45px rgba(0, 0, 0, 0.28)',
      blur: 'blur(24px) saturate(180%)'
    },
    light: {
      surface: {
        page: 'rgba(242, 242, 247, 0.62)',
        header: 'rgba(246, 246, 248, 0.72)',
        sidebar: 'rgba(236, 236, 241, 0.62)',
        content: 'rgba(255, 255, 255, 0.82)',
        panel: 'rgba(236, 236, 243, 0.78)'
      },
      text: { dark: '#86868b', normal: '#1d1d1f', light: '#000000' },
      border: { dark: 'rgba(0, 0, 0, 0.18)', normal: 'rgba(0, 0, 0, 0.12)', light: 'rgba(0, 0, 0, 0.07)' },
      widget: { dark: 'rgba(0, 0, 0, 0.08)', normal: 'rgba(255, 255, 255, 0.9)', light: 'rgba(255, 255, 255, 0.62)' },
      state: {
        hover: 'rgba(0, 0, 0, 0.05)',
        select: 'rgba(0, 122, 255, 0.16)',
        accent: 'rgba(0, 122, 255, 0.22)',
        notify: '#007aff'
      },
      shape: {
        backdrop: 'radial-gradient(120% 120% at 25% 0%, #bcd8ff 0%, #e6d4ff 45%, #c9ecff 100%)'
      }
    },
    dark: {
      surface: {
        page: 'rgba(28, 28, 30, 0.66)',
        header: 'rgba(38, 38, 41, 0.72)',
        sidebar: 'rgba(30, 30, 32, 0.6)',
        content: 'rgba(30, 30, 32, 0.8)',
        panel: 'rgba(48, 48, 52, 0.82)'
      },
      text: { dark: '#8e8e93', normal: '#f5f5f7', light: '#ffffff' },
      border: {
        dark: 'rgba(255, 255, 255, 0.16)',
        normal: 'rgba(255, 255, 255, 0.12)',
        light: 'rgba(255, 255, 255, 0.07)'
      },
      widget: {
        dark: 'rgba(255, 255, 255, 0.04)',
        normal: 'rgba(255, 255, 255, 0.14)',
        light: 'rgba(255, 255, 255, 0.07)'
      },
      state: {
        hover: 'rgba(255, 255, 255, 0.08)',
        select: 'rgba(10, 132, 255, 0.3)',
        accent: 'rgba(10, 132, 255, 0.35)',
        notify: '#0a84ff'
      },
      shape: {
        backdrop: 'radial-gradient(120% 120% at 25% 0%, #24457f 0%, #3a2350 45%, #0b1120 100%)'
      }
    }
  },

  // true black on every surface, for oled displays
  oled: {
    label: 'OLED',
    scheme: 'dark',
    shape: {
      radius: '3px',
      'radius-sm': '2px',
      'border-width': '1px',
      shadow: '0 6px 18px rgba(0, 0, 0, 0.8)',
      blur: 'none'
    },
    dark: {
      surface: {
        page: '#000000',
        header: '#000000',
        sidebar: '#000000',
        content: '#000000',
        panel: '#050505'
      },
      text: { dark: '#7d7d7d', normal: '#f2f2f2', light: '#ffffff' },
      border: { dark: '#000000', normal: '#1a1a1a', light: '#262626' },
      widget: { dark: '#0f0f0f', normal: '#171717', light: '#090909' },
      state: { hover: '#101010', select: '#1a1a1a', accent: '#0b2c49', notify: '#4f9bff' }
    }
  }
}

// picker order, the setting stores the key
const list = ['rounded', 'legacy', 'glass', 'cupertino', 'oled']

const fallback = 'rounded'

const get = (name) => themes[name] || themes[fallback]

// layers a palette over the base ramp, region and shape keys stay untouched
const merge = (ramp, palette = {}) => {
  const result = { ...ramp }

  for (const [group, values] of Object.entries(palette)) {
    if (group === 'shape' || group === 'regions') continue
    result[group] = { ...(ramp[group] || {}), ...values }
  }

  return result
}

// flat map of custom property name to value for one theme and mode
const parse = (name, mode) => {
  const theme = get(name)
  const single = !theme.light && !theme.dark
  const source = (theme[mode] || single) ? mode : (theme.light ? 'light' : 'dark')

  const palette = merge(base[source], theme[source])
  const shape = { ...theme.shape, ...(theme[source] && theme[source].shape) }

  const tokens = {}

  for (const [key, value] of Object.entries(shape)) {
    tokens[`--${key}`] = value
  }

  // the app sits on this, a themed backdrop needs translucency to show through
  tokens['--backdrop'] = shape.backdrop || palette.surface.page

  for (const [group, prefix] of Object.entries(groups)) {
    for (const [key, value] of Object.entries(palette[group])) {
      tokens[`--${prefix}-${key}`] = value
    }
  }

  // a region inherits its surface palette and overrides it, components swap
  // the whole palette of their subtree with the scoped properties
  for (const region of regions) {
    const layer = (theme[source] && theme[source].regions && theme[source].regions[region]) || {}

    for (const [group, prefix] of Object.entries(groups)) {
      if (group === 'surface') continue

      for (const [key, value] of Object.entries(palette[group])) {
        const scoped = layer[group] && layer[group][key] !== undefined ? layer[group][key] : value
        tokens[`--${region}-${prefix}-${key}`] = scoped
      }
    }
  }

  return tokens
}

// the mode a theme shows for a darkMode choice, systemDark is the os setting
const resolve = (name, darkMode, systemDark) => {
  const theme = get(name)
  if (theme.scheme !== 'system') return theme.scheme
  if (darkMode === 'light' || darkMode === 'dark') return darkMode
  return systemDark ? 'dark' : 'light'
}

module.exports = { list, fallback, get, parse, resolve }
