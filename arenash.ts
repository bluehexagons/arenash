;(async function (global) {
  'use strong'
  // "imports"
  let vec2 = global.vec2
  let vec3 = global.vec3
  let mat3 = global.mat3
  let mat4 = global.mat4
  let requestAnimationFrame = global.requestAnimationFrame
  let localStorage = global.localStorage
  let ReadWriter = global.ReadWriter
  let Parser = global.Parser
  let FileStream = global.FileStream

  // TODO: isatty?
  const CODE_STRING = 0
  const EOF = -1
  const CODE_KEYBOARD = -2

  let lastPaste = ''
  let dbg
  let setPrimary
  let canvas = document.createElement('canvas')
  let ctx = canvas.getContext('2d')
  let mp = vec3.create()
  // let ma = 0
  let mn = [1, 0]
  let map = function (o) {
    if (!o) {
      return new Map()
    }
    let keys = Object.keys(o)
    let m = new Map()
    for (let key of keys) {
      // if (!isNaN(key) && parseFloat(key) === parseInt(key, 10)) {
      //   m.set(parseInt(key, 10), o[key])
      // } else {
      //   m.set(key, o[key])
      // }
      m.set(key, o[key])
    }
    return m
  }
  let defaults = map({
    'M1': 'shoot',
    'M3': 'secondary',
    'w': 'up',
    'a': 'left',
    's': 'down',
    'd': 'right',
    '1': 0,
    '2': 1,
    '3': 2,
    'z': 3,
    'x': 4,
    'c': 5,
    'r': 'reload',
    'q': 'swap',
    'e': 'use',
    'f': 'activate',
    'shift': 'shift',
    ' ': 'hand',
    '`': 'console',
    'enter': 'console',
    'escape': 'menu'
  })
  let bindings = new Map(defaults)
  let boundKeys = new Map()
  let updateKeyDescriptions = function () {
    boundKeys.clear()
    let entries = bindings.entries()
    for (let entry of entries) {
      if (boundKeys.has(entry[1])) {
        boundKeys.set(entry[1], boundKeys.get(entry[1]) + '/' + entry[0])
      } else {
        boundKeys.set(entry[1], entry[0])
      }
    }
  }
  updateKeyDescriptions()
  let pressed = new Map()
  let held = new Map()
  let released = new Map()
  let undef = 'undefined'
  let framerate = 60
  let frameMsTime = 1000 / 60
  let frameTime = 1 / framerate
  let mouseNames = {0: 'M1', 1: 'M2', 2: 'M3'}
  let needsReset = []
  let collisionMasks = {
    player: 1 << 0,
    shield: 1 << 1,
    enemy: 1 << 2
  }
  let hulls = {}
  let models = {
    square: [
      [-1, 1],
      [1, 1],
      [-1, -1],

      [-1, -1],
      [1, 1],
      [1, -1]
    ],
    triangle_bullet: [
      [-0.25, -1],
      [0.25, -1],
      [0, 0]
    ],
    triangle: [
      [-1, -1],
      [1, -1],
      [0, 1]
    ],
    bears: [[0.000000, 0.000000], [-0.065835, 0.971586], [-0.336803, 0.400000],
      [-0.318697, 0.000000], [-0.478231, -0.716563], [0.000000, -1.005496],
      [0.000000, 1.277156], [-0.065835, 0.971586], [0.000000, 0.000000],
      [-0.318697, 0.000000], [0.000000, 0.000000], [-0.336803, 0.400000],
      [-0.653152, -0.400000], [-0.478231, -0.716563], [-0.318697, 0.000000],
      [-0.318697, 0.000000], [0.000000, -1.005496], [0.000000, 0.000000],
      [-0.478231, -0.716563], [-0.450853, -0.990703], [0.000000, -1.005496],
      [0.000000, 0.000000], [0.336803, 0.400000], [0.065835, 0.971586],
      [0.318697, 0.000000], [0.000000, -1.005496], [0.478231, -0.716563],
      [0.000000, 0.000000], [0.065835, 0.971586], [0.000000, 1.277156],
      [0.318697, 0.000000], [0.336803, 0.400000], [0.000000, 0.000000],
      [0.653152, -0.400000], [0.318697, 0.000000], [0.478231, -0.716563],
      [0.318697, 0.000000], [0.000000, 0.000000], [0.000000, -1.005496],
      [0.478231, -0.716563], [0.000000, -1.005496], [0.450853, -0.990703]],
    weapon_001: [[0.000000, 0.890521], [0.000000, 0.103014], [0.054341, 0.863122],
      [0.427550, -0.396986], [0.350644, 0.103014], [0.000000, 0.103014],
      [0.000000, -0.652825], [0.062678, -0.708535], [0.000000, 0.103014],
      [0.062678, -0.708535], [0.150816, -0.756392], [0.000000, 0.103014],
      [0.150816, -0.756392], [0.238953, -0.913291], [0.000000, 0.103014],
      [0.238953, -0.913291], [0.427550, -0.396986], [0.000000, 0.103014],
      [0.000000, 0.103014], [0.350644, 0.103014], [0.259061, 0.423333],
      [0.000000, 0.103014], [0.259061, 0.423333], [0.167478, 0.743652],
      [0.000000, 0.103014], [0.167478, 0.743652], [0.054341, 0.863122],
      [0.000000, 0.890521], [-0.054341, 0.863122], [0.000000, 0.103014],
      [-0.427550, -0.396986], [0.000000, 0.103014], [-0.350644, 0.103014],
      [0.000000, -0.652825], [0.000000, 0.103014], [-0.062678, -0.708535],
      [-0.062678, -0.708535], [0.000000, 0.103014], [-0.150816, -0.756392],
      [-0.150816, -0.756392], [0.000000, 0.103014], [-0.238953, -0.913291],
      [-0.238953, -0.913291], [0.000000, 0.103014], [-0.427550, -0.396986],
      [0.000000, 0.103014], [-0.259061, 0.423333], [-0.350644, 0.103014],
      [0.000000, 0.103014], [-0.167478, 0.743652], [-0.259061, 0.423333],
      [0.000000, 0.103014], [-0.054341, 0.863122], [-0.167478, 0.743652]],
    dream: [[-0.506793, 0.649327], [-0.506793, 0.387760], [-0.327218, 0.649327],
      [-0.327218, -0.735461], [-0.147644, -0.803391], [-0.347272, -0.053837],
      [0.000000, -0.734802], [-0.147644, -0.803391], [-0.147644, -0.803391],
      [-0.147644, -0.803391], [0.000000, -0.679500], [0.000000, -0.734802],
      [-0.147644, -0.803391], [-0.327218, -0.735461], [-0.147644, -1.147185],
      [-0.506793, 0.649327], [-0.327218, 0.649327], [-0.506793, 0.997370],
      [-0.506793, 0.997370], [-0.327218, 0.649327], [-0.147644, 0.840389],
      [-0.327218, 0.649327], [-0.147644, 0.649327], [-0.147644, 0.840389],
      [-0.347272, -0.053837], [0.000000, -0.053837], [0.000000, 0.788984],
      [-0.506793, 0.387760], [-0.347272, -0.053837], [-0.147644, 0.649327],
      [-0.347272, -0.053837], [-0.147644, -0.803391], [0.000000, -0.053837],
      [-0.147644, -0.803391], [0.000000, -0.734802], [0.000000, -0.053837],
      [-0.327218, -0.735461], [-0.506793, -0.667532], [-0.506793, -0.769059],
      [-0.327218, -0.735461], [-0.506793, -0.769059], [-0.147644, -1.147185],
      [0.147644, 0.649327], [0.506793, 0.387760], [0.327218, 0.649327],
      [0.506793, -0.667532], [0.347272, -0.053837], [0.327218, -0.735461],
      [0.000000, -0.734802], [0.000000, -0.679500], [0.147644, -0.803391],
      [0.147644, -0.803391], [0.147644, -0.803391], [0.000000, -0.734802],
      [0.147644, -0.803391], [0.147644, -1.147185], [0.327218, -0.735461],
      [0.506793, 0.649327], [0.506793, 0.997370], [0.327218, 0.649327],
      [0.506793, 0.997370], [0.147644, 0.840389], [0.327218, 0.649327],
      [0.327218, 0.649327], [0.147644, 0.840389], [0.147644, 0.649327],
      [0.347272, -0.053837], [0.000000, 0.788984], [0.000000, -0.053837],
      [0.147644, 0.649327], [0.000000, 0.788984], [0.347272, -0.053837],
      [0.347272, -0.053837], [0.000000, -0.053837], [0.147644, -0.803391],
      [0.147644, -0.803391], [0.000000, -0.053837], [0.000000, -0.734802],
      [0.327218, -0.735461], [0.506793, -0.769059], [0.506793, -0.667532],
      [0.327218, -0.735461], [0.147644, -1.147185], [0.506793, -0.769059],
      [-0.506793, 0.387760], [-0.147644, 0.649327], [-0.327218, 0.649327],
      [0.506793, 0.387760], [0.506793, 0.649327], [0.327218, 0.649327],
      [-0.506793, -0.667532], [-0.327218, -0.735461], [-0.347272, -0.053837],
      [0.347272, -0.053837], [0.147644, -0.803391], [0.327218, -0.735461],
      [-0.347272, -0.053837], [0.000000, 0.788984], [-0.147644, 0.649327],
      [0.506793, 0.387760], [0.147644, 0.649327], [0.347272, -0.053837]],
    smothers: [[-0.838857, 0.062288], [0.000000, 0.062288], [-0.588730, 0.154925],
      [-0.131033, -0.838258], [0.000000, -0.979976], [0.000000, 0.062288],
      [-0.391583, 0.507657], [-0.200915, 0.406363], [-0.232566, 0.979708],
      [-0.504288, 0.318071], [-0.200915, 0.406363], [-0.391583, 0.507657],
      [-0.200915, 0.406363], [-0.504288, 0.318071], [-0.588730, 0.154925],
      [0.000000, 0.162568], [-0.200915, 0.406363], [-0.588730, 0.154925],
      [0.000000, 0.062288], [0.000000, 0.162568], [-0.588730, 0.154925],
      [-0.360771, -0.437712], [0.000000, 0.062288], [-0.838857, 0.062288],
      [-0.360771, -0.437712], [-0.262066, -0.739110], [0.000000, 0.062288],
      [-0.262066, -0.739110], [-0.131033, -0.838258], [0.000000, 0.062288],
      [0.838857, 0.062288], [0.588730, 0.154925], [0.000000, 0.062288],
      [0.131033, -0.838258], [0.000000, 0.062288], [0.000000, -0.979976],
      [0.391583, 0.507657], [0.232566, 0.979708], [0.200915, 0.406363],
      [0.504288, 0.318071], [0.391583, 0.507657], [0.200915, 0.406363],
      [0.588730, 0.154925], [0.504288, 0.318071], [0.200915, 0.406363],
      [0.000000, 0.162568], [0.588730, 0.154925], [0.200915, 0.406363],
      [0.000000, 0.062288], [0.588730, 0.154925], [0.000000, 0.162568],
      [0.360771, -0.437712], [0.838857, 0.062288], [0.000000, 0.062288],
      [0.360771, -0.437712], [0.000000, 0.062288], [0.262066, -0.739110],
      [0.262066, -0.739110], [0.000000, 0.062288], [0.131033, -0.838258]],
    shipshipship: [[-0.363014, 0.240781], [-0.585431, 0.597833], [-0.646366, 0.419307],
      [-0.750064, -1.870182], [-0.298351, -1.590070], [-0.428670, -0.830373],
      [0.000000, -1.184637], [0.000000, 0.967816], [-0.156349, 0.933035],
      [0.000000, -1.184637], [-0.156349, 0.933035], [-0.379830, 0.649558],
      [-0.379830, 0.649558], [-0.297264, 0.250845], [0.000000, -1.184637],
      [-0.340038, -0.116270], [-0.297264, 0.250845], [-0.363014, 0.240781],
      [-0.363014, 0.240781], [-0.297264, 0.250845], [-0.379830, 0.649558],
      [-0.379830, 0.649558], [-0.585431, 0.597833], [-0.363014, 0.240781],
      [-0.428670, -0.830373], [0.000000, -1.184637], [-0.340038, -0.116270],
      [0.000000, -1.184637], [-0.297264, 0.250845], [-0.340038, -0.116270],
      [-0.428670, -0.830373], [-0.139245, -1.417796], [0.000000, -1.184637],
      [-0.298351, -1.590070], [-0.139245, -1.417796], [-0.428670, -0.830373],
      [0.363014, 0.240781], [0.646366, 0.419307], [0.585431, 0.597833],
      [0.750064, -1.870182], [0.428670, -0.830373], [0.298351, -1.590070],
      [0.000000, -1.184637], [0.156349, 0.933035], [0.000000, 0.967816],
      [0.000000, -1.184637], [0.297264, 0.250845], [0.379830, 0.649558],
      [0.379830, 0.649558], [0.156349, 0.933035], [0.000000, -1.184637],
      [0.340038, -0.116270], [0.363014, 0.240781], [0.297264, 0.250845],
      [0.363014, 0.240781], [0.585431, 0.597833], [0.379830, 0.649558],
      [0.379830, 0.649558], [0.297264, 0.250845], [0.363014, 0.240781],
      [0.428670, -0.830373], [0.340038, -0.116270], [0.000000, -1.184637],
      [0.000000, -1.184637], [0.340038, -0.116270], [0.297264, 0.250845],
      [0.428670, -0.830373], [0.000000, -1.184637], [0.139245, -1.417796],
      [0.298351, -1.590070], [0.428670, -0.830373], [0.139245, -1.417796]],
    wingy: [[0.000000, -1.274910], [-0.426897, 0.038376], [-0.720710, 0.099149],
      [0.000000, -1.274910], [0.000000, 0.793526], [-0.304277, 0.989943],
      [0.000000, -1.274910], [-0.304277, 0.989943], [-0.288529, 0.572559],
      [0.000000, -1.274910], [-0.288529, 0.572559], [-0.534866, 0.606678],
      [0.000000, -1.274910], [-0.534866, 0.606678], [-0.426897, 0.038376],
      [-0.854473, -1.143438], [-0.608554, -1.577466], [-0.545661, -0.576695],
      [0.000000, -1.274910], [-0.720710, 0.099149], [-0.545661, -0.576695],
      [-0.608554, -1.577466], [0.000000, -1.274910], [-0.545661, -0.576695],
      [-1.018195, -1.061696], [-0.854473, -1.143438], [-0.545661, -0.576695],
      [-1.220000, -1.042485], [-1.018195, -1.061696], [-0.889191, -0.298035],
      [-1.018195, -1.061696], [-0.545661, -0.576695], [-0.889191, -0.298035],
      [-1.444757, -1.082928], [-1.220000, -1.042485], [-1.273782, -0.856190],
      [-1.609307, -0.774833], [-1.273782, -0.856190], [-1.388488, -0.647113],
      [-1.220000, -1.042485], [-0.889191, -0.298035], [-1.273782, -0.856190],
      [-1.273782, -0.856190], [-0.889191, -0.298035], [-1.388488, -0.647113],
      [-1.544470, -0.213289], [-1.771947, 0.531959], [-1.870287, 0.040114],
      [-0.889191, -0.298035], [-1.112781, -0.274297], [-1.388488, -0.647113],
      [-1.593803, 0.965957], [-1.432144, 0.354543], [-1.298770, 1.072284],
      [-1.105201, -0.027123], [-1.432144, 0.354543], [-1.771947, 0.531959],
      [-1.771947, 0.531959], [-1.432144, 0.354543], [-1.593803, 0.965957],
      [-1.112781, -0.274297], [-1.105201, -0.027123], [-1.771947, 0.531959],
      [-1.388488, -0.647113], [-1.112781, -0.274297], [-1.771947, 0.531959],
      [-1.771947, 0.531959], [-1.544470, -0.213289], [-1.388488, -0.647113],
      [0.000000, -1.274910], [0.720710, 0.099149], [0.426897, 0.038376],
      [0.000000, -1.274910], [0.304277, 0.989943], [0.000000, 0.793526],
      [0.000000, -1.274910], [0.288529, 0.572559], [0.304277, 0.989943],
      [0.000000, -1.274910], [0.534866, 0.606678], [0.288529, 0.572559],
      [0.000000, -1.274910], [0.426897, 0.038376], [0.534866, 0.606678],
      [0.854473, -1.143438], [0.545661, -0.576695], [0.608554, -1.577466],
      [0.000000, -1.274910], [0.545661, -0.576695], [0.720710, 0.099149],
      [0.608554, -1.577466], [0.545661, -0.576695], [0.000000, -1.274910],
      [1.018195, -1.061696], [0.545661, -0.576695], [0.854473, -1.143438],
      [1.220000, -1.042485], [0.889191, -0.298035], [1.018195, -1.061696],
      [1.018195, -1.061696], [0.889191, -0.298035], [0.545661, -0.576695],
      [1.444757, -1.082928], [1.273782, -0.856190], [1.220000, -1.042485],
      [1.609307, -0.774833], [1.388488, -0.647113], [1.273782, -0.856190],
      [1.220000, -1.042485], [1.273782, -0.856190], [0.889191, -0.298035],
      [1.273782, -0.856190], [1.388488, -0.647113], [0.889191, -0.298035],
      [1.544470, -0.213289], [1.870287, 0.040114], [1.771947, 0.531959],
      [0.889191, -0.298035], [1.388488, -0.647113], [1.112781, -0.274297],
      [1.593803, 0.965957], [1.298770, 1.072284], [1.432144, 0.354543],
      [1.105201, -0.027123], [1.771947, 0.531959], [1.432144, 0.354543],
      [1.771947, 0.531959], [1.593803, 0.965957], [1.432144, 0.354543],
      [1.112781, -0.274297], [1.771947, 0.531959], [1.105201, -0.027123],
      [1.388488, -0.647113], [1.544470, -0.213289], [1.771947, 0.531959],
      [1.771947, 0.531959], [1.112781, -0.274297], [1.388488, -0.647113]],
    is_bullet: [[-0.189186, -1.664289], [0.000000, -1.821780], [-0.396277, -1.228675],
      [0.000000, 1.761583], [-0.121078, 1.608389], [-0.132717, 0.656347],
      [-0.748249, -0.732316], [-0.323044, -0.928647], [-0.754425, -0.107552],
      [0.000000, 1.761583], [-0.132717, 0.656347], [0.000000, -1.821780],
      [-0.132717, 0.656347], [-0.323044, -0.928647], [-0.233186, -1.155043],
      [-0.132717, 0.656347], [-0.233186, -1.155043], [0.000000, -1.821780],
      [-0.199133, 1.341480], [-0.452547, 0.045435], [-0.323044, -0.928647],
      [-0.452547, 0.045435], [-0.754425, -0.107552], [-0.323044, -0.928647],
      [-0.199133, 1.341480], [-0.323044, -0.928647], [-0.121078, 1.608389],
      [0.000000, -1.821780], [-0.233186, -1.155043], [-0.396277, -1.228675],
      [-0.368890, -1.575799], [-0.189186, -1.664289], [-0.396277, -1.228675],
      [0.189186, -1.664289], [0.396277, -1.228675], [0.000000, -1.821780],
      [0.323044, -0.928647], [0.121078, 1.608389], [0.132717, 0.656347],
      [0.748249, -0.732316], [0.754425, -0.107552], [0.323044, -0.928647],
      [0.000000, 1.761583], [0.000000, -1.821780], [0.132717, 0.656347],
      [0.000000, -1.821780], [0.233186, -1.155043], [0.132717, 0.656347],
      [0.233186, -1.155043], [0.323044, -0.928647], [0.132717, 0.656347],
      [0.199133, 1.341480], [0.323044, -0.928647], [0.452547, 0.045435],
      [0.452547, 0.045435], [0.323044, -0.928647], [0.754425, -0.107552],
      [0.199133, 1.341480], [0.121078, 1.608389], [0.323044, -0.928647],
      [0.000000, -1.821780], [0.396277, -1.228675], [0.233186, -1.155043],
      [0.368890, -1.575799], [0.396277, -1.228675], [0.189186, -1.664289],
      [-0.121078, 1.608389], [-0.323044, -0.928647], [-0.132717, 0.656347],
      [0.121078, 1.608389], [0.000000, 1.761583], [0.132717, 0.656347]],
    ratarolland: [[0.757590, -0.878397], [0.702496, -0.768167], [0.694249, -0.824794],
      [0.061076, -0.758881], [-0.000001, -0.824306], [0.049922, -0.806967],
      [0.126712, -0.642265], [0.061076, -0.758881], [0.104411, -0.728178],
      [0.192800, -0.482759], [0.126712, -0.642265], [0.170288, -0.612565],
      [0.596207, -0.564351], [0.239022, -0.496606], [0.273573, -0.620048],
      [0.702496, -0.768167], [0.624189, -0.763619], [0.694249, -0.824794],
      [0.613215, -0.637562], [0.624189, -0.763619], [0.702496, -0.768167],
      [0.613215, -0.637562], [0.524540, -0.728812], [0.624189, -0.763619],
      [0.596207, -0.564351], [0.524540, -0.728812], [0.613215, -0.637562],
      [0.596207, -0.564351], [0.426885, -0.727368], [0.524540, -0.728812],
      [0.596207, -0.564351], [0.316650, -0.677025], [0.426885, -0.727368],
      [0.596207, -0.564351], [0.273573, -0.620048], [0.316650, -0.677025],
      [0.682242, -0.443262], [0.221694, -0.478369], [0.239022, -0.496606],
      [0.623618, -0.498444], [0.239022, -0.496606], [0.596207, -0.564351],
      [0.682242, -0.443262], [0.239022, -0.496606], [0.623618, -0.498444],
      [0.000000, 0.000000], [0.097030, 0.619682], [0.000001, 0.606037],
      [0.753392, -0.408055], [0.221694, -0.478369], [0.682242, -0.443262],
      [0.727144, -0.338927], [0.753392, -0.408055], [0.842534, -0.397084],
      [0.727144, -0.338927], [0.221694, -0.478369], [0.753392, -0.408055],
      [0.556718, -0.227342], [0.220249, -0.478589], [0.221694, -0.478369],
      [0.221694, -0.478369], [0.727144, -0.338927], [0.556718, -0.227342],
      [0.444577, -0.102206], [0.220249, -0.478589], [0.556718, -0.227342],
      [0.427661, -0.019773], [0.220249, -0.478589], [0.444577, -0.102206],
      [0.220249, -0.478589], [0.000000, 0.000000], [0.192800, -0.482759],
      [0.192800, -0.482759], [0.000000, 0.000000], [0.126712, -0.642265],
      [0.126712, -0.642265], [0.000000, 0.000000], [0.061076, -0.758881],
      [0.000000, 0.000000], [-0.000001, -0.824306], [0.061076, -0.758881],
      [0.000000, 0.000000], [0.220249, -0.478589], [0.427661, -0.019773],
      [0.553071, 0.291766], [0.000000, 0.000000], [0.427661, -0.019773],
      [0.597753, 0.412979], [0.000000, 0.000000], [0.553071, 0.291766],
      [0.665662, 0.520772], [0.000000, 0.000000], [0.597753, 0.412979],
      [0.665662, 0.520772], [0.097030, 0.619682], [0.000000, 0.000000],
      [0.665662, 0.520772], [0.184660, 0.661147], [0.097030, 0.619682],
      [0.758910, 0.596202], [0.279876, 0.758386], [0.184660, 0.661147],
      [0.758910, 0.596202], [0.184660, 0.661147], [0.665662, 0.520772],
      [0.279876, 0.758386], [0.403722, 0.938978], [0.324059, 0.916945],
      [0.819180, 0.640003], [0.279876, 0.758386], [0.758910, 0.596202],
      [1.271694, 0.843174], [0.881435, 0.791957], [0.819180, 0.640003],
      [0.881435, 0.791957], [0.610172, 0.838217], [0.819180, 0.640003],
      [0.819180, 0.640003], [0.610172, 0.838217], [0.279876, 0.758386],
      [0.610172, 0.838217], [0.491000, 0.885984], [0.279876, 0.758386],
      [0.491000, 0.885984], [0.403722, 0.938978], [0.279876, 0.758386],
      [0.403722, 0.938978], [0.335124, 1.006352], [0.324059, 0.916945],
      [-0.757593, -0.878395], [-0.694251, -0.824792], [-0.702498, -0.768165],
      [-0.061078, -0.758881], [-0.049924, -0.806967], [-0.000001, -0.824306],
      [-0.126714, -0.642264], [-0.104413, -0.728178], [-0.061078, -0.758881],
      [-0.192801, -0.482758], [-0.170290, -0.612565], [-0.126714, -0.642264],
      [-0.596209, -0.564350], [-0.273575, -0.620048], [-0.239024, -0.496605],
      [-0.702498, -0.768165], [-0.694251, -0.824792], [-0.624192, -0.763617],
      [-0.613217, -0.637560], [-0.702498, -0.768165], [-0.624192, -0.763617],
      [-0.613217, -0.637560], [-0.624192, -0.763617], [-0.524542, -0.728810],
      [-0.596209, -0.564350], [-0.613217, -0.637560], [-0.524542, -0.728810],
      [-0.596209, -0.564350], [-0.524542, -0.728810], [-0.426887, -0.727367],
      [-0.596209, -0.564350], [-0.426887, -0.727367], [-0.316651, -0.677024],
      [-0.596209, -0.564350], [-0.316651, -0.677024], [-0.273575, -0.620048],
      [-0.682243, -0.443261], [-0.239024, -0.496605], [-0.221695, -0.478368],
      [-0.623620, -0.498443], [-0.596209, -0.564350], [-0.239024, -0.496605],
      [-0.682243, -0.443261], [-0.623620, -0.498443], [-0.239024, -0.496605],
      [0.000000, 0.000000], [0.000001, 0.606037], [-0.097029, 0.619683],
      [-0.753393, -0.408053], [-0.682243, -0.443261], [-0.221695, -0.478368],
      [-0.727145, -0.338925], [-0.842535, -0.397081], [-0.753393, -0.408053],
      [-0.727145, -0.338925], [-0.753393, -0.408053], [-0.221695, -0.478368],
      [-0.556719, -0.227340], [-0.727145, -0.338925], [-0.221695, -0.478368],
      [-0.221695, -0.478368], [-0.220250, -0.478588], [-0.556719, -0.227340],
      [-0.444577, -0.102205], [-0.556719, -0.227340], [-0.220250, -0.478588],
      [-0.427661, -0.019772], [-0.444577, -0.102205], [-0.220250, -0.478588],
      [-0.220250, -0.478588], [-0.192801, -0.482758], [0.000000, 0.000000],
      [-0.192801, -0.482758], [-0.126714, -0.642264], [0.000000, 0.000000],
      [-0.126714, -0.642264], [-0.061078, -0.758881], [0.000000, 0.000000],
      [0.000000, 0.000000], [-0.061078, -0.758881], [-0.000001, -0.824306],
      [0.000000, 0.000000], [-0.427661, -0.019772], [-0.220250, -0.478588],
      [-0.553071, 0.291768], [-0.427661, -0.019772], [0.000000, 0.000000],
      [-0.597752, 0.412981], [-0.553071, 0.291768], [0.000000, 0.000000],
      [-0.665661, 0.520774], [-0.597752, 0.412981], [0.000000, 0.000000],
      [-0.665661, 0.520774], [0.000000, 0.000000], [-0.097029, 0.619683],
      [-0.665661, 0.520774], [-0.097029, 0.619683], [-0.184659, 0.661147],
      [-0.758909, 0.596204], [-0.184659, 0.661147], [-0.279874, 0.758387],
      [-0.758909, 0.596204], [-0.665661, 0.520774], [-0.184659, 0.661147],
      [-0.279874, 0.758387], [-0.324057, 0.916946], [-0.403720, 0.938979],
      [-0.819178, 0.640005], [-0.758909, 0.596204], [-0.279874, 0.758387],
      [-1.271692, 0.843178], [-0.819178, 0.640005], [-0.881433, 0.791959],
      [-0.881433, 0.791959], [-0.819178, 0.640005], [-0.610170, 0.838219],
      [-0.819178, 0.640005], [-0.279874, 0.758387], [-0.610170, 0.838219],
      [-0.610170, 0.838219], [-0.279874, 0.758387], [-0.490998, 0.885986],
      [-0.490998, 0.885986], [-0.279874, 0.758387], [-0.403720, 0.938979],
      [-0.403720, 0.938979], [-0.324057, 0.916946], [-0.335121, 1.006353]]
  }
  let resetInput = function () {
    let i = needsReset.length
    let key
    while (i--) {
      key = needsReset[i]
      pressed.set(key, false)
      released.set(key, false)
    }
  }
  let segIntersection2 = (function () {
    let b = vec2.create()
    let c = vec2.create()
    let d = vec2.create()
    return function (out, a1, a2, b1, b2) {
      let bXd, t, u
      vec2.subtract(b, a2, a1)
      vec2.subtract(d, b2, b1)
      bXd = vec2.crossVal(b, d)

      if (bXd === 0) {
        return false
      }
      vec2.subtract(c, b1, a1)

      t = (c[0] * d[1] - c[1] * d[0]) / bXd
      if (t < 0 || t > 1) {
        return false
      }
      u = (c[0] * b[1] - c[1] * b[0]) / bXd
      if (u < 0 || u > 1) {
        return false
      }
      out[0] = a1[0] + t * b[0]
      out[1] = a1[1] + t * b[1]
      return true
    }
  }())
  let segIntersection = (function () {
    let s1 = vec2.create()
    let s2 = vec2.create()
    let s3 = vec2.create()
    return function (out, a1, a2, b1, b2) {
      let s, t, s2Xs1i
      s1[0] = a2[0] - a1[0]
      s1[1] = a2[1] - a1[1]
      s2[0] = b2[0] - b1[0]
      s2[1] = b2[1] - b1[1]
      s3[0] = a1[0] - b1[0]
      s3[1] = a1[1] - b1[1]
      // vec2.subtract(s1, a2, a1)
      // vec2.subtract(s2, b2, b1)
      // vec2.subtract(s3, a1, b1)

      s2Xs1i = 1 / (-s2[0] * s1[1] + s1[0] * s2[1])

      s = (s1[0] * s3[1] - s1[1] * s3[0]) * s2Xs1i

      if (s < 0 || s > 1) {
        return false
      }

      t = (s2[0] * s3[1] - s2[1] * s3[0]) * s2Xs1i

      if (t >= 0 && t <= 1) {
        // Collision detected
        out[0] = a1[0] + (t * s1[0])
        out[1] = a1[1] + (t * s1[1])
        return true
      }

      return false // No collision
    }
  }())
  /* test code
    a = vec2.create()
    test = function (f, arr) { return arr[0] === f(a, arr[1], arr[2], arr[3], arr[4]); }
    success = [true, [0, 0], [1, 1], [0, 1], [1, 0]]
    fail = [false, [0, 0], [1, 1], [0, 1], [1, 2]]

    s = Date.now();i = 1000000;while (i--) { test(segIntersection, fail); test(segIntersection, success); }console.log(Date.now() - s)
    s = Date.now();i = 1000000;while (i--) { test(segIntersection2, fail); test(segIntersection2, success); }console.log(Date.now() - s)
  */
  class LinkedList {
    links = []
    start
    last
    iter
    length = 0
    rm = false
    constructor() {
      let links = []
      let start = { prev: null, next: null, data: null }
      this.start = start
      this.last = start
      this.iter = start
    }
    push(data) {
      let node
      if (this.links.length > 0) {
        node = this.links[this.links.length - 1]
        node.data = data
        this.links.length--
      } else {
        node = { prev: null, next: null, data: data }
      }
      this.last.next = node
      node.prev = this.last
      node.next = null
      this.last = node
      this.length++
      return node
    }
    removeNode(node) {
      this.links.push(node)
      node.prev.next = node.next
      if (node.next !== null) {
        node.next.prev = node.prev
      }
      if (node === this.last) {
        this.last = node.prev
      }
      this.length--
    }
    removeCurrent() {
      if (this.rm) {
        this.removeNode(this.iter)
        this.iter = this.iter.prev
      }
    }
    clear() {
      let node = this.start
      while (true) {
        node = node.next
        if (node === null) {
          return
        }
        // recycle nodes because why not?
        // never operates on start node, which is not used to store data
        this.links.push(node)
      }
      this.start.next = null
      this.length = 0
    }
    current() {
      return this.iter.data
    }
    next() {
      let node = this.iter.next
      if (node !== null) {
        this.iter = node
        this.rm = true
        return node.data
      } else {
        this.iter = this.start
        this.rm = false
        return node
      }
    }
    reset() {
      this.iter = this.start
      this.rm = false
    }
    break() {
      this.iter = this.last
      this.rm = true
    }
    toArray() {
      let node = this.start
      let array = []
      while (true) {
        node = node.next
        if (node === null) {
          break
        }
        array.push(node.data)
      }
      return array
    }
  }
  /* class SortingList {
    constructor () {
      let links = []
      let start = { next: null }
      let iter = start
      let toArray = []
      this.length = 0
      this.push = function (data) {
        let node
        let at = start
        if (links.length > 0) {
          node = links[links.length - 1]
          node.data = data
          links.length--
        } else {
          node = { next: null, data: data }
        }
        do {
          if (at.next === null || at.next.data > data) {
            node.next = at.next
            at.next = node
            this.length++
            break
          } else if (at.next.data === data) {
            // for our purposes, don't allow duplicates
            break
          }
          at = at.next
        } while (true)
      }
      this.clear = function () {
        let node = start
        while (true) {
          node = node.next
          if (node === null) {
            break
          }
          // recycle nodes because why not?
          // never operates on start node, which is not used to store data
          links.push(node)
        }
        start.next = null
        this.length = 0
      }
      this.clearNext = function () {
        let node = iter.next
        if (node !== null) {
          iter = node
          links.push(node)
          return node.data
        } else {
          iter = start
          start.next = null
          this.length = 0
          return node
        }
        return node && node.data
      }
      this.next = function () {
        let node = iter.next
        if (node !== null) {
          iter = node
          return node.data
        } else {
          iter = start
          return node
        }
      }
      this.toArray = function () {
        let node = start
        toArray.length = 0
        while (true) {
          node = node.next
          if (node === null) {
            break
          }
          toArray.push(node.data)
        }
        return toArray
      }
      this.start = start
    }
  } */
  let now = Date.now()
  // entities = [],
  let entities = new LinkedList()
  let bullets = new LinkedList()
  let particles = new LinkedList()
  let spawners = new LinkedList()
  let colliders = new LinkedList()
  let removed = {}
  // let scheduledForRemoval = new SortingList()
  /* let scheduleRemoval = function (entity) {
    let i, l = entities.length, index
    for (i = 0; i < l; i++) {
      if (entities[i] === entity) {
        index = i
        removed[index] = true
        scheduledForRemoval.push(index)
        break
      }
    }
  } */
  /* let entityGarbageThreshold = 128
  let garbageCollectTime = 1000
  let collecting = false
  let nextCollection = now + garbageCollectTime
  let collectGarbageEntities = function () {
    let index
    let nindex
    let ct = 1
    index = scheduledForRemoval.clearNext()
    delete removed[index]
    nindex = scheduledForRemoval.clearNext()
    while (index < entities.length - ct) {
      if (index + ct === nindex) {
        delete removed[nindex]
        ct++
        nindex = scheduledForRemoval.clearNext()
      } else {
        entities[index] = entities[index + ct]
        index++
      }
    }
    entities.length = index
  } */
  /* test:
  todo: replace with doubly linked list because this system is stupidly overcomplicated
  entities.push(9);entities.push(3);entities.push(999);entities.push(1);entities.push(40);entities.push(1000);entities.push(9000)
  scheduleRemoval(40);scheduleRemoval(9);scheduleRemoval(1000)
  console.log(entities)
  console.log(removed)
  console.log(scheduledForRemoval.toArray())
  collectGarbageEntities()
  console.log('--- collected ---')
  console.log('result should be: ', [3, 999, 1, 9000], {}, [])
  console.log(entities);console.log(removed);console.log(scheduledForRemoval.toArray())
  */
  let hand = []
  let discarded = []
  let ship = null
  let lastPlayedIndex = null
  let returnToHand = function (card) {
    hand.push(card)
  }
  let attachWeapon = function (weapon, parent, position, rotation) {
    weapon.parent = parent
    weapon.pos = position
    weapon.mesh.setRotation(rotation)
  }
  let behaviors = {
    moveForward: function (entity) {
      vec2.copy(entity.lastPos, entity.pos)
      vec2.add(entity.pos, entity.pos, entity.delta)
    },
    lifetime: function (entity) {
      if (entity.killOn <= now) {
        bullets.removeCurrent()
      }
    }
  }
  /* let particleBehaviors = {
    putOnMouse: function (entity) {
      entity.pos[0] = mp[0]
      entity.pos[1] = mp[1]
    },
    lifetime: function (entity) {
      if (entity.killOn <= now) {
        particles.removeCurrent()
      }
    }
  }
  let effects = (function () {
    let effects = {}
    effects.Cursor = class {
      constructor () {
        // this.parent = parent
        this.parent = undefined
        this.pos = vec2.create()
        this.angle = Math.PI * 0.25

        let transform = mat3.create()
        mat3.rotate(transform, transform, Math.PI * 0.25)
        mat3.scale(transform, transform, [30, 30])

        this.transform = transform

        this.model = models.triangle
        this.ticks = [particleBehaviors.putOnMouse]
      }
    }
    return effects
  }()) */
  // let collisionHistory = []
  let bulletCollisions = {
    line: (function () {
      let point = vec2.create()
      let p1 = vec2.create()
      let p2 = vec2.create()
      let p3 = vec2.create()
      return function (bullet) {
        // let cell = colliders
        let collider
        let mask = bullet.mask
        let mesh
        let i
        let l
        let lp
        let p
        let ep
        while (true) {
          collider = colliders.next()
          if (collider === null) {
            break
          }
          if ((collider.mask & mask) !== 0) {
            mesh = collider.mesh
            l = mesh.length
            lp = bullet.lastPos
            p = bullet.pos
            ep = collider.entity.pos
            for (i = 0; i < l; i = i + 3) {
              // note: temporary while still using triangle render mesh
              vec2.add(p1, mesh[i], ep)
              vec2.add(p2, mesh[i + 1], ep)
              vec2.add(p3, mesh[i + 2], ep)

              if (segIntersection2(point, lp, p, p1, p2) ||
                segIntersection2(point, lp, p, p2, p3) ||
                segIntersection2(point, lp, p, p3, p1)) {
                // collision happened
                bullets.removeCurrent()
                collider.entity.hitBy(bullet)
                colliders.break()
                /* console.log('hit', segIntersection2(point, lp, p, mesh[i], mesh[i + 1]),
                  segIntersection2(point, lp, p, mesh[i + 1], mesh[i + 2]),
                  segIntersection2(point, lp, p, mesh[i + 2], mesh[i]))
                console.log(lp, p, mesh[i], mesh[i + 1])
                console.log(lp, p, mesh[i + 1], mesh[i + 2])
                console.log(lp, p, mesh[i + 2], mesh[i])
                global.lastHit = collider; */
                break
              }
            }
          }
        }
      }
    }())
  }
  let copyModel = function (model) {
    let arr = []
    let i = model.length
    arr.length = i
    while (i--) {
      arr[i] = [model[i][0], model[i][1]]
    }
    return arr
  }
  class MeshInstance {
    model
    mesh
    scale
    rotation
    facing
    transform
    stale
    constructor (modelName, scale, rotation) {
      this.model = models[modelName]
      this.mesh = copyModel(models[modelName])
      this.scale = scale
      this.rotation = rotation
      this.facing = [Math.sin(rotation), Math.cos(rotation)]
      this.transform = mat3.create()
      this.stale = scale !== 1 || rotation !== 0
    }
    setRotation (rotation) {
      if (this.rotation !== rotation) {
        this.stale = true
        this.rotation = rotation
        this.facing[0] = Math.sin(rotation)
        this.facing[1] = Math.cos(rotation)
      }
    }
    setFacing (facing) {
      if (this.facing[0] !== facing[0] && this.facing[1] !== facing[1]) {
        this.stale = true
        // this.rotation = rotation
        this.facing[0] = facing[0]
        this.facing[1] = facing[1]
        this.rotation = Math.atan2(this.facing[0], this.facing[1])
        // TODO: remove primary use of rotation property?
      }
    }
    setScale (scale) {
      if (this.scale !== scale) {
        this.stale = true
        this.scale = scale
      }
    }
    update () {
      let i, model, mesh, transform
      if (this.stale) {
        mat3.setTransform(this.transform, this.scale, this.facing)
        model = this.model
        mesh = this.mesh
        transform = this.transform
        i = model.length
        while (i--) {
          vec2.transformMat3(mesh[i], model[i], transform)
        }
        this.stale = false
      }
    }
  }
  class CollisionData {
    entity
    mask
    mesh
    node
    constructor (entity, mask) {
      this.entity = entity
      this.mask = mask
      this.mesh = entity.collisionMesh || entity.mesh.mesh
      this.node = -1
    }
    get active () {
      return this.node !== -1
    }
    set active (val) {
      if (val && this.node === -1) {
        this.node = colliders.push(this)
      } else if (!val && this.node !== -1) {
        colliders.removeNode(this.node)
        this.node = -1
      }
    }
  }
  class Projectile {
    ticks
    mesh
    modelName
    parent
    collision
    pos
    lastPos
    delta
    speed
    rotation
    scale
    constructor (data, parent) {
      this.ticks = null
      this.mesh = null
      this.modelName = ''
      this.parent = parent
      this.collision = bulletCollisions.line
      this.pos = vec2.clone(parent.pos)
      this.lastPos = vec2.clone(parent.pos)
      this.delta = vec2.create()
      this.speed = 0
      this.rotation = 0
      this.scale = 1
    }
    init () {
      this.mesh = new MeshInstance(this.modelName, this.scale, this.rotation)
      this.mesh.update()
      this.delta[0] = -Math.sin(this.rotation) * this.speed
      this.delta[1] = Math.cos(this.rotation) * this.speed
    }
  }
  let projectiles = (function () {
    let projectiles : any = {}
    projectiles.Bullet = class extends Projectile {
      killOn
      mask
      constructor (data, parent) {
        super(data, parent)
        this.scale = 30
        this.rotation = parent.mesh.rotation + ((Math.random() * 2 - 1) * data.spread)
        this.speed = (data.speed + ((Math.random() * 2 - 1) * data.variance)) * frameTime
        this.modelName = 'triangle_bullet'
        this.killOn = now + data.lifetime
        this.mask = data.mask
        this.ticks = [behaviors.moveForward, behaviors.lifetime]
      }
    }
    return projectiles
  }())
  let makeProjectile = function (Projectile, data, ship) {
    let p = new Projectile(data, ship)
    p.init()
    return p
  }

  let copyProps = function (from, to) {
    let keys = Object.keys(from)
    for (let key of keys) {
      to[key] = from[key]
    }
  }
  let mapToObj = function (from, to) {
    let keys = from.keys()
    for (let key of keys) {
      if (to.hasOwnProperty(key)) {
        to[key] = from.get(key)
      }
      /* else {
        dbg('Failed to copy data property ' + key + ' to object from map')
      } */
    }
  }
  let doTicks = function (thing) {
    let i
    let l = thing.ticks.length
    for (i = 0; i < l; i++) {
      thing.ticks[i](thing)
    }
  }
  /* let doFor = function (thing, array) {
    let i
    let l = array.length
    for (i = 0; i < l; i++) {
      array[i](thing)
    }
  } */
  // TODO: Redesign these systems
  let traits = (function () {
    let traits = {
      singleWeapon: null
    }

    let swTick = (ship) => {
      ship.equipment.active && doTicks(ship.equipment.active)
      if (pressed.get('swap')) {
        if (held.get('shift')) {
          ship.equipment.drop()
        } else {
          ship.equipment.swap()
        }
      }
    }
    class SingleWeapon {
      weapons
      weapon
      builtin
      active
      ship
      constructor (ship) {
        this.weapons = []
        this.weapon = null
        this.builtin = null
        this.active = null
        this.ship = ship
        ship.ticks.push(swTick)
      }
      equip (weapon) {
        if (this.weapon) {
          returnToHand(this.weapon.card)
        }
        this.weapon = weapon
        this.active = this.weapon
        this.weapons[0] = this.active
        attachWeapon(weapon, this.ship, this.ship.pos, this.ship.mesh.rotation)
      }
      swap () {
        if (this.active === this.builtin && this.weapon) {
          this.active = this.weapon
        } else if (this.active === this.weapon && this.builtin) {
          this.active = this.builtin
        }
        this.weapons[0] = this.active
      }
      drop () {
        if (this.builtin && this.active !== this.builtin) {
          returnToHand(this.weapon.card)
          this.weapon = null
          this.active = this.builtin
          this.weapons[0] = this.active
        }
      }
      transfer (weapon) {
        if (!this.weapon) {
          this.weapon = weapon
          this.active = this.weapon
          attachWeapon(weapon, this.ship, this.ship.pos, this.ship.mesh.rotation)
          return true
        }
        return false
      }
      dump (ship) {
        if (this.weapon) {
          if (!ship.equipment.transfer(this.weapon)) {
            returnToHand(this.weapon.card)
          }
          this.weapon = null
          this.active = this.builtin
        }
      }
      setBuiltin (weapon) {
        this.builtin = weapon
        if (!this.active) {
          this.active = this.builtin
          this.weapons[0] = this.active
          attachWeapon(weapon, this.ship, this.ship.pos, this.ship.mesh.rotation)
        }
      }
    }
    traits.singleWeapon = function (ship) {
      ship.equipment = new SingleWeapon(ship)
    }
    return traits
  }())
  let shipTick = (function () {
    let tick = {
      standard: null,
      rotateToMouse: null,
      rotateToShip: null
    }
    let normalized = 1 / Math.sqrt(2)
    let standardTick = function (ship) {
      let dx = (held.get('left') ? -1 : 0) + (held.get('right') ? 1 : 0)
      let dy = (held.get('up') ? 1 : 0) + (held.get('down') ? -1 : 0)
      if (dx !== 0 && dy !== 0) {
        dx = dx * normalized
        dy = dy * normalized
      }
      ship.pos[0] = ship.pos[0] + dx * ship.movementSpeed
      ship.pos[1] = ship.pos[1] + dy * ship.movementSpeed
    }
    tick.standard = function (ship) {
      // ship.movementSpeed: units/s
      ship.movementSpeed = ship.movementSpeed * frameTime
      ship.ticks.push(standardTick)
    }
    let rotateToMouseTick = function (ship) {
      // if (rotated) {
      // mat3.rotate(ship.transform, ship.transform, -mat3.angle(ship.transform))
      // mat3.rotate(ship.transform, ship.transform, ma)
      // console.log('what')
      // }
      // mat3.rotate(ship.transform, ship.transform, ma-mat3.angle(ship.transform))
      // mat3.rotateTo(ship.transform, ship.transform, ma)
      // ship.mesh.setRotation(ma)
      ship.mesh.setFacing(mn)
      ship.mesh.update()
    }
    tick.rotateToMouse = function (ship) {
      ship.turnRate = ship.turnRate * frameTime
      ship.ticks.push(rotateToMouseTick)
    }
    let rotateToShipTick = function (entity) {
      // mat3.rotateBetweenPoints(entity.transform, entity.transform, entity.pos, ship.pos)
      entity.mesh.setRotation(Math.atan2(ship.pos[1] - entity.pos[1], ship.pos[0] - entity.pos[0]) - Math.PI * 0.5)
    }
    tick.rotateToShip = function (entity) {
      // entity.turnRate = entity.turnRate * frameTime
      entity.ticks.push(rotateToShipTick)
    }
    return tick
  }())
  /* let makeHull = function (name) {
    let hull
    let model
    let arr
    let i
    let point
    // return [] // why was this here if function wasn't even used?
    if (hulls[name]) {
      hull = hulls[name]
    } else {
      // find a left-most point
      model = models[name]
      i = model.length
      while (i--) {
      }
    }
    arr = []
    i = hull.length
    arr.length = i
    while (i--) {
      arr[i] = [hull[i][0], hull[i][1]]
    }
    return arr
  } */
  /* broken function
  let towardAngle = function (fromRad, toRad, byRad) {
    if (toRad < fromRad) {
      byRad = -byRad
    }
    return fromRad + byRad
  } */

  let hitHandlers = {
    reduceAndRemove: function (bullet) {
      this.hitpoints = this.hitpoints - 256
      if (this.hitpoints < 0) {
        if (this.node !== null) {
          entities.removeNode(this.node)
          colliders.removeNode(this.collider.node)
        }
      }
    }
  }
  let weaponTick = (function () {
    let tick = {
      auto: null,
      reload: null
    }
    let autoTick = function (weapon) {
      if (held.get('shoot')) {
        if (now >= weapon.nextFire) {
          weapon.nextFire = now + weapon.fireRate
          if (weapon.ammunition) {
            weapon.shoot(weapon)
          }
          if (weapon.ammunition > 0) {
            weapon.ammunition--
          }
        }
      }
    }
    tick.auto = function (weapon) {
      weapon.nextFire = 0
      weapon.fireRate = weapon.fireRate || 0
      weapon.ticks.push(autoTick)
    }
    let reloadTick = function (weapon) {
      if (pressed.get('reload')) {
        if (!weapon.reloading && weapon.sideAmmo) {
          weapon.reloading = true
          weapon.reloadEnd = now + weapon.reloadTime
          weapon.sideAmmo = weapon.sideAmmo + weapon.ammunition
          weapon.ammunition = 0
        }
      }
      if (weapon.reloading) {
        if (now > weapon.reloadEnd) {
          weapon.reloading = false
          weapon.ammunition = Math.min(weapon.sideAmmo, weapon.magSize)
          weapon.sideAmmo = weapon.sideAmmo - weapon.ammunition
          dbg('reloaded', weapon.ammunition, weapon.sideAmmo)
        }
      }
    }
    tick.reload = function (weapon) {
      weapon.reloading = false
      weapon.reloadEnd = 0
      weapon.ticks.push(reloadTick)
    }
    return tick
  }())
  let weaponShoot = {
    shootProjectile: function (weapon) {
      bullets.push(makeProjectile(weapon.Projectile, weapon.projectileData, ship))
    }
  }
  class Weapon {
    data
    scale
    rotation
    turnRate
    modelName
    ammunition
    sideAmmo
    magSize
    nextFire
    fireRate
    reloadTime
    ticks
    equip
    shoot
    projectileData
    Projectile
    parent
    pos
    mesh
    constructor (data) {
      data = data || {}
      this.data = map(data)

      this.scale = 1
      this.rotation = 0
      this.turnRate = 0
      this.modelName = ''
      this.ammunition = -1
      this.sideAmmo = -1
      this.magSize = -1
      this.nextFire = 0
      this.fireRate = 0
      this.reloadTime = -1

      this.ticks = []
      this.equip = []
      this.shoot = weaponShoot.shootProjectile
      this.projectileData = null
      this.Projectile = projectiles.Bullet
      this.parent = null
      this.pos = null

      this.mesh = null
    }
    init () {
      mapToObj(this.data, this)
      if (this.magSize === -1) {
        this.magSize = this.ammunition
      }
      ;(this.data.get('tick') || weaponTick.auto)(this)
      ;(this.data.get('rotate') || shipTick.rotateToMouse)(this)
      if (this.sideAmmo >= 0) {
        weaponTick.reload(this)
      }
      this.projectileData = this.projectileData || { speed: 4000, variance: 1000, spread: Math.PI * 0.1, lifetime: 500, mask: 0 }
      this.projectileData.mask = collisionMasks.enemy
      this.mesh = new MeshInstance(this.modelName, this.scale, this.rotation)
      // this.mesh.setRotation(this.rotation)
      this.mesh.update()
    }
  }
  let weapons = {
    Pewgun: class extends Weapon {
      constructor (data) {
        super(data)

        this.scale = 50
        this.turnRate = Math.PI * 0.2
        this.modelName = 'triangle'
        this.reloadTime = 2000

        this.shoot = weaponShoot.shootProjectile
        this.projectileData = null
        this.Projectile = projectiles.Bullet
      }
    },
    Trigun: class extends Weapon {
      constructor (data) {
        super(data)

        this.scale = 50
        this.turnRate = Math.PI * 0.2
        this.modelName = 'triangle'
        this.reloadTime = 2000

        this.shoot = weaponShoot.shootProjectile
        this.projectileData = null
        this.Projectile = projectiles.Bullet
      }
    }
  }
  let makeWeapon = function (data, parent, position, rotation) {
    let weapon = new weapons[data.kind](data)
    if (parent) {
      weapon.parent = parent
      weapon.pos = position
      weapon.rotation = rotation
    }
    weapon.init()
    return weapon
  }
  class Ship {
    data
    modelName
    scale
    rotation
    mesh
    collisionMesh
    collisionMasks
    hitBy
    movementSpeed
    turnRate
    hitpoints
    pos
    weapon
    card
    ticks
    maxHitpoints = 0
    equipment
    collider
    constructor (data) {
      this.data = map(data)

      this.modelName = ''
      this.scale = 0
      this.rotation = 0
      this.mesh = null

      this.collisionMesh = null
      this.collisionMasks = collisionMasks.player
      this.hitBy = hitHandlers.reduceAndRemove

      this.movementSpeed = 0
      this.turnRate = 0
      this.hitpoints = 0
      this.pos = vec2.create()
      this.weapon = null
      this.card = null
      this.ticks = []
    }
    init () {
      mapToObj(this.data, this)
      this.maxHitpoints = this.hitpoints
      this.mesh = new MeshInstance(this.modelName, this.scale, this.rotation)
      if (this.weapon) {
        (this.data.get('equipment') || traits.singleWeapon)(this)
        this.equipment.setBuiltin(makeWeapon(this.weapon, null, null, null))
      }
      ;(this.data.get('movement') || shipTick.standard)(this)
      ;(this.data.get('rotate') || shipTick.rotateToMouse)(this)
      this.collider = new CollisionData(this, this.collisionMasks)
      this.collider.active = true
    }
  }
  let ships = {
    Dream: class extends Ship {
      constructor (data) {
        super(data)
        this.modelName = 'dream'
        this.scale = 115
        this.movementSpeed = 1000
        this.turnRate = Math.PI * 0.1
        this.hitpoints = 255
        // doFor(this.weapon, this.weapon.equip)
      }
    },
    Bears: class extends Ship {
      constructor (data) {
        super(data)
        this.modelName = 'bears'
        this.scale = 75
        this.movementSpeed = 1300
        this.turnRate = Math.PI * 0.1
        this.hitpoints = 255
        // doFor(this.weapon, this.weapon.equip)
      }
    },
    Smothers: class extends Ship {
      constructor (data) {
        super(data)
        this.modelName = 'smothers'
        this.scale = 100
        this.movementSpeed = 1500
        this.turnRate = Math.PI * 0.1
        this.hitpoints = 255
        // doFor(this.weapon, this.weapon.equip)
      }
    },
    Shipshipship: class extends Ship {
      constructor (data) {
        super(data)
        this.modelName = 'shipshipship'
        this.scale = 125
        this.movementSpeed = 1100
        this.turnRate = Math.PI * 0.1
        this.hitpoints = 255
        // doFor(this.weapon, this.weapon.equip)
      }
    },
    Wingy: class extends Ship {
      constructor (data) {
        super(data)
        this.modelName = 'wingy'
        this.scale = 115
        this.movementSpeed = 1100
        this.turnRate = Math.PI * 0.1
        this.hitpoints = 255
        // doFor(this.weapon, this.weapon.equip)
      }
    },
    Ratarolland: class extends Ship {
      constructor (data) {
        super(data)
        this.modelName = 'ratarolland'
        this.scale = 105
        this.movementSpeed = 1100
        this.turnRate = Math.PI * 0.1
        this.hitpoints = 255
        // doFor(this.weapon, this.weapon.equip)
      }
    }
  }
  let makeShip = function (data) {
    let ship = new ships[data.kind](data)
    ship.init()
    return ship
  }
  let cards = [
    {
      name: 'Bears',
      clone: true,
      selfRemoving: true,
      ship: {
        kind: 'Bears',
        weapon: {
          kind: 'Pewgun',
          fireRate: 25,
          projectileData: {
            speed: 2000,
            variance: 500,
            spread: Math.PI * 0.01,
            lifetime: 2000
          }
        }
      }
    },
    {
      name: 'Dream',
      clone: true,
      selfRemoving: true,
      ship: {
        kind: 'Dream',
        weapon: {
          kind: 'Pewgun',
          fireRate: 50,
          projectileData: {
            speed: 4000,
            variance: 1000,
            spread: Math.PI * 0.1,
            lifetime: 400
          }
        }
      }
    },
    {
      name: 'Smothers',
      clone: true,
      selfRemoving: true,
      ship: {
        kind: 'Smothers',
        weapon: {
          kind: 'Pewgun',
          projectileData: {
            speed: 9000,
            variance: 1500,
            spread: Math.PI * 0.05,
            lifetime: 400
          }
        }
      }
    },
    {
      name: 'Shipshipship',
      clone: true,
      selfRemoving: true,
      ship: {
        kind: 'Shipshipship',
        weapon: {
          kind: 'Pewgun',
          projectileData: {
            speed: 11000,
            variance: 4000,
            spread: Math.PI * 0.15,
            lifetime: 150
          }
        }
      }
    },
    {
      name: 'Wingy',
      clone: true,
      selfRemoving: true,
      ship: {
        kind: 'Wingy',
        weapon: {
          kind: 'Pewgun',
          projectileData: {
            speed: 11000,
            variance: 4000,
            spread: Math.PI * 0.15,
            lifetime: 150
          }
        }
      }
    },
    {
      name: 'Ratarolland',
      clone: true,
      selfRemoving: true,
      ship: {
        kind: 'Ratarolland',
        weapon: {
          kind: 'Pewgun',
          projectileData: {
            speed: 11000,
            variance: 4000,
            spread: Math.PI * 0.15,
            lifetime: 150
          }
        }
      }
    },
    {
      name: 'Pewgun',
      clone: true,
      selfRemoving: true,
      weapon: {
        kind: 'Pewgun',
        ammunition: 255,
        sideAmmo: 4096,
        projectileData: {
          speed: 11000,
          variance: 4000,
          spread: Math.PI * 0.015,
          lifetime: 300
        }
      }
    }
  ]
  let spawnTicks = (function () {
    let randomShip = function (chance, ShipType, data) {
      return function () {
        let spawnShip
        if (Math.random() < chance) {
          // dbg('spawning')
          spawnShip = new ShipType(data)
          spawnShip.init()
          spawnShip.pos[0] = ship.pos[0] + (Math.random() - 0.5) * 2000
          spawnShip.pos[1] = ship.pos[1] + (Math.random() - 0.5) * 2000
          spawnShip.node = entities.push(spawnShip)
        }
      }
    }
    return {
      randomBears: randomShip(0.01, ships.Bears, {
        rotate: shipTick.rotateToShip,
        collisionMasks: collisionMasks.enemy,
        movement: function () {}
      })
    }
  }())
  let checkForPlayedCard = function () {
    let i = hand.length
    while (i--) {
      if (pressed.get(i)) {
        lastPlayedIndex = i
        return hand[i]
      }
    }
    return null
  }
  let buildCard = function (card) {
    let cardClone
    if (card.hasOwnProperty('ship') || card.hasOwnProperty('weapon') || card.hasOwnProperty('clone')) {
      cardClone = {}
      copyProps(card, cardClone)
      if (cardClone.hasOwnProperty('ship')) {
        cardClone.ship = makeShip(cardClone.ship)
      } else if (cardClone.weapon) {
        cardClone.weapon = makeWeapon(cardClone.weapon, null, null, null)
        cardClone.weapon.card = cardClone
      }
      return cardClone
    }
    return card
  }
  let playCard = function (card) {
    let oldShip
    if (card.hasOwnProperty('ship')) {
      oldShip = ship
      ship = card.ship
      if (card.selfRemoving) {
        ship.card = card
      }
      if (oldShip !== null) {
        vec2.copy(ship.pos, oldShip.pos)
        ship.mesh.setRotation(oldShip.mesh.rotation)
        // mat3.copyRotation(ship.transform, ship.transform, oldShip.transform)
        // mat3.copy(ship.transform, oldShip.transform)
        if (oldShip.equipment) {
          oldShip.equipment.dump(ship)
        }
        if (oldShip.card) {
          if (card.hasOwnProperty('uses')) {
            hand.push(oldShip.card)
          } else {
            hand[lastPlayedIndex] = oldShip.card
          }
        }
      } else {
        vec2.set(ship.pos, 0, 0)
        if (!card.hasOwnProperty('uses')) {
          hand.splice(lastPlayedIndex, 1)[0]
        }
      }
    } else if (card.hasOwnProperty('weapon')) {
      ship && ship.equipment.equip(card.weapon)
      if (!card.hasOwnProperty('uses')) {
        hand.splice(lastPlayedIndex, 1)[0]
      }
    }
    if ((!card.hasOwnProperty('uses') || card.uses === 0) && !card.hasOwnProperty('selfRemoving')) {
      discarded.push(card)
      hand.splice(lastPlayedIndex, 1)[0]
    } else if (card.hasOwnProperty('uses')) {
      card.uses--
    } else {
    }
  }
  let activeTick = null
  let mdiff = [0, 0]
  let arena = function () {
    let entity
    let played = checkForPlayedCard()
    let spawner
    // vec2.transformMat3(temp, ship.pos, camera)

    if (played !== null) {
      playCard(played)
    }

    vec2.subtract(mdiff, mp, ship.pos)
    mdiff[0] = -mdiff[0]
    vec2.normalize(mn, mdiff) // mn is the mouse normal from the ship
    /* newMA = Math.atan2(mp[1] - ship.pos[1], mp[0] - ship.pos[0]) - Math.PI * 0.5
    if (newMA !== ma) {
      ma = newMA

      // rotated = true
    } else {
      // rotated = false
    } */
    doTicks(ship)
    // ship.mesh.update()
    while (true) {
      spawner = spawners.next()
      if (spawner === null) {
        break
      }
      spawner()
    }
    while (true) {
      entity = entities.next()
      if (entity === null) {
        break
      }
      doTicks(entity)
      if (!entity.mesh) {
        console.log(entity)
      }
      entity.mesh.update()
    }
    while (true) {
      entity = bullets.next()
      if (entity === null) {
        break
      }
      entity.collision(entity)
    }
    while (true) {
      entity = bullets.next()
      if (entity === null) {
        break
      }
      doTicks(entity)
    }
  }
  let shipWaiting = function () {
    let played = checkForPlayedCard()
    if (played !== null) {
      if (played.hasOwnProperty('ship')) {
        // while waiting for a ship to be played, only let ships get played
        activeTick = arena
        dbg('played a card')
        playCard(played)
        spawners.push(spawnTicks.randomBears)
      }
    }
  }
  // let temp = vec2.create()
  // let rotated = false
  activeTick = shipWaiting

  let camera = mat4.create()
  let icamera = mat4.create()

  let offset = vec3.create()
  let pan = (function () {
    // let v = vec2.create()
    return function (delta) {
      vec3.add(offset, offset, delta)
      // vec3.transformMat4 = function(out, a, m) <-- can be used to get position from mat4
      mat4.translate(camera, camera, delta)
      mat4.invert(icamera, camera)
    }
  }())
  let scale = (function () {
    // let v = vec2.create()
    return function (scale) {
      mat4.scale(camera, camera, scale)
      mat4.invert(icamera, camera)
    }
  }())
  let startTime = Date.now()
  let frame = 0
  let maxCalcTime = 1000 / 15 | 0
  let performance = global.performance
  let frameStart = 0.0
  // let lastFrameStart = 0.0
  let gameTick = function () {
    let f = ((Date.now() - startTime) / 1000 * framerate) | 0
    for (; frame < f; frame++) {
      now = frame * frameMsTime
      activeTick()
      resetInput()
      if (performance.now() - frameStart > maxCalcTime) {
        startTime = startTime + (f - frame) * frameMsTime
        break
      }
    }
    /* if (scheduledForRemoval.length !== 0) {
      if (!collecting) {
        collecting = true
        nextCollection = now + garbageCollectTime
      } else if (now > nextCollection || scheduledForRemoval.length > entityGarbageThreshold) {
        console.log('collecting ' + scheduledForRemoval.length)
        collectGarbageEntities()
        collecting = false
      }
    } */
  }
  let render = (function () {
    let p1 = vec2.create()
    let p2 = vec2.create()
    let p3 = vec2.create()
    return function (model, parent) {
      let i = model.length
      let pos = parent.pos
      // vec2.transformMat3(pos, parent.pos, camera)
      ctx.beginPath()
      while (i >= 3) {
        i = i - 3

        vec2.add(p1, model[i], pos)
        vec2.transformMat4(p1, p1, camera)
        ctx.moveTo(p1[0], p1[1])

        vec2.add(p2, model[i + 1], pos)
        vec2.transformMat4(p2, p2, camera)
        ctx.lineTo(p2[0], p2[1])

        vec2.add(p3, model[i + 2], pos)
        vec2.transformMat4(p3, p3, camera)
        ctx.lineTo(p3[0], p3[1])

        ctx.lineTo(p1[0], p1[1])
      }
      ctx.closePath()
      ctx.fill()
      ctx.stroke()
    }
  }())
  /* let renderHull = (function () {
    let vec = vec2.create()
    let pos = vec2.create()
    return function (hull, parent, transform) {
      let i = hull.length - 1
      // vec2.transformMat3(pos, parent.pos, camera)
      pos = parent.pos
      ctx.beginPath()

      vec2.copy(vec, hull[i])
      vec2.transformMat3(vec, vec, transform)
      vec2.add(vec, vec, pos)
      vec2.transformMat3(vec, vec, camera)
      ctx.moveTo(vec[0], vec[1])
      while (i--) {
        vec2.copy(vec, hull[i])
        vec2.transformMat3(vec, vec, transform)
        vec2.add(vec, vec, pos)
        vec2.transformMat3(vec, vec, camera)
        ctx.lineTo(vec[0], vec[1])

        ctx.closePath()
        ctx.stroke()
        ctx.fill()
      }
    }
  }()) */
  let inTri = (function () {
    let v0 = vec2.create()
    let v1 = vec2.create()
    let v2 = vec2.create()
    return function (p, a, b, c) {
      let dot00, dot01, dot02, dot11, dot12, invDenom, u, v
      // Compute vectors
      vec2.subtract(v0, c, a)
      vec2.subtract(v1, b, a)
      vec2.subtract(v2, p, a)

      // Compute dot products
      dot00 = vec2.dot(v0, v0)
      dot01 = vec2.dot(v0, v1)
      dot02 = vec2.dot(v0, v2)
      dot11 = vec2.dot(v1, v1)
      dot12 = vec2.dot(v1, v2)

      // Compute barycentric coordinates
      invDenom = 1 / (dot00 * dot11 - dot01 * dot01)
      u = (dot11 * dot02 - dot01 * dot12) * invDenom
      v = (dot00 * dot12 - dot01 * dot02) * invDenom

      // Check if point is in triangle
      return (u >= 0) && (v >= 0) && (u + v < 1)
    }
  }())
  let pointCollide = (function () {
    let a = vec2.create()
    let b = vec2.create()
    let c = vec2.create()
    return function (point, model, parent) {
      let i = model.length
      while (i - 3 >= 0) {
        i = i - 3
        vec2.add(a, model[i], parent.pos)
        vec2.add(b, model[i + 1], parent.pos)
        vec2.add(c, model[i + 2], parent.pos)

        if (inTri(point, a, b, c)) {
          return true
        }
      }
      return false
    }
  }())

  let width = 0
  let height = 0
  let ssaa = 1
  let density = ssaa

  let isPrintable = (keycode) => {
    return (keycode > 47 && keycode < 58) || // number keys
      keycode === 32 || keycode === 13 || // spacebar & return key(s) (if you want to allow carriage returns)
      (keycode > 64 && keycode < 91) || // letter keys
      (keycode > 95 && keycode < 112) || // numpad keys
      (keycode > 185 && keycode < 193) || // ;=,-./` (in order)
      (keycode > 218 && keycode < 223)    // [\]' (in order)
  }

  let resolvePath = function (path, from, env) {
    if (path === '') {
      return ''
    }
    let split
    let i = 0
    let l
    let current = ''
    let dest
    let home = env.has('HOME') ? env.get('HOME') : '/'
    if (path[0] === '~') {
      current = home || ''
      i = 1
    } else if (path[0] !== '/') {
      path = from + '/' + path
    }
    split = path.split('/')
    l = split.length
    for (; i < l; i++) {
      dest = split[i]
      if (dest === '' || dest === '.') {
      } else if (dest === '..') {
        current = current.substring(0, current.lastIndexOf('/'))
      } else {
        current = current + '/' + dest
      }
    }
    return current || '/'
  }
  let getArgs = function (text) {
    let inQuotes = -1
    let args = []
    let current = ''
    let ws = '\t '
    let qt = '\'"'
    let i
    let l = text.length
    let ch

    // skip leading whitespace
    for (i = 0; i < l; i++) {
      if (ws.indexOf(text[i]) === -1) {
        break
      }
    }
    for (; i < l; i++) {
      ch = text[i]

      // escape characters
      if (ch === '\\' && i + 1 < text.length) {
        i = i + 1
        current = current + text[i]
        continue
      }

      if (inQuotes === -1) {
        // not in quotes
        if (qt.indexOf(ch) !== -1) {
          inQuotes = qt.indexOf(ch)
          continue
        }
        if (ch === ' ') {
          args.push(current)
          current = ''
          for (; i < l; i++) {
            // skip whitespace
            if (ws.indexOf(text[i]) === -1) {
              i--
              break
            }
          }
          continue
        }
      } else {
        if (qt.indexOf(ch) === inQuotes) {
          inQuotes = -1
          continue
        }
      }
      current = current + ch
    }
    if (current !== '') {
      args.push(current)
    }
    return args
  }
  global.resolvePath = resolvePath
  global.getArgs = getArgs
  let dbgActive = false
  let dbgProg = null // program to send keyboard input to
  let dbgStack = []
  let dbgLog = [] // scrollback
  let logStack = []
  let pushProg = function (prog) {
    dbgStack.push(dbgProg)
    dbgProg = prog
    if (dbgProg.hasOwnProperty('buffer')) {
      logStack.push(dbgLog)
      dbgLog = dbgProg.buffer
    }
  }
  // let dbgInputStack = []
  let popProg = function () {
    if (dbgProg.hasOwnProperty('buffer')) {
      dbgLog = logStack.pop()
    }
    dbgProg = dbgStack.pop()
    // dbgInputStack.pop()
    if (dbgProg.hasOwnProperty('buffer')) {
      logStack.push(dbgLog)
      dbgLog = dbgProg.buffer
    }
  }
  /* let dbgStdin = function (callback) {
    dbgInputStack.push(callback)
  } */
  class KeyboardBuffer extends ReadWriter {
    keys = []
    keyBuf = []
    keyResume = []
    waitKey() {
      return new Promise(resolve => {
        this.keyResume.push(resolve)
      })
    }
    async readKey() {
      if (this.keys.length > 0) {
        return this.keys.pop()
      }
      await this.waitKey()
      this.buf.length = 0
      return [this.keys.pop(), null]
    }
    writeKey(e) {
      this.keys.push(e)
      if (this.keyResume.length > 0) {
        this.keyResume.pop()(null)
      }
    }
    read() {
      this.keys.length = 0
      return super.read()
    }
  }
  let dbgStdin = new KeyboardBuffer()
  global.dbgStdin = dbgStdin
  let dbgPrompt = ''
  let cursorPos = 0
  let cursorY = 0
  let lastKeyPress = 0
  let lineHeight = 10
  let cursorLeft = 0
  let cursorWidth = 0
  let stale = true

  global.dbgLog = dbgLog
  global.getDbgLog = function () {
    return dbgLog
  }
  let dbgTimes = [] // stores times for log entries, used for fading inactive logs
  let shell = null
  let files
  /* let wildcard = function (wildcard) {
    let restr = wildcard.replace(/[{}()+.,\\^$|#\s]/g, '\\$&')
  }
  let matchObjects = function (path, files, directories) {
    let parts = path.split('/')
  } */
  let printableFilename = function (dir) {
    if (dir[dir.length - 1] !== '/') {
      dir = dir + '/'
    }
    return function (path) {
      path = dir + path
      if (!files.has(path)) {
        return path.substring(path.lastIndexOf('/') + 1)
      }
      return path.substring(path.lastIndexOf('/') + 1) + '/'
    }
  }
  let getFilename = function (path) {
    return path.substring(path.lastIndexOf('/') + 1)
  }
  // temporary checks for file/directory
  let isDir = function (dir) {
    return dir.hasOwnProperty('contents')
  }
  let isFile = function (file) {
    return !file.hasOwnProperty('contents')
  }
  let getFile
  getFile = function (path) {
    if (path === '') {
      return null
    }
    let dirName = path.substring(0, path.lastIndexOf('/'))
    let fileName = path.substring(path.lastIndexOf('/') + 1)
    if (path[0] !== '/' || !files.has(dirName)) {
      // must always be an absolute path
      return null
    }
    let dir = files.get(dirName)
    if (!dir.contents.has(fileName)) {
      return null
    } else {
      let file = dir.contents.get(fileName)
      if (file.hasOwnProperty('contents')) {
        return null
      }
      // links only supported for files right now
      return file.hasOwnProperty('link') ? getFile(file.link) : file
    }
  }
  global.getFile = getFile
  let getDir = function (path) {
    if (path === '') {
      path = '/'
    }
    return files.has(path) ? files.get(path) : null
  }
  let getDirOf = function (path) {
    if (path.length <= 1) {
      // can't get dir of '' or '/'
      return null
    }
    path = path.substring(0, path.lastIndexOf('/'))
    return files.has(path) ? files.get(path) : null
  }
  let getObj = function (path) {
    if (path === '') {
      path = '/'
    }
    if (files.has(path)) {
      return files.get(path)
    }
    return getFile(path)
  }
  files = new Map()
  let serializeDir
  let dirOrFile = function (obj) {
    if (isDir(obj[1])) {
      return [obj[0], serializeDir(obj[1])]
    } else {
      return obj
    }
  }
  let noExec = function (obj) {
    return !obj[1].hasOwnProperty('exec')
  }
  serializeDir = function (dir) {
    return {
      contents: Array.from(dir.contents.entries()).filter(noExec).map(dirOrFile)
    }
  }
  global.serializeDir = serializeDir
  let deserializeDir
  let dedirOrFile = function (obj) {
    if (isDir(obj[1])) {
      return [obj[0], deserializeDir(obj[1])]
    } else {
      return obj
    }
  }
  deserializeDir = function (dir) {
    return {
      contents: new Map(dir.contents.map(dedirOrFile))
    }
  }
  global.deserializeDir = deserializeDir
  global.files = files
  let addDirToIndex
  // merges entire file systems, when manually called, should be called with '/'
  addDirToIndex = (path, dir) => {
    let exists = files.has(path)
    let odir = null
    if (!exists) {
      files.set(path, dir)
    } else {
      odir = files.get(path)
    }
    for (let key of dir.contents.keys()) {
      if (isDir(dir.contents.get(key))) {
        addDirToIndex((path !== '/' ? path + '/' : path) + key, dir.contents.get(key))
      } else if (exists) {
        odir.contents.set(key, dir.contents.get(key))
      }
    }
  }
  let stored = localStorage.getItem('arenash')
  if (stored !== null) {
    try {
      addDirToIndex('/', deserializeDir(JSON.parse(stored)))
    } catch (e) {
      console.log('arenash data was corrupted; set to arenash-bak')
      console.log(e)
      localStorage.setItem('arenash-bak', stored)
      localStorage.removeItem('arenash')
    }
  }
  let saveFs = function () {
    localStorage.arenash = JSON.stringify(serializeDir(files.get('/')))
  }
  global.saveFs = saveFs
  let ok = ['true', '1', 'yes']
  class Environment extends Map {
    get (key) {
      if (this.has(key)) {
        return super.get(key)
      }
      return ''
    }
    flag (key) {
      if (!this.has(key)) {
        return false
      }
      return ok.indexOf(this.get(key)) !== -1
    }
  }
  let makeShell
  let versionNum = '0.0'
  let versionFile = getFile('/etc/version')
  if (!versionFile) {
    console.log('loading defaults')
    addDirToIndex('/', {
      contents: map({
        'home': {
          contents: map({
            '.profile': {
              mode: 0b001,
              data:
`# run commands on login shell

export EXPAND_EMPTY=false
`
            },
            '.rc': {
              mode: 0b001,
              data:
`# run commands on interactive shell

alias dir='ls'
`
            }
          })
        }
      })
    })
  }
  if (!versionFile || versionFile.data !== versionNum) {
    console.log('version change detected; loading config for version')
    addDirToIndex('/', {
      contents: map({
        'etc': {
          contents: map({
            'version': {
              mode: 0b100,
              data: versionNum
            },
            'profile': {
              mode: 0b100,
              data:
`# shell profile
# version updates will overwrite this file
# change ~/.profile for persistent changes

export CHEATING=false
`
            },
            'rc': {
              mode: 0b100,
              data:
`# shell profile
# version updates will overwrite this file
# change ~/.rc for persistent changes

alias inventory='cd $HOME/inventory'
alias equipment='cd $HOME/equipment'
`
            }
          })
        },
        'home': {
          contents: map({
            'inventory': {
              contents: map({
              })
            },
            'equipment': {
              contents: map({
              })
            },
            'notexecutable': {
              mode: 0b110,
              data: 'not executable'
            },
            'test': {
              mode: 0b101,
              data:
`echo hello friend
echo i am test script
echo numbered args $0 $1 $2 $3 $4 $5 $6 $7 $8 $9
`
            }
          })
        }
      })
    })
  }
  addDirToIndex('/', {
    contents: map({
      'bin': {
        contents: map({
          'pwd': {
            mode: 0b001,
            exec: function (args, stdin, stdout, stderr, wd, env) {
              stdout.write(wd + '\n')
            }
          },
          'ls': {
            mode: 0b001,
            exec: function (args, stdin, stdout, stderr, wd, env) {
              if (args.length === 1) {
                args.push(wd)
              }
              for (let i = 1; i < args.length; i++) {
                let path = resolvePath(args[i], wd, env)
                let dir = getDir(path)
                if (dir === null) {
                  stderr.write('ls: ' + args[i] + ': No such file or directory\n')
                  continue
                }
                if (args.length > 2) {
                  stdout.write(args[i] + ':\n')
                }
                let content = Array.from(dir.contents.keys())
                if (content.length === 0) {
                  continue
                }
                stdout.write(content.map(printableFilename(path)).join('  ') + '\n')
                if (i < args.length - 1) {
                  stdout.write('\n')
                }
              }
            }
          },
          'uname': {
            mode: 0b001,
            exec: function (args, stdin, stdout, stderr, wd, env) {
              stdout.write('AshOS aosh\n')
              // let flags = parseFlags(args)
              // stdout.write(opts.join(' ') + '\n')
            }
          },
          'env': {
            mode: 0b001,
            exec: function (args, stdin, stdout, stderr, wd, env) {
              for (let key of env.keys()) {
                stdout.write(key + '=' + env.get(key) + '\n')
              }
            }
          },
          'printenv': {
            mode: 0b001,
            exec: function (args, stdin, stdout, stderr, wd, env) {
              for (let i = 1; i < args.length; i++) {
                stdout.write(env.get(args[i]) + '\n')
              }
            }
          },
          'export': {
            mode: 0b001,
            exec: function (args, stdin, stdout, stderr, wd, env) {
              if (args.length === 1) {
                for (let key of env.keys()) {
                  // TODO: consider making this more like real export output
                  // not really useful without declare, though
                  stdout.write('export ' + key + '="' + env.get(key).replace(/"/g, '\\"') + '"\n')
                }
                return
              }
              let i = args[1].indexOf('=')
              if (i === -1) {
                return
              }
              env.set(args[1].substring(0, i), args[1].substring(i + 1))
            }
          },
          'unset': {
            mode: 0b001,
            exec: function (args, stdin, stdout, stderr, wd, env) {
              for (let i = 1; i < args.length; i++) {
                if (env.has(args[i])) {
                  // not really necessary to have this wrapping since we don't do anything in an else case
                  env.delete(args[i])
                }
              }
            }
          },
          'echo': {
            mode: 0b001,
            exec: function (args, stdin, stdout, stderr, wd, env) {
              stdout.write(args.slice(1).join(' ') + '\n')
            }
          },
          'aosh': {
            mode: 0b001,
            exec: async function (args, stdin, stdout, stderr, wd, env) {
              if (args.length === 1) {
                await makeShell(dbgStdin, stdout, stderr, wd, new Environment(env), true, false, false)
                return
              }
              let file = getFile(resolvePath(args[1], wd, env))
              if (file !== null && file.hasOwnProperty('data')) {
                let prog = await makeShell(dbgStdin, stdout, stderr, wd, new Environment(env), false, false, false)
                await prog.execute(file.data, dbgStdin, stdout, stderr, args, false)
              } else {
                stderr.write('File not found\n')
              }
            }
          },
          'sh': {
            mode: 0b001,
            link: '/bin/aosh'
          },
          'mkdir': {
            mode: 0b001,
            exec: function (args, stdin, stdout, stderr, wd, env) {
              for (let i = 1; i < args.length; i++) {
                let path = resolvePath(args[i], wd, env)
                if (getObj(path) === null) {
                  let parent = getDirOf(path)
                  if (parent === null) {
                    stderr.write('mkdir: parent: No such file or directory\n')
                    continue
                  }
                  let dir = { contents: new Map() }
                  parent.contents.set(getFilename(path), dir)
                  files.set(path, dir)
                } else {
                  stderr.write('mkdir: ' + args[i] + ': File exists\n')
                }
              }
            }
          },
          'rm': {
            mode: 0b001,
            exec: function (args, stdin, stdout, stderr, wd, env) {
              for (let i = 1; i < args.length; i++) {
                let path = resolvePath(args[i], wd, env)
                let obj = getObj(path)
                if (obj === null) {
                  stderr.write('rm: ' + args[i] + ': No such file\n')
                } else if (isDir(obj)) {
                  stderr.write('rm: ' + args[i] + ': Is directory\n')
                } else {
                  let parent = getDirOf(path)
                  parent.contents.delete(getFilename(path))
                }
              }
            }
          },
          'mv': {
            mode: 0b001,
            exec: function (args, stdin, stdout, stderr, wd, env) {
              if (args.length < 3) {
                stderr.write('mv: nothing to move\n')
              }
              let destPath = resolvePath(args[args.length - 1], wd, env)
              let dest = getObj(destPath)
              if (dest === null || isFile(dest)) {
                if (args.length > 3) {
                  stderr.write('mv: Too many args for rename\n')
                  return
                }
                dest = getDirOf(destPath)
                if (dest === null) {
                  stderr.write('mv: Unable to write to directory\n')
                  return
                }

                let path = resolvePath(args[1], wd, env)
                let obj = getObj(path)
                if (obj === null) {
                  stderr.write('mv: ' + args[1] + ': No such file\n')
                  return
                } else {
                  let parent = getDirOf(path)
                  parent.contents.delete(getFilename(path))
                  dest.contents.set(getFilename(destPath), obj)
                }
                return
              }
              for (let i = 1; i < args.length - 1; i++) {
                let path = resolvePath(args[i], wd, env)
                let obj = getObj(path)
                if (obj === null) {
                  stderr.write('mv: ' + args[i] + ': No such file\n')
                } else if (isDir(obj)) {
                  let parent = getDirOf(path)
                  parent.contents.delete(getFilename(path))
                  files.delete(path)
                  dest.contents.set(getFilename(path), obj)
                  files.set(path, obj)
                  stderr.write('mv: ' + args[i] + ': warning: nested directories will be broken until reload (TODO)\n')
                } else {
                  let parent = getDirOf(path)
                  parent.contents.delete(getFilename(path))
                  dest.contents.set(getFilename(path), obj)
                }
              }
            }
          },
          'rmdir': {
            mode: 0b001,
            exec: function (args, stdin, stdout, stderr, wd, env) {
              for (let i = 1; i < args.length; i++) {
                let path = resolvePath(args[i], wd, env)
                if (path === '/') {
                  stderr.write('rmdir: cannot remove /\n')
                  return
                }
                let obj = getObj(path)
                if (obj === null) {
                  stderr.write('rmdir: ' + args[i] + ': No such directory\n')
                } else if (isFile(obj)) {
                  stderr.write('rmdir: ' + args[i] + ': Is file\n')
                } else if (obj.contents.size !== 0) {
                  stderr.write('rmdir: ' + args[i] + ': Directory not empty\n')
                } else {
                  let parent = getDirOf(path)
                  parent.contents.delete(getFilename(path))
                  files.delete(path)
                }
              }
            }
          },
          'touch': {
            mode: 0b001,
            exec: function (args, stdin, stdout, stderr, wd, env) {
              for (let i = 1; i < args.length; i++) {
                let path = resolvePath(args[i], wd, env)
                if (getObj(path) === null) {
                  let parent = getDirOf(path)
                  if (parent === null) {
                    stderr.write('touch: parent: No such file or directory\n')
                    continue
                  }
                  let file = {
                    mode: 0b110,
                    data: ''
                  }
                  parent.contents.set(getFilename(path), file)
                } else {
                  stderr.write('touch: ' + args[i] + ': File exists\n')
                }
              }
            }
          },
          'save': {
            mode: 0b001,
            exec: function (args, stdin, stdout, stderr, wd, env) {
              saveFs()
            }
          },
          'cat': {
            mode: 0b001,
            exec: async function (args, stdin, stdout, stderr, wd, env) {
              if (args.length === 1) {
                // TODO: switch process to cat for input or have some kind of input hook
                pushProg({
                  prompt: '',
                  showPrompt: true
                })
                let typed = ''
                while (true) {
                  let [e, err] = await Promise.race([dbgStdin.read(), dbgStdin.readKey()])
                  let code = CODE_KEYBOARD
                  if (typeof e === 'string') {
                    code = CODE_STRING
                  }
                  if (err !== null) {
                    code = EOF
                  }
                  if (code === CODE_STRING) {
                    typed += e
                    return
                  }
                  if (code === EOF) {
                    stdout.write(typed + e + '\n')
                    typed = ''
                    return
                  }
                  if (e.ctrlKey && e.key === 'd') {
                    if (typed !== '') {
                      stdout.write(typed + '\n')
                    }
                    typed = ''
                    cursorPos = 0
                    dbgPrompt = typed
                    popProg()
                    stale = true
                    return
                  }
                  if (e.key === 'Backspace') {
                    if (typed.length > 0) {
                      typed = typed.substring(0, typed.length - 1)
                      dbgPrompt = typed
                      cursorPos--
                      stale = true
                    }
                    return
                  }
                  if (e.key === 'Enter') {
                    stdout.write(typed + '\n')
                    typed = ''
                    cursorPos = 0
                    dbgPrompt = typed
                  } else if (isPrintable(e.keyCode)) {
                    typed = typed + e.key
                    cursorPos = cursorPos + e.key.length
                    dbgPrompt = typed
                  }
                  stale = true
                }
              }
              for (let i = 1; i < args.length; i++) {
                let file = getFile(resolvePath(args[i], wd, env))
                if (file === null) {
                  stderr.write('cat: file not found\n')
                  return
                }
                if (!file.hasOwnProperty('data')) {
                  stderr.write('cat: cannot read file\n')
                  return
                }
                stdout.write(file.data)
              }
              console.log('exited cat')
            }
          },
          'emacs': {
            mode: 0b001,
            link: '/bin/nano'
          },
          'nano': {
            mode: 0b001,
            exec: async function (args, stdin, stdout, stderr, wd, env) {
              let display = []
              let orig = ['']
              let buffer = ['']
              let fileStack = []
              if (args.length > 1) {
                fileStack = args.slice(1)
              }
              let filename = ''
              let loadFile = function (fn) {
                filename = fn
                let file = getFile(resolvePath(fn, wd, env))
                if (file !== null) {
                  buffer = file.data.split('\n')
                  orig = buffer.slice()
                  if (buffer.length === 0) {
                    buffer = ['']
                  }
                } else {
                  buffer = ['']
                }
              }
              if (fileStack.length > 0) {
                loadFile(fileStack.pop())
              }
              let reset = function () {
                display[display.length - 3] = ''
                display[display.length - 2] = '^G Get Help  ^O Write Out ^W Where Is  ^C Cur Pos'
                display[display.length - 1] = '^X Exit      ^R Read File ^\\ Replace   ^_ Go To Line'
              }
              let scroll = 0
              let lastCtrl = null
              let clipboard = ''
              let consoleHeight = 24
              let editHeight = consoleHeight - 5
              let maxPos = 0
              let line = 0
              let refresh = function () {
                for (let i = 0; i < editHeight; i++) {
                  if (scroll + i < buffer.length) {
                    display[display.length - consoleHeight + i + 2] = buffer[scroll + i]
                  } else {
                    display[display.length - consoleHeight + i + 2] = ''
                  }
                }
              }
              let mode = 'nano'
              if (args[0] === 'emacs') {
                mode = 'emacs'
              }
              let updateMax = true
              let prompt = null
              let exit = false
              let controlKeys = map({
                'a': () => {
                  cursorPos = 0
                },
                'e': () => {
                  cursorPos = buffer[line].length
                },
                'k': () => {
                  clipboard = buffer[line].substring(cursorPos, buffer[line].length)
                  buffer[line] = buffer[line].substring(0, cursorPos)
                },
                'u': () => {
                  clipboard = buffer[line].substring(0, cursorPos)
                  buffer[line] = buffer[line].substring(cursorPos)
                  cursorPos = 0
                },
                'y': () => {
                  buffer[line] = buffer[line].substring(0, cursorPos) + clipboard + buffer[line].substring(cursorPos, buffer[line].length)
                  cursorPos = cursorPos + clipboard.length
                },
                'f': () => {
                  if (cursorPos < buffer[line].length) {
                    cursorPos = cursorPos + 1
                  } else {
                    if (line === buffer.length - 1) {
                      if (buffer[line] !== '') {
                        buffer.push('')
                      } else {
                        return
                      }
                    }
                    cursorPos = 0
                    line = line + 1
                    cursorY = editHeight - line + scroll + 2
                    if (cursorY < 3) {
                      scroll = scroll + 1
                      cursorY = cursorY + 1
                      refresh()
                    }
                  }
                },
                'b': () => {
                  if (cursorPos > 0) {
                    cursorPos = cursorPos - 1
                  } else if (line > 0) {
                    line = line - 1
                    cursorPos = buffer[line].length
                    cursorY = editHeight - line + scroll + 2
                    if (cursorY > editHeight + 2) {
                      scroll = scroll - 1
                      cursorY = cursorY - 1
                      refresh()
                    }
                  }
                },
                'd': () => {
                  if (cursorPos < buffer[line].length) {
                    buffer[line] = buffer[line].substring(0, cursorPos) + buffer[line].substring(cursorPos + 1)
                  } else if (buffer.length > line + 1) {
                    buffer[line] = buffer[line] + buffer.splice(line + 1, 1)[0]
                    refresh()
                  }
                },
                'h': () => {
                  if (cursorPos > 0) {
                    cursorPos = cursorPos - 1
                    buffer[line] = buffer[line].substring(0, cursorPos) + buffer[line].substring(cursorPos + 1)
                  } else if (line > 0) {
                    let append = buffer.splice(line, 1)[0]
                    line = line - 1
                    cursorPos = buffer[line].length
                    buffer[line] = buffer[line] + append
                    cursorY = editHeight - line + scroll + 2
                    if (cursorY > editHeight + 2) {
                      scroll = scroll - 1
                      cursorY = cursorY - 1
                    }
                    refresh()
                  }
                },
                'p': () => {
                  if (line === 0) {
                    return
                  }
                  line = line - 1
                  cursorY = editHeight - line + scroll + 2
                  cursorPos = Math.min(buffer[line].length, maxPos)
                  updateMax = false
                  if (cursorY > editHeight + 2) {
                    scroll = scroll - 1
                    cursorY = cursorY - 1
                    refresh()
                  }
                  // up
                },
                'n': () => {
                  if (line === buffer.length - 1) {
                    if (buffer[line] !== '') {
                      buffer.push('')
                    } else {
                      return
                    }
                  }
                  line = line + 1
                  cursorY = editHeight - line + scroll + 2
                  cursorPos = Math.min(buffer[line].length, maxPos)
                  updateMax = false
                  if (cursorY < 3) {
                    scroll = scroll + 1
                    cursorY = cursorY + 1
                    refresh()
                  }
                  // down
                },
                't': () => {
                  if (cursorPos > 0) {
                    if (cursorPos < buffer[line].length) {
                      buffer[line] = buffer[line].substring(0, cursorPos - 1) + buffer[line][cursorPos] + buffer[line][cursorPos - 1] + buffer[line].substring(cursorPos + 1)
                      dbgPrompt = buffer[line]
                      cursorPos = cursorPos + 1
                    } else {
                      buffer[line] = buffer[line].substring(0, cursorPos - 2) + buffer[line][cursorPos - 1] + buffer[line][cursorPos - 2]
                    }
                  }
                },
                'w': () => {
                  let ws = ' \t \n'
                  if (cursorPos > 0) {
                    let deleteTo = cursorPos - 1
                    while (deleteTo > 0 && ws.indexOf(buffer[line][deleteTo]) !== -1) {
                      deleteTo = deleteTo - 1
                    }
                    while (deleteTo > 0 && ws.indexOf(buffer[line][deleteTo]) === -1) {
                      deleteTo = deleteTo - 1
                    }
                    if (deleteTo > 0) {
                      deleteTo = deleteTo + 1
                    }
                    if (lastCtrl !== 'w') {
                      clipboard = buffer[line].substring(deleteTo, cursorPos)
                    } else {
                      clipboard = buffer[line].substring(deleteTo, cursorPos) + clipboard
                    }
                    buffer[line] = buffer[line].substring(0, deleteTo) + buffer[line].substring(cursorPos)
                    cursorPos = deleteTo
                  }
                },
                '_Enter': () => {
                  line = line + 1
                  if (line === buffer.length) {
                    buffer.push('')
                  } else {
                    buffer.splice(line, 0, '')
                  }
                  if (cursorPos < buffer[line - 1].length) {
                    buffer[line] = buffer[line - 1].substring(cursorPos)
                    buffer[line - 1] = buffer[line - 1].substring(0, cursorPos)
                  }
                  cursorPos = 0
                  cursorY = editHeight - line + scroll + 2
                  if (cursorY < 3) {
                    scroll = scroll + 1
                    cursorY = cursorY + 1
                  }
                  refresh()
                },
                '_Tab': () => {
                  let tab = '    '.substring(cursorPos % 4)
                  if (cursorPos < buffer[line].length) {
                    buffer[line] = buffer[line].substring(0, cursorPos) + tab + buffer[line].substring(cursorPos)
                  } else {
                    buffer[line] = buffer[line] + tab
                  }
                  cursorPos += tab.length
                }
              })
              if (mode === 'nano') {
                let nanoKeys = map({
                  'x': () => {
                    if (orig.length === buffer.length && orig.filter(function (e, i) { return e !== buffer[i] }).length === 0) {
                      exit = true
                      prompt = null
                      console.log('wut')
                      return
                    }
                    display[display.length - 3] = 'Save modified buffer (ANSWERING "No" WILL DESTROY CHANGES) ? '
                    display[display.length - 2] = 'Y Yes'
                    display[display.length - 1] = 'N No           ^C Cancel'
                    dbgPrompt = display[display.length - 3]
                    let oldPos = cursorPos
                    cursorPos = dbgPrompt.length
                    cursorY = 2
                    stale = true
                    prompt = (e) => {
                      if (e.key === 'y') {
                        display[display.length - 3] = 'File Name to Write: '
                        display[display.length - 2] = '^G Get Help  ^N Append'
                        display[display.length - 1] = '^C Cancel    ^P Prepend'
                        let saveas = filename
                        dbgPrompt = display[display.length - 3] + saveas
                        display[display.length - 3] = dbgPrompt
                        cursorPos = dbgPrompt.length
                        cursorY = 2
                        stale = true
                        prompt = (e) => {
                          if (e.key === 'Backspace' || (e.ctrlKey && e.key === 'h')) {
                            saveas = saveas.substring(0, saveas.length - 1)
                            dbgPrompt = 'File Name to Write: ' + saveas
                            display[display.length - 3] = dbgPrompt
                            cursorPos = dbgPrompt.length
                            stale = true
                          } else if (e.key === 'c' && e.ctrlKey) {
                            reset()
                            display[display.length - 3] = '                                 [ Cancelled ]'
                            prompt = null
                            cursorY = editHeight - line + scroll + 2
                            cursorPos = oldPos
                            stale = true
                            return
                          } else if (e.key === 'Enter') {
                            if (saveas === '') {
                              reset()
                              display[display.length - 3] = '                                 [ Cancelled ]'
                              prompt = null
                              cursorY = editHeight - line + scroll + 2
                              cursorPos = oldPos
                              stale = true
                              return
                            }
                            let path = resolvePath(saveas, wd, env)
                            let file = getObj(path)
                            if (file === null) {
                              let parent = getDirOf(path)
                              if (parent === null) {
                                reset()
                                display[display.length - 3] = '        [ Error writing file: Unable to write to directory ]'
                                cursorY = editHeight - line + scroll + 2
                                cursorPos = oldPos
                                stale = true
                                return
                              }
                              file = {
                                mode: 0b110,
                                data: buffer.join('\n')
                              }
                              parent.contents.set(getFilename(path), file)
                              exit = true
                              return
                            }
                            if (isDir(file)) {
                              reset()
                              display[display.length - 3] = '                   [ Error writing file: Is a directory ]'
                              cursorY = editHeight - line + scroll + 2
                              cursorPos = oldPos
                              stale = true
                              return
                            }
                            filename = saveas
                            file.data = buffer.join('\n')
                            exit = true
                          } else if (isPrintable(e.keyCode)) {
                            saveas = saveas + e.key
                            dbgPrompt = 'File Name to Write: ' + saveas
                            display[display.length - 3] = dbgPrompt
                            cursorPos = dbgPrompt.length
                            stale = true
                          }
                        }
                      } else if (e.key === 'n') {
                        exit = true
                      } else if (e.key === 'c' && e.ctrlKey) {
                        reset()
                        display[display.length - 3] = '                                 [ Cancelled ]'
                        prompt = null
                        cursorY = editHeight - line + scroll + 2
                        cursorPos = oldPos
                        stale = true
                      }
                    }
                  }
                })
                for (let entry of nanoKeys.entries()) {
                  controlKeys.set(entry[0], entry[1])
                }
              }
              // controlKeys.set('V', controlKeys.get('v'))
              let controlToChar = map({
                'Delete': 'd',
                'Backspace': 'h',
                'ArrowLeft': 'b',
                'ArrowRight': 'f',
                'ArrowUp': 'p',
                'ArrowDown': 'n',
                'Home': 'a',
                'End': 'e',
                // 'Insert': 'V',
                'Enter': '_Enter', // kind of a hacky workaround.. this map should probably just hold functions
                'Tab': '_Tab'
              })
              for (let i = 0; i < consoleHeight; i++) {
                display.push('')
              }
              display[display.length - consoleHeight] = '  ashedit (' + mode + ' mode)         ' + (filename !== '' ? 'File: ' + filename : 'New Buffer')
              display[display.length - consoleHeight + 1] = ''
              reset()
              cursorY = editHeight - line + scroll + 2
              refresh()
              pushProg({
                prompt: '',
                showPrompt: false,
                buffer: display
              })
              while (true) {
                let [e, err] = await dbgStdin.readKey()
                if (prompt !== null) {
                  prompt(e)
                  if (exit) {
                    cursorY = 0
                    display.length -= consoleHeight
                    stale = true
                    dbgPrompt = ''
                    cursorPos = 0
                    popProg()
                    return
                  }
                  continue
                }
                if (!e.ctrlKey) {
                  lastCtrl = null
                }
                updateMax = true
                if (e.ctrlKey) {
                  if (controlKeys.has(e.key)) {
                    controlKeys.get(e.key)(e)
                    lastCtrl = e.key
                  }
                } else if (controlToChar.has(e.key) && controlKeys.has(controlToChar.get(e.key))) {
                  controlKeys.get(controlToChar.get(e.key))(e)
                  lastCtrl = e.key
                } else if (isPrintable(e.keyCode)) {
                  if (cursorPos < buffer[line].length) {
                    buffer[line] = buffer[line].substring(0, cursorPos) + e.key + buffer[line].substring(cursorPos)
                  } else {
                    buffer[line] = buffer[line] + e.key
                  }
                  cursorPos++
                }
                if (prompt !== null) {
                  continue
                }
                if (updateMax) {
                  maxPos = cursorPos
                }
                stale = true
                dbgPrompt = buffer[line]
                display[display.length - (editHeight - line + scroll + 3)] = buffer[line]
                if (exit) {
                  cursorY = 0
                  display.length -= consoleHeight
                  stale = true
                  dbgPrompt = ''
                  cursorPos = 0
                  popProg()
                }
              }
            }
          }
        })
      }
    })
  })

  makeShell = async (stdin, stdout, stderr, wd, environment, interactive, login, primary) => {
    let that
    let shellArgs = ['-']
    let typed = ''
    // let cursorPos = 0
    let clipboard = ''
    environment = environment || new Environment()
    environment.set('PATH', '/bin')
    environment.set('HOME', '/home')
    wd = wd || environment.get('HOME')
    if (stderr === null) {
      stderr = stdout
    }
    let history = []
    let historyScroll = 0
    let historyPushed = false
    let dirstack = []
    let lastdir = wd
    let functions = new Map()
    let aliases = new Map()
    let varChars = /[a-zA-Z0-9_]/
    let getFileStream = (filename : string) => {
      let path = resolvePath(filename, wd, environment)
      let file = getObj(path)
      console.log('file stream made', filename)
      if (file === null) {
        let parent = getDirOf(path)
        if (parent === null) {
          stderr.write('write to file: parent: No such file or directory\n')
        }
        file = {
          mode: 0b110,
          data: ''
        }
        parent.contents.set(getFilename(path), file)
      }
      return new FileStream(filename, file.data, (content : string) => {
        file.data = content
        console.log('updated file', filename, file.data)
      })
    }
    let looping = true
    let makeRun
    let execute
    let runCommand
    makeRun = (execArgs, interactive) => {
      return (command : string, stdin, stdout, stderr) : Promise<number> => {
        return runCommand(command, stdin, stdout, stderr, execArgs, interactive).then((v) => console.log('resolved from makerun', v))
      }
    }
    execute = async (script, stdin, stdout, stderr, execArgs, interactive) => {
      let [s, err] = await Parser.ParseString(script)
      s.getFile = getFileStream
      if (interactive) {
        // TODO: switch to PS1 environment variable
        stdout.write(that.prompt + script + '\n')
      }
      let val = s.run(makeRun(execArgs, interactive), stdin, stdout, stderr)
      console.log('from s.run', val)
      val.then((v) => console.log('resolved from s.run', v))
      return await val
    }
    runCommand = async (line, stdin, stdout, stderr, execArgs, interactive) : Promise<number> => {
      if (line === '') {
        return 0
      }
      // parse substitutions
      if (line.indexOf('`') !== -1 || line.indexOf('$') !== -1) {
        let parsed = ''
        let inCommand = false
        let inVar = false
        let inSub = 0
        let command = ''
        let varSoFar = ''
        let sub = ''
        for (let j = 0; j < line.length; j++) {
          if (line[j] === '\\' && j < line.length - 1) {
            j = j + 1
            if (inCommand) {
              command = command + line[j]
            } else {
              parsed = parsed + line[j]
            }
            continue
          }
          if (line[j] === '$') {
            if (j < line.length - 2 && line[j + 1] === '(') {
              if (inSub > 0) {
                sub = sub + '$('
              }
              inSub++
              j = j + 1
              continue
            } else if (j < line.length - 1) {
              if (!isNaN(line[j + 1])) {
                let n = line[j + 1]
                if (parseInt(n, 10) < execArgs.length) {
                  parsed = parsed + execArgs[n]
                }
                j = j + 1
              } else {
                inVar = true
              }
              continue
            }
          }
          if (line[j] === ')' && inSub > 0) {
            inSub--
            if (inSub === 0) {
              let rw = new ReadWriter()
              await execute(sub, stdin, rw, stderr, shellArgs, false)
              let [subcom, err] = rw.readSync()
              if (subcom.length > 0) {
                parsed = parsed + (subcom[subcom.length - 1] === '\n' ? subcom.substring(0, subcom.length - 1) : subcom)
              }
              continue
            }
          }
          if (line[j] === '`') {
            if (inCommand) {
              inCommand = false
              let rw = new ReadWriter()
              await execute(command, stdin, rw, stderr, shellArgs, false)
              let [subcom, err] = rw.readSync()
              if (subcom.length > 0) {
                parsed = parsed + (subcom[subcom.length - 1] === '\n' ? subcom.substring(0, subcom.length - 1) : subcom)
              }
            } else {
              inCommand = true
            }
            continue
          }
          if (inVar) {
            if (varChars.test(line[j])) {
              varSoFar = varSoFar + line[j]
              continue
            } else {
              inVar = false
              if (environment.has(varSoFar)) {
                parsed = parsed + environment.get(varSoFar)
              }
            }
          }
          if (inCommand) {
            command = command + line[j]
            continue
          }
          if (inSub > 0) {
            sub = sub + line[j]
            continue
          }
          parsed = parsed + line[j]
        }
        if (inVar) {
          let asInt = parseInt(varSoFar, 10)
          if (!isNaN(asInt) && asInt.toString() === varSoFar) {
            parsed = asInt < execArgs.length ? parsed + execArgs[asInt] : parsed
          } else {
            parsed = parsed + (environment.has(varSoFar) ? environment.get(varSoFar) : '')
          }
        }
        if (inCommand || inSub > 0) {
          dbg('TODO: take more lines of input')
        }
        line = parsed
      }

      // parse line
      // TODO: output redirection, complex scripting
      let args = getArgs(line)
      if (args.length > 0) {
        if (args[0][0] === '#') {
          return 0
        }
        if (args[0].indexOf('/') !== -1) {
          // path
          let resolved = resolvePath(args[0], wd, environment)
          if (files.has(resolved)) {
            // directory
            stderr.write('-: ' + args[0] + ': Is a directory\n')
            return 1
          }
          let file = getFile(resolved)
          if (file !== null) {
            // if ((file.mode & 0b001) !== 0) {
            if (file.hasOwnProperty('exec')) {
              let status = file.exec(args, stdin, stdout, stderr, wd, environment)
              console.log('arghhhhhh 1')
              if (status instanceof Promise) {
                return await status
              }
              console.log('did not await')
              return status
            } else {
              // TODO: make new shell here instead of reusing?
              return await execute(file.data, stdin, stdout, stderr, args, false)
            }
            // } else {
            //   stderr.write('-: ' + args[0] + ': Is a file\n')
            // }
          }
          return 0
        }

        // builtin
        if (aliases.has(args[0])) {
          Array.prototype.splice.apply(args, [0, 1].concat(aliases.get(args[0])))
        }

        if (args[0] === 'cd' || args[0] === 'pushd') {
          if (args.length === 1) {
            wd = resolvePath('~', wd, environment)
            return 0
          }
          if (args[1] === '-') {
            args[1] = lastdir
            stdout.write(lastdir + '\n')
          }
          let path = resolvePath(args[1], wd, environment)
          if (getFile(path) !== null) {
            stderr.write('-: cd: ' + args[1] + ': Not a directory\n')
            return 1
          }
          if (!files.has(path)) {
            stderr.write('-: cd: ' + args[1] + ': No such file or directory\n')
            return 2
          }
          if (args[0] === 'pushd') {
            dirstack.unshift(wd)
            stdout.write(path + ' ' + dirstack.join(' ') + '\n')
          }
          lastdir = wd
          wd = path
          return 0
        } else if (args[0] === 'popd') {
          let path = dirstack.shift()
          if (getFile(path) !== null) {
            stderr.write('-: cd: ' + args[1] + ': Not a directory\n')
            return 1
          }
          if (!files.has(path)) {
            stderr.write('-: cd: ' + args[1] + ': No such file or directory\n')
            return 2
          }
          lastdir = wd
          wd = path
          stdout.write(wd + ' ' + dirstack.join(' ') + '\n')
          return 0
        } else if (args[0] === 'dirs') {
          stdout.write(wd + ' ' + dirstack.join(' ') + '\n')
          return 0
        } else if (args[0] === 'exit') {
          if (dbgStack.length > 1) {
            popProg()
            looping = false
          } else {
            dbgActive = false
          }
          return 0
        } else if (args[0] === 'function') {
          let parts = /function ([^\{]+) \{([^\}]*)\}/.exec(line)
          if (parts === null) {
            stderr.write('function: syntax error\n')
            return 1
          }
          functions.set(parts[1], parts[2])
          return 0
        } else if (args[0] === 'alias') {
          if (args.length === 1) {
            for (let key of aliases.keys()) {
              stdout.write('alias ' + key + '=\'' + aliases.get(key).join(' ') + '\'\n')
            }
            return 0
          }
          for (let arg = 1; arg < args.length; arg++) {
            let i = args[arg].indexOf('=')
            if (i === -1) {
              if (!aliases.has(args[arg])) {
                stderr.write('-: alias: ' + args[arg] + ': not found\n')
                continue
              }
              stdout.write('alias ' + args[arg] + '=\'' + aliases.get(args[arg]).join(' ') + '\'\n')
              continue
            }
            aliases.set(args[arg].substring(0, i), getArgs(args[arg].substring(i + 1)))
            continue
          }
          return 0
        }

        if (functions.has(args[0])) {
          let status = execute(functions.get(args[0]), stdin, stdout, stderr, args, false)
          if (status instanceof Promise) {
            return await status
          }
          return status
        }

        // bin
        let paths = environment.get('PATH').split(':')
        for (let path of paths) {
          let file = getFile(path + '/' + args[0])
          if (file !== null) {
            if ((file.mode & 0b001) !== 0) {
              if (file.hasOwnProperty('exec')) {
                let status = file.exec(args, stdin, stdout, stderr, wd, environment)
                console.log('argghhhhhhh 2')
                if (status instanceof Promise) {
                  console.log('awaiting...')
                  let val = await status
                  console.log('done waitinggggg')
                  return val
                }
                console.log('did not await')
                return status
              } else {
                // TODO: make new shell here instead of reusing?
                return await execute(file.data, stdin, stdout, stderr, args, false)
              }
            }
          }
        }
        stderr.write('-: ' + args[0] + ': command not found\n')
      }
    }
        
    let lastCtrl = null
    let lastKey = ''
    let controlKeys = map({
      'a': () => {
        cursorPos = 0
      },
      'e': () => {
        cursorPos = typed.length
      },
      'k': () => {
        clipboard = typed.substring(cursorPos, typed.length)
        typed = typed.substring(0, cursorPos)
      },
      'u': () => {
        clipboard = typed.substring(0, cursorPos)
        typed = typed.substring(cursorPos)
        cursorPos = 0
      },
      'y': () => {
        typed = typed.substring(0, cursorPos) + clipboard + typed.substring(cursorPos, typed.length)
        cursorPos = cursorPos + clipboard.length
      },
      'f': () => {
        if (cursorPos < typed.length) {
          cursorPos = cursorPos + 1
        }
      },
      'b': () => {
        if (cursorPos > 0) {
          cursorPos = cursorPos - 1
        }
      },
      'd': () => {
        if (cursorPos < typed.length) {
          typed = typed.substring(0, cursorPos) + typed.substring(cursorPos + 1)
        } else if (typed === '') {
          dbgActive = false
        }
      },
      'h': () => {
        if (cursorPos > 0) {
          cursorPos = cursorPos - 1
          typed = typed.substring(0, cursorPos) + typed.substring(cursorPos + 1)
        }
      },
      'p': () => {
        if (historyScroll < history.length) {
          if (historyScroll === 0 && history.length > 0 && history[history.length - 1] !== typed) {
            history.push(typed)
            historyPushed = true
            historyScroll = historyScroll + 1
          }
          historyScroll = historyScroll + 1
          typed = history[history.length - historyScroll]
          cursorPos = typed.length
        }
      },
      'n': () => {
        if (historyScroll > 1) {
          historyScroll = historyScroll - 1
          typed = history[history.length - historyScroll]
          cursorPos = typed.length
        }
      },
      'l': () => {
        dbgLog.length = 1
        dbgTimes.length = 1
        dbgLog[0] = typed
      },
      't': () => {
        if (cursorPos > 0) {
          if (cursorPos < typed.length) {
            typed = typed.substring(0, cursorPos - 1) + typed[cursorPos] + typed[cursorPos - 1] + typed.substring(cursorPos + 1)
            dbgPrompt = typed
            cursorPos = cursorPos + 1
          } else {
            typed = typed.substring(0, cursorPos - 2) + typed[cursorPos - 1] + typed[cursorPos - 2]
          }
        }
      },
      'w': () => {
        let ws = ' \t \n'
        if (cursorPos > 0) {
          let deleteTo = cursorPos - 1
          while (deleteTo > 0 && ws.indexOf(typed[deleteTo]) !== -1) {
            deleteTo = deleteTo - 1
          }
          while (deleteTo > 0 && ws.indexOf(typed[deleteTo]) === -1) {
            deleteTo = deleteTo - 1
          }
          if (deleteTo > 0) {
            deleteTo = deleteTo + 1
          }
          if (lastCtrl !== 'w') {
            clipboard = typed.substring(deleteTo, cursorPos)
          } else {
            clipboard = typed.substring(deleteTo, cursorPos) + clipboard
          }
          typed = typed.substring(0, deleteTo) + typed.substring(cursorPos)
          cursorPos = deleteTo
        }
      },
      '_Tab': () => {
        let wb = '\'" \t\n=:()|<>&'
        let escaped = ''
        let filtered = ''
        let wroteCmd = false
        let startCmd = true

        let quoted = -1
        let qt = '"\''
        let c = cursorPos
        for (let i = 0; i < cursorPos; i++) {
          if (typed[i] === '\\' && i < cursorPos - 1) {
            escaped = escaped + typed[i] + typed[i + 1]
            filtered = filtered + '__'
            i++
            c++
            wroteCmd = true
            continue
          }
          if (quoted !== -1) {
            if (qt.indexOf(typed[i]) === quoted) {
              quoted = -1
            }
            escaped = escaped + typed[i]
            filtered = filtered + '_'
            wroteCmd = true
            continue
          } else if (qt.indexOf(typed[i]) !== -1) {
            quoted = qt.indexOf(typed[i])
            escaped = escaped + typed[i]
            filtered = filtered + '_'
            wroteCmd = true
            continue
          }
          if (wb.indexOf(typed[i]) !== -1) {
            escaped = escaped + typed[i]
            filtered = filtered + ' '
            if (wroteCmd) {
              startCmd = false
            }
            if (typed[i] === '|') {
              startCmd = true
              wroteCmd = false
            }
            continue
          }
          escaped = escaped + typed[i]
          filtered = filtered + '_'
          wroteCmd = true
        }
        let wordStart = filtered.lastIndexOf(' ', c)
        let arg = escaped.substring(wordStart + 1, c)
        if (arg.length === 0 && !environment.flag('EXPAND_EMPTY')) {
          return
        }
        if (quoted !== -1) {
          arg = arg + qt[quoted]
        }

        let fn = arg
        let absolute = arg[0] === '/'
        let matches = []
        let wasDir = false
        let dirn = wd
        if (arg.length > 0 && arg[0] === '$') {
          // environment variables
          let evar = arg.substring(1)
          for (let key of environment.keys()) {
            if (key.startsWith(evar)) {
              matches.push('$' + key)
            }
          }
        } else {
          let splitAt = arg.lastIndexOf('/')
          fn = arg.replace(/\\/g, '')
          if (quoted !== -1) {
            fn = fn.substring(1, fn.length - 1)
          }
          if (splitAt !== -1) {
            // path
            dirn = fn.substring(0, fn.lastIndexOf('/'))
            fn = fn.substring(fn.lastIndexOf('/') + 1)
          } else if (startCmd) {
            // go through path
            let paths = environment.get('PATH').split(':')
            for (let path of paths) {
              let pathDir = getDir(path)
              if (pathDir === null) {
                continue
              }
              for (let objName of pathDir.contents.keys()) {
                if (objName.startsWith(fn)) {
                  matches.push(objName)
                }
              }
            }
          }
          let resolved = resolvePath(dirn, wd, environment)
          let dir = getDir(resolved)
          if (dir !== null) {
            for (let objName of dir.contents.keys()) {
              if (objName.startsWith(fn)) {
                let hasDir = getDir(resolved + (resolved === '/' ? objName : '/' + objName))
                wasDir = hasDir !== null
                if (startCmd && !wasDir) {
                  let file = getFile(resolved + '/' + objName)
                  if (file === null || (file.mode & 0b001) === 0) {
                    continue
                  }
                }
                if (dirn !== wd || absolute) {
                  matches.push(objName)
                } else {
                  matches.push(objName)
                }
              }
            }
          }
        }

        if (matches.length === 1) {
          if (dirn !== wd || absolute) {
            matches[0] = dirn + '/' + matches[0]
          }
          if (quoted === -1) {
            matches[0] = matches[0].replace(/ /g, '\\ ')
          } else {
            matches[0] = qt[quoted] + matches[0]
          }
          if (wasDir) {
            matches[0] = matches[0] + '/'
          } else {
            matches[0] = matches[0] + (quoted === -1 ? ' ' : qt[quoted] + ' ')
          }
          typed = escaped.substring(0, wordStart + 1) + matches[0] + typed.substring(cursorPos)
          cursorPos = wordStart + 1 + matches[0].length
        } else if (lastKey === 'Tab') {
          if (matches.length > 0) {
            stderr.write(that.prompt + typed + '\n')
            stderr.write(matches.join('  ') + '\n')
          }
        } else if (matches.length > 1) {
          let checking = fn.length
          let going = true
          while (going && checking < matches[0].length) {
            for (let i = 0; i < matches.length; i++) {
              if (checking >= matches[i].length || matches[i][checking] !== matches[0][checking]) {
                going = false
                break
              }
            }
            checking++
          }
          checking--
          let best = matches[0].substring(0, checking)
          if (dirn !== wd || absolute) {
            best = dirn + '/' + best
          }
          if (quoted === -1) {
            best = best.replace(/ /g, '\\ ')
          } else {
            best = qt[quoted] + best
          }
          typed = escaped.substring(0, wordStart + 1) + best + typed.substring(cursorPos)
          cursorPos = wordStart + 1 + best.length
        }
        // typed = escaped.substring(0, wordStart + 1) + arg + typed.substring(cursorPos)
        // console.log(escaped, filtered, arg)
      }
    })
    // controlKeys.set('V', controlKeys.get('v'))
    let controlToChar = map({
      'Delete': 'd',
      'Backspace': 'h',
      'ArrowLeft': 'b',
      'ArrowRight': 'f',
      'ArrowUp': 'p',
      'ArrowDown': 'n',
      'Home': 'a',
      'End': 'e',
      // 'Insert': 'V',
      'Tab': '_Tab' // kind of a hacky workaround.. this map should probably just hold functions
    })
    /* if (interactive) {
      stderr.write('motd\n')
    } */
    if (environment.has('HOME')) {
      if (login) {
        let file = getFile(environment.get('HOME') + '/.profile')
        if (file !== null) {
          await execute(file.data, stdin, stdout, stderr, shellArgs, false)
        }

        file = getFile('/etc/profile')
        if (file !== null) {
          await execute(file.data, stdin, stdout, stderr, shellArgs, false)
        }
      }
      if (interactive) {
        let file = getFile(environment.get('HOME') + '/.rc')
        if (file !== null) {
          await execute(file.data, stdin, stdout, stderr, shellArgs, false)
        }

        file = getFile('/etc/rc')
        if (file !== null) {
          await execute(file.data, stdin, stdout, stderr, shellArgs, false)
        }
      }
    }
    that = {
      execute: execute,
      stdin: stdin,
      stdout: stdout,
      stderr: stderr,
      prompt: '$ ',
      showPrompt: true
    }
    if (primary) {
      setPrimary(that)
    }
    if (interactive) {
      pushProg(that)
      while (looping) {
        let [e, err] = await dbgStdin.readKey()
        if (!e.ctrlKey) {
          lastCtrl = null
        }
        if (e.ctrlKey) {
          if (controlKeys.has(e.key)) {
            controlKeys.get(e.key)(e)
            lastCtrl = e.key
          }
        } else if (e.keyCode === 13) { // enter
          if (history.length === 0 || (history[history.length - 1] !== typed && !historyPushed)) {
            history.push(typed)
          }
          if (historyPushed) {
            history[history.length - 1] = typed
          }
          cursorPos = 0
          dbgPrompt = ''
          historyScroll = 0
          if (typed.length === 0) {
            dbgActive = false
          } else {
            await execute(typed, stdin, stdout, stderr, shellArgs, true)
            console.log('exec finished', typed)
          }
          typed = ''
        } else if (isPrintable(e.keyCode)) {
          if (cursorPos < typed.length) {
            typed = typed.substring(0, cursorPos) + e.key + typed.substring(cursorPos)
          } else {
            typed = typed + e.key
          }
          cursorPos++
          dbgPrompt = typed
        } else if (controlToChar.has(e.key) && controlKeys.has(controlToChar.get(e.key))) {
          controlKeys.get(controlToChar.get(e.key))(e)
          lastCtrl = e.key
        }

        lastKey = e.key

        dbgPrompt = typed
        stale = true
      }
    } else {
      return that
    }
  }
  let dbgWait = []
  let realdbg = (...args) => {
    let str = ''
    for (let i = 0; i < args.length; i++) {
      if (i > 0) {
        str = str + ' '
      }
      if (typeof args[i] === 'string') {
        str = str + args[i]
      } else if (args[i] === undefined) {
        str = str + 'undefined'
      } else if (args[i] === null) {
        str = str + 'null'
      } else {
        str = str + args[i].toString()
      }
    }
    shell.stdout.write(str + '\n')
  }
  setPrimary = (sh) => {
    shell = sh
    dbg = realdbg
    global.dbg = realdbg
    for (let i = 0; i < dbgWait.length; i++) {
      dbg(...dbgWait[i])
    }
  }

  dbg = (...args) => {
    dbgWait.push(args)
  }

  global.dbg = dbg
  global.dbgTimes = dbgTimes
  let dbgStdout = new ReadWriter()
  global.dbgStdout = dbgStdout
  ;(async () => {
    let lastNewline = true
    while (true) {
      let [data, err] = await dbgStdout.read()
      if (err !== null) {
        console.log('Error in dbgStdout:', err)
        break
      }
      if (data.indexOf('\n') === data.length - 1) {
        // probably most common case.. print one line
        if (lastNewline) {
          dbgLog.push(data.substring(0, data.length - 1))
          dbgTimes.push(Date.now())
        } else {
          dbgLog[dbgLog.length - 1] += data.substring(0, data.length - 1)
          dbgTimes[dbgTimes.length - 1] = Date.now()
        }
        lastNewline = true
      } else if (data.indexOf('\n') !== -1) {
        let lines = data.split('\n')
        let time = Date.now()
        for (let i = 0; i < lines.length; i++) {
          if (i === 0 && !lastNewline) {
            dbgLog[dbgLog.length - 1] += lines[i]
            dbgTimes[dbgTimes.length - 1] = time
            continue
          }
          if (i === lines.length - 1 && data[data.length - 1] === '\n') {
            break
          }
          dbgLog.push(lines[i])
          dbgTimes.push(time)
        }
        lastNewline = data[data.length - 1] === '\n'
      } else {
        if (lastNewline) {
          dbgLog.push(data)
          dbgTimes.push(Date.now())
        } else {
          dbgLog[dbgLog.length - 1] += data
          dbgTimes[dbgTimes.length - 1] = Date.now()
        }
        lastNewline = false
      }
    }
  })()
  makeShell(dbgStdin, dbgStdout, dbgStdout, null, null, true, true, true)
  dbg('Hi!')

  let promptTick = () => {
    if (dbgActive && (Date.now() - lastKeyPress) % 1000 < 500) {
      // dbg(ctx.measureText(typed.substring(0, cursorPos)), height - 60, 4, 10)
      let oldfill = ctx.fillStyle
      ctx.fillStyle = 'rgb(128, 128, 128)'
      if (stale) {
        cursorLeft = ctx.measureText(dbgProg.prompt + dbgPrompt.substring(0, cursorPos)).width
        cursorWidth = ctx.measureText(cursorPos < dbgPrompt.length ? dbgPrompt[cursorPos] : 'M').width
        stale = false
      }
      ctx.fillRect(10 + cursorLeft, height - 58 - lineHeight * cursorY, cursorWidth, 11)
      ctx.fillStyle = oldfill
    }
  }

  let renderTick = function () {
    let entity
    let i
    // let renderStart = pnow()
    ctx.strokeStyle = 'white'
    ctx.fillStyle = '#202020'
    ctx.fillRect(-width, -height, width * 2, height * 2)
    if (ship && pointCollide(mp, ship.mesh.mesh, ship)) {
      ctx.fillStyle = 'purple'
    } else {
      ctx.fillStyle = 'green'
    }
    ship && render(ship.mesh.mesh, ship)
    ctx.fillStyle = 'red'
    /* i = entities.length
    while (i--) {
      e = entities[i]
      !removed[i] && render(models.triangle, e, e.transform)
    } */
    while (true) {
      entity = entities.next()
      if (entity === null) {
        break
      }
      render(entity.mesh.mesh, entity)
    }
    while (true) {
      entity = bullets.next()
      if (entity === null) {
        break
      }
      render(entity.mesh.mesh, entity)
    }
    ctx.fillStyle = 'blue'
    // ship && ship.weapon && render(ship.weapon.mesh.mesh, ship.weapon)
    if (ship && ship.equipment) {
      if (ship.equipment.weapons) {
        i = ship.equipment.weapons.length
        while (i--) {
          render(ship.equipment.weapons[i].mesh.mesh, ship.equipment.weapons[i])
        }
      }
    }

    ctx.fillStyle = 'cyan'
    while (true) {
      entity = particles.next()
      if (entity === null) {
        break
      }
      doTicks(entity)
      render(entity.mesh.mesh, entity)
    }

    ctx.save()
    ctx.setTransform(density, 0, 0, density, 0, 0)
    ctx.fillStyle = 'white'
    i = hand.length
    while (i--) {
      ctx.fillText((boundKeys.has(i) ? boundKeys.get(i) : '[unset]') + ': ' + hand[i].name, 75 + 125 * i, height - 20, 100)
    }
    let n = Date.now()
    let life = 5000
    ctx.globalAlpha = 1
    ctx.font = '10px Droid Sans Mono'
    if (dbgProg.hasOwnProperty('tick')) {
      if (dbgProg !== null) {
        dbgProg.tick()
      }
    } else {
      promptTick()
    }
    let promptLength = 0
    if (dbgActive && dbgProg.showPrompt) {
      promptLength = 1
      let y = height - 40 - (1) * lineHeight
      ctx.fillText(dbgProg.prompt + dbgPrompt, 10, y)
    }
    i = dbgLog.length
    while (i--) {
      let age = 0
      if (dbgActive || i >= dbgTimes.length) {
        age = 1
      } else {
        age = (n - dbgTimes[i]) / life
      }
      if (!dbgActive && age > 0.5) {
        if (age > 1) {
          break
        }
        ctx.globalAlpha = 1 - ((age - 0.5) * 2)
      }
      // add 1 to the row to offset from prompt line
      let y = height - 40 - (dbgLog.length - i + promptLength) * lineHeight
      ctx.fillText(dbgLog[i], 10, y)
      if (y < 0) {
        break
      }
    }
    ctx.restore()
  }
  let coreTick
  coreTick = function () {
    requestAnimationFrame(coreTick)
    frameStart = performance.now()
    gameTick()
    renderTick()
  }
  let startGame = function () {
    let rawHand = [cards[6], cards[1], cards[2], cards[3], cards[4], cards[5]]
    requestAnimationFrame(coreTick)
    // gameLoopTimer = setInterval(gameTick, 1000 / framerate)

    hand = rawHand.map(buildCard)
    // particles.push(new effects.Cursor())
    // ctx.font = '20pt Arial'
    ctx.font = '20pt Droid Sans Mono'
    ctx.lineWidth = 1 / 3
  }
  document.body.style.margin = '0px'
  canvas.style.width = '100%'
  canvas.style.height = '100%'
  canvas.style.cursor = 'url("crsr.png"), auto'

  canvas.addEventListener('mousemove', function (e) {
    mp[0] = (e.clientX - width / 2)
    mp[1] = (-e.clientY + height / 2)
    vec3.transformMat4(mp, mp, icamera)
    e.preventDefault()
  }, false)
  canvas.addEventListener('mousedown', function (e) {
    let name = bindings.get(mouseNames[e.button])
    if (typeof name !== undef && !held.get(name)) {
      pressed.set(name, true)
      held.set(name, true)
      needsReset.push(name)
    }
    e.preventDefault()
  }, false)
  canvas.addEventListener('mouseup', function (e) {
    let name = bindings.get(mouseNames[e.button])
    if (typeof name !== undef) {
      pressed.set(name, false)
      held.set(name, false)
      released.set(name, true)
      needsReset.push(name)
    }
    e.preventDefault()
  }, false)
  canvas.addEventListener('contextmenu', function (e) {
    e.preventDefault()
  }, false)
  global.addEventListener('paste', function (e) {
    // console.log(e.clipboardData)
    lastPaste = e.clipboardData.getData('text')
    dbgStdin.write(lastPaste)
    // dbgInputStack.pop()(lastPaste, 0)
  }, false)
  global.addEventListener('keydown', function (e) {
    let name = bindings.get(e.key.toLowerCase())
    if (dbgActive) {
      if ((e.keyCode === 86 && e.ctrlKey) || (e.keyCode === 45 && e.shiftKey)) {
        // special case for paste
        setTimeout(function () {
          // dbgProg.input(e)
          // dbgInputStack.pop()(e, CODE_KEYBOARD)
          dbgStdin.writeKey(e)
        }, 0)
        return
      }
      e.preventDefault()
      if (name === 'menu') {
        dbgActive = false
        return
      }
      // dbgProg.input(e)
      // dbgInputStack.pop()(e, CODE_KEYBOARD)
      dbgStdin.writeKey(e)
      lastKeyPress = Date.now()
      return false
    }
    if (name === 'console') {
      dbgActive = true
      lastKeyPress = Date.now()
      return
    }
    if (typeof name !== undef && !held.get(name)) {
      pressed.set(name, true)
      held.set(name, true)
      needsReset.push(name)
      e.preventDefault()
    } else if (e.keyCode === 8) {
      e.preventDefault()
    }
  }, false)
  global.addEventListener('keyup', function (e) {
    if (dbgActive) {
      e.preventDefault()
      return false
    }
    let name = bindings.get(e.key.toLowerCase())
    if (typeof name !== undef) {
      held.set(name, false)
      released.set(name, true)
      needsReset.push(name)
      e.preventDefault()
    } else {
      dbg(e.keyCode, e.key, name, e)
    }
  }, false)

  global.addEventListener('load', function () {
    canvas.width = canvas.offsetWidth * density
    canvas.height = canvas.offsetHeight * density
    width = canvas.offsetWidth
    height = canvas.offsetHeight
    ctx.translate(width / 2 * density, height / 2 * density)
    ctx.scale(density, -density)
    mat4.scale(camera, camera, [0.2, 0.2, 1])
    // mat4.perspective(camera, 90, height / width, 0, 1)
    // mat4.rotateZ(camera, camera, 0.5)
    mat4.invert(icamera, camera)
    startGame()
  }, false)
  global.addEventListener('beforeunload', function () {
    saveFs()
  })
  global.canvas = canvas
  global.ctx = ctx
  global.camera = camera
  global.icamera = icamera
  global.render = render
  global.models = models
  global.hulls = hulls
  global.entities = entities
  global.removed = removed
  // global.scheduledForRemoval = scheduledForRemoval
  global.pan = pan
  global.scale = scale
  global.segIntersection = segIntersection
  global.segIntersection2 = segIntersection2
  global.getShip = function () { return ship }
  document.body.appendChild(canvas)

  vec2.crossVal = function (a, b) {
    let z = a[0] * b[1] - a[1] * b[0]
    return z
  }

  mat3.angle = function (a) {
    return Math.atan2(a[1], a[0])
  }
  mat3.rotateBetweenPoints = function (out, m, a, b) {
    let r = Math.atan2(b[1] - a[1], b[0] - a[0]) - Math.PI * 0.5
    let mr = mat3.angle(m)
    mat3.rotate(out, m, r - mr)
  }
  mat3.rotateTo = function (out, a, r) {
    let r1 = mat3.angle(a)
    mat3.rotate(out, a, r - r1)
  }
  mat3.copyRotation = function (out, a, b) {
    let r1 = mat3.angle(a)
    let r2 = mat3.angle(b)
    mat3.rotate(out, a, r2 - r1)
  }
  mat3.translateInPlaceTo = function (out, v) {
    let x = v[0]
    let y = v[1]
    out[6] = x * out[0] + y * out[3] + out[6]
    out[7] = x * out[1] + y * out[4] + out[7]
    out[8] = x * out[2] + y * out[5] + out[8]
  }
  mat3.setTransform = function (out, scale, facing) {
    out[0] = facing[1] * scale
    out[1] = facing[0] * scale
    out[2] = 0

    out[3] = -facing[0] * scale
    out[4] = facing[1] * scale
    out[5] = 0

    out[6] = 0
    out[7] = 0
    out[8] = 1
  }
}(window))
