/**
 * POST /jansworld/api/goudaracer/race: makes a new race room and answers { code }, a 4-digit code the
 * other player types in (or opens as a link) to join. See workers/goudaracer-race/.
 */

const json = (body, status = 200) => new Response(JSON.stringify(body), {
  status,
  headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' }
});

export async function onRequestPost({ env }) {
  if (!env.RACE_ROOMS) return json({ error: 'Samen racen werkt hier nog niet.' }, 503);
  for (let i = 0; i < 12; i++) {
    const code = String(1000 + Math.floor(Math.random() * 9000));
    const room = env.RACE_ROOMS.get(env.RACE_ROOMS.idFromName(code));
    const res = await room.fetch('https://room/claim', { method: 'POST' });
    if (res.ok) return json({ code });
  }
  return json({ error: 'Het is even te druk. Probeer het zo nog eens.' }, 503);
}
