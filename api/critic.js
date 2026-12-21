import { criticPlayer, criticTeam, criticToday, criticTrade, fetchWorld } from '../server/critic.mjs';

// The Critic: /api/critic?player=ESPN number, ?team=TOR, ?trade=the part after #trade/, or nothing for today's page.
export async function GET(request) {
  const q = new URL(request.url).searchParams, day = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Toronto' }).format(new Date());
  const send = (body, status, age) => Response.json(body, { status, headers: { 'Cache-Control': `public, max-age=0, s-maxage=${age}` } });
  const [player, team, trade] = ['player', 'team', 'trade'].map(k => q.get(k));
  if ((player && !/^\d{1,10}$/.test(player)) || (team && !/^[A-Z]{2,4}$/.test(team)) || (trade && (trade.length > 1500 || !/^[\w.~/-]+$/.test(trade)))) return send({ error: 'bad request' }, 400, 3600);
  try {
    const world = await fetchWorld(), answer = player ? criticPlayer(world, player) : team ? criticTeam(world, team) : trade ? criticTrade(world, trade, day) : criticToday(world, day);
    return answer ? send(answer, 200, 600) : send({ error: 'not found' }, 404, 300);
  } catch (error) {
    console.error('critic:', error.message);
    return send({ error: 'unavailable' }, 503, 60);
  }
}
