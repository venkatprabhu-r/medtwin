// Illustrative blood flow only. Scene units and animation time have no clinical scale.
export function makeMicro(THREE) {
  const scene = new THREE.Scene()
  const camera = new THREE.PerspectiveCamera(38, 2.3, 0.06, 42)
  scene.background = new THREE.Color(0x180c23)
  scene.fog = new THREE.FogExp2(scene.background, 0.074)

  let seed = 1743
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  const tau = 2 * Math.PI
  const { sin, cos } = Math
  const axisX = d => -0.052 * d - 0.0048 * d * d
  const axisY = d => 0.19 * sin(0.29 * d - 0.4)
  const polar = (d, a, r) => new THREE.Vector3(axisX(d) + r * cos(a), axisY(d) + r * sin(a), -d)

  function surface(positions, indices, colors, normals) {
    const geometry = new THREE.BufferGeometry()
    geometry.setIndex(indices)
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
    if (colors) geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3))
    if (normals) geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3))
    else geometry.computeVertexNormals()
    return geometry
  }

  // Slightly curved vessel with shallow longitudinal folds and a shaded inner wall.
  function lumen() {
    const pos = [], colors = [], faces = []
    const sides = 64, rings = 52
    const pigment = new THREE.Color(0x681e38)
    const ridge = new THREE.Color(0xa33b4d)
    for (let i = 0; i <= rings; i++) {
      const d = 32 * (i / rings) ** 1.45
      for (let j = 0; j < sides; j++) {
        const a = tau * j / sides
        const fold = sin(11 * a + 0.7 * sin(0.62 * d)) * 0.056 + sin(18 * a - 0.47 * d) * 0.027
        const r = 3.15 + 0.08 * sin(0.84 * d + 2 * a) + 0.06 * cos(4 * a + 0.4 * d) + fold
        pos.push(...polar(d, a, r).toArray())
        const tint = 0.31 - 3 * fold + 0.13 * sin(2 * d + 4 * a) + 0.09 * random()
        colors.push(...pigment.clone().lerp(ridge, tint).toArray())
        if (i < rings) {
          const u = i * sides + j, v = i * sides + (j + 1) % sides
          faces.push(u, v, u + sides, v, v + sides, u + sides)
        }
      }
    }
    return surface(pos, faces, colors)
  }
  scene.add(new THREE.Mesh(lumen(), new THREE.MeshPhongMaterial({
    vertexColors: true, specular: 0x472330, shininess: 17, emissive: 0x270c20
  })))

  // Revolve a biconcave profile. Analytic normals preserve soft highlights across
  // the two depressions and the rounded rim even with a modest triangle count.
  function erythrocyte() {
    const pos = [], normals = [], colors = [], faces = []
    const sides = 24, steps = 16
    const center = new THREE.Color(0xae1028), edge = new THREE.Color(0xf53d43)
    for (let i = 0; i <= steps; i++) {
      const t = Math.PI * i / steps, r = sin(t), w = cos(t), q = r * r
      const h = 0.21 + 2 * q - 1.12 * q * q
      const z = 0.5 * w * h
      const slope = 0.5 * r * (-h + w * w * (4 - 4.48 * q))
      const pigment = center.clone().lerp(edge, Math.min(1, 1.5 * q))
      for (let j = 0; j < sides; j++) {
        const a = tau * j / sides
        pos.push(r * cos(a), r * sin(a), z)
        normals.push(...new THREE.Vector3(-slope * cos(a), -slope * sin(a), w).normalize().toArray())
        colors.push(...pigment.toArray())
        if (i < steps) {
          const u = i * sides + j, v = i * sides + (j + 1) % sides
          if (i > 0) faces.push(u, u + sides, v)
          if (i < steps - 1) faces.push(v, u + sides, v + sides)
        }
      }
    }
    return surface(pos, faces, colors, normals)
  }

  // Stagger streams so cells enter around the viewport edges as they tumble.
  const lanes = [
    [-1.38, 0.12, 4.8, 0.61], [0.62, 0.85, 6.1, 0.55], [-0.19, -1.26, 6.8, 0.59],
    [-1.45, -1.1, 8.4, 0.52], [1.24, -0.37, 8.9, 0.54], [-0.78, 1.63, 7.4, 0.49],
    [0.03, 0.07, 10.6, 0.52]
  ]
  const count = lanes.length * 5
  const cells = new THREE.InstancedMesh(erythrocyte(), new THREE.MeshPhongMaterial({
    vertexColors: true, shininess: 28, specular: 0x653337, emissive: 0x490416
  }), count)
  cells.instanceMatrix.setUsage(THREE.DynamicDrawUsage)
  cells.frustumCulled = false
  const streams = []
  for (let i = 0; i < count; i++) {
    const lane = i % lanes.length
    const [x, y, depth, size] = lanes[lane]
    streams.push({
      x, y, lane, depth: depth + Math.floor(i / lanes.length) * 6.2,
      scale: size * (0.93 + 0.12 * random()), spin: 0.26 + random() * 0.34,
      phase: tau * random(), tilt: i < lanes.length ? [0.41, 1.04, -0.69, 0.97, -0.5, 1.31, 0.21][i] : tau * random()
    })
    cells.setColorAt(i, new THREE.Color().setRGB(0.84 + random() * 0.16, 0.55 + random() * 0.44, 0.68 + random() * 0.32))
  }
  scene.add(cells)

  // Join short, bowed strands into a single indexed mesh. Reveal branches in
  // order so the web grows from the vessel lining without spawning new objects.
  const pos = [], faces = [], nodes = []
  function strand(start, end) {
    const mid = start.clone().lerp(end, 0.5)
    mid.x -= 0.09 + 0.18 * random()
    mid.y += (random() - 0.5) * 0.35
    const path = new THREE.QuadraticBezierCurve3(start, mid, end)
    const tube = new THREE.TubeGeometry(path, 8, 0.012 + random() * 0.014, 5, false)
    const base = pos.length / 3
    pos.push(...tube.attributes.position.array)
    for (const index of tube.index.array) faces.push(base + index)
    tube.dispose()
  }
  for (let col = 0; col < 6; col++) {
    for (let row = 0; row < 4; row++) {
      const d = 4.2 + col * 0.95 + random() * 0.46
      const a = -0.48 + row * 0.24 + (random() - 0.5) * 0.19
      const r = 2.96 - sin(Math.PI * col / 5) * (0.36 + 0.45 * random())
      const node = polar(d, a, r)
      const i = nodes.length
      if (row) strand(nodes[i - 1], node)
      if (col) strand(nodes[i - 4], node)
      if (col && row && random() < 0.55) strand(nodes[i - 5], node)
      nodes.push(node)
    }
  }
  const web = surface(pos, faces)
  scene.add(new THREE.Mesh(web, new THREE.MeshPhongMaterial({
    color: 0xf3b963, emissive: 0x7e4015, specular: 0xffda92, shininess: 22
  })))
  const dummy = new THREE.Object3D()
  const platelets = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 1),
    new THREE.MeshPhongMaterial({color: 0xffcb91, emissive: 0x6a210d, shininess: 18}), nodes.length)
  nodes.forEach((node, i) => {
    dummy.position.copy(node)
    dummy.rotation.set(random(), random(), random() * tau)
    const s = 0.055 + 0.075 * random()
    dummy.scale.set(s * 0.66, s, s * 1.32)
    dummy.updateMatrix()
    platelets.setMatrixAt(i, dummy.matrix)
  })
  scene.add(platelets)

  scene.add(new THREE.HemisphereLight(0xffe8e3, 0xad9fcf, 1.1))
  const key = new THREE.DirectionalLight(0xffe5d3, 2.15)
  key.position.set(-3, 5, 4)
  scene.add(key)
  const rim = new THREE.DirectionalLight(0xff788a, 2.3)
  rim.position.set(3, 1, -4)
  scene.add(rim)
  const glint = new THREE.PointLight(0xffae94, 5.8, 9, 2)
  glint.position.set(1.05, 0.46, -3.5)
  scene.add(glint)

  function update(seconds = 0, ratio = 2.3) {
    if (ratio > 0 && camera.aspect !== ratio) {
      camera.aspect = ratio
      camera.fov = 2 * Math.atan(Math.tan(19 * Math.PI / 180) * Math.max(1, 2.1 / ratio)) * 180 / Math.PI
      camera.updateProjectionMatrix()
    }
    for (let i = 0; i < streams.length; i++) {
      const s = streams[i]
      const d = ((s.depth + seconds * (0.86 + 0.06 * s.lane) + 1) % 31 + 31) % 31 - 1
      const drift = s.phase + 0.62 * d
      const entrance = Math.max(0, 1 - d / 4.8) ** 2
      const x = s.x + 0.13 * sin(drift) + (s.x < 0 ? -1 : 1) * 1.85 * entrance
      const y = s.y + 0.12 * cos(drift) + (s.y < 0 ? -1 : 1) * 3.9 * entrance
      dummy.position.set(axisX(d) + x, axisY(d) + y, -d)
      dummy.rotation.set(s.tilt + seconds * s.spin, 0.57 * sin(drift + seconds * 0.26), s.phase + seconds * 0.21)
      dummy.scale.set(s.scale, s.scale * 0.96, s.scale)
      dummy.updateMatrix()
      cells.setMatrixAt(i, dummy.matrix)
    }
    cells.instanceMatrix.needsUpdate = true
    const progress = 0.57 + 0.43 * Math.min(1, Math.max(0, seconds / 4))
    web.setDrawRange(0, 30 * Math.floor(faces.length * progress / 30))
    platelets.count = Math.ceil(nodes.length * progress)
  }
  update()
  return {scene, camera, update}
}
