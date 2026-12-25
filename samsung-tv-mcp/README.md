# Samsung TV for Claude

An MCP server that lets Claude control a Samsung smart TV (2016 models onwards): power, volume, apps, inputs, remote buttons, typing and opening web pages.

It runs on a computer on the same network as the TV and talks to the TV directly. It does not use a Samsung account or the cloud.

## Set up with Claude Desktop

1. Turn the TV on, and check the computer is on the same network.
2. Open `samsung-tv.mcpb` with Claude Desktop and choose **Install**. If double-clicking does nothing, go to **Settings > Extensions** and install it from there. Leave the settings blank to begin with.
3. Ask Claude: "Is the TV on?", then "Press home on the TV".
4. The TV asks whether to allow **Claude**. Choose **Allow** with the TV remote. You only do this once.

## Set up with Claude Code

```sh
npm install
claude mcp add samsung-tv -- node "$PWD/src/index.js"
```

## If something doesn't work

| Problem | Fix |
| --- | --- |
| TV not found | Put its address in the "TV IP address" setting. On the TV, look under Settings > General > Network > Network Status > IP Settings. Guest Wi-Fi often blocks devices from seeing each other. |
| It won't turn on | Connect once while the TV is on. Then, on the TV, turn on Settings > General > Network > Expert Settings > Power On with Mobile. |
| No "Allow" message, or it was refused | On the TV: Settings > General > External Device Manager > Device Connection Manager. Turn Access Notification on, and delete or allow "Claude" in Device List. |
| Can't set an exact volume | Common with a soundbar. "Turn it up 3" still works. |
| Web page doesn't load | Some newer models open the browser but ignore the address. |

Menu names differ a little between model years.

## Good to know

- The pairing token is kept in `.samsung-tv-mcp/state.json` in your home folder. Delete the file to start again.
- Samsung TVs use a self-signed certificate, so the server can't verify the TV's identity. Use it on a network you trust.
- Settings outside Claude Desktop are the environment variables `SAMSUNG_TV_IP` and `SAMSUNG_TV_MAC`.

## Develop

```sh
npm test       # runs against a simulated TV; needs openssl, and ports 8001, 8002 and 9197 free
npm run pack   # builds build/samsung-tv.mcpb
```
