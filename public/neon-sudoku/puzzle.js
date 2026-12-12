// Keep the generator, packed codes and challenge format aligned with Swift and Kotlin.
export const levels = { Easy: 45, Medium: 36, Hard: 31, Expert: 26 }
const indices = Array.from({ length: 81 }, (_, i) => i)
const box = i => Math.floor(i / 27) * 3 + Math.floor(i % 9 / 3)
export const peers = indices.map(i => indices.filter(j => j !== i &&
  (i % 9 === j % 9 || Math.floor(i / 9) === Math.floor(j / 9) || box(i) === box(j))))

const uint64 = value => BigInt.asUintN(64, value)
export function dailySeed(date) {
  let hash = 0xcbf29ce484222325n
  for (const digit of date) hash = uint64((hash ^ BigInt(digit.charCodeAt(0))) * 0x100000001b3n)
  return hash
}

function shuffler(seed) {
  function next() {
    seed = uint64(seed + 0x9e3779b97f4a7c15n)
    let value = seed
    value = uint64((value ^ (value >> 30n)) * 0xbf58476d1ce4e5b9n)
    value = uint64((value ^ (value >> 27n)) * 0x94d049bb133111ebn)
    return value ^ (value >> 31n)
  }
  return values => {
    const result = values.slice()
    for (let i = result.length - 1; i > 0; i--) {
      const j = Number(next() % BigInt(i + 1))
      ;[result[i], result[j]] = [result[j], result[i]]
    }
    return result
  }
}

function allowed(grid, i) {
  let mask = 0x3fe
  for (const peer of peers[i]) mask &= ~(1 << grid[peer])
  return mask
}

// Compute deductions from visible digits only. Notes are never constraints.
export function explain(cells, preferred = -1) {
  if (cells.length !== 81 || cells.some((n, i) => !Number.isInteger(n) || n < 0 || n > 9 ||
      (n && !(allowed(cells, i) & (1 << n))))) return null
  const empty = indices.filter(i => !cells[i])
  const masks = cells.map((n, i) => n ? 0 : allowed(cells, i))
  if (empty.some(i => !masks[i])) return null
  const one = mask => mask !== 0 && (mask & (mask - 1)) === 0

  function single(index) {
    if (!one(masks[index])) return null
    const region = peers[index]
    return { index, digit: Math.log2(masks[index]), reason: 'single', region,
      evidence: region.filter(i => cells[i]) }
  }

  function hidden(index) {
    const units = [
      ['row', indices.filter(i => Math.floor(i / 9) === Math.floor(index / 9))],
      ['column', indices.filter(i => i % 9 === index % 9)],
      ['box', indices.filter(i => box(i) === box(index))],
    ]
    for (const [reason, region] of units) {
      const others = region.filter(i => i !== index && !cells[i])
      const unique = masks[index] & ~others.reduce((mask, i) => mask | masks[i], 0)
      if (!one(unique)) continue
      const digit = Math.log2(unique)
      const evidence = indices.filter(i => cells[i] === digit && others.some(j => peers[j].includes(i)))
      return { index, digit, reason, region, evidence }
    }
    return null
  }

  if (empty.includes(preferred)) {
    const step = single(preferred) || hidden(preferred)
    if (step) return step
  }
  for (const find of [single, hidden]) {
    for (const i of empty) {
      const step = find(i)
      if (step) return step
    }
  }
  return null
}

export function solve(puzzle) {
  if (puzzle.length !== 81 || !puzzle.includes(0)) return null
  const grid = puzzle.slice()
  for (const i of indices) {
    const n = grid[i]
    if (!Number.isInteger(n) || n < 0 || n > 9 || (n && !(allowed(grid, i) & (1 << n)))) return null
  }
  let solution
  // Bound work for untrusted pasted boards. Stop on a second solution.
  let budget = 150000
  function search() {
    if (--budget < 0) return true
    let target = -1
    let candidates = 0
    let fewest = 10
    for (const i of indices) {
      if (grid[i]) continue
      const mask = allowed(grid, i)
      if (!mask) return false
      let count = 0
      for (let bits = mask; bits; bits &= bits - 1) count++
      if (count < fewest) {
        target = i
        candidates = mask
        fewest = count
        if (count === 1) break
      }
    }
    if (target === -1) {
      if (solution) return true
      solution = grid.slice()
      return false
    }
    for (let n = 1; n <= 9; n++) {
      if (!(candidates & (1 << n))) continue
      grid[target] = n
      if (search()) return true
      grid[target] = 0
    }
    return false
  }
  return search() ? null : solution || null
}

export function generate(clues, seed = crypto.getRandomValues(new BigUint64Array(1))[0]) {
  const shuffle = shuffler(seed)
  const solution = Array(81).fill(0)
  function fill(i) {
    if (i === 81) return true
    const mask = allowed(solution, i)
    for (const n of shuffle([1, 2, 3, 4, 5, 6, 7, 8, 9])) {
      if (!(mask & (1 << n))) continue
      solution[i] = n
      if (fill(i + 1)) return true
      solution[i] = 0
    }
    return false
  }
  fill(0)
  const puzzle = solution.slice()
  let remaining = 81
  for (const i of shuffle(indices)) {
    if (remaining === clues) break
    puzzle[i] = 0
    if (solve(puzzle)) remaining--
    else puzzle[i] = solution[i]
  }
  return { puzzle, solution }
}

export function pack(puzzle) {
  let bytes = ''
  for (let i = 0; i < 81; i += 2) {
    bytes += String.fromCharCode((puzzle[i] << 4) | (puzzle[i + 1] ?? 0))
  }
  return btoa(bytes).replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, '')
}

export function decode(text) {
  const parts = text.trim().split('.')
  const timed = parts.length === 4 && parts[0] === 'NS1'
  if (parts.length !== 1 && !timed) return null
  const code = timed ? parts[1] : parts[0]
  if (!/^[A-Za-z0-9_-]{55}=?$/.test(code)) return null
  if (timed && (!/^\d{1,8}$/.test(parts[2]) || Number(parts[2]) > 31536000 || !/^[01]$/.test(parts[3]))) return null
  const puzzle = []
  for (const char of atob(code.replaceAll('-', '+').replaceAll('_', '/'))) {
    const byte = char.charCodeAt(0)
    puzzle.push(byte >> 4, byte & 15)
  }
  if (puzzle.pop() !== 0) return null
  const solution = solve(puzzle)
  if (!solution) return null
  const target = timed ? { seconds: Number(parts[2]), assisted: parts[3] === '1' } : null
  return { puzzle, solution, target }
}
