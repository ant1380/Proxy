declare const Bun: any;

Bun.serve({
  port: Number(process.env.PORT || 8080),
  hostname: "0.0.0.0",
  fetch(req: Request, server: any) {
    const u = new URL(req.url);
    const [, first, ...rest] = u.pathname.split("/");
    const target = decodeURIComponent(first || "");
    if (!/^[a-z0-9.-]+:\d+$/i.test(target)) return new Response("ok");
    if (/^(localhost|127\.|10\.|192\.168\.|169\.254\.|172\.(1[6-9]|2\d|3[01])\.|0\.)/i.test(target))
      return new Response("blocked", { status: 403 });
    const url = `wss://${target}/${rest.join("/")}${u.search}`;
    if (server.upgrade(req, { data: { url, queue: [] } })) return;
    return new Response("ok");
  },
  websocket: {
    open(ws: any) {
      const up: any = new WebSocket(ws.data.url);
      up.binaryType = "arraybuffer";
      ws.data.up = up;
      up.onopen = () => {
        for (const m of ws.data.queue) up.send(m);
        ws.data.queue = [];
        ws.data.timer = setInterval(() => { ws.ping(); up.ping(); }, 25000);
      };
      up.onmessage = (e: any) => ws.send(e.data);
      up.onclose = () => ws.close();
      up.onerror = () => ws.close();
    },
    message(ws: any, msg: any) {
      const up = ws.data.up;
      if (up.readyState === 1) up.send(msg);
      else ws.data.queue.push(msg);
    },
    close(ws: any) {
      clearInterval(ws.data.timer);
      ws.data.up?.close();
    },
  },
});
