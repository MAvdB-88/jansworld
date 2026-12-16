/**
 * GET /jansworld/api/goudaracer/race/<code> (WebSocket): connects a player to the race room with that
 * code. The room itself lives in the Worker in workers/goudaracer-race/.
 */

export async function onRequestGet({ request, env, params }) {
  if (request.headers.get('Upgrade') !== 'websocket') return new Response('Expected a WebSocket', { status: 426 });
  if (!env.RACE_ROOMS) return new Response('Race rooms are not set up', { status: 503 });
  const code = String(params.code || '');
  if (!/^\d{4}$/.test(code)) return new Response('Bad code', { status: 400 });
  const room = env.RACE_ROOMS.get(env.RACE_ROOMS.idFromName(code));
  return room.fetch(request);
}
