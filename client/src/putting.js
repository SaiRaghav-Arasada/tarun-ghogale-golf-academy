export const puttingHoles = [
  { name: 'The opener', x: 65, y: 50, break: 0, tip: 'Flat green. Aim straight and use a medium pace.' },
  { name: 'The sidehill', x: 78, y: 50, break: 10, tip: 'The ball breaks right. Aim a little left and give it more pace.' },
  { name: 'The long putt', x: 91, y: 50, break: -15, tip: 'The ball breaks left. Aim right and use a firmer pace.' }
];

export function playPutt(hole, aim, pace) {
  const travel = pace * 0.96;
  const x = 12 + travel;
  const curve = hole.break * (travel / (hole.x - 12)) ** 2;
  const y = 50 + Math.tan(aim * Math.PI / 180) * travel + curve;
  const holed = Math.abs(x - hole.x) <= 4 && Math.abs(y - hole.y) <= 4;
  let feedback = 'Holed it.';
  if (!holed) {
    if (x < hole.x - 4) feedback = 'Short of the cup. Try a little more pace.';
    else if (x > hole.x + 4) feedback = 'Past the cup. Take a little pace off.';
    else feedback = y < hole.y ? 'Missed left. Aim a little farther right.' : 'Missed right. Aim a little farther left.';
  }
  return { x: holed ? hole.x : Math.min(x, 98), y: holed ? hole.y : Math.max(7, Math.min(y, 93)), holed, feedback };
}
