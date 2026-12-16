// Checks that the chapters still tell one match: each scene must start where the last one ended.

const set = (values) => [...values].map(String).sort().join(' ');

function differences(end, start) {
  const found = [];
  if (end.round !== start.round) found.push(`round ${end.round}, then ${start.round}`);
  if (end.ship !== start.ship) {
    found.push(`Ship in (${end.ship.q}, ${end.ship.r}), then in (${start.ship.q}, ${start.ship.r})`);
  }
  if (end.possible.length !== start.possible.length) {
    found.push(`${end.possible.length} possible cells, then ${start.possible.length}`);
  }
  if (set(end.uncertain) !== set(start.uncertain)) found.push('different uncertain Clues');
  return found;
}

/**
 * One message for every pair of neighbours that do not agree.
 * `stops` is the story in order, each with its name, its starting state and, when the scene
 * changes the match, the state it leaves. Examples are asides: they are skipped.
 */
export function continuityIssues(stops) {
  const match = stops.filter((stop) => !stop.example);
  const issues = [];
  for (let i = 1; i < match.length; i += 1) {
    const found = differences(match[i - 1].end, match[i].start);
    if (found.length > 0) issues.push(`${match[i - 1].name} → ${match[i].name}: ${found.join('; ')}`);
  }
  return issues;
}
